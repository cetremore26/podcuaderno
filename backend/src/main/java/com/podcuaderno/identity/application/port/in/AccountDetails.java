package com.podcuaderno.identity.application.port.in;

import java.time.Instant;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * What "My account" shows (CU-07): the email, when the account was created and the last privacy policy accepted.
 * Every registration records a consent, so the policy is missing only for accounts created by other means.
 */
public record AccountDetails(
        String email,
        Instant createdAt,
        @Nullable String privacyPolicyVersion,
        @Nullable Instant privacyPolicyAcceptedAt) {

    public AccountDetails {
        Objects.requireNonNull(email, "email must not be null");
        Objects.requireNonNull(createdAt, "createdAt must not be null");
    }

    @Override
    public String toString() {
        return "AccountDetails[***]";
    }
}
