package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.ResetPasswordCommand;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

record NewPasswordRequest(
        @NotBlank @Size(max = 100) String token,
        @NotNull @Size(min = 8, max = 128) String password) {

    ResetPasswordCommand toCommand() {
        return new ResetPasswordCommand(token, password);
    }

    @Override
    public String toString() {
        return "NewPasswordRequest[***]";
    }
}
