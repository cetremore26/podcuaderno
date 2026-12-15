package com.podcuaderno.identity.domain.event;

import com.podcuaderno.shared.domain.DomainEvent;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Objects;

/**
 * A student deleted the account (HU-04). Every module erases its data of that user (ADR-0017). Carries no personal
 * data: the account no longer exists.
 */
public record UserDeleted(UserId userId, Instant occurredAt) implements DomainEvent {

    public UserDeleted {
        Objects.requireNonNull(userId, "userId must not be null");
        Objects.requireNonNull(occurredAt, "occurredAt must not be null");
    }
}
