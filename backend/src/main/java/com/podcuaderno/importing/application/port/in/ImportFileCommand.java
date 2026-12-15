package com.podcuaderno.importing.application.port.in;

import java.util.Arrays;
import java.util.Objects;

/** An uploaded file: its name, only to pick the format and suggest a title, and its bytes. */
public record ImportFileCommand(String fileName, byte[] content) {

    public ImportFileCommand {
        Objects.requireNonNull(fileName, "fileName must not be null");
        Objects.requireNonNull(content, "content must not be null");
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof ImportFileCommand command
                && fileName.equals(command.fileName)
                && Arrays.equals(content, command.content);
    }

    @Override
    public int hashCode() {
        return 31 * fileName.hashCode() + Arrays.hashCode(content);
    }

    /** Never logs the name nor the notes. */
    @Override
    public String toString() {
        return "ImportFileCommand[" + content.length + " bytes]";
    }
}
