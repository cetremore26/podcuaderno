package com.podcuaderno.notebooks.domain.model;

import java.util.Objects;

/** A concept of a notebook being created; its text may be empty and is completed in the editor (HU-11). */
public record NewConcept(Title title, String text) {

    public NewConcept {
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(text, "text must not be null");
    }

    Concept toConcept(int position) {
        return new Concept(ConceptId.newId(), position, title, text);
    }
}
