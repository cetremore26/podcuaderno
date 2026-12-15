package com.podcuaderno.identity.domain.model;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * At most one "you already have an account" email per account every 15 minutes, so registering again and again with
 * someone's email cannot flood their inbox (HU-01, ADR-0009).
 */
public final class ExistingAccountNotice {

    public static final Duration COOLDOWN = Duration.ofMinutes(15);

    private ExistingAccountNotice() {}

    /** Whether another notice may be sent now, given when the last one was sent (null if never). */
    public static boolean allowsAnother(@Nullable Instant lastSentAt, Instant now) {
        Objects.requireNonNull(now, "now must not be null");
        return lastSentAt == null || !now.isBefore(lastSentAt.plus(COOLDOWN));
    }
}
