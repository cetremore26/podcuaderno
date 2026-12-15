package com.podcuaderno.identity.adapter.in.event;

import com.podcuaderno.identity.application.port.in.SendExistingAccountNoticeCommand;
import com.podcuaderno.identity.application.port.in.SendExistingAccountNoticeUseCase;
import com.podcuaderno.identity.domain.event.ExistingAccountRegistrationAttempted;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Emails the owner of an active account after someone tried to register with it, asynchronously, so the answer to the
 * registration takes the same time whether or not the email exists (ADR-0009).
 */
@Component
class ExistingAccountNoticeListener {

    private final SendExistingAccountNoticeUseCase sendExistingAccountNotice;

    ExistingAccountNoticeListener(SendExistingAccountNoticeUseCase sendExistingAccountNotice) {
        this.sendExistingAccountNotice = sendExistingAccountNotice;
    }

    @ApplicationModuleListener
    void on(ExistingAccountRegistrationAttempted event) {
        sendExistingAccountNotice.send(new SendExistingAccountNoticeCommand(event.userId()));
    }
}
