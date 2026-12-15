package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.RequestPasswordResetCommand;
import com.podcuaderno.identity.application.port.in.SendPasswordResetEmailCommand;
import com.podcuaderno.identity.domain.event.PasswordResetRequested;
import com.podcuaderno.identity.domain.exception.InvalidEmailAddressException;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class RequestPasswordResetServiceTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    private final InMemoryUsers users = new InMemoryUsers();
    private final RecordingEventPublisher events = new RecordingEventPublisher();
    private final RequestPasswordResetService service =
            new RequestPasswordResetService(users, events, Clock.fixed(NOW, ZoneOffset.UTC));

    private User user() {
        User user = User.register(UserId.newId(), new EmailAddress("ana@correo.com"), new PasswordHash("{fake}x"), NOW);
        users.save(user);
        return user;
    }

    @Test
    void requestsALinkForAnActiveAccount() {
        User user = user();
        user.verifyEmail(NOW);

        service.request(new RequestPasswordResetCommand("ANA@correo.com"));

        assertThat(events.events()).containsExactly(new PasswordResetRequested(user.id(), NOW));
    }

    @Test
    void requestsALinkForAPendingAccount() {
        User user = user();

        service.request(new RequestPasswordResetCommand("ana@correo.com"));

        assertThat(events.events()).containsExactly(new PasswordResetRequested(user.id(), NOW));
    }

    @Test
    void ignoresAnUnknownEmail() {
        service.request(new RequestPasswordResetCommand("nadie@correo.com"));

        assertThat(events.events()).isEmpty();
    }

    @Test
    void rejectsAMalformedEmail() {
        RequestPasswordResetCommand command = new RequestPasswordResetCommand("no-es-un-correo");

        assertThatThrownBy(() -> service.request(command))
                .isInstanceOf(InvalidEmailAddressException.class)
                .hasFieldOrPropertyWithValue("code", "invalid-email");
        assertThat(events.events()).isEmpty();
    }

    @Test
    void commandsHideTheirData() {
        assertThat(new RequestPasswordResetCommand("ana@correo.com")).hasToString("RequestPasswordResetCommand[***]");
        assertThat(new SendPasswordResetEmailCommand(UserId.newId())).hasToString("SendPasswordResetEmailCommand[***]");
    }
}
