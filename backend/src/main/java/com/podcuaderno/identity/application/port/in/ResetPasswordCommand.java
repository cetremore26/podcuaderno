package com.podcuaderno.identity.application.port.in;

import java.util.Objects;

public record ResetPasswordCommand(String token, String newPassword) {

    public ResetPasswordCommand {
        Objects.requireNonNull(token, "token must not be null");
        Objects.requireNonNull(newPassword, "newPassword must not be null");
    }

    @Override
    public String toString() {
        return "ResetPasswordCommand[***]";
    }
}
