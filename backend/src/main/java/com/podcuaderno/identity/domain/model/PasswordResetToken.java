package com.podcuaderno.identity.domain.model;

import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.shared.domain.UserId;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/** Single-use link to choose a new password, valid for 30 minutes (HU-03, RF-02, ADR-0014). */
public final class PasswordResetToken {

    public static final Duration TIME_TO_LIVE = Duration.ofMinutes(30);
    public static final Duration REQUEST_COOLDOWN = Duration.ofMinutes(2);

    private final PasswordResetTokenId id;
    private final SingleUseToken token;

    private PasswordResetToken(PasswordResetTokenId id, SingleUseToken token) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.token = Objects.requireNonNull(token, "token must not be null");
    }

    public static PasswordResetToken issue(PasswordResetTokenId id, UserId userId, TokenHash tokenHash, Instant now) {
        return new PasswordResetToken(id, SingleUseToken.issue(userId, tokenHash, now, TIME_TO_LIVE));
    }

    public static PasswordResetToken restore(PasswordResetTokenId id, SingleUseToken token) {
        return new PasswordResetToken(id, token);
    }

    public boolean isUsable(Instant now) {
        return token.isUsable(now);
    }

    /** Consumes the link; an expired or already used link is rejected. */
    public void markUsed(Instant now) {
        if (!token.use(now)) {
            throw new InvalidPasswordResetTokenException();
        }
    }

    public PasswordResetTokenId id() {
        return id;
    }

    public UserId userId() {
        return token.userId();
    }

    public Instant expiresAt() {
        return token.expiresAt();
    }

    /** The shared lifecycle, for the persistence mapper. */
    public SingleUseToken token() {
        return token;
    }
}
