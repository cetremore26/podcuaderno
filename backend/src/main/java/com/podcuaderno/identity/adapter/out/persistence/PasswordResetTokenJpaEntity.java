package com.podcuaderno.identity.adapter.out.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "password_reset_tokens")
class PasswordResetTokenJpaEntity extends SingleUseTokenJpaEntity {

    protected PasswordResetTokenJpaEntity() {}

    PasswordResetTokenJpaEntity(
            UUID id, UUID userId, String tokenHash, Instant createdAt, Instant expiresAt, @Nullable Instant usedAt) {
        super(id, userId, tokenHash, createdAt, expiresAt, usedAt);
    }
}
