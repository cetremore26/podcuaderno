package com.podcuaderno.notebooks.domain.model;

import java.util.Objects;

/** A concept as the editor sends it: its id, possibly new, and its contents; the position is its index. */
public record ConceptDraft(ConceptId id, Title title, String text, SpokenText spokenText) {

    public ConceptDraft {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(text, "text must not be null");
        Objects.requireNonNull(spokenText, "spokenText must not be null");
    }

    /** A concept without a text to listen to. */
    public ConceptDraft(ConceptId id, Title title, String text) {
        this(id, title, text, SpokenText.NONE);
    }

    Concept toConcept(int position) {
        return new Concept(id, position, title, text, spokenText);
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ConceptDraft[" + id + "]";
    }
}
