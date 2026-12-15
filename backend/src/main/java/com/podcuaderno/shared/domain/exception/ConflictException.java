package com.podcuaderno.shared.domain.exception;

import java.util.Objects;

/**
 * Mapped to 409 /errors/conflict: the request is valid but clashes with the current state of the resource, for example
 * a notebook changed on another device (ADR-0015). The {@link #code()} tells conflicts apart.
 */
public abstract class ConflictException extends DomainException {

    private final String code;

    protected ConflictException(String code, String message) {
        super(message);
        this.code = Objects.requireNonNull(code, "code must not be null");
    }

    public String code() {
        return code;
    }
}
