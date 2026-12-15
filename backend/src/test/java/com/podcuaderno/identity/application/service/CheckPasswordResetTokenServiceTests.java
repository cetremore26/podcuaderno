package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenCommand;
import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.PasswordResetTokenId;
import com.podcuaderno.shared.domain.UserId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class CheckPasswordResetTokenServiceTests {

    private static final Instant ISSUED = Instant.parse("2026-12-14T10:00:00Z");

    private final InMemoryPasswordResetTokens tokens = new InMemoryPasswordResetTokens();

    private CheckPasswordResetTokenService serviceAt(Instant instant) {
        return new CheckPasswordResetTokenService(tokens, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private OpaqueToken link() {
        OpaqueToken raw = OpaqueToken.generate();
        tokens.save(PasswordResetToken.issue(PasswordResetTokenId.newId(), UserId.newId(), raw.hash(), ISSUED));
        return raw;
    }

    @Test
    void aFreshLinkPassesWithoutBeingConsumed() {
        OpaqueToken raw = link();
        CheckPasswordResetTokenCommand command = new CheckPasswordResetTokenCommand(raw.value());

        assertThatCode(() -> serviceAt(ISSUED.plusSeconds(60)).check(command)).doesNotThrowAnyException();
        assertThatCode(() -> serviceAt(ISSUED.plusSeconds(61)).check(command)).doesNotThrowAnyException();
        assertThat(tokens.findByHash(raw.hash()).orElseThrow().isUsable(ISSUED.plusSeconds(62)))
                .isTrue();
    }

    @Test
    void anExpiredLinkFails() {
        CheckPasswordResetTokenCommand command = new CheckPasswordResetTokenCommand(link().value());
        Instant late = ISSUED.plus(PasswordResetToken.TIME_TO_LIVE);

        assertThatThrownBy(() -> serviceAt(late).check(command)).isInstanceOf(InvalidPasswordResetTokenException.class);
    }

    @Test
    void aUsedLinkFails() {
        OpaqueToken raw = link();
        tokens.findByHash(raw.hash()).orElseThrow().markUsed(ISSUED.plusSeconds(5));
        CheckPasswordResetTokenCommand command = new CheckPasswordResetTokenCommand(raw.value());

        assertThatThrownBy(() -> serviceAt(ISSUED.plusSeconds(10)).check(command))
                .isInstanceOf(InvalidPasswordResetTokenException.class);
    }

    @Test
    void anUnknownLinkFails() {
        CheckPasswordResetTokenCommand command = new CheckPasswordResetTokenCommand("enlace-inventado");

        assertThatThrownBy(() -> serviceAt(ISSUED).check(command))
                .isInstanceOf(InvalidPasswordResetTokenException.class);
        assertThat(command).hasToString("CheckPasswordResetTokenCommand[***]");
    }
}
