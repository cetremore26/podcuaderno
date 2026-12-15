package com.podcuaderno.identity.application.port.in;

import java.util.Objects;

public record CheckPasswordResetTokenCommand(String token) {

    public CheckPasswordResetTokenCommand {
        Objects.requireNonNull(token, "token must not be null");
    }

    @Override
    public String toString() {
        return "CheckPasswordResetTokenCommand[***]";
    }
}
