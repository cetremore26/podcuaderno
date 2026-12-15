package com.podcuaderno.identity.domain.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class ExistingAccountRegistrationAttemptedTests {

    @Test
    void carriesOnlyTheUserIdAndTheInstant() {
        UserId user = UserId.newId();
        Instant now = Instant.parse("2026-12-15T10:00:00Z");

        ExistingAccountRegistrationAttempted event = new ExistingAccountRegistrationAttempted(user, now);

        assertThat(event.userId()).isEqualTo(user);
        assertThat(event.occurredAt()).isEqualTo(now);
        assertThatThrownBy(() -> new ExistingAccountRegistrationAttempted(null, now))
                .isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new ExistingAccountRegistrationAttempted(user, null))
                .isInstanceOf(NullPointerException.class);
    }
}
