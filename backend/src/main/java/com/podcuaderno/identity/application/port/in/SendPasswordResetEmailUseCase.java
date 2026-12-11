package com.podcuaderno.identity.application.port.in;

/** Issues a password reset link and emails it, unless one was sent recently. */
public interface SendPasswordResetEmailUseCase {

    void send(SendPasswordResetEmailCommand command);
}
