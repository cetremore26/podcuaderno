package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailCommand;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class SendPasswordResetEmailServiceTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryPasswordResetTokens tokens = new InMemoryPasswordResetTokens();
    private final FakeEmailSender emailSender = new FakeEmailSender();

    private SendPasswordResetEmailService serviceAt(Instant instant) {
        return new SendPasswordResetEmailService(users, tokens, emailSender, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private User activeUser() {
        User user = User.register(UserId.newId(), new EmailAddress("ana@correo.com"), new PasswordHash("{fake}x"), NOW);
        user.verifyEmail(NOW);
        users.save(user);
        return user;
    }

    @Test
    void sendsALinkAndStoresOnlyItsHash() {
        User user = activeUser();

        serviceAt(NOW).send(new SendPasswordResetEmailCommand(user.id()));

        assertThat(emailSender.sent()).singleElement().satisfies(email -> {
            assertThat(email.kind()).isEqualTo(FakeEmailSender.EmailKind.PASSWORD_RESET);
            assertThat(email.to()).isEqualTo(user.email());
            assertThat(email.expiresAt()).isEqualTo(NOW.plus(PasswordResetToken.TIME_TO_LIVE));
            assertThat(tokens.findByHash(email.token().hash())).hasValueSatisfying(token -> {
                assertThat(token.userId()).isEqualTo(user.id());
                assertThat(token.isUsable(NOW)).isTrue();
            });
        });
    }

    @Test
    void respectsTheRequestCooldown() {
        User user = activeUser();
        serviceAt(NOW).send(new SendPasswordResetEmailCommand(user.id()));

        serviceAt(NOW.plus(Duration.ofMinutes(2)).minusSeconds(1)).send(new SendPasswordResetEmailCommand(user.id()));
        assertThat(emailSender.sent()).hasSize(1);
        assertThat(tokens.count()).isEqualTo(1);

        serviceAt(NOW.plus(Duration.ofMinutes(2)).plusSeconds(1)).send(new SendPasswordResetEmailCommand(user.id()));
        assertThat(emailSender.sent()).hasSize(2);
    }

    @Test
    void doesNothingForAnUnknownUser() {
        serviceAt(NOW).send(new SendPasswordResetEmailCommand(UserId.newId()));

        assertThat(emailSender.sent()).isEmpty();
        assertThat(tokens.count()).isZero();
    }
}
