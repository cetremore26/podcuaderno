package com.podcuaderno.identity.application.port.in;

import java.util.Objects;

public record RequestPasswordResetCommand(String email) {

    public RequestPasswordResetCommand {
        Objects.requireNonNull(email, "email must not be null");
    }

    @Override
    public String toString() {
        return "RequestPasswordResetCommand[***]";
    }
}
