package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenCommand;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record PasswordResetTokenRequest(@NotBlank @Size(max = 100) String token) {

    CheckPasswordResetTokenCommand toCommand() {
        return new CheckPasswordResetTokenCommand(token);
    }

    @Override
    public String toString() {
        return "PasswordResetTokenRequest[***]";
    }
}
