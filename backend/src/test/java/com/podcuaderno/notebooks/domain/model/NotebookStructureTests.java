package com.podcuaderno.notebooks.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.notebooks.domain.exception.NotebookTooLongException;
import com.podcuaderno.notebooks.domain.exception.TooManyConceptsException;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class NotebookStructureTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final UserId OWNER = UserId.newId();

    private static Notebook create(List<NewTopic> topics) {
        return Notebook.create(NotebookId.newId(), OWNER, new Title("Bases de datos"), topics, NOW);
    }

    private static NewTopic topic(String title, NewConcept... concepts) {
        return new NewTopic(new Title(title), List.of(concepts));
    }

    private static NewConcept concept(String title, String text) {
        return new NewConcept(new Title(title), text);
    }

    @Test
    void topicsAndConceptsGetNewIdsAndTheirIndexAsPosition() {
        Notebook notebook = create(List.of(
                topic("Modelo relacional", concept("Tablas", "Filas."), concept("Llaves", "Únicas.")),
                topic("Normalización", concept("1FN", "Atómicos."))));

        assertThat(notebook.topics()).extracting(Topic::position).containsExactly(0, 1);
        assertThat(notebook.topics())
                .extracting(topic -> topic.title().value())
                .containsExactly("Modelo relacional", "Normalización");
        Topic first = notebook.topics().getFirst();
        assertThat(first.concepts()).extracting(Concept::position).containsExactly(0, 1);
        assertThat(first.concepts()).extracting(Concept::text).containsExactly("Filas.", "Únicas.");
        assertThat(notebook.topics()).extracting(Topic::id).doesNotHaveDuplicates();
        assertThat(first.concepts().getFirst().id())
                .isNotEqualTo(first.concepts().get(1).id());
        assertThat(notebook.createdAt()).isEqualTo(NOW);
        assertThat(notebook.updatedAt()).isEqualTo(NOW);
    }

    @Test
    void countsCharactersAndConcepts() {
        Notebook notebook = create(List.of(topic("A", concept("a", "abc"), concept("b", "de")), topic("B")));

        assertThat(notebook.characterCount()).isEqualTo(5);
        assertThat(notebook.conceptCount()).isEqualTo(2);
    }

    @Test
    void emptyTopicsAndConceptsAreAllowed() {
        Notebook notebook = create(List.of(topic("Vacío"), topic("Con concepto vacío", concept("Sin texto", ""))));

        assertThat(notebook.characterCount()).isZero();
        assertThat(notebook.topics().getFirst().concepts()).isEmpty();
    }

    @Test
    void upTo200000CharactersAreAllowed() {
        assertThatCode(() -> create(
                        List.of(topic("A", concept("a", "x".repeat(150_000)), concept("b", "x".repeat(50_000))))))
                .doesNotThrowAnyException();

        assertThatThrownBy(() -> create(List.of(
                        topic("A", concept("a", "x".repeat(150_000))), topic("B", concept("b", "x".repeat(50_001))))))
                .isInstanceOf(NotebookTooLongException.class)
                .hasFieldOrPropertyWithValue("code", "notebook-too-long");
    }

    @Test
    void moreThan500TopicsAreRejected() {
        assertThatCode(() -> create(Collections.nCopies(500, topic("Tema")))).doesNotThrowAnyException();

        assertThatThrownBy(() -> create(Collections.nCopies(501, topic("Tema"))))
                .isInstanceOf(TooManyConceptsException.class)
                .hasFieldOrPropertyWithValue("code", "too-many-concepts");
    }

    @Test
    void moreThan5000ConceptsAreRejected() {
        List<NewConcept> concepts = Collections.nCopies(2_501, concept("c", ""));

        assertThatThrownBy(() ->
                        create(List.of(new NewTopic(new Title("A"), concepts), new NewTopic(new Title("B"), concepts))))
                .isInstanceOf(TooManyConceptsException.class);
    }

    @Test
    void newTopicsAndConceptsRequireTheirParts() {
        assertThatThrownBy(() -> new NewTopic(null, List.of())).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new NewTopic(new Title("A"), null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new NewConcept(null, "")).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new NewConcept(new Title("A"), null)).isInstanceOf(NullPointerException.class);
    }
}
