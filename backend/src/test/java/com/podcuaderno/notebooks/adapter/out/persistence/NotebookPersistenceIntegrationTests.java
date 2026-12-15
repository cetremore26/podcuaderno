package com.podcuaderno.notebooks.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.IntegrationTest;
import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import com.podcuaderno.notebooks.domain.model.Concept;
import com.podcuaderno.notebooks.domain.model.NewConcept;
import com.podcuaderno.notebooks.domain.model.NewTopic;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.notebooks.domain.model.SpokenText;
import com.podcuaderno.notebooks.domain.model.Title;
import com.podcuaderno.notebooks.domain.model.Topic;
import com.podcuaderno.notebooks.domain.model.TopicId;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class NotebookPersistenceIntegrationTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    @Autowired
    private NotebookRepository notebooks;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TransactionTemplate transaction;

    // The adapter runs inside the transaction of an application service; tests open one the same way.
    private <T> T inTransaction(Supplier<T> work) {
        return transaction.execute(status -> work.get());
    }

    private void run(Runnable work) {
        transaction.executeWithoutResult(status -> work.run());
    }

    private Notebook saved(UserId owner, String title, Instant at) {
        Notebook notebook = Notebook.create(NotebookId.newId(), owner, new Title(title), at);
        run(() -> notebooks.save(notebook));
        return notebook;
    }

    private UUID insertTopicWithTwoConcepts(NotebookId notebookId) {
        UUID topicId = UUID.randomUUID();
        jdbc.update(
                "insert into topics (id, notebook_id, position, title) values (?, ?, 0, 'Tema 1')",
                topicId,
                notebookId.value());
        jdbc.update(
                "insert into concepts (id, topic_id, position, title, text) values (?, ?, 1, 'Derivadas', 'Texto B')",
                UUID.randomUUID(),
                topicId);
        jdbc.update(
                "insert into concepts (id, topic_id, position, title, text) values (?, ?, 0, 'Límites', 'Texto A')",
                UUID.randomUUID(),
                topicId);
        return topicId;
    }

    private Notebook savedWithTopics(List<NewTopic> topics) {
        Notebook notebook =
                Notebook.create(NotebookId.newId(), UserId.newId(), new Title("Bases de datos"), topics, NOW);
        run(() -> notebooks.save(notebook));
        return notebook;
    }

    private Notebook read(NotebookId id) {
        return inTransaction(() -> notebooks.findById(id).orElseThrow());
    }

    /** The stored notebook with other topics, as the editor would leave it (ADR-0015). */
    private Notebook saveWithTopics(Notebook stored, Topic... topics) {
        Notebook revised = Notebook.restore(
                stored.id(),
                stored.owner(),
                stored.title(),
                List.of(topics),
                stored.createdAt(),
                stored.updatedAt().plusSeconds(60),
                stored.version() + 1);
        run(() -> notebooks.save(revised));
        return read(stored.id());
    }

    private static NewTopic newTopic(String title, String... conceptTitles) {
        return new NewTopic(
                new Title(title),
                Arrays.stream(conceptTitles)
                        .map(concept -> new NewConcept(new Title(concept), "Texto de " + concept))
                        .toList());
    }

    private static Topic topic(int position, Topic source, Concept... concepts) {
        return new Topic(source.id(), position, source.title(), List.of(concepts));
    }

    private static Concept at(int position, Concept source) {
        return new Concept(source.id(), position, source.title(), source.text(), source.spokenText());
    }

    /** "topic: concept=text" lines in the stored order, to compare whole outlines. */
    private static List<String> outline(Notebook notebook) {
        return notebook.topics().stream()
                .flatMap(topic -> topic.concepts().isEmpty()
                        ? Stream.of(topic.title().value() + ":")
                        : topic.concepts().stream()
                                .map(concept -> topic.title().value() + ": "
                                        + concept.title().value() + "=" + concept.text()))
                .toList();
    }

    private int rows(String table) {
        return jdbc.queryForObject("select count(*) from " + table, Integer.class);
    }

    private int conceptRowsOf(NotebookId id) {
        return jdbc.queryForObject(
                "select count(*) from concepts c join topics t on t.id = c.topic_id where t.notebook_id = ?",
                Integer.class,
                id.value());
    }

    @Test
    void savesAndReadsANotebook() {
        UserId owner = UserId.newId();
        Notebook notebook = saved(owner, "Cálculo", NOW);

        Notebook found = inTransaction(() -> notebooks.findById(notebook.id()).orElseThrow());

        assertThat(found.owner()).isEqualTo(owner);
        assertThat(found.title().value()).isEqualTo("Cálculo");
        assertThat(found.createdAt()).isEqualTo(NOW);
        assertThat(found.topics()).isEmpty();
        assertThat(inTransaction(() -> notebooks.findById(NotebookId.newId()))).isEmpty();
    }

    @Test
    void savingAnExistingNotebookRenamesIt() {
        Notebook notebook = saved(UserId.newId(), "Cálculo", NOW);
        notebook.rename(new Title("Cálculo integral"), NOW.plusSeconds(60));

        run(() -> notebooks.save(notebook));

        Notebook found = inTransaction(() -> notebooks.findById(notebook.id()).orElseThrow());
        assertThat(found.title().value()).isEqualTo("Cálculo integral");
        assertThat(found.updatedAt()).isEqualTo(NOW.plusSeconds(60));
        assertThat(found.version()).isEqualTo(1);
    }

    @Test
    void savesANewNotebookWithItsStructureAndReadsItInOrder() {
        Notebook notebook = savedWithTopics(
                List.of(newTopic("Modelo relacional", "Tablas", "Llaves"), newTopic("Normalización", "1FN")));

        Notebook found = read(notebook.id());

        assertThat(outline(found))
                .containsExactly(
                        "Modelo relacional: Tablas=Texto de Tablas",
                        "Modelo relacional: Llaves=Texto de Llaves",
                        "Normalización: 1FN=Texto de 1FN");
        assertThat(found.topics())
                .extracting(Topic::id)
                .isEqualTo(notebook.topics().stream().map(Topic::id).toList());
        assertThat(found.version()).isZero();
    }

    @Test
    void reorderingTopicsAndConceptsKeepsTheirRows() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1", "a2"), newTopic("B", "b1")));
        Topic a = stored.topics().get(0);
        Topic b = stored.topics().get(1);

        Notebook found = saveWithTopics(
                stored,
                topic(0, b, at(0, b.concepts().get(0))),
                topic(1, a, at(0, a.concepts().get(1)), at(1, a.concepts().get(0))));

        assertThat(outline(found)).containsExactly("B: b1=Texto de b1", "A: a2=Texto de a2", "A: a1=Texto de a1");
        assertThat(found.topics().get(1).concepts().getFirst().id())
                .isEqualTo(a.concepts().get(1).id());
        assertThat(found.version()).isEqualTo(1);
        assertThat(found.updatedAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void movingAConceptToAnotherTopicKeepsItsIdAndText() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1", "a2"), newTopic("B", "b1")));
        Topic a = stored.topics().get(0);
        Topic b = stored.topics().get(1);
        Concept moved = a.concepts().get(0);

        Notebook found = saveWithTopics(
                stored,
                topic(0, a, at(0, a.concepts().get(1))),
                topic(1, b, at(0, b.concepts().get(0)), at(1, moved)));

        assertThat(outline(found)).containsExactly("A: a2=Texto de a2", "B: b1=Texto de b1", "B: a1=Texto de a1");
        assertThat(found.topics().get(1).concepts().get(1).id()).isEqualTo(moved.id());
        assertThat(conceptRowsOf(stored.id())).isEqualTo(3);
    }

    @Test
    void movingAConceptToANewTopicInsertsTheTopicFirst() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1", "a2")));
        Topic a = stored.topics().get(0);
        Concept moved = a.concepts().get(1);
        Topic created = new Topic(TopicId.newId(), 1, new Title("Nuevo"), List.of(at(0, moved)));

        Notebook found = saveWithTopics(stored, topic(0, a, at(0, a.concepts().get(0))), created);

        assertThat(outline(found)).containsExactly("A: a1=Texto de a1", "Nuevo: a2=Texto de a2");
        assertThat(found.topics().get(1).id()).isEqualTo(created.id());
        assertThat(found.topics().get(1).concepts().getFirst().id()).isEqualTo(moved.id());
    }

    @Test
    void deletingATopicKeepsTheConceptsMovedOutOfIt() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1"), newTopic("B", "b1", "b2")));
        Topic a = stored.topics().get(0);
        Topic b = stored.topics().get(1);

        Notebook found = saveWithTopics(
                stored,
                topic(0, a, at(0, a.concepts().get(0)), at(1, b.concepts().get(1))));

        assertThat(outline(found)).containsExactly("A: a1=Texto de a1", "A: b2=Texto de b2");
        assertThat(conceptRowsOf(stored.id())).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from topics where id = ?", Integer.class, b.id().value()))
                .isZero();
    }

    @Test
    void deletingATopicDeletesItsConcepts() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1"), newTopic("B", "b1", "b2")));
        Topic a = stored.topics().get(0);
        Topic b = stored.topics().get(1);

        Notebook found = saveWithTopics(stored, topic(0, a, at(0, a.concepts().get(0))));

        assertThat(outline(found)).containsExactly("A: a1=Texto de a1");
        assertThat(conceptRowsOf(stored.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                        "select count(*) from concepts where id in (?, ?)",
                        Integer.class,
                        b.concepts().get(0).id().value(),
                        b.concepts().get(1).id().value()))
                .isZero();
    }

    @Test
    void deletingAConceptKeepsTheOthers() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1", "a2", "a3")));
        Topic a = stored.topics().get(0);

        Notebook found = saveWithTopics(
                stored,
                topic(0, a, at(0, a.concepts().get(0)), at(1, a.concepts().get(2))));

        assertThat(outline(found)).containsExactly("A: a1=Texto de a1", "A: a3=Texto de a3");
        assertThat(conceptRowsOf(stored.id())).isEqualTo(2);
    }

    @Test
    void renamingTopicsAndRewritingConceptsUpdatesTheirRows() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1")));
        Topic a = stored.topics().get(0);
        Concept a1 = a.concepts().get(0);

        Notebook found = saveWithTopics(
                stored,
                new Topic(
                        a.id(),
                        0,
                        new Title("Tema renombrado"),
                        List.of(new Concept(a1.id(), 0, new Title("Concepto renombrado"), "Texto nuevo."))),
                new Topic(TopicId.newId(), 1, new Title("Vacío"), List.of()));

        assertThat(outline(found)).containsExactly("Tema renombrado: Concepto renombrado=Texto nuevo.", "Vacío:");
        assertThat(found.topics().getFirst().concepts().getFirst().id()).isEqualTo(a1.id());
    }

    @Test
    void theTextToListenIsStoredReadAndRemoved() {
        Notebook stored = savedWithTopics(List.of(newTopic("A", "a1", "a2")));
        Topic a = stored.topics().get(0);
        Concept a1 = a.concepts().get(0);
        Concept a2 = a.concepts().get(1);
        String spokenTextOf = "select spoken_text from concepts where id = ?";

        Notebook withSpokenText = saveWithTopics(
                stored,
                topic(0, a, new Concept(a1.id(), 0, a1.title(), a1.text(), SpokenText.of("Suena así.")), at(1, a2)));

        assertThat(withSpokenText.topics().getFirst().concepts())
                .extracting(Concept::spokenText)
                .containsExactly(SpokenText.of("Suena así."), SpokenText.NONE);
        assertThat(jdbc.queryForObject(spokenTextOf, String.class, a1.id().value()))
                .isEqualTo("Suena así.");
        assertThat(jdbc.queryForObject(spokenTextOf, String.class, a2.id().value()))
                .isNull();

        Notebook without = saveWithTopics(withSpokenText, topic(0, a, at(0, a1), at(1, a2)));

        assertThat(without.topics().getFirst().concepts().getFirst().spokenText())
                .isEqualTo(SpokenText.NONE);
        assertThat(jdbc.queryForObject(spokenTextOf, String.class, a1.id().value()))
                .isNull();
    }

    @Test
    void aNotebookWith5000ConceptsIsSavedReadAndSavedAgainUnchanged() {
        String[] concepts = Collections.nCopies(10, "Concepto").toArray(String[]::new);
        Notebook stored = savedWithTopics(Collections.nCopies(500, newTopic("Tema", concepts)));
        int topicsBefore = rows("topics");

        Notebook found = read(stored.id());
        run(() -> notebooks.save(found));

        assertThat(found.conceptCount()).isEqualTo(5_000);
        assertThat(conceptRowsOf(stored.id())).isEqualTo(5_000);
        assertThat(rows("topics")).isEqualTo(topicsBefore);
        assertThat(outline(read(stored.id()))).isEqualTo(outline(found));
    }

    @Test
    void findingForUpdateLocksTheNotebookUntilTheTransactionEnds() {
        Notebook notebook = saved(UserId.newId(), "Cálculo", NOW);
        UUID id = notebook.id().value();
        String lockWithoutWaiting = "select id from notebooks where id = ? for update nowait";

        run(() -> {
            assertThat(notebooks.findByIdForUpdate(notebook.id())).isPresent();
            // Another connection cannot take the row while this transaction holds it.
            CompletableFuture<List<UUID>> other =
                    CompletableFuture.supplyAsync(() -> jdbc.queryForList(lockWithoutWaiting, UUID.class, id));
            assertThatThrownBy(other::join).hasCauseInstanceOf(DataAccessException.class);
        });

        assertThat(jdbc.queryForList(lockWithoutWaiting, UUID.class, id)).containsExactly(id);
        assertThat(inTransaction(() -> notebooks.findByIdForUpdate(NotebookId.newId())))
                .isEmpty();
    }

    @Test
    void summariesAreTheOwnersOnlyAndMostRecentFirst() {
        UserId owner = UserId.newId();
        saved(owner, "Antiguo", NOW);
        saved(owner, "Reciente", NOW.plusSeconds(120));
        saved(owner, "Medio", NOW.plusSeconds(60));
        saved(UserId.newId(), "Ajeno", NOW.plusSeconds(500));

        assertThat(inTransaction(() -> notebooks.findSummariesByOwner(owner)))
                .extracting(NotebookSummary::title)
                .containsExactly("Reciente", "Medio", "Antiguo");
    }

    @Test
    void readsTopicsAndConceptsInOrder() {
        Notebook notebook = saved(UserId.newId(), "Cálculo", NOW);
        insertTopicWithTwoConcepts(notebook.id());

        Notebook found = inTransaction(() -> notebooks.findById(notebook.id()).orElseThrow());

        assertThat(found.topics()).singleElement().satisfies(topic -> {
            assertThat(topic.title().value()).isEqualTo("Tema 1");
            assertThat(topic.concepts())
                    .extracting(concept -> concept.title().value())
                    .containsExactly("Límites", "Derivadas");
            assertThat(topic.concepts().getFirst().text()).isEqualTo("Texto A");
        });
    }

    @Test
    void deletingANotebookCascadesToItsTopicsAndConcepts() {
        Notebook notebook = saved(UserId.newId(), "Cálculo", NOW);
        UUID topicId = insertTopicWithTwoConcepts(notebook.id());

        run(() -> notebooks.delete(notebook.id()));

        assertThat(inTransaction(() -> notebooks.findById(notebook.id()))).isEmpty();
        assertThat(jdbc.queryForObject(
                        "select count(*) from topics where notebook_id = ?",
                        Integer.class,
                        notebook.id().value()))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from concepts where topic_id = ?", Integer.class, topicId))
                .isZero();
    }
}
