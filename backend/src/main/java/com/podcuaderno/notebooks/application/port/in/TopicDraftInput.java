package com.podcuaderno.notebooks.application.port.in;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

/** A topic as the editor sends it, with its concepts in order. */
public record TopicDraftInput(UUID id, String title, List<ConceptDraftInput> concepts) {

    public TopicDraftInput {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        concepts = List.copyOf(Objects.requireNonNull(concepts, "concepts must not be null"));
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "TopicDraftInput[" + concepts.size() + " concepts]";
    }
}
