package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.ResetPasswordCommand;
import com.podcuaderno.identity.domain.exception.InvalidPasswordException;
import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.PasswordResetTokenId;
import com.podcuaderno.identity.domain.model.RefreshToken;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class ResetPasswordServiceTests {

    private static final Instant ISSUED = Instant.parse("2026-12-14T10:00:00Z");
    private static final Instant NOW = ISSUED.plusSeconds(60);
    private static final String NEW_PASSWORD = "otra-contraseña";

    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryPasswordResetTokens tokens = new InMemoryPasswordResetTokens();
    private final InMemoryRefreshTokens refreshTokens = new InMemoryRefreshTokens();
    private final FakePasswordHasher hasher = new FakePasswordHasher();
    private final FakeLoginAttempts loginAttempts = new FakeLoginAttempts();

    private ResetPasswordService serviceAt(Instant instant) {
        return new ResetPasswordService(
                users, tokens, refreshTokens, hasher, loginAttempts, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private User user(boolean active) {
        User user = User.register(
                UserId.newId(), new EmailAddress("ana@correo.com"), new PasswordHash("{fake}vieja-contraseña"), ISSUED);
        if (active) {
            user.verifyEmail(ISSUED);
        }
        users.save(user);
        return user;
    }

    private OpaqueToken linkFor(User user) {
        OpaqueToken raw = OpaqueToken.generate();
        tokens.save(PasswordResetToken.issue(PasswordResetTokenId.newId(), user.id(), raw.hash(), ISSUED));
        return raw;
    }

    private PasswordResetToken stored(OpaqueToken raw) {
        return tokens.findByHash(raw.hash()).orElseThrow();
    }

    @Test
    void setsTheNewPasswordAndClosesEverySession() {
        User user = user(true);
        OpaqueToken raw = linkFor(user);
        OpaqueToken otherLink = linkFor(user);
        refreshTokens.save(RefreshToken.issue(user.id(), OpaqueToken.generate().hash(), ISSUED));
        refreshTokens.save(RefreshToken.issue(user.id(), OpaqueToken.generate().hash(), ISSUED));
        loginAttempts.recordFailure(user.email(), ISSUED);

        serviceAt(NOW).reset(new ResetPasswordCommand(raw.value(), NEW_PASSWORD));

        User saved = users.findById(user.id()).orElseThrow();
        assertThat(hasher.matches(NEW_PASSWORD, saved.passwordHash())).isTrue();
        assertThat(stored(raw).token().usedAt()).contains(NOW);
        assertThat(stored(otherLink).isUsable(NOW)).isFalse();
        assertThat(refreshTokens.all())
                .hasSize(2)
                .allSatisfy(token -> assertThat(token.revokedAt()).contains(NOW));
        assertThat(loginAttempts.failuresOf(user.email())).isZero();
    }

    @Test
    void anExpiredLinkIsRejected() {
        User user = user(true);
        OpaqueToken raw = linkFor(user);
        Instant late = ISSUED.plus(PasswordResetToken.TIME_TO_LIVE).plusSeconds(1);
        ResetPasswordCommand command = new ResetPasswordCommand(raw.value(), NEW_PASSWORD);

        assertThatThrownBy(() -> serviceAt(late).reset(command))
                .isInstanceOf(InvalidPasswordResetTokenException.class)
                .hasFieldOrPropertyWithValue("code", "invalid-password-reset-token");
        assertThat(users.findById(user.id()).orElseThrow().passwordHash())
                .isEqualTo(new PasswordHash("{fake}vieja-contraseña"));
    }

    @Test
    void aUsedLinkIsRejected() {
        User user = user(true);
        OpaqueToken raw = linkFor(user);
        serviceAt(NOW).reset(new ResetPasswordCommand(raw.value(), NEW_PASSWORD));
        ResetPasswordCommand again = new ResetPasswordCommand(raw.value(), "tercera-contraseña");

        assertThatThrownBy(() -> serviceAt(NOW.plusSeconds(5)).reset(again))
                .isInstanceOf(InvalidPasswordResetTokenException.class);
        assertThat(hasher.matches(
                        NEW_PASSWORD, users.findById(user.id()).orElseThrow().passwordHash()))
                .isTrue();
    }

    @Test
    void anUnknownLinkIsRejected() {
        ResetPasswordCommand command = new ResetPasswordCommand("enlace-inventado", NEW_PASSWORD);

        assertThatThrownBy(() -> serviceAt(NOW).reset(command)).isInstanceOf(InvalidPasswordResetTokenException.class);
    }

    @Test
    void aLinkOfADeletedUserIsRejected() {
        OpaqueToken raw = OpaqueToken.generate();
        tokens.save(PasswordResetToken.issue(PasswordResetTokenId.newId(), UserId.newId(), raw.hash(), ISSUED));
        ResetPasswordCommand command = new ResetPasswordCommand(raw.value(), NEW_PASSWORD);

        assertThatThrownBy(() -> serviceAt(NOW).reset(command)).isInstanceOf(InvalidPasswordResetTokenException.class);
        assertThat(stored(raw).isUsable(NOW)).isTrue();
    }

    @Test
    void aWeakPasswordKeepsTheLinkUsable() {
        User user = user(true);
        OpaqueToken raw = linkFor(user);
        ResetPasswordCommand command = new ResetPasswordCommand(raw.value(), "corta");

        assertThatThrownBy(() -> serviceAt(NOW).reset(command))
                .isInstanceOf(InvalidPasswordException.class)
                .hasFieldOrPropertyWithValue("code", "invalid-password");
        assertThat(stored(raw).isUsable(NOW)).isTrue();
        assertThat(hasher.hashes()).isZero();
    }

    @Test
    void aPendingAccountBecomesActive() {
        User user = user(false);
        OpaqueToken raw = linkFor(user);

        serviceAt(NOW).reset(new ResetPasswordCommand(raw.value(), NEW_PASSWORD));

        User saved = users.findById(user.id()).orElseThrow();
        assertThat(saved.isActive()).isTrue();
        assertThat(saved.emailVerifiedAt()).contains(NOW);
    }

    @Test
    void commandHidesItsData() {
        assertThat(new ResetPasswordCommand("token", NEW_PASSWORD)).hasToString("ResetPasswordCommand[***]");
    }
}
