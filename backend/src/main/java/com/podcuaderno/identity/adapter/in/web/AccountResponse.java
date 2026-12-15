package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.AccountDetails;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

record AccountResponse(
        String email,
        Instant createdAt,
        @Nullable String privacyPolicyVersion,
        @Nullable Instant privacyPolicyAcceptedAt) {

    static AccountResponse from(AccountDetails details) {
        return new AccountResponse(
                details.email(),
                details.createdAt(),
                details.privacyPolicyVersion(),
                details.privacyPolicyAcceptedAt());
    }

    @Override
    public String toString() {
        return "AccountResponse[***]";
    }
}
