package com.podcuaderno;

import com.podcuaderno.identity.application.port.out.EmailSender;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import org.jspecify.annotations.Nullable;

/** Replaces SMTP in integration tests and keeps every email, so tests can follow the links. */
public class RecordingEmailSender implements EmailSender {

    public enum EmailKind {
        VERIFICATION,
        PASSWORD_RESET,
        EXISTING_ACCOUNT
    }

    /** The token and its expiry are null in the existing account notice, which carries no link with a token. */
    public record SentEmail(
            EmailKind kind,
            String to,
            @Nullable String token,
            @Nullable Instant expiresAt) {}

    private final List<SentEmail> sent = new CopyOnWriteArrayList<>();

    @Override
    public void sendVerificationEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        sent.add(new SentEmail(EmailKind.VERIFICATION, to.value(), token.value(), expiresAt));
    }

    @Override
    public void sendPasswordResetEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        sent.add(new SentEmail(EmailKind.PASSWORD_RESET, to.value(), token.value(), expiresAt));
    }

    @Override
    public void sendExistingAccountNotice(EmailAddress to) {
        sent.add(new SentEmail(EmailKind.EXISTING_ACCOUNT, to.value(), null, null));
    }

    public List<SentEmail> sentTo(String email) {
        return sent.stream().filter(mail -> mail.to().equals(email)).toList();
    }

    public List<SentEmail> sentTo(String email, EmailKind kind) {
        return sentTo(email).stream().filter(mail -> mail.kind() == kind).toList();
    }

    /** The token of the last verification email sent to the address. */
    public Optional<String> lastTokenFor(String email) {
        return lastToken(email, EmailKind.VERIFICATION);
    }

    /** The token of the last password reset email sent to the address. */
    public Optional<String> lastPasswordResetTokenFor(String email) {
        return lastToken(email, EmailKind.PASSWORD_RESET);
    }

    private Optional<String> lastToken(String email, EmailKind kind) {
        List<SentEmail> emails = sentTo(email, kind);
        return emails.isEmpty()
                ? Optional.empty()
                : Optional.ofNullable(emails.getLast().token());
    }
}
