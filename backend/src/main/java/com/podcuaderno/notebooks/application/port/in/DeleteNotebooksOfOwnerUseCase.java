package com.podcuaderno.notebooks.application.port.in;

/** Erases the notebooks of a deleted account, with their topics and concepts (HU-04, ADR-0017). */
public interface DeleteNotebooksOfOwnerUseCase {

    /** Idempotent: an owner without notebooks changes nothing. */
    void deleteAll(DeleteNotebooksOfOwnerCommand command);
}
