package com.podcuaderno.importing.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/** Mapped to 422 with {@code code=protected-file}: the document has a password to open it (ADR-0020). */
public class PasswordProtectedDocumentException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "protected-file";

    public PasswordProtectedDocumentException() {
        super(ERROR_CODE, "The document is protected with a password.");
    }
}
