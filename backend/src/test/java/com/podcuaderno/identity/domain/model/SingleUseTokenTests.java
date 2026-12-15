package com.podcuaderno.identity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.shared.domain.UserId;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class SingleUseTokenTests {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final TokenHash HASH = TokenHash.of("raw");
    private static final Duration TTL = Duration.ofMinutes(5);

    @Test
    void expiresAfterItsTimeToLive() {
        UserId user = UserId.newId();

        SingleUseToken token = SingleUseToken.issue(user, HASH, NOW, TTL);

        assertThat(token.userId()).isEqualTo(user);
        assertThat(token.tokenHash()).isEqualTo(HASH);
        assertThat(token.createdAt()).isEqualTo(NOW);
        assertThat(token.expiresAt()).isEqualTo(NOW.plus(TTL));
        assertThat(token.usedAt()).isEmpty();
        assertThat(token.isUsable(NOW.plus(TTL).minusSeconds(1))).isTrue();
        assertThat(token.isUsable(NOW.plus(TTL))).isFalse();
    }

    @Test
    void worksOnlyOnce() {
        SingleUseToken token = SingleUseToken.issue(UserId.newId(), HASH, NOW, TTL);

        assertThat(token.use(NOW.plusSeconds(10))).isTrue();
        assertThat(token.use(NOW.plusSeconds(20))).isFalse();

        assertThat(token.isUsed()).isTrue();
        assertThat(token.usedAt()).contains(NOW.plusSeconds(10));
        assertThat(token.isUsable(NOW.plusSeconds(30))).isFalse();
    }

    @Test
    void anExpiredTokenCannotBeUsed() {
        SingleUseToken token = SingleUseToken.issue(UserId.newId(), HASH, NOW, TTL);

        assertThat(token.use(NOW.plus(TTL))).isFalse();

        assertThat(token.isUsed()).isFalse();
    }

    @Test
    void restoreKeepsTheStoredState() {
        UserId user = UserId.newId();

        SingleUseToken token = SingleUseToken.restore(user, HASH, NOW, NOW.plus(TTL), NOW.plusSeconds(3));

        assertThat(token.isUsed()).isTrue();
        assertThat(token.usedAt()).contains(NOW.plusSeconds(3));
        assertThat(token.isUsable(NOW.plusSeconds(4))).isFalse();
    }

    @Test
    void requiresItsMandatoryFields() {
        UserId user = UserId.newId();
        Instant expiry = NOW.plus(TTL);

        assertThatThrownBy(() -> SingleUseToken.restore(null, HASH, NOW, expiry, null))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> SingleUseToken.restore(user, null, NOW, expiry, null))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> SingleUseToken.restore(user, HASH, null, expiry, null))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> SingleUseToken.restore(user, HASH, NOW, null, null))
                .isInstanceOf(NullPointerException.class);
    }
}
