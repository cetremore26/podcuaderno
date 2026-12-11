package com.podcuaderno.identity.domain.event;

import com.podcuaderno.shared.domain.DomainEvent;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Objects;

/** A user asked for a link to choose a new password (HU-03). Carries no personal data nor the link. */
public record PasswordResetRequested(UserId userId, Instant occurredAt) implements DomainEvent {

    public PasswordResetRequested {
        Objects.requireNonNull(userId, "userId must not be null");
        Objects.requireNonNull(occurredAt, "occurredAt must not be null");
    }
}
