package com.podcuaderno.notebooks.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.podcuaderno.notebooks.application.port.in.ConceptInput;
import com.podcuaderno.notebooks.application.port.in.CreateNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.CreateNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.GetNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.ListNotebooksUseCase;
import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.application.port.in.RenameNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.ReviseNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.ReviseNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.RevisedNotebook;
import com.podcuaderno.notebooks.application.port.in.TopicInput;
import com.podcuaderno.notebooks.domain.exception.InvalidTitleException;
import com.podcuaderno.notebooks.domain.exception.NotebookChangedException;
import com.podcuaderno.notebooks.domain.model.Concept;
import com.podcuaderno.notebooks.domain.model.ConceptId;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.notebooks.domain.model.Title;
import com.podcuaderno.notebooks.domain.model.Topic;
import com.podcuaderno.notebooks.domain.model.TopicId;
import com.podcuaderno.shared.adapter.in.web.ApiSecurityTestConfiguration;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(NotebookController.class)
@Import(ApiSecurityTestConfiguration.class)
class NotebookControllerTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final UserId USER = UserId.newId();

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private CreateNotebookUseCase createNotebook;

    @MockitoBean
    private ListNotebooksUseCase listNotebooks;

    @MockitoBean
    private RenameNotebookUseCase renameNotebook;

    @MockitoBean
    private DeleteNotebookUseCase deleteNotebook;

    @MockitoBean
    private GetNotebookUseCase getNotebook;

    @MockitoBean
    private ReviseNotebookUseCase reviseNotebook;

    private String bearer() {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, USER);
    }

    private MvcTestResult create(String body) {
        return mvc.post()
                .uri("/api/v1/notebooks")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    @Test
    void createAnswers201WithTheNewNotebook() {
        NotebookId id = NotebookId.newId();
        when(createNotebook.create(new CreateNotebookCommand(USER, "Cálculo")))
                .thenReturn(new NotebookSummary(id, "Cálculo", NOW));

        MvcTestResult result = create("{\"title\": \"Cálculo\"}");

        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result)
                .bodyJson()
                .extractingPath("$.id")
                .isEqualTo(id.value().toString());
        assertThat(result).bodyJson().extractingPath("$.title").isEqualTo("Cálculo");
        assertThat(result).hasHeader(HttpHeaders.LOCATION, "/api/v1/notebooks/" + id.value());
        assertThat(result).bodyJson().extractingPath("$.updatedAt").isEqualTo("2026-12-14T10:00:00Z");
    }

    @Test
    void createPassesTheConfirmedStructureToTheUseCase() {
        CreateNotebookCommand expected = new CreateNotebookCommand(
                USER,
                "Bases",
                List.of(
                        new TopicInput(
                                "Modelo", List.of(new ConceptInput("Tablas", "Filas."), new ConceptInput("Vacío", ""))),
                        new TopicInput("Sin conceptos", List.of())));
        when(createNotebook.create(expected)).thenReturn(new NotebookSummary(NotebookId.newId(), "Bases", NOW));

        MvcTestResult result = create("""
                {"title": "Bases", "topics": [
                  {"title": "Modelo", "concepts": [{"title": "Tablas", "text": "Filas."}, {"title": "Vacío", "text": ""}]},
                  {"title": "Sin conceptos", "concepts": []}]}
                """);

        assertThat(result).hasStatus(HttpStatus.CREATED);
    }

    @Test
    void createRejectsAConceptWithoutTitleWith400() {
        assertThat(create("""
                        {"title": "Bases", "topics": [{"title": "Tema", "concepts": [{"title": "", "text": "x"}]}]}
                        """)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(create("""
                        {"title": "Bases", "topics": [{"title": "Tema", "concepts": [{"title": "Concepto"}]}]}
                        """)).hasStatus(HttpStatus.BAD_REQUEST);
        verify(createNotebook, never()).create(any());
    }

    @Test
    void createRejectsMoreThan500TopicsWith400() {
        String topic = "{\"title\": \"Tema\", \"concepts\": []}";
        String topics = String.join(",", Collections.nCopies(501, topic));

        assertThat(create("{\"title\": \"Bases\", \"topics\": [" + topics + "]}"))
                .hasStatus(HttpStatus.BAD_REQUEST);
        verify(createNotebook, never()).create(any());
    }

    @Test
    void createRequestsNeverPrintTheNotes() {
        ConceptRequest concept = new ConceptRequest("Concepto", "apuntes privados");
        TopicRequest topic = new TopicRequest("Tema", List.of(concept));

        assertThat(new CreateNotebookRequest("Título", List.of(topic)).toString())
                .doesNotContain("Título");
        assertThat(topic.toString()).doesNotContain("Tema");
        assertThat(concept.toString()).doesNotContain("apuntes");
    }

    @Test
    void createRejectsAnEmptyTitleWith400() {
        assertThat(create("{\"title\": \"\"}")).hasStatus(HttpStatus.BAD_REQUEST);
        verify(createNotebook, never()).create(any());
    }

    @Test
    void createReportsDomainTitleRulesWith422() {
        when(createNotebook.create(any())).thenThrow(new InvalidTitleException());

        assertThat(create("{\"title\": \"Título\"}"))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("invalid-title");
    }

    @Test
    void listReturnsTheRequestersNotebooks() {
        when(listNotebooks.list(USER)).thenReturn(List.of(new NotebookSummary(NotebookId.newId(), "Física", NOW)));

        assertThat(mvc.get().uri("/api/v1/notebooks").header(HttpHeaders.AUTHORIZATION, bearer()))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[0].title")
                .isEqualTo("Física");
    }

    @Test
    void everyEndpointRequiresAToken() {
        assertThat(mvc.get().uri("/api/v1/notebooks")).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(mvc.delete().uri("/api/v1/notebooks/{id}", NotebookId.newId().value()))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void anInvalidNotebookIdAnswers400() {
        assertThat(mvc.patch()
                        .uri("/api/v1/notebooks/not-a-uuid")
                        .header(HttpHeaders.AUTHORIZATION, bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Nuevo\"}"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .extractingPath("$.type")
                .isEqualTo("/errors/validation");
    }

    @Test
    void getAnswers200WithTheTopicsAndConceptsInOrder() {
        NotebookId id = NotebookId.newId();
        TopicId topicId = TopicId.newId();
        ConceptId conceptId = ConceptId.newId();
        Notebook notebook = Notebook.restore(
                id,
                USER,
                new Title("Bases"),
                List.of(new Topic(
                        topicId,
                        0,
                        new Title("Modelo"),
                        List.of(new Concept(conceptId, 0, new Title("Tablas"), "Filas.")))),
                NOW,
                NOW,
                7);
        when(getNotebook.get(USER, id)).thenReturn(notebook);

        MvcTestResult result = mvc.get()
                .uri("/api/v1/notebooks/{id}", id.value())
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(result)
                .bodyJson()
                .extractingPath("$.id")
                .isEqualTo(id.value().toString());
        assertThat(result).bodyJson().extractingPath("$.title").isEqualTo("Bases");
        assertThat(result).bodyJson().extractingPath("$.updatedAt").isEqualTo("2026-12-14T10:00:00Z");
        assertThat(result).bodyJson().extractingPath("$.characterCount").isEqualTo(6);
        assertThat(result).bodyJson().extractingPath("$.version").isEqualTo(7);
        assertThat(result)
                .bodyJson()
                .extractingPath("$.topics[0].id")
                .isEqualTo(topicId.value().toString());
        assertThat(result).bodyJson().extractingPath("$.topics[0].title").isEqualTo("Modelo");
        assertThat(result)
                .bodyJson()
                .extractingPath("$.topics[0].concepts[0].id")
                .isEqualTo(conceptId.value().toString());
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
    void getWithAnInvalidIdAnswers400() {
        assertThat(mvc.get().uri("/api/v1/notebooks/not-a-uuid").header(HttpHeaders.AUTHORIZATION, bearer()))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    private MvcTestResult revise(NotebookId id, String body) {
        return mvc.put()
                .uri("/api/v1/notebooks/{id}", id.value())
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    @Test
    void reviseAnswers200WithTheNewVersion() {
        NotebookId id = NotebookId.newId();
        String topicId = "1b4e28ba-2fa1-11d2-883f-0016d3cca427";
        String conceptId = "9c2f8a1e-2fa1-11d2-883f-0016d3cca427";
        when(reviseNotebook.revise(any())).thenReturn(new RevisedNotebook(id, "Bases", NOW, 8, 6));

        MvcTestResult result = revise(id, """
                {"version": 7, "topics": [{"id": "%s", "title": "Modelo",
                  "concepts": [{"id": "%s", "title": "Tablas", "text": "Filas."}]}]}
                """.formatted(topicId, conceptId));

        assertThat(result).hasStatusOk();
        assertThat(result).bodyJson().extractingPath("$.version").isEqualTo(8);
        assertThat(result).bodyJson().extractingPath("$.characterCount").isEqualTo(6);
        assertThat(result)
                .bodyJson()
                .extractingPath("$.id")
                .isEqualTo(id.value().toString());
        ArgumentCaptor<ReviseNotebookCommand> command = ArgumentCaptor.forClass(ReviseNotebookCommand.class);
        verify(reviseNotebook).revise(command.capture());
        assertThat(command.getValue().requester()).isEqualTo(USER);
        assertThat(command.getValue().notebookId()).isEqualTo(id);
        assertThat(command.getValue().expectedVersion()).isEqualTo(7);
        assertThat(command.getValue().topics().getFirst().concepts().getFirst().text())
                .isEqualTo("Filas.");
    }

    static List<String> invalidRevisions() {
        String topic = "{\"id\": \"1b4e28ba-2fa1-11d2-883f-0016d3cca427\", \"title\": \"Tema\", \"concepts\": []}";
        return List.of(
                "{\"version\": -1, \"topics\": []}",
                "{\"topics\": []}",
                "{\"version\": 0}",
                "{\"version\": 0, \"topics\": [" + String.join(",", Collections.nCopies(501, topic)) + "]}",
                "{\"version\": 0, \"topics\": [{\"title\": \"Sin id\", \"concepts\": []}]}",
                "{\"version\": 0, \"topics\": [{\"id\": \"1b4e28ba-2fa1-11d2-883f-0016d3cca427\", \"title\": \" \", \"concepts\": []}]}",
                "{\"version\": 0, \"topics\": [{\"id\": \"1b4e28ba-2fa1-11d2-883f-0016d3cca427\", \"title\": \"Tema\", "
                        + "\"concepts\": [{\"id\": \"9c2f8a1e-2fa1-11d2-883f-0016d3cca427\", \"title\": \"Tablas\"}]}]}");
    }

    @ParameterizedTest
    @MethodSource("invalidRevisions")
    void reviseAnswers400WhenTheFormatIsInvalid(String body) {
        MvcTestResult result = revise(NotebookId.newId(), body);

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("/errors/validation");
        verify(reviseNotebook, never()).revise(any());
    }

    @Test
    void reviseAnswers409WhenTheNotebookChangedElsewhere() {
        when(reviseNotebook.revise(any())).thenThrow(new NotebookChangedException());

        MvcTestResult result = revise(NotebookId.newId(), "{\"version\": 3, \"topics\": []}");

        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("/errors/conflict");
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("notebook-changed");
    }
}
