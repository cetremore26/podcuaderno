package com.podcuaderno.notebooks.domain.model;

import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;

/** A topic as the editor sends it, with its concepts in order; the position is its index. */
public record TopicDraft(TopicId id, Title title, List<ConceptDraft> concepts) {

    public TopicDraft {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        concepts = List.copyOf(Objects.requireNonNull(concepts, "concepts must not be null"));
    }

    Topic toTopic(int position) {
        List<Concept> ordered = IntStream.range(0, concepts.size())
                .mapToObj(index -> concepts.get(index).toConcept(index))
                .toList();
        return new Topic(id, position, title, ordered);
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "TopicDraft[" + id + ", " + concepts.size() + " concepts]";
    }
}
