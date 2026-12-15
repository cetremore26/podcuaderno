package com.podcuaderno.identity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.shared.domain.UserId;
import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class PasswordResetTokenTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final TokenHash HASH = TokenHash.of("raw");

    @Test
    void expiresAfter30Minutes() {
        PasswordResetTokenId id = PasswordResetTokenId.newId();
        UserId user = UserId.newId();

        PasswordResetToken token = PasswordResetToken.issue(id, user, HASH, NOW);
        Instant expiry = NOW.plus(Duration.ofMinutes(30));

        assertThat(token.id()).isEqualTo(id);
        assertThat(token.userId()).isEqualTo(user);
        assertThat(token.expiresAt()).isEqualTo(expiry);
        assertThat(token.token().tokenHash()).isEqualTo(HASH);
        assertThat(token.token().createdAt()).isEqualTo(NOW);
        assertThat(token.isUsable(expiry.minusSeconds(1))).isTrue();
        assertThat(token.isUsable(expiry)).isFalse();
    }

    @Test
    void anExpiredLinkIsRejected() {
        PasswordResetToken token = PasswordResetToken.issue(PasswordResetTokenId.newId(), UserId.newId(), HASH, NOW);
        Instant late = NOW.plus(PasswordResetToken.TIME_TO_LIVE).plusSeconds(1);

        assertThatThrownBy(() -> token.markUsed(late))
                .isInstanceOf(InvalidPasswordResetTokenException.class)
                .extracting(error -> ((BusinessRuleViolationException) error).code())
                .isEqualTo("invalid-password-reset-token");
    }

    @Test
    void aLinkWorksOnlyOnce() {
        PasswordResetToken token = PasswordResetToken.issue(PasswordResetTokenId.newId(), UserId.newId(), HASH, NOW);
        token.markUsed(NOW.plusSeconds(10));

        assertThatThrownBy(() -> token.markUsed(NOW.plusSeconds(20)))
                .isInstanceOf(InvalidPasswordResetTokenException.class);
        assertThat(token.token().usedAt()).contains(NOW.plusSeconds(10));
        assertThat(token.isUsable(NOW.plusSeconds(30))).isFalse();
    }

    @Test
    void restoreKeepsTheIdAndLifecycle() {
        PasswordResetTokenId id = PasswordResetTokenId.newId();
        SingleUseToken lifecycle = SingleUseToken.restore(UserId.newId(), HASH, NOW, NOW.plusSeconds(60), null);

        PasswordResetToken token = PasswordResetToken.restore(id, lifecycle);

        assertThat(token.id()).isEqualTo(id);
        assertThat(token.token()).isSameAs(lifecycle);
    }

    @Test
    void requiresItsMandatoryFields() {
        SingleUseToken lifecycle = SingleUseToken.issue(UserId.newId(), HASH, NOW, Duration.ofMinutes(1));
        PasswordResetTokenId id = PasswordResetTokenId.newId();

        assertThatThrownBy(() -> PasswordResetToken.restore(null, lifecycle)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> PasswordResetToken.restore(id, null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new PasswordResetTokenId(null)).isInstanceOf(NullPointerException.class);
    }
}
