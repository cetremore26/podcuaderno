package com.podcuaderno.notebooks.adapter.out.persistence;

import com.podcuaderno.notebooks.domain.model.Concept;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.Topic;
import jakarta.persistence.EntityManager;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Writes the topics and concepts of a notebook by comparing ids with the stored rows (ADR-0015): new rows are
 * inserted, changed rows are updated by dirty checking and missing rows are deleted in bulk. The steps are flushed in
 * this order because the entities have no associations, so Hibernate cannot order them by their foreign keys: the root,
 * topics, then concepts (which may move to a new topic), then deletions (a deleted topic may have lost its concepts).
 */
@Component
class NotebookContentsSync {

    private final EntityManager entityManager;
    private final TopicJpaRepository topicRows;
    private final ConceptJpaRepository conceptRows;

    NotebookContentsSync(EntityManager entityManager, TopicJpaRepository topicRows, ConceptJpaRepository conceptRows) {
        this.entityManager = entityManager;
        this.topicRows = topicRows;
        this.conceptRows = conceptRows;
    }

    /** Topic rows of a stored notebook, in order. */
    List<TopicJpaEntity> topicsOf(UUID notebookId) {
        return topicRows.findByNotebookIdOrderByPosition(notebookId);
    }

    /** Concept rows of a stored notebook, ordered within each topic. */
    List<ConceptJpaEntity> conceptsOf(UUID notebookId) {
        return conceptRows.findAllOfNotebook(notebookId);
    }

    /** Whether any of these ids is a stored topic or concept, of any notebook. */
    boolean containsAny(Set<UUID> ids) {
        return topicRows.existsByIdIn(ids) || conceptRows.existsByIdIn(ids);
    }

    /** Contents of a notebook whose root row was just persisted: everything is new. */
    void insert(Notebook notebook) {
        entityManager.flush(); // the root row first
        write(notebook, Map.of(), Map.of());
    }

    /** Contents of a stored notebook, compared by id with its current rows. */
    void update(Notebook notebook) {
        UUID notebookId = notebook.id().value();
        Map<UUID, TopicJpaEntity> storedTopics = byId(topicsOf(notebookId), TopicJpaEntity::getId);
        Map<UUID, ConceptJpaEntity> storedConcepts = byId(conceptsOf(notebookId), ConceptJpaEntity::getId);
        write(notebook, storedTopics, storedConcepts);
        deleteMissing(notebook, storedTopics, storedConcepts);
    }

    private void write(
            Notebook notebook, Map<UUID, TopicJpaEntity> storedTopics, Map<UUID, ConceptJpaEntity> storedConcepts) {
        UUID notebookId = notebook.id().value();
        for (Topic topic : notebook.topics()) {
            TopicJpaEntity row = storedTopics.get(topic.id().value());
            if (row == null) {
                entityManager.persist(new TopicJpaEntity(
                        topic.id().value(),
                        notebookId,
                        topic.position(),
                        topic.title().value()));
            } else {
                row.reposition(topic.position(), topic.title().value());
            }
        }
        entityManager.flush();
        for (Topic topic : notebook.topics()) {
            for (Concept concept : topic.concepts()) {
                writeConcept(
                        topic.id().value(),
                        concept,
                        storedConcepts.get(concept.id().value()));
            }
        }
        entityManager.flush();
    }

    private void writeConcept(UUID topicId, Concept concept, ConceptJpaEntity row) {
        if (row == null) {
            entityManager.persist(new ConceptJpaEntity(
                    concept.id().value(),
                    topicId,
                    concept.position(),
                    concept.title().value(),
                    concept.text(),
                    concept.spokenText().valueOrNull()));
        } else {
            row.moveTo(topicId, concept.position());
            row.rewrite(
                    concept.title().value(),
                    concept.text(),
                    concept.spokenText().valueOrNull());
        }
    }

    private void deleteMissing(
            Notebook notebook, Map<UUID, TopicJpaEntity> storedTopics, Map<UUID, ConceptJpaEntity> storedConcepts) {
        Set<UUID> keptTopics = new HashSet<>();
        Set<UUID> keptConcepts = new HashSet<>();
        for (Topic topic : notebook.topics()) {
            keptTopics.add(topic.id().value());
            topic.concepts().forEach(concept -> keptConcepts.add(concept.id().value()));
        }
        // Concepts of a deleted topic go with it (ON DELETE CASCADE); only the others are deleted one by one.
        Set<UUID> removedConcepts = storedConcepts.values().stream()
                .filter(row -> !keptConcepts.contains(row.getId()) && keptTopics.contains(row.getTopicId()))
                .map(ConceptJpaEntity::getId)
                .collect(Collectors.toSet());
        Set<UUID> removedTopics = storedTopics.keySet().stream()
                .filter(id -> !keptTopics.contains(id))
                .collect(Collectors.toSet());
        if (!removedConcepts.isEmpty()) {
            conceptRows.deleteConcepts(removedConcepts);
        }
        if (!removedTopics.isEmpty()) {
            topicRows.deleteTopics(removedTopics);
        }
    }

    private static <T> Map<UUID, T> byId(List<T> rows, Function<T, UUID> id) {
        return rows.stream().collect(Collectors.toMap(id, Function.identity()));
    }
}
