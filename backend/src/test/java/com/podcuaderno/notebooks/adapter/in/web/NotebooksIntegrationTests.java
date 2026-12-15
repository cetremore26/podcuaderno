package com.podcuaderno.notebooks.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import com.podcuaderno.IntegrationTest;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class NotebooksIntegrationTests {

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final UserId student = UserId.newId();

    private String token() {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, student);
    }

    private UUID create(String title) throws Exception {
        MvcTestResult created = mvc.post()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, token())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"%s\"}".formatted(title))
                .exchange();
        assertThat(created).hasStatus(HttpStatus.CREATED);
        return UUID.fromString(JsonPath.read(created.getResponse().getContentAsString(), "$.id"));
    }

    private List<String> titles() throws Exception {
        MvcTestResult list = mvc.get()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, token())
                .exchange();
        assertThat(list).hasStatusOk();
        return JsonPath.read(list.getResponse().getContentAsString(), "$[*].title");
    }

    @Test
    void renamingANotebookMovesItToTheTopOfTheList() throws Exception {
        UUID first = create("Bases de datos");
        create("Cálculo integral");
        assertThat(titles()).containsExactly("Cálculo integral", "Bases de datos");

        assertThat(mvc.patch()
                        .uri("/api/v1/notebooks/{id}", first)
                        .header(HttpHeaders.AUTHORIZATION, token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Bases de datos II\"}"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.title")
                .isEqualTo("Bases de datos II");

        assertThat(titles()).containsExactly("Bases de datos II", "Cálculo integral");
    }

    private Integer version(UUID id) throws Exception {
        MvcTestResult read = mvc.get()
                .uri("/api/v1/notebooks/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, token())
                .exchange();
        assertThat(read).hasStatusOk();
        return JsonPath.read(read.getResponse().getContentAsString(), "$.version");
    }

    @Test
    void theNotebookVersionStartsAtZeroAndRenamingIncrementsIt() throws Exception {
        UUID id = create("Química");
        assertThat(version(id)).isZero();

        assertThat(mvc.patch()
                        .uri("/api/v1/notebooks/{id}", id)
                        .header(HttpHeaders.AUTHORIZATION, token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Química orgánica\"}"))
                .hasStatusOk();

        assertThat(version(id)).isEqualTo(1);
    }

    @Test
    void deletingANotebookRemovesItFromTheList() throws Exception {
        UUID id = create("Física");

        assertThat(mvc.delete().uri("/api/v1/notebooks/{id}", id).header(HttpHeaders.AUTHORIZATION, token()))
                .hasStatus(HttpStatus.NO_CONTENT);

        assertThat(titles()).isEmpty();
    }

    @Test
    void theOpenApiDocumentDescribesTheNotebookEndpoints() {
        assertThat(mvc.get().uri("/v3/api-docs"))
                .hasStatusOk()
                .bodyText()
                .contains("/api/v1/notebooks", "/api/v1/notebooks/{notebookId}")
                .doesNotContain("AuthenticatedUser");
    }

    @Test
    void aNotebookIsCreatedWithTheConfirmedStructureInOrder() throws Exception {
        MvcTestResult created = mvc.post()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, token())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title": "Bases de datos", "topics": [
                          {"title": "Modelo relacional", "concepts": [
                            {"title": "Tablas", "text": "Filas y columnas."}, {"title": "Llaves", "text": "Únicas."}]},
                          {"title": "Normalización", "concepts": [{"title": "Primera forma normal", "text": ""}]}]}
                        """)
                .exchange();

        assertThat(created).hasStatus(HttpStatus.CREATED);
        UUID id = UUID.fromString(JsonPath.read(created.getResponse().getContentAsString(), "$.id"));
        assertThat(created).hasHeader(HttpHeaders.LOCATION, "/api/v1/notebooks/" + id);
        assertThat(jdbcTemplate.queryForList(
                        "select position || ':' || title from topics where notebook_id = ? order by position",
                        String.class,
                        id))
                .containsExactly("0:Modelo relacional", "1:Normalización");
        assertThat(jdbcTemplate.queryForList("""
                        select t.position || '.' || c.position || ':' || c.title || '=' || c.text
                        from concepts c join topics t on t.id = c.topic_id
                        where t.notebook_id = ? order by t.position, c.position
                        """, String.class, id))
                .containsExactly("0.0:Tablas=Filas y columnas.", "0.1:Llaves=Únicas.", "1.0:Primera forma normal=");
    }

    @Test
    void aNotebookAtTheLimitsIsCreated() {
        String concept = "{\"title\": \"Concepto\", \"text\": \"" + "x".repeat(40) + "\"}";
        String topic =
                "{\"title\": \"Tema\", \"concepts\": [" + String.join(",", Collections.nCopies(10, concept)) + "]}";
        String body =
                "{\"title\": \"Grande\", \"topics\": [" + String.join(",", Collections.nCopies(500, topic)) + "]}";

        assertThat(mvc.post()
                        .uri("/api/v1/notebooks")
                        .header(HttpHeaders.AUTHORIZATION, token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .hasStatus(HttpStatus.CREATED);
    }

    @Test
    void aCreatedNotebookIsReadBackWithTheSameOrderAndTexts() throws Exception {
        MvcTestResult created = mvc.post()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, token())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title": "Historia", "topics": [
                          {"title": "Independencia", "concepts": [
                            {"title": "Antecedentes", "text": "Reformas."}, {"title": "Grito", "text": "20 de julio."}]},
                          {"title": "República", "concepts": []}]}
                        """)
                .exchange();
        String location = created.getResponse().getHeader(HttpHeaders.LOCATION);

        MvcTestResult read = mvc.get()
                .uri(location)
                .header(HttpHeaders.AUTHORIZATION, token())
                .exchange();

        assertThat(read).hasStatusOk();
        String body = read.getResponse().getContentAsString();
        assertThat((List<String>) JsonPath.read(body, "$.topics[*].title"))
                .containsExactly("Independencia", "República");
        assertThat((List<String>) JsonPath.read(body, "$.topics[0].concepts[*].text"))
                .containsExactly("Reformas.", "20 de julio.");
        assertThat((Integer) JsonPath.read(body, "$.characterCount")).isEqualTo(21);
    }
}
