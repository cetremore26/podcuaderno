package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenUseCase;
import com.podcuaderno.identity.application.port.in.RequestPasswordResetUseCase;
import com.podcuaderno.identity.application.port.in.ResetPasswordUseCase;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/password-resets")
@Tag(name = "Password reset", description = "Single-use links to choose a new password (HU-03)")
class PasswordResetController {

    private final RequestPasswordResetUseCase requestPasswordReset;
    private final CheckPasswordResetTokenUseCase checkPasswordResetToken;
    private final ResetPasswordUseCase resetPassword;

    PasswordResetController(
            RequestPasswordResetUseCase requestPasswordReset,
            CheckPasswordResetTokenUseCase checkPasswordResetToken,
            ResetPasswordUseCase resetPassword) {
        this.requestPasswordReset = requestPasswordReset;
        this.checkPasswordResetToken = checkPasswordResetToken;
        this.resetPassword = resetPassword;
    }

    @PostMapping
    @Operation(
            summary = "Send a password reset link",
            description = "Always answers 202 without a body, whether or not the email belongs to an account.")
    ResponseEntity<Void> request(@Valid @RequestBody EmailRequest body) {
        requestPasswordReset.request(body.toPasswordResetCommand());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/checks")
    @Operation(
            summary = "Check that a password reset link can still be used",
            description = "Answers 204 when the link works, or 422 invalid-password-reset-token.")
    ResponseEntity<Void> check(@Valid @RequestBody PasswordResetTokenRequest body) {
        checkPasswordResetToken.check(body.toCommand());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/confirmations")
    @Operation(
            summary = "Choose a new password with the token of the reset link",
            description = "The link works once; every open session of the user ends. A weak password answers 422"
                    + " invalid-password and keeps the link usable.")
    ResponseEntity<Void> confirm(@Valid @RequestBody NewPasswordRequest body) {
        resetPassword.reset(body.toCommand());
        return ResponseEntity.noContent().build();
    }
}
