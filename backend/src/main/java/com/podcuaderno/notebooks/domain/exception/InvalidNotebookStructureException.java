package com.podcuaderno.notebooks.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/**
 * Mapped to 422 with {@code code=invalid-structure}: a topic or concept id is repeated, or a new id already belongs to
 * another notebook (ADR-0015).
 */
public class InvalidNotebookStructureException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "invalid-structure";

    public InvalidNotebookStructureException() {
        super(ERROR_CODE, "Every topic and concept needs its own id.");
    }
}
