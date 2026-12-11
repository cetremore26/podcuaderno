package com.podcuaderno.notebooks.domain.model;

import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;

/** A topic of a notebook being created, with its concepts in order; it may have none. */
public record NewTopic(Title title, List<NewConcept> concepts) {

    public NewTopic {
        Objects.requireNonNull(title, "title must not be null");
        concepts = List.copyOf(Objects.requireNonNull(concepts, "concepts must not be null"));
    }

    /** New ids, and the index of each concept as its position. */
    Topic toTopic(int position) {
        List<Concept> ordered = IntStream.range(0, concepts.size())
                .mapToObj(index -> concepts.get(index).toConcept(index))
                .toList();
        return new Topic(TopicId.newId(), position, title, ordered);
    }
}
