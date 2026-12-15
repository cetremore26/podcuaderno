package com.podcuaderno.identity.domain.model;

import com.podcuaderno.identity.domain.exception.InvalidVerificationTokenException;
import com.podcuaderno.shared.domain.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/** Single-use link that activates an account, valid for 24 hours (HU-01). Only its hash is stored. */
public final class EmailVerificationToken {

    public static final Duration TIME_TO_LIVE = Duration.ofHours(24);
    public static final Duration RESEND_COOLDOWN = Duration.ofMinutes(2);

    private final EmailVerificationTokenId id;
    private final SingleUseToken token;

    private EmailVerificationToken(EmailVerificationTokenId id, SingleUseToken token) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.token = Objects.requireNonNull(token, "token must not be null");
    }

    public static EmailVerificationToken issue(
            EmailVerificationTokenId id, UserId userId, TokenHash tokenHash, Instant now) {
        return new EmailVerificationToken(id, SingleUseToken.issue(userId, tokenHash, now, TIME_TO_LIVE));
    }

    public static EmailVerificationToken restore(
            EmailVerificationTokenId id,
            UserId userId,
            TokenHash tokenHash,
            Instant createdAt,
            Instant expiresAt,
            @Nullable Instant usedAt) {
        return restore(id, SingleUseToken.restore(userId, tokenHash, createdAt, expiresAt, usedAt));
    }

    public static EmailVerificationToken restore(EmailVerificationTokenId id, SingleUseToken token) {
        return new EmailVerificationToken(id, token);
    }

    public boolean isUsable(Instant now) {
        return token.isUsable(now);
    }

    public boolean isUsed() {
        return token.isUsed();
    }

    /** Consumes the token; an expired or already used token is rejected. */
    public void markUsed(Instant now) {
        if (!token.use(now)) {
            throw new InvalidVerificationTokenException();
        }
    }

    public EmailVerificationTokenId id() {
        return id;
    }

    public UserId userId() {
        return token.userId();
    }

    public TokenHash tokenHash() {
        return token.tokenHash();
    }

    public Instant createdAt() {
        return token.createdAt();
    }

    public Instant expiresAt() {
        return token.expiresAt();
    }

    public Optional<Instant> usedAt() {
        return token.usedAt();
    }

    /** The shared lifecycle, for the persistence mapper. */
    public SingleUseToken token() {
        return token;
    }
}
