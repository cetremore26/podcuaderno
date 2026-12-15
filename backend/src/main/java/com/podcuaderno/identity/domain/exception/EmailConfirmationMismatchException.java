package com.podcuaderno.identity.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/** Mapped to 422 with {@code code=email-confirmation-mismatch}: the typed email is not the account's (HU-04). */
public class EmailConfirmationMismatchException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "email-confirmation-mismatch";

    public EmailConfirmationMismatchException() {
        super(ERROR_CODE, "The typed email does not match the account's email.");
    }
}
