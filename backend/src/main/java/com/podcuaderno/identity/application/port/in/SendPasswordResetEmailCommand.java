package com.podcuaderno.identity.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.Objects;

public record SendPasswordResetEmailCommand(UserId userId) {

    public SendPasswordResetEmailCommand {
        Objects.requireNonNull(userId, "userId must not be null");
    }

    @Override
    public String toString() {
        return "SendPasswordResetEmailCommand[***]";
    }
}
