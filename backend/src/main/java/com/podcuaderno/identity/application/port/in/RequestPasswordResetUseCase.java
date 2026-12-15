package com.podcuaderno.identity.application.port.in;

/** Asks for a password reset link. The outcome is the same whether or not the email belongs to an account. */
public interface RequestPasswordResetUseCase {

    void request(RequestPasswordResetCommand command);
}
