package com.podcuaderno.notebooks.domain.model;

import java.util.Objects;

/** A concept of a topic: its text, and optionally how it should sound (HU-12). */
public record Concept(ConceptId id, int position, Title title, String text, SpokenText spokenText) {

    public Concept {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(text, "text must not be null");
        Objects.requireNonNull(spokenText, "spokenText must not be null");
        if (position < 0) {
            throw new IllegalArgumentException("position must not be negative");
        }
    }

    /** A concept without a text to listen to. */
    public Concept(ConceptId id, int position, Title title, String text) {
        this(id, position, title, text, SpokenText.NONE);
    }

    /** What the audio reads: the text to listen to if there is one; otherwise the text (HU-12). */
    public String textToListen() {
        return spokenText.orElse(text);
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "Concept[" + id + ", position=" + position + "]";
    }
}
