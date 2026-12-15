package com.podcuaderno.notebooks.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import com.podcuaderno.IntegrationTest;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** The editor's save (PUT) against the real database (HU-11, ADR-0015). */
@IntegrationTest
class NotebookRevisionIntegrationTests {

    private static final Logger log = LoggerFactory.getLogger(NotebookRevisionIntegrationTests.class);

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @Autowired
    private JsonMapper json;

    private final UserId student = UserId.newId();

    private String token(UserId user) {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, user);
    }

    private UUID create(String body) throws Exception {
        MvcTestResult created = mvc.post()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, token(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
        assertThat(created).hasStatus(HttpStatus.CREATED);
        return UUID.fromString(JsonPath.read(created.getResponse().getContentAsString(), "$.id"));
    }

    private String read(UUID id) throws Exception {
        MvcTestResult read = mvc.get()
                .uri("/api/v1/notebooks/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, token(student))
                .exchange();
        assertThat(read).hasStatusOk();
        return read.getResponse().getContentAsString();
    }

    /** The editor's snapshot of what GET returned: the version and the topics, nothing else. */
    private String snapshotOf(String details) {
        ObjectNode snapshot = (ObjectNode) json.readTree(details);
        snapshot.retain("version", "topics");
        return json.writeValueAsString(snapshot);
    }

    private MvcTestResult put(UserId user, UUID id, String body) {
        return mvc.put()
                .uri("/api/v1/notebooks/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, token(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    private UUID importedNotebook() throws Exception {
        return create("""
                {"title": "Bases de datos", "topics": [
                  {"title": "Modelo relacional", "concepts": [
                    {"title": "Tablas", "text": "Filas y columnas."}, {"title": "Llaves", "text": "Únicas."}]},
                  {"title": "Normalización", "concepts": []}]}
                """);
    }

    @Test
    void theEditorReadsSavesAndReadsBackTheNotebook() throws Exception {
        UUID id = importedNotebook();
        String details = read(id);
        List<String> topicIds = JsonPath.read(details, "$.topics[*].id");
        List<String> conceptIds = JsonPath.read(details, "$.topics[0].concepts[*].id");
        String newConcept = UUID.randomUUID().toString();

        // "Llaves" moves to the second topic and a new concept is added after it.
        MvcTestResult saved = put(student, id, """
                {"version": 0, "topics": [
                  {"id": "%s", "title": "Modelo relacional", "concepts": [
                    {"id": "%s", "title": "Tablas", "text": "Filas y columnas. Se relacionan por llaves."}]},
                  {"id": "%s", "title": "Normalización", "concepts": [
                    {"id": "%s", "title": "Llaves", "text": "Únicas."},
                    {"id": "%s", "title": "Primera forma normal", "text": ""}]}]}
                """.formatted(
                        topicIds.get(0), conceptIds.get(0), topicIds.get(1), conceptIds.get(1), newConcept));

        assertThat(saved).hasStatusOk();
        assertThat(saved).bodyJson().extractingPath("$.version").isEqualTo(1);
        assertThat(saved).bodyJson().extractingPath("$.characterCount").isEqualTo(50);
        String after = read(id);
        assertThat((Integer) JsonPath.read(after, "$.version")).isEqualTo(1);
        assertThat((List<String>) JsonPath.read(after, "$.topics[1].concepts[*].id"))
                .containsExactly(conceptIds.get(1), newConcept);
        assertThat((List<String>) JsonPath.read(after, "$.topics[0].concepts[*].text"))
                .containsExactly("Filas y columnas. Se relacionan por llaves.");
    }

    @Test
    void aSecondSaveFromTheSameVersionIsAConflictButAnExactRetryIsNot() throws Exception {
        UUID id = importedNotebook();
        String details = read(id);
        String firstTab = snapshotOf(details).replace("Únicas.", "Únicas en la tabla.");
        String secondTab = snapshotOf(details).replace("Filas y columnas.", "Filas.");

        assertThat(put(student, id, firstTab)).hasStatusOk();
        MvcTestResult retry = put(student, id, firstTab);
        MvcTestResult conflict = put(student, id, secondTab);

        assertThat(retry).hasStatusOk();
        assertThat(retry).bodyJson().extractingPath("$.version").isEqualTo(1);
        assertThat(conflict).hasStatus(HttpStatus.CONFLICT);
        assertThat(conflict).bodyJson().extractingPath("$.type").isEqualTo("/errors/conflict");
        assertThat(conflict).bodyJson().extractingPath("$.code").isEqualTo("notebook-changed");
        assertThat(read(id)).contains("Únicas en la tabla.").contains("Filas y columnas.");
    }

    @Test
    void theTextToListenIsSavedAndABlankOneIsNone() throws Exception {
        UUID id = importedNotebook();
        String details = read(id);
        String topicId = JsonPath.read(details, "$.topics[0].id");
        List<String> conceptIds = JsonPath.read(details, "$.topics[0].concepts[*].id");

        MvcTestResult saved = put(student, id, """
                {"version": 0, "topics": [{"id": "%s", "title": "Modelo relacional", "concepts": [
                  {"id": "%s", "title": "Tablas", "text": "Filas y columnas.", "spokenText": "Filas."},
                  {"id": "%s", "title": "Llaves", "text": "Únicas.", "spokenText": "  "}]}]}
                """.formatted(topicId, conceptIds.get(0), conceptIds.get(1)));

        assertThat(saved).hasStatusOk();
        assertThat(saved).bodyJson().extractingPath("$.characterCount").isEqualTo(6 + 7);
        String after = read(id);
        assertThat((String) JsonPath.read(after, "$.topics[0].concepts[0].spokenText"))
                .isEqualTo("Filas.");
        assertThat((String) JsonPath.read(after, "$.topics[0].concepts[0].text"))
                .isEqualTo("Filas y columnas.");
        Map<String, Object> keys = JsonPath.read(after, "$.topics[0].concepts[1]");
        assertThat(keys).containsEntry("spokenText", null);
    }

    @Test
    void anotherUsersNotebookLooksLikeAMissingOne() throws Exception {
        UUID id = importedNotebook();
        String snapshot = snapshotOf(read(id));

        assertThat(put(UserId.newId(), id, snapshot)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(put(student, UUID.randomUUID(), snapshot)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void anIdOfAnotherNotebookIsAnInvalidStructure() throws Exception {
        UUID mine = importedNotebook();
        String foreignTopic = JsonPath.read(read(importedNotebook()), "$.topics[0].id");

        MvcTestResult result = put(student, mine, """
                {"version": 0, "topics": [{"id": "%s", "title": "Robado", "concepts": []}]}
                """.formatted(foreignTopic));

        assertThat(result).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("invalid-structure");
    }

    @Test
    void savingAnUnchangedNotebookOf5000ConceptsIsFast() throws Exception {
        String concept = "{\"title\": \"Concepto\", \"text\": \"" + "x".repeat(40) + "\"}";
        String topic =
                "{\"title\": \"Tema\", \"concepts\": [" + String.join(",", Collections.nCopies(10, concept)) + "]}";
        UUID id = create(
                "{\"title\": \"Grande\", \"topics\": [" + String.join(",", Collections.nCopies(500, topic)) + "]}");
        String snapshot = snapshotOf(read(id));

        long started = System.nanoTime();
        MvcTestResult saved = put(student, id, snapshot);
        long elapsedMillis = (System.nanoTime() - started) / 1_000_000;

        log.info("PUT of an unchanged notebook with 5000 concepts took {} ms", elapsedMillis);
        assertThat(saved).hasStatusOk();
        assertThat(saved).bodyJson().extractingPath("$.version").isEqualTo(0);
        assertThat(elapsedMillis).isLessThan(5_000);
    }
}
