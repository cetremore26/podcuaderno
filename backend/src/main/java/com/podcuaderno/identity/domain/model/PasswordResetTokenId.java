package com.podcuaderno.identity.domain.model;

import java.util.Objects;
import java.util.UUID;

public record PasswordResetTokenId(UUID value) {

    public PasswordResetTokenId {
        Objects.requireNonNull(value, "value must not be null");
    }

    public static PasswordResetTokenId newId() {
        return new PasswordResetTokenId(UUID.randomUUID());
    }
}
