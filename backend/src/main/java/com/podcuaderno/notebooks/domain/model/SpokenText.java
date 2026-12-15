package com.podcuaderno.notebooks.domain.model;

import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * How a concept should sound when it differs from its text, for example "ese cu ele" for "SQL" (HU-12, RF-11). A
 * missing or blank text is {@link #NONE}: the concept is listened to as written.
 */
public record SpokenText(String value) {

    public static final SpokenText NONE = new SpokenText("");

    public SpokenText {
        value = Objects.requireNonNull(value, "value must not be null").strip();
    }

    /** {@link #NONE} for {@code null} or blank text. */
    public static SpokenText of(@Nullable String value) {
        return value == null ? NONE : new SpokenText(value);
    }

    public boolean isPresent() {
        return !value.isEmpty();
    }

    /** This text if present; otherwise the given one. */
    public String orElse(String text) {
        return isPresent() ? value : text;
    }

    /** {@code null} for {@link #NONE}, as the database and the API store it. */
    public @Nullable String valueOrNull() {
        return isPresent() ? value : null;
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return isPresent() ? "SpokenText[***]" : "SpokenText[NONE]";
    }
}
