package com.podcuaderno.notebooks.domain.exception;

import com.podcuaderno.shared.domain.exception.ConflictException;

/**
 * Mapped to 409 with {@code code=notebook-changed}: the notebook was saved elsewhere (another tab or device) after the
 * version the editor started from, and the contents differ (ADR-0015).
 */
public class NotebookChangedException extends ConflictException {

    public static final String ERROR_CODE = "notebook-changed";

    public NotebookChangedException() {
        super(ERROR_CODE, "The notebook changed since the version you edited.");
    }
}
