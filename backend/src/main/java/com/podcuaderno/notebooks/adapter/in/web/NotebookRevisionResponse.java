package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.RevisedNotebook;
import java.time.Instant;
import java.util.UUID;

/** The saved state: the editor sends {@code version} with its next save (ADR-0015). */
record NotebookRevisionResponse(UUID id, String title, Instant updatedAt, long version, int characterCount) {

    static NotebookRevisionResponse from(RevisedNotebook revised) {
        return new NotebookRevisionResponse(
                revised.id().value(),
                revised.title(),
                revised.updatedAt(),
                revised.version(),
                revised.characterCount());
    }
}
