package com.podcuaderno.identity.domain.model;

import com.podcuaderno.shared.domain.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * Lifecycle of a link sent by email: it expires and works once. Only the hash of the secret is stored (ADR-0014).
 * Shared by the email verification and password reset links.
 */
public final class SingleUseToken {

    private final UserId userId;
    private final TokenHash tokenHash;
    private final Instant createdAt;
    private final Instant expiresAt;
    private @Nullable Instant usedAt;

    private SingleUseToken(
            UserId userId, TokenHash tokenHash, Instant createdAt, Instant expiresAt, @Nullable Instant usedAt) {
        this.userId = Objects.requireNonNull(userId, "userId must not be null");
        this.tokenHash = Objects.requireNonNull(tokenHash, "tokenHash must not be null");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt must not be null");
        this.usedAt = usedAt;
    }

    public static SingleUseToken issue(UserId userId, TokenHash tokenHash, Instant now, Duration timeToLive) {
        return new SingleUseToken(userId, tokenHash, now, now.plus(timeToLive), null);
    }

    public static SingleUseToken restore(
            UserId userId, TokenHash tokenHash, Instant createdAt, Instant expiresAt, @Nullable Instant usedAt) {
        return new SingleUseToken(userId, tokenHash, createdAt, expiresAt, usedAt);
    }

    public boolean isUsable(Instant now) {
        return usedAt == null && now.isBefore(expiresAt);
    }

    public boolean isUsed() {
        return usedAt != null;
    }

    /** Consumes the token; false when it had expired or was already used. */
    public boolean use(Instant now) {
        if (!isUsable(now)) {
            return false;
        }
        usedAt = now;
        return true;
    }

    public UserId userId() {
        return userId;
    }

    public TokenHash tokenHash() {
        return tokenHash;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant expiresAt() {
        return expiresAt;
    }

    public Optional<Instant> usedAt() {
        return Optional.ofNullable(usedAt);
    }
}
