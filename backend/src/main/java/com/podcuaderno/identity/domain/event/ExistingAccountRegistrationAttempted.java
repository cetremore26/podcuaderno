package com.podcuaderno.identity.domain.event;

import com.podcuaderno.shared.domain.DomainEvent;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Objects;

/**
 * Someone tried to register with the email of an active account (HU-01). The owner gets a notice by email; the answer
 * to the registration stays the same (ADR-0009). Carries no personal data.
 */
public record ExistingAccountRegistrationAttempted(UserId userId, Instant occurredAt) implements DomainEvent {

    public ExistingAccountRegistrationAttempted {
        Objects.requireNonNull(userId, "userId must not be null");
        Objects.requireNonNull(occurredAt, "occurredAt must not be null");
    }
}
