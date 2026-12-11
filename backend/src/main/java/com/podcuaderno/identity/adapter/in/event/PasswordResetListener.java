package com.podcuaderno.identity.adapter.in.event;

import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailCommand;
import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailUseCase;
import com.podcuaderno.identity.domain.event.PasswordResetRequested;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Sends the password reset email after the request commits, so the response never waits for SMTP (ADR-0014). */
@Component
class PasswordResetListener {

    private final SendPasswordResetEmailUseCase sendPasswordResetEmail;

    PasswordResetListener(SendPasswordResetEmailUseCase sendPasswordResetEmail) {
        this.sendPasswordResetEmail = sendPasswordResetEmail;
    }

    @ApplicationModuleListener
    void on(PasswordResetRequested event) {
        sendPasswordResetEmail.send(new SendPasswordResetEmailCommand(event.userId()));
    }
}
