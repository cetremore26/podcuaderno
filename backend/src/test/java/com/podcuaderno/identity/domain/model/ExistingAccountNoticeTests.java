package com.podcuaderno.identity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class ExistingAccountNoticeTests {

    private static final Instant NOW = Instant.parse("2026-12-15T10:00:00Z");

    @Test
    void allowsTheFirstNotice() {
        assertThat(ExistingAccountNotice.allowsAnother(null, NOW)).isTrue();
    }

    @Test
    void allowsAnotherOnlyFifteenMinutesAfterTheLastOne() {
        assertThat(ExistingAccountNotice.COOLDOWN).isEqualTo(Duration.ofMinutes(15));
        assertThat(ExistingAccountNotice.allowsAnother(NOW, NOW)).isFalse();
        assertThat(ExistingAccountNotice.allowsAnother(
                        NOW, NOW.plus(Duration.ofMinutes(15)).minusSeconds(1)))
                .isFalse();
        assertThat(ExistingAccountNotice.allowsAnother(NOW, NOW.plus(Duration.ofMinutes(15))))
                .isTrue();
    }

    @Test
    void requiresTheCurrentInstant() {
        assertThatThrownBy(() -> ExistingAccountNotice.allowsAnother(null, null))
                .isInstanceOf(NullPointerException.class);
    }
}
