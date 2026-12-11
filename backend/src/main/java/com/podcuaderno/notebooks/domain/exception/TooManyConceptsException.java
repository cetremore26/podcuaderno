package com.podcuaderno.notebooks.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/** Mapped to 422 with {@code code=too-many-concepts}, the same code as importing so the web app shows one message. */
public class TooManyConceptsException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "too-many-concepts";

    public TooManyConceptsException() {
        super(ERROR_CODE, "A notebook can have at most 500 topics and 5000 concepts.");
    }
}
