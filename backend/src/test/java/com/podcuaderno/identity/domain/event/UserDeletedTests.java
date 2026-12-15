package com.podcuaderno.identity.domain.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class UserDeletedTests {

    @Test
    void carriesOnlyTheUserIdAndTheInstant() {
        UserId user = UserId.newId();
        Instant now = Instant.parse("2026-12-14T10:00:00Z");

        UserDeleted event = new UserDeleted(user, now);

        assertThat(event.userId()).isEqualTo(user);
        assertThat(event.occurredAt()).isEqualTo(now);
        assertThat(UserDeleted.class.getRecordComponents()).hasSize(2);
        assertThatThrownBy(() -> new UserDeleted(null, now)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new UserDeleted(user, null)).isInstanceOf(NullPointerException.class);
    }
}
