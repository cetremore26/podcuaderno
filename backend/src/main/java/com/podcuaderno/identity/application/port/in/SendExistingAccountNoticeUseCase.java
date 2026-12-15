package com.podcuaderno.identity.application.port.in;

/** Tells the owner of an active account that someone tried to register with its email, unless told recently. */
public interface SendExistingAccountNoticeUseCase {

    void send(SendExistingAccountNoticeCommand command);
}
