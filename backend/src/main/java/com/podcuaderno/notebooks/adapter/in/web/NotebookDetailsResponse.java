package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.domain.model.Concept;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.Topic;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** A notebook with its topics and concepts in order, and the version the editor sends back (ADR-0015). */
record NotebookDetailsResponse(
        UUID id, String title, Instant updatedAt, long version, int characterCount, List<TopicResponse> topics) {

    static NotebookDetailsResponse from(Notebook notebook) {
        return new NotebookDetailsResponse(
                notebook.id().value(),
                notebook.title().value(),
                notebook.updatedAt(),
                notebook.version(),
                notebook.characterCount(),
                notebook.topics().stream().map(TopicResponse::from).toList());
    }

    record TopicResponse(UUID id, String title, List<ConceptResponse> concepts) {

        static TopicResponse from(Topic topic) {
            return new TopicResponse(
                    topic.id().value(),
                    topic.title().value(),
                    topic.concepts().stream().map(ConceptResponse::from).toList());
        }
    }

    record ConceptResponse(UUID id, String title, String text) {

        static ConceptResponse from(Concept concept) {
            return new ConceptResponse(concept.id().value(), concept.title().value(), concept.text());
        }
    }
}
