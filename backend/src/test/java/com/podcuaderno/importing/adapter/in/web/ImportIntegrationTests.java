package com.podcuaderno.importing.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import com.podcuaderno.IntegrationTest;
import com.podcuaderno.importing.adapter.out.document.DocxFixtures;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.io.IOException;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class ImportIntegrationTests {

    private static final int FIVE_MEBIBYTES = 5 * 1024 * 1024;

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @LocalServerPort
    private int port;

    private String token() {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, UserId.newId());
    }

    private MvcTestResult upload(String name, String content) {
        return upload(name, content.getBytes(StandardCharsets.UTF_8));
    }

    private MvcTestResult upload(String name, byte[] content) {
        return mvc.post()
                .uri("/api/v1/imports")
                .header(HttpHeaders.AUTHORIZATION, token())
                .multipart()
                .file(new MockMultipartFile("file", name, null, content))
                .exchange();
    }

    @Test
    void aWordDocumentIsPreviewedWithItsHeadingsAndTitle() throws Exception {
        byte[] word = DocxFixtures.docx(DocxFixtures.styled("Ttulo", "Bases de datos")
                + DocxFixtures.styled("Ttulo1", "Modelo relacional")
                + DocxFixtures.styled("Ttulo2", "Tablas")
                + DocxFixtures.p("Filas y columnas.")
                + "<w:tbl><w:tr><w:tc>" + DocxFixtures.p("Celda") + "</w:tc></w:tr></w:tbl>");

        MvcTestResult result = upload("apuntes_final_v2.docx", word);

        assertThat(result).hasStatusOk();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat((String) JsonPath.read(body, "$.suggestedTitle")).isEqualTo("Bases de datos");
        assertThat((String) JsonPath.read(body, "$.structure")).isEqualTo("HEADINGS");
        assertThat((Integer) JsonPath.read(body, "$.topicCount")).isEqualTo(1);
        assertThat((Integer) JsonPath.read(body, "$.conceptCount")).isEqualTo(1);
        assertThat((String) JsonPath.read(body, "$.omitted[0].kind")).isEqualTo("TABLE");
    }

    static Stream<Arguments> invalidWordFiles() {
        return Stream.of(
                Arguments.of("a PNG", new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n'}, "unreadable-file"),
                Arguments.of("an old .doc", DocxFixtures.oldWord(), "unreadable-file"),
                Arguments.of("a ZIP without Word", DocxFixtures.zipWith("hola.txt", "Hola"), "unreadable-file"),
                Arguments.of(
                        "a document with a password",
                        DocxFixtures.encrypted(DocxFixtures.docx(DocxFixtures.p("Secreto")), "candado"),
                        "protected-file"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("invalidWordFiles")
    void anInvalidWordFileIsRejectedWith422AndNever500(String description, byte[] content, String code) {
        assertThat(upload("clase-3.docx", content))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo(code);
    }

    @Test
    void anOldWordExtensionIsNotSupported() {
        assertThat(upload("clase-3.doc", DocxFixtures.oldWord()))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("unsupported-file-type");
    }

    @Test
    void aMarkdownFileIsPreviewedWithItsTopicsAndConcepts() throws Exception {
        MvcTestResult result = upload(
                "bases_de_datos.md",
                "# Modelo relacional\n\n## Tablas\n\nFilas y columnas.\n\n```\ncodigo\n```\n\n# Normalización\n");

        assertThat(result).hasStatusOk();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat((String) JsonPath.read(body, "$.suggestedTitle")).isEqualTo("Bases de datos");
        assertThat((Integer) JsonPath.read(body, "$.topicCount")).isEqualTo(2);
        assertThat((Integer) JsonPath.read(body, "$.conceptCount")).isEqualTo(1);
        assertThat((Integer) JsonPath.read(body, "$.characterCount")).isEqualTo(17);
        assertThat((String) JsonPath.read(body, "$.omitted[0].kind")).isEqualTo("CODE_BLOCK");
    }

    @Test
    void aPdfIsNotSupported() {
        assertThat(upload("clase-3.pdf", "%PDF-1.7"))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("unsupported-file-type");
    }

    @Test
    void aFileOverFiveMegabytesAnswers413AsAProblem() throws IOException {
        String response = uploadOverHttp("grande.txt", new byte[FIVE_MEBIBYTES + 1]);

        assertThat(response).startsWith("HTTP/1.1 413").contains("\"type\":\"/errors/payload-too-large\"");
    }

    @Test
    void pastedTextOver200000CharactersIsTooLong() {
        assertThat(mvc.post()
                        .uri("/api/v1/imports")
                        .header(HttpHeaders.AUTHORIZATION, token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\": \"" + "a".repeat(200_001) + "\"}"))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("text-too-long");
    }

    @Test
    void withoutATokenItAnswers401() {
        assertThat(mvc.post()
                        .uri("/api/v1/imports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\": \"Apuntes\"}"))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void theOpenApiDocumentDescribesTheImportEndpoint() {
        assertThat(mvc.get().uri("/v3/api-docs"))
                .hasStatusOk()
                .bodyText()
                .contains("/api/v1/imports", ".docx", "protected-file");
    }

    /**
     * MockMvc skips the servlet container limits, so this sends a real request. Like nginx, which buffers the whole
     * body before proxying it, the request is written completely before the response is read.
     */
    private String uploadOverHttp(String fileName, byte[] content) throws IOException {
        String boundary = "podcuaderno-boundary";
        byte[] head = ("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + fileName
                        + "\"\r\nContent-Type: text/plain\r\n\r\n")
                .getBytes(StandardCharsets.US_ASCII);
        byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
        String headers = "POST /api/v1/imports HTTP/1.1\r\nHost: localhost\r\nAuthorization: " + token()
                + "\r\nContent-Type: multipart/form-data; boundary=" + boundary + "\r\nContent-Length: "
                + (head.length + content.length + tail.length) + "\r\nConnection: close\r\n\r\n";
        try (Socket socket = new Socket("localhost", port)) {
            OutputStream out = socket.getOutputStream();
            out.write(headers.getBytes(StandardCharsets.US_ASCII));
            out.write(head);
            out.write(content);
            out.write(tail);
            out.flush();
            return new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
