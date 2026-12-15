package com.podcuaderno.identity.adapter.out.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "email_verification_tokens")
class EmailVerificationTokenJpaEntity extends SingleUseTokenJpaEntity {

    protected EmailVerificationTokenJpaEntity() {}

    EmailVerificationTokenJpaEntity(
            UUID id, UUID userId, String tokenHash, Instant createdAt, Instant expiresAt, @Nullable Instant usedAt) {
        super(id, userId, tokenHash, createdAt, expiresAt, usedAt);
    }
}
