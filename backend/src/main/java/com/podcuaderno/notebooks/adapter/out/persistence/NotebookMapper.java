package com.podcuaderno.notebooks.adapter.out.persistence;

import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.domain.model.Concept;
import com.podcuaderno.notebooks.domain.model.ConceptId;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.notebooks.domain.model.SpokenText;
import com.podcuaderno.notebooks.domain.model.Title;
import com.podcuaderno.notebooks.domain.model.Topic;
import com.podcuaderno.notebooks.domain.model.TopicId;
import com.podcuaderno.shared.domain.UserId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

final class NotebookMapper {

    private NotebookMapper() {}

    static NotebookJpaEntity toNewEntity(Notebook notebook) {
        return new NotebookJpaEntity(
                notebook.id().value(),
                notebook.owner().value(),
                notebook.title().value(),
                notebook.createdAt(),
                notebook.updatedAt(),
                notebook.version());
    }

    /** The aggregate from its three reads: the root, its topics in order and their concepts in order. */
    static Notebook toDomain(NotebookJpaEntity root, List<TopicJpaEntity> topics, List<ConceptJpaEntity> concepts) {
        Map<UUID, List<Concept>> conceptsByTopic = concepts.stream()
                .collect(Collectors.groupingBy(
                        ConceptJpaEntity::getTopicId,
                        Collectors.mapping(NotebookMapper::toDomain, Collectors.toList())));
        return Notebook.restore(
                new NotebookId(root.getId()),
                new UserId(root.getOwnerId()),
                new Title(root.getTitle()),
                topics.stream()
                        .map(topic -> toDomain(topic, conceptsByTopic.getOrDefault(topic.getId(), List.of())))
                        .toList(),
                root.getCreatedAt(),
                root.getUpdatedAt(),
                root.getVersion());
    }

    private static Topic toDomain(TopicJpaEntity entity, List<Concept> concepts) {
        return new Topic(new TopicId(entity.getId()), entity.getPosition(), new Title(entity.getTitle()), concepts);
    }

    private static Concept toDomain(ConceptJpaEntity entity) {
        return new Concept(
                new ConceptId(entity.getId()),
                entity.getPosition(),
                new Title(entity.getTitle()),
                entity.getText(),
                SpokenText.of(entity.getSpokenText()));
    }

    static NotebookSummary toSummary(NotebookSummaryView view) {
        return new NotebookSummary(new NotebookId(view.getId()), view.getTitle(), view.getUpdatedAt());
    }
}
