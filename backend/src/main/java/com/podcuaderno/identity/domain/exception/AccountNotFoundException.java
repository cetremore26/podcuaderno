package com.podcuaderno.identity.domain.exception;

import com.podcuaderno.shared.domain.exception.ResourceNotFoundException;

/** Mapped to 404: the account of a still valid access token was deleted (ADR-0017). */
public class AccountNotFoundException extends ResourceNotFoundException {

    public AccountNotFoundException() {
        super("Account not found");
    }
}
