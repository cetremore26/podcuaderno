package com.podcuaderno.identity.application.port.in;

/** Tells whether a password reset link can still be used, before asking for the new password. */
public interface CheckPasswordResetTokenUseCase {

    void check(CheckPasswordResetTokenCommand command);
}
