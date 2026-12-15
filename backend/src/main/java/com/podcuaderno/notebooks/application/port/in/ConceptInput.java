package com.podcuaderno.notebooks.application.port.in;

import java.util.Objects;

/** A concept of a new notebook, as the student confirmed it. */
public record ConceptInput(String title, String text) {

    public ConceptInput {
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(text, "text must not be null");
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ConceptInput[***]";
    }
}
