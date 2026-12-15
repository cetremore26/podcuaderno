package com.podcuaderno.notebooks.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.notebooks.application.port.in.ConceptDraftInput;
import com.podcuaderno.notebooks.application.port.in.ConceptInput;
import com.podcuaderno.notebooks.application.port.in.CreateNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebooksOfOwnerCommand;
import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.application.port.in.RenameNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.ReviseNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.RevisedNotebook;
import com.podcuaderno.notebooks.application.port.in.TopicDraftInput;
import com.podcuaderno.notebooks.application.port.in.TopicInput;
import com.podcuaderno.notebooks.domain.event.NotebookCreated;
import com.podcuaderno.notebooks.domain.exception.InvalidNotebookStructureException;
import com.podcuaderno.notebooks.domain.exception.InvalidTitleException;
import com.podcuaderno.notebooks.domain.exception.NotebookNotFoundException;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.application.port.out.DomainEventPublisher;
import com.podcuaderno.shared.domain.DomainEvent;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class NotebookServicesTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final UserId OWNER = UserId.newId();
    private static final UserId INTRUDER = UserId.newId();

    private final InMemoryNotebooks notebooks = new InMemoryNotebooks();
    private final List<DomainEvent> events = new ArrayList<>();
    private final DomainEventPublisher publisher = events::add;

    private CreateNotebookService createAt(Instant instant) {
        return new CreateNotebookService(notebooks, publisher, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private RenameNotebookService renameAt(Instant instant) {
        return new RenameNotebookService(notebooks, Clock.fixed(instant, ZoneOffset.UTC));
    }

    @Test
    void createStoresAnEmptyNotebookAndPublishesTheEventWithTheOwner() {
        NotebookSummary created = createAt(NOW).create(new CreateNotebookCommand(OWNER, "  Cálculo "));

        assertThat(created.title()).isEqualTo("Cálculo");
        assertThat(created.updatedAt()).isEqualTo(NOW);
        assertThat(notebooks.findById(created.id()).orElseThrow().topics()).isEmpty();
        assertThat(events).containsExactly(new NotebookCreated(created.id().value(), OWNER, 0, NOW));
    }

    @Test
    void createRejectsAnInvalidTitle() {
        assertThatThrownBy(() -> createAt(NOW).create(new CreateNotebookCommand(OWNER, " ")))
                .isInstanceOf(InvalidTitleException.class);
        assertThat(notebooks.count()).isZero();
        assertThat(events).isEmpty();
    }

    @Test
    void listReturnsOnlyTheOwnersNotebooksMostRecentFirst() {
        createAt(NOW).create(new CreateNotebookCommand(OWNER, "Antiguo"));
        createAt(NOW.plusSeconds(60)).create(new CreateNotebookCommand(OWNER, "Reciente"));
        createAt(NOW.plusSeconds(120)).create(new CreateNotebookCommand(INTRUDER, "Ajeno"));

        assertThat(new ListNotebooksService(notebooks).list(OWNER))
                .extracting(NotebookSummary::title)
                .containsExactly("Reciente", "Antiguo");
    }

    @Test
    void renameUpdatesTheTitleAndTheModificationDate() {
        NotebookId id = createAt(NOW)
                .create(new CreateNotebookCommand(OWNER, "Cálculo"))
                .id();

        NotebookSummary renamed =
                renameAt(NOW.plusSeconds(60)).rename(new RenameNotebookCommand(OWNER, id, "Cálculo integral"));

        assertThat(renamed.title()).isEqualTo("Cálculo integral");
        assertThat(renamed.updatedAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void renamingAnotherUsersNotebookLooksLikeAMissingOne() {
        NotebookId id = createAt(NOW)
                .create(new CreateNotebookCommand(OWNER, "Cálculo"))
                .id();

        assertThatThrownBy(() -> renameAt(NOW).rename(new RenameNotebookCommand(INTRUDER, id, "Ajeno")))
                .isInstanceOf(NotebookNotFoundException.class);
        assertThatThrownBy(() -> renameAt(NOW).rename(new RenameNotebookCommand(OWNER, NotebookId.newId(), "X")))
                .isInstanceOf(NotebookNotFoundException.class);
        assertThat(notebooks.findById(id).orElseThrow().title().value()).isEqualTo("Cálculo");
    }

    @Test
    void deleteRemovesOnlyTheOwnersNotebook() {
        NotebookId id = createAt(NOW)
                .create(new CreateNotebookCommand(OWNER, "Cálculo"))
                .id();
        DeleteNotebookService delete = new DeleteNotebookService(notebooks);

        assertThatThrownBy(() -> delete.delete(new DeleteNotebookCommand(INTRUDER, id)))
                .isInstanceOf(NotebookNotFoundException.class);
        assertThat(notebooks.count()).isOne();

        delete.delete(new DeleteNotebookCommand(OWNER, id));
        assertThat(notebooks.count()).isZero();
    }

    @Test
    void createStoresTheConfirmedStructureAndPublishesItsCharacters() {
        CreateNotebookCommand command = new CreateNotebookCommand(
                OWNER,
                "Bases de datos",
                List.of(
                        new TopicInput("Modelo relacional", List.of(new ConceptInput("Tablas", "Filas y columnas."))),
                        new TopicInput("Vacío", List.of())));

        NotebookSummary created = createAt(NOW).create(command);

        assertThat(notebooks.findById(created.id()).orElseThrow().topics())
                .extracting(topic -> topic.title().value())
                .containsExactly("Modelo relacional", "Vacío");
        assertThat(events).containsExactly(new NotebookCreated(created.id().value(), OWNER, 17, NOW));
    }

    @Test
    void createRejectsAnInvalidConceptTitle() {
        CreateNotebookCommand command = new CreateNotebookCommand(
                OWNER, "Bases", List.of(new TopicInput("Tema", List.of(new ConceptInput(" ", "Texto")))));

        assertThatThrownBy(() -> createAt(NOW).create(command)).isInstanceOf(InvalidTitleException.class);
        assertThat(notebooks.count()).isZero();
        assertThat(events).isEmpty();
    }

    @Test
    void createCommandsNeverPrintTheNotes() {
        TopicInput topic = new TopicInput("Tema secreto", List.of(new ConceptInput("Concepto", "apuntes privados")));

        assertThat(new CreateNotebookCommand(OWNER, "Título", List.of(topic)).toString())
                .doesNotContain("Título", "secreto", "apuntes")
                .contains("1 topics");
        assertThat(topic.toString()).doesNotContain("secreto").contains("1 concepts");
        assertThat(topic.concepts().getFirst().toString()).doesNotContain("apuntes");
    }

    @Test
    void getShowsTheOwnersNotebookWithItsStructure() {
        NotebookSummary created = createAt(NOW)
                .create(new CreateNotebookCommand(
                        OWNER,
                        "Bases",
                        List.of(new TopicInput("Tema", List.of(new ConceptInput("Concepto", "Texto"))))));

        Notebook notebook = new GetNotebookService(notebooks).get(OWNER, created.id());

        assertThat(notebook.title().value()).isEqualTo("Bases");
        assertThat(notebook.topics().getFirst().concepts().getFirst().text()).isEqualTo("Texto");
    }

    @Test
    void getReportsAnotherUsersNotebookAsMissing() {
        NotebookSummary created = createAt(NOW).create(new CreateNotebookCommand(OWNER, "Privado"));
        GetNotebookService service = new GetNotebookService(notebooks);

        assertThatThrownBy(() -> service.get(INTRUDER, created.id())).isInstanceOf(NotebookNotFoundException.class);
        assertThatThrownBy(() -> service.get(OWNER, NotebookId.newId())).isInstanceOf(NotebookNotFoundException.class);
    }

    private ReviseNotebookService reviseAt(Instant instant) {
        return new ReviseNotebookService(notebooks, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private static ReviseNotebookCommand revision(
            UserId requester, NotebookId id, long version, TopicDraftInput... topics) {
        return new ReviseNotebookCommand(requester, id, version, List.of(topics));
    }

    @Test
    void reviseSavesTheNewContentsAndAnswersTheNewVersion() {
        NotebookId id =
                createAt(NOW).create(new CreateNotebookCommand(OWNER, "Bases")).id();
        TopicDraftInput topic = new TopicDraftInput(
                UUID.randomUUID(), " Modelo ", List.of(new ConceptDraftInput(UUID.randomUUID(), "Tablas", "Filas.")));

        RevisedNotebook revised = reviseAt(NOW.plusSeconds(60)).revise(revision(OWNER, id, 0, topic));

        assertThat(revised.version()).isEqualTo(1);
        assertThat(revised.updatedAt()).isEqualTo(NOW.plusSeconds(60));
        assertThat(revised.characterCount()).isEqualTo(6);
        assertThat(revised.title()).isEqualTo("Bases");
        assertThat(notebooks.findById(id).orElseThrow().topics())
                .singleElement()
                .satisfies(stored -> assertThat(stored.title().value()).isEqualTo("Modelo"));
    }

    @Test
    void reviseWithoutChangesDoesNotSave() {
        NotebookId id =
                createAt(NOW).create(new CreateNotebookCommand(OWNER, "Bases")).id();
        int savesBefore = notebooks.saves();

        RevisedNotebook revised = reviseAt(NOW.plusSeconds(60)).revise(revision(OWNER, id, 0));

        assertThat(notebooks.saves()).isEqualTo(savesBefore);
        assertThat(revised.version()).isZero();
        assertThat(revised.updatedAt()).isEqualTo(NOW);
    }

    @Test
    void revisingAnotherUsersNotebookLooksLikeAMissingOne() {
        NotebookId id =
                createAt(NOW).create(new CreateNotebookCommand(OWNER, "Bases")).id();

        assertThatThrownBy(() -> reviseAt(NOW).revise(revision(INTRUDER, id, 0)))
                .isInstanceOf(NotebookNotFoundException.class);
        assertThatThrownBy(() -> reviseAt(NOW).revise(revision(OWNER, NotebookId.newId(), 0)))
                .isInstanceOf(NotebookNotFoundException.class);
    }

    @Test
    void aNewIdThatBelongsToAnotherNotebookIsAnInvalidStructure() {
        NotebookId other = createAt(NOW)
                .create(new CreateNotebookCommand(INTRUDER, "Ajeno", List.of(new TopicInput("Tema ajeno", List.of()))))
                .id();
        UUID foreignTopic =
                notebooks.findById(other).orElseThrow().topics().getFirst().id().value();
        NotebookId id =
                createAt(NOW).create(new CreateNotebookCommand(OWNER, "Bases")).id();

        assertThatThrownBy(() -> reviseAt(NOW)
                        .revise(revision(OWNER, id, 0, new TopicDraftInput(foreignTopic, "Robado", List.of()))))
                .isInstanceOf(InvalidNotebookStructureException.class);
        assertThat(notebooks.findById(id).orElseThrow().topics()).isEmpty();
    }

    @Test
    void reviseRejectsAnInvalidTitleBeforeChangingAnything() {
        NotebookId id =
                createAt(NOW).create(new CreateNotebookCommand(OWNER, "Bases")).id();

        assertThatThrownBy(() -> reviseAt(NOW)
                        .revise(revision(OWNER, id, 0, new TopicDraftInput(UUID.randomUUID(), " ", List.of()))))
                .isInstanceOf(InvalidTitleException.class);
        assertThat(notebooks.findById(id).orElseThrow().version()).isZero();
    }

    @Test
    void reviseInputsNeverPrintTheNotes() {
        ConceptDraftInput concept = new ConceptDraftInput(UUID.randomUUID(), "Tablas", "secreto");
        TopicDraftInput topic = new TopicDraftInput(UUID.randomUUID(), "Modelo", List.of(concept));

        assertThat(concept.toString()).doesNotContain("secreto", "Tablas");
        assertThat(topic.toString()).doesNotContain("secreto", "Modelo");
        assertThat(revision(OWNER, NotebookId.newId(), 2, topic).toString()).doesNotContain("secreto", "Modelo");
    }

    @Test
    void deletingTheNotebooksOfAnOwnerKeepsEveryoneElses() {
        createAt(NOW).create(new CreateNotebookCommand(OWNER, "Cálculo"));
        createAt(NOW).create(new CreateNotebookCommand(OWNER, "Física"));
        createAt(NOW).create(new CreateNotebookCommand(INTRUDER, "Ajeno"));
        DeleteNotebooksOfOwnerService deleteAll = new DeleteNotebooksOfOwnerService(notebooks);

        deleteAll.deleteAll(new DeleteNotebooksOfOwnerCommand(OWNER));
        deleteAll.deleteAll(new DeleteNotebooksOfOwnerCommand(OWNER));

        assertThat(new ListNotebooksService(notebooks).list(OWNER)).isEmpty();
        assertThat(new ListNotebooksService(notebooks).list(INTRUDER))
                .extracting(NotebookSummary::title)
                .containsExactly("Ajeno");
    }
}
