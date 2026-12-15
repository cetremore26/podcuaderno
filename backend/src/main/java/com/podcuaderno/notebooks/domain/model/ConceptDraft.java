package com.podcuaderno.notebooks.domain.model;

import java.util.Objects;

/** A concept as the editor sends it: its id, possibly new, and its contents; the position is its index. */
public record ConceptDraft(ConceptId id, Title title, String text) {

    public ConceptDraft {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(text, "text must not be null");
    }

    Concept toConcept(int position) {
        return new Concept(id, position, title, text);
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ConceptDraft[" + id + "]";
    }
}
