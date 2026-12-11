package com.podcuaderno.notebooks.application.port.in;

import java.util.List;
import java.util.Objects;

/** A topic of a new notebook, as the student confirmed it. */
public record TopicInput(String title, List<ConceptInput> concepts) {

    public TopicInput {
        Objects.requireNonNull(title, "title must not be null");
        concepts = List.copyOf(Objects.requireNonNull(concepts, "concepts must not be null"));
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "TopicInput[" + concepts.size() + " concepts]";
    }
}
