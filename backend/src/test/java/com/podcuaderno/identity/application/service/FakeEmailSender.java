package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.out.EmailSender;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Fake of {@link EmailSender} that keeps the sent emails, for service tests. */
class FakeEmailSender implements EmailSender {

    enum EmailKind {
        VERIFICATION,
        PASSWORD_RESET
    }

    record SentEmail(EmailKind kind, EmailAddress to, OpaqueToken token, Instant expiresAt) {}

    private final List<SentEmail> sent = new ArrayList<>();
    private final List<EmailAddress> existingAccountNotices = new ArrayList<>();
    private boolean failing;

    @Override
    public void sendVerificationEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        sent.add(new SentEmail(EmailKind.VERIFICATION, to, token, expiresAt));
    }

    @Override
    public void sendPasswordResetEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        sent.add(new SentEmail(EmailKind.PASSWORD_RESET, to, token, expiresAt));
    }

    @Override
    public void sendExistingAccountNotice(EmailAddress to) {
        if (failing) {
            throw new IllegalStateException("SMTP is down");
        }
        existingAccountNotices.add(to);
    }

    /** From now on the existing account notice fails, as an unreachable SMTP server would. */
    void failFromNowOn() {
        failing = true;
    }

    void recoverFromFailure() {
        failing = false;
    }

    List<EmailAddress> existingAccountNotices() {
        return List.copyOf(existingAccountNotices);
    }

    List<SentEmail> sent() {
        return List.copyOf(sent);
    }
}
