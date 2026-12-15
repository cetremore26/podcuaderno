package com.podcuaderno.notebooks.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/** Mapped to 422 with {@code code=notebook-too-long} (RNF-11). */
public class NotebookTooLongException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "notebook-too-long";

    public NotebookTooLongException() {
        super(ERROR_CODE, "A notebook can have at most 200000 characters, both written and to listen to.");
    }
}
