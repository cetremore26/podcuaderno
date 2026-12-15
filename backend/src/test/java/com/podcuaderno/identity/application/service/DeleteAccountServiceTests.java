package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.DeleteAccountCommand;
import com.podcuaderno.identity.domain.event.UserDeleted;
import com.podcuaderno.identity.domain.exception.EmailConfirmationMismatchException;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class DeleteAccountServiceTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final EmailAddress EMAIL = new EmailAddress("ana@correo.com");

    private final InMemoryUsers users = new InMemoryUsers();
    private final FakeLoginAttempts loginAttempts = new FakeLoginAttempts();
    private final RecordingEventPublisher events = new RecordingEventPublisher();
    private final DeleteAccountService service =
            new DeleteAccountService(users, loginAttempts, events, Clock.fixed(NOW, ZoneOffset.UTC));

    private User registered() {
        User user = User.register(UserId.newId(), EMAIL, new PasswordHash("{fake}contraseña"), NOW.minusSeconds(60));
        users.save(user);
        loginAttempts.recordFailure(EMAIL, NOW.minusSeconds(5));
        return user;
    }

    @Test
    void deletesTheAccountForgetsTheFailedLoginsAndPublishesUserDeleted() {
        User user = registered();

        service.delete(new DeleteAccountCommand(user.id(), " ANA@correo.com "));

        assertThat(users.findById(user.id())).isEmpty();
        assertThat(loginAttempts.failuresOf(EMAIL)).isZero();
        assertThat(events.events()).containsExactly(new UserDeleted(user.id(), NOW));
    }

    @Test
    void anotherEmailDeletesNothing() {
        User user = registered();
        DeleteAccountCommand command = new DeleteAccountCommand(user.id(), "luis@correo.com");

        assertThatThrownBy(() -> service.delete(command)).isInstanceOf(EmailConfirmationMismatchException.class);

        assertThat(users.findById(user.id())).isPresent();
        assertThat(loginAttempts.failuresOf(EMAIL)).isOne();
        assertThat(events.events()).isEmpty();
    }

    @Test
    void anAccountThatNoLongerExistsIsAlreadyDeleted() {
        service.delete(new DeleteAccountCommand(UserId.newId(), "ana@correo.com"));

        assertThat(events.events()).isEmpty();
    }

    @Test
    void theCommandNeverPrintsTheEmail() {
        assertThat(new DeleteAccountCommand(UserId.newId(), "ana@correo.com").toString())
                .doesNotContain("ana@correo.com");
    }
}
