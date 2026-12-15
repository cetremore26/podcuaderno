package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailCommand;
import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailUseCase;
import com.podcuaderno.identity.application.port.out.EmailSender;
import com.podcuaderno.identity.application.port.out.PasswordResetTokenRepository;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.PasswordResetTokenId;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class SendPasswordResetEmailService implements SendPasswordResetEmailUseCase {

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final EmailSender emailSender;
    private final Clock clock;

    SendPasswordResetEmailService(
            UserRepository users, PasswordResetTokenRepository tokens, EmailSender emailSender, Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.emailSender = emailSender;
        this.clock = clock;
    }

    @Override
    public void send(SendPasswordResetEmailCommand command) {
        Instant now = clock.instant();
        users.findById(command.userId())
                .filter(user -> !recentlySent(user.id(), now))
                .ifPresent(user -> issueAndSend(user, now));
    }

    private boolean recentlySent(UserId userId, Instant now) {
        Instant cooldownStart = now.minus(PasswordResetToken.REQUEST_COOLDOWN);
        return tokens.findLatestIssuedAt(userId)
                .filter(issuedAt -> issuedAt.isAfter(cooldownStart))
                .isPresent();
    }

    private void issueAndSend(User user, Instant now) {
        OpaqueToken raw = OpaqueToken.generate(); // created here so the clear token never reaches event_publication
        PasswordResetToken token = PasswordResetToken.issue(PasswordResetTokenId.newId(), user.id(), raw.hash(), now);
        tokens.save(token);
        // An SMTP failure rolls the token back and leaves the event incomplete, so Modulith retries it.
        emailSender.sendPasswordResetEmail(user.email(), raw, token.expiresAt());
    }
}
