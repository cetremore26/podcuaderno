package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.SendExistingAccountNoticeCommand;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class SendExistingAccountNoticeServiceTests {

    private static final Instant NOW = Instant.parse("2026-12-15T10:00:00Z");

    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryExistingAccountNotices notices = new InMemoryExistingAccountNotices();
    private final FakeEmailSender emailSender = new FakeEmailSender();

    private SendExistingAccountNoticeService serviceAt(Instant instant) {
        return new SendExistingAccountNoticeService(users, notices, emailSender, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private User user(boolean active) {
        User user = User.register(UserId.newId(), new EmailAddress("ana@correo.com"), new PasswordHash("{fake}x"), NOW);
        if (active) {
            user.verifyEmail(NOW);
        }
        users.save(user);
        return user;
    }

    private SendExistingAccountNoticeCommand commandFor(User user) {
        return new SendExistingAccountNoticeCommand(user.id());
    }

    @Test
    void warnsTheOwnerOfAnActiveAccount() {
        User user = user(true);

        serviceAt(NOW).send(commandFor(user));

        assertThat(emailSender.existingAccountNotices()).containsExactly(user.email());
        assertThat(emailSender.sent()).isEmpty();
    }

    @Test
    void sendsAtMostOneNoticeEveryFifteenMinutes() {
        User user = user(true);
        serviceAt(NOW).send(commandFor(user));

        serviceAt(NOW.plusSeconds(1)).send(commandFor(user));
        serviceAt(NOW.plus(Duration.ofMinutes(15)).minusSeconds(1)).send(commandFor(user));
        assertThat(emailSender.existingAccountNotices()).hasSize(1);

        serviceAt(NOW.plus(Duration.ofMinutes(15))).send(commandFor(user));
        assertThat(emailSender.existingAccountNotices()).hasSize(2);
    }

    @Test
    void theCooldownIsPerAccount() {
        User ana = user(true);
        User luis =
                User.register(UserId.newId(), new EmailAddress("luis@correo.com"), new PasswordHash("{fake}y"), NOW);
        luis.verifyEmail(NOW);
        users.save(luis);

        serviceAt(NOW).send(commandFor(ana));
        serviceAt(NOW).send(commandFor(luis));

        assertThat(emailSender.existingAccountNotices()).containsExactly(ana.email(), luis.email());
    }

    @Test
    void ignoresPendingAndUnknownAccounts() {
        User pending = user(false);

        serviceAt(NOW).send(commandFor(pending));
        serviceAt(NOW).send(new SendExistingAccountNoticeCommand(UserId.newId()));

        assertThat(emailSender.existingAccountNotices()).isEmpty();
        assertThat(notices.remembers(pending.id())).isFalse();
    }

    @Test
    void aFailedSendDoesNotBlockTheRetry() {
        User user = user(true);
        emailSender.failFromNowOn();

        assertThatThrownBy(() -> serviceAt(NOW).send(commandFor(user))).isInstanceOf(IllegalStateException.class);
        assertThat(notices.remembers(user.id())).isFalse();

        emailSender.recoverFromFailure();
        serviceAt(NOW.plusSeconds(1)).send(commandFor(user));
        assertThat(emailSender.existingAccountNotices()).containsExactly(user.email());
    }
}
