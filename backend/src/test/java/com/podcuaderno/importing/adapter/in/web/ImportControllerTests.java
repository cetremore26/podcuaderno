package com.podcuaderno.importing.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.podcuaderno.importing.application.port.in.ImportDocumentUseCase;
import com.podcuaderno.importing.application.port.in.ImportFileCommand;
import com.podcuaderno.importing.application.port.in.ImportTextCommand;
import com.podcuaderno.importing.domain.exception.UnsupportedFileTypeException;
import com.podcuaderno.importing.domain.model.DetectedConcept;
import com.podcuaderno.importing.domain.model.DetectedStructure;
import com.podcuaderno.importing.domain.model.DetectedTopic;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.StructureSource;
import com.podcuaderno.shared.adapter.in.web.ApiSecurityTestConfiguration;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(ImportController.class)
@Import(ApiSecurityTestConfiguration.class)
class ImportControllerTests {

    private static final DetectedStructure PREVIEW = new DetectedStructure(
            "Bases de datos",
            StructureSource.HEADINGS,
            List.of(new DetectedTopic("Modelo relacional", List.of(new DetectedConcept("Tablas", "Filas.")))),
            List.of(new OmittedElement(OmittedElementKind.CODE_BLOCK, 1)));

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private ImportDocumentUseCase importDocument;

    private String bearer() {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, UserId.newId());
    }

    private static MockMultipartFile file(String name, String content) {
        return new MockMultipartFile("file", name, "text/markdown", content.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void anUploadedFileAnswers200WithThePreview() {
        when(importDocument.importFile(new ImportFileCommand("bases.md", "# Modelo".getBytes(StandardCharsets.UTF_8))))
                .thenReturn(PREVIEW);

        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .multipart()
                .file(file("bases.md", "# Modelo"))
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(result).bodyJson().extractingPath("$.suggestedTitle").isEqualTo("Bases de datos");
        assertThat(result).bodyJson().extractingPath("$.structure").isEqualTo("HEADINGS");
        assertThat(result).bodyJson().extractingPath("$.topicCount").isEqualTo(1);
        assertThat(result).bodyJson().extractingPath("$.conceptCount").isEqualTo(1);
        assertThat(result).bodyJson().extractingPath("$.characterCount").isEqualTo(6);
        assertThat(result).bodyJson().extractingPath("$.omitted[0].kind").isEqualTo("CODE_BLOCK");
        assertThat(result).bodyJson().extractingPath("$.omitted[0].count").isEqualTo(1);
        assertThat(result).bodyJson().extractingPath("$.topics[0].title").isEqualTo("Modelo relacional");
        assertThat(result)
                .bodyJson()
                .extractingPath("$.topics[0].concepts[0].title")
                .isEqualTo("Tablas");
        assertThat(result)
                .bodyJson()
                .extractingPath("$.topics[0].concepts[0].text")
                .isEqualTo("Filas.");
    }

    @Test
    void pastedTextAnswers200WithThePreview() {
        when(importDocument.importText(new ImportTextCommand("# Modelo"))).thenReturn(PREVIEW);

        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"text\": \"# Modelo\"}")
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(result).bodyJson().extractingPath("$.topics[0].title").isEqualTo("Modelo relacional");
    }

    @Test
    void aMultipartRequestWithoutTheFilePartAnswers400() {
        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .multipart()
                .file(new MockMultipartFile("other", "bases.md", "text/markdown", new byte[] {1}))
                .exchange();

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        verify(importDocument, never()).importFile(any());
    }

    @Test
    void blankPastedTextAnswers400() {
        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"text\": \"  \"}")
                .exchange();

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("/errors/validation");
        verify(importDocument, never()).importText(any());
    }

    @Test
    void withoutATokenItAnswers401() {
        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"text\": \"# Modelo\"}")
                .exchange();

        assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void aBusinessRuleAnswers422WithItsCode() {
        when(importDocument.importFile(any())).thenThrow(new UnsupportedFileTypeException());

        MvcTestResult result = mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .multipart()
                .file(file("clase.pdf", "%PDF"))
                .exchange();

        assertThat(result).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("unsupported-file-type");
    }

    @Test
    void theRequestNeverPrintsTheNotes() {
        assertThat(new PastedTextRequest("apuntes privados").toString()).doesNotContain("apuntes");
    }
}
