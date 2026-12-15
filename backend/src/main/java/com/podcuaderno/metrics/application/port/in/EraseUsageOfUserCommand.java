package com.podcuaderno.metrics.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.Objects;

/** Every usage event of an account that was deleted (HU-04). */
public record EraseUsageOfUserCommand(UserId userId) {

    public EraseUsageOfUserCommand {
        Objects.requireNonNull(userId, "userId must not be null");
    }
}
