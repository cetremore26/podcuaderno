package com.podcuaderno.notebooks.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.notebooks.domain.exception.InvalidNotebookStructureException;
import com.podcuaderno.notebooks.domain.exception.NotebookChangedException;
import com.podcuaderno.notebooks.domain.exception.NotebookTooLongException;
import com.podcuaderno.notebooks.domain.exception.TooManyConceptsException;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class NotebookRevisionTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final Instant LATER = NOW.plusSeconds(60);

    private final TopicId model = TopicId.newId();
    private final ConceptId tables = ConceptId.newId();
    private final ConceptId keys = ConceptId.newId();

    /** A stored notebook at version 3 with one topic and two concepts. */
    private Notebook stored() {
        return Notebook.restore(
                NotebookId.newId(),
                UserId.newId(),
                new Title("Bases de datos"),
                List.of(new Topic(
                        model,
                        0,
                        new Title("Modelo relacional"),
                        List.of(
                                new Concept(tables, 0, new Title("Tablas"), "Filas y columnas."),
                                new Concept(keys, 1, new Title("Llaves"), "Únicas.")))),
                NOW,
                NOW,
                3);
    }

    private static NotebookRevision revision(long version, TopicDraft... topics) {
        return new NotebookRevision(version, List.of(topics));
    }

    private static TopicDraft topic(TopicId id, String title, ConceptDraft... concepts) {
        return new TopicDraft(id, new Title(title), List.of(concepts));
    }

    private static ConceptDraft concept(ConceptId id, String title, String text) {
        return new ConceptDraft(id, new Title(title), text);
    }

    private TopicDraft storedTopic() {
        return topic(
                model,
                "Modelo relacional",
                concept(tables, "Tablas", "Filas y columnas."),
                concept(keys, "Llaves", "Únicas."));
    }

    @Test
    void revisingWithTheCurrentVersionReplacesTopicsAndIncrementsTheVersion() {
        Notebook notebook = stored();
        TopicId normalization = TopicId.newId();

        boolean changed = notebook.revise(
                revision(
                        3,
                        topic(model, "Modelo", concept(tables, "Tablas", "Filas.")),
                        topic(normalization, "Normalización", concept(keys, "Llaves", "Únicas."))),
                LATER);

        assertThat(changed).isTrue();
        assertThat(notebook.version()).isEqualTo(4);
        assertThat(notebook.updatedAt()).isEqualTo(LATER);
        assertThat(notebook.topics()).extracting(Topic::id).containsExactly(model, normalization);
        assertThat(notebook.topics().getFirst().concepts())
                .singleElement()
                .satisfies(concept -> assertThat(concept.text()).isEqualTo("Filas."));
        assertThat(notebook.topics().get(1).concepts().getFirst().id()).isEqualTo(keys);
    }

    @Test
    void identicalContentIsANoOpEvenWithAStaleVersion() {
        Notebook notebook = stored();

        boolean changed = notebook.revise(revision(1, storedTopic()), LATER);

        assertThat(changed).isFalse();
        assertThat(notebook.version()).isEqualTo(3);
        assertThat(notebook.updatedAt()).isEqualTo(NOW);
    }

    @Test
    void staleVersionWithDifferentContentIsAConflict() {
        Notebook notebook = stored();
        NotebookRevision stale = revision(2, topic(model, "Otro título"));

        assertThatThrownBy(() -> notebook.revise(stale, LATER))
                .isInstanceOf(NotebookChangedException.class)
                .extracting("code")
                .isEqualTo("notebook-changed");
        assertThat(notebook.version()).isEqualTo(3);
        assertThat(notebook.topics().getFirst().title().value()).isEqualTo("Modelo relacional");
    }

    @Test
    void positionsFollowTheOrderOfTheDrafts() {
        Notebook notebook = stored();
        TopicId other = TopicId.newId();

        notebook.revise(
                revision(
                        3,
                        topic(other, "Primero"),
                        topic(model, "Modelo", concept(keys, "Llaves", "Únicas."), concept(tables, "Tablas", "x"))),
                LATER);

        assertThat(notebook.topics()).extracting(Topic::position).containsExactly(0, 1);
        assertThat(notebook.topics().get(1).concepts()).extracting(Concept::id).containsExactly(keys, tables);
        assertThat(notebook.topics().get(1).concepts())
                .extracting(Concept::position)
                .containsExactly(0, 1);
    }

    @Test
    void duplicateIdsAreAnInvalidStructure() {
        Notebook notebook = stored();
        TopicId other = TopicId.newId();
        NotebookRevision repeatedConcept = revision(
                3, topic(model, "A", concept(tables, "Tablas", "")), topic(other, "B", concept(tables, "Copia", "")));
        NotebookRevision repeatedTopic = revision(3, topic(model, "A"), topic(model, "B"));
        NotebookRevision topicAsConcept =
                revision(3, topic(model, "A", concept(new ConceptId(model.value()), "Mismo id", "")));

        for (NotebookRevision invalid : List.of(repeatedConcept, repeatedTopic, topicAsConcept)) {
            assertThatThrownBy(() -> notebook.revise(invalid, LATER))
                    .isInstanceOf(InvalidNotebookStructureException.class)
                    .extracting("code")
                    .isEqualTo("invalid-structure");
        }
        assertThat(notebook.version()).isEqualTo(3);
    }

    @Test
    void moreThan500TopicsOr5000ConceptsAreRejected() {
        Notebook notebook = stored();
        TopicDraft[] topics = IntStream.range(0, 501)
                .mapToObj(index -> topic(TopicId.newId(), "Tema"))
                .toArray(TopicDraft[]::new);
        ConceptDraft[] concepts = IntStream.range(0, 5_001)
                .mapToObj(index -> concept(ConceptId.newId(), "Concepto", ""))
                .toArray(ConceptDraft[]::new);
        NotebookRevision tooManyTopics = revision(3, topics);
        NotebookRevision tooManyConcepts = revision(3, topic(model, "Tema", concepts));

        assertThatThrownBy(() -> notebook.revise(tooManyTopics, LATER)).isInstanceOf(TooManyConceptsException.class);
        assertThatThrownBy(() -> notebook.revise(tooManyConcepts, LATER)).isInstanceOf(TooManyConceptsException.class);
    }

    @Test
    void moreThan200000CharactersIsRejected() {
        Notebook notebook = stored();
        String half = "x".repeat(100_000);
        NotebookRevision atTheLimit =
                revision(3, topic(model, "Tema", concept(tables, "A", half), concept(keys, "B", half)));
        NotebookRevision overTheLimit =
                revision(4, topic(model, "Tema", concept(tables, "A", half), concept(keys, "B", half + "x")));

        assertThat(notebook.revise(atTheLimit, LATER)).isTrue();
        assertThatThrownBy(() -> notebook.revise(overTheLimit, LATER)).isInstanceOf(NotebookTooLongException.class);
        assertThat(notebook.characterCount()).isEqualTo(200_000);
    }

    @Test
    void emptyNotebookIsAllowed() {
        Notebook notebook = stored();

        assertThat(notebook.revise(revision(3), LATER)).isTrue();

        assertThat(notebook.topics()).isEmpty();
        assertThat(notebook.version()).isEqualTo(4);
    }

    @Test
    void updatedAtChangesOnlyWhenContentChanges() {
        Notebook notebook = stored();

        notebook.revise(revision(3, storedTopic()), LATER);
        assertThat(notebook.updatedAt()).isEqualTo(NOW);

        notebook.revise(revision(3, topic(model, "Modelo relacional")), LATER);
        assertThat(notebook.updatedAt()).isEqualTo(LATER);
    }

    @Test
    void newIdsAreTheOnesThatAreNotTopicsOrConceptsOfThisNotebook() {
        Notebook notebook = stored();
        TopicId newTopic = TopicId.newId();
        ConceptId newConcept = ConceptId.newId();
        ConceptId topicIdAsConcept = new ConceptId(model.value());

        assertThat(notebook.newIds(revision(3, storedTopic()))).isEmpty();
        assertThat(notebook.newIds(revision(
                        3,
                        topic(newTopic, "Nuevo", concept(tables, "Tablas", ""), concept(newConcept, "Nuevo", "")),
                        topic(TopicId.newId(), "Otro", concept(topicIdAsConcept, "Mismo id", "")))))
                .contains(newTopic.value(), newConcept.value(), model.value())
                .doesNotContain(tables.value());
    }

    @Test
    void draftsRequireTheirPartsAndNeverPrintTheNotes() {
        Title title = new Title("Tema");
        ConceptDraft draft = concept(tables, "Tablas", "secreto");

        assertThat(draft.toString()).doesNotContain("secreto", "Tablas");
        assertThat(topic(model, "Modelo", draft).toString()).doesNotContain("secreto", "Modelo");
        assertThat(revision(3, storedTopic()).toString()).doesNotContain("Tablas");
        assertThatThrownBy(() -> new ConceptDraft(null, title, "")).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new ConceptDraft(tables, null, "")).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new ConceptDraft(tables, title, null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new TopicDraft(null, title, List.of())).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new TopicDraft(model, null, List.of())).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new TopicDraft(model, title, null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new NotebookRevision(0, null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> stored().revise(null, LATER)).isInstanceOf(NullPointerException.class);
    }

    @Test
    void moreThan200000CharactersToListenToIsRejectedEvenIfTheTextFits() {
        Notebook notebook = stored();
        String half = "x".repeat(100_000);
        NotebookRevision tooLongToListen = revision(
                3,
                topic(
                        model,
                        "Tema",
                        new ConceptDraft(tables, new Title("A"), "corto", SpokenText.of(half)),
                        new ConceptDraft(keys, new Title("B"), "corto", SpokenText.of(half + "x"))));

        assertThatThrownBy(() -> notebook.revise(tooLongToListen, LATER)).isInstanceOf(NotebookTooLongException.class);
    }

    @Test
    void aShortSpokenTextLetsALongTextBeListenedToWithinTheLimit() {
        Notebook notebook = stored();
        String text = "x".repeat(200_000);

        assertThat(notebook.revise(
                        revision(
                                3,
                                topic(
                                        model,
                                        "Tema",
                                        new ConceptDraft(tables, new Title("A"), text, SpokenText.of("corto")))),
                        LATER))
                .isTrue();
        assertThat(notebook.characterCount()).isEqualTo(5);
        assertThat(notebook.textCharacterCount()).isEqualTo(200_000);
    }

    @Test
    void changingOnlyTheSpokenTextIsAChange() {
        Notebook notebook = stored();
        TopicDraft withSpokenText = topic(
                model,
                "Modelo relacional",
                concept(tables, "Tablas", "Filas y columnas."),
                new ConceptDraft(keys, new Title("Llaves"), "Únicas.", SpokenText.of("Son únicas.")));

        assertThat(notebook.revise(revision(3, withSpokenText), LATER)).isTrue();

        assertThat(notebook.version()).isEqualTo(4);
        assertThat(notebook.topics().getFirst().concepts().get(1).textToListen())
                .isEqualTo("Son únicas.");
        assertThat(notebook.characterCount()).isEqualTo(17 + 11);
        assertThat(notebook.revise(revision(4, storedTopic()), LATER)).isTrue();
        assertThat(notebook.version()).isEqualTo(5);
    }
}
