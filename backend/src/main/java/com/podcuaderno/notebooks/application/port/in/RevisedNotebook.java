package com.podcuaderno.notebooks.application.port.in;

import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import java.time.Instant;
import java.util.Objects;

/** The state of a notebook after a revision: the editor keeps the version for its next save. */
public record RevisedNotebook(NotebookId id, String title, Instant updatedAt, long version, int characterCount) {

    public RevisedNotebook {
        Objects.requireNonNull(id, "id must not be null");
        Objects.requireNonNull(title, "title must not be null");
        Objects.requireNonNull(updatedAt, "updatedAt must not be null");
    }

    public static RevisedNotebook of(Notebook notebook) {
        return new RevisedNotebook(
                notebook.id(),
                notebook.title().value(),
                notebook.updatedAt(),
                notebook.version(),
                notebook.characterCount());
    }
}
