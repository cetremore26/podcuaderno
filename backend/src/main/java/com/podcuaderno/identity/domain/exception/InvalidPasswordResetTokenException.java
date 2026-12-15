package com.podcuaderno.identity.domain.exception;

import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;

/** Mapped to 422 with {@code code=invalid-password-reset-token}: the link expired, was used or does not exist. */
public class InvalidPasswordResetTokenException extends BusinessRuleViolationException {

    public static final String ERROR_CODE = "invalid-password-reset-token";

    public InvalidPasswordResetTokenException() {
        super(ERROR_CODE, "The password reset link expired, was already used or is not valid.");
    }
}
