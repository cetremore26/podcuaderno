package com.podcuaderno.identity.application.port.in;

/** Sets a new password with a reset link, which works once, and closes every session of the user (ADR-0014). */
public interface ResetPasswordUseCase {

    void reset(ResetPasswordCommand command);
}
