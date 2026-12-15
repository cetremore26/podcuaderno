package com.podcuaderno.importing.application.port.in;

import java.util.Objects;

/** Pasted notes. */
public record ImportTextCommand(String text) {

    public ImportTextCommand {
        Objects.requireNonNull(text, "text must not be null");
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ImportTextCommand[***]";
    }
}
