package com.podcuaderno.metrics.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.metrics.application.port.in.EraseUsageOfUserCommand;
import com.podcuaderno.metrics.application.port.in.RecordUsageEventCommand;
import com.podcuaderno.metrics.domain.model.UsageEvent;
import com.podcuaderno.metrics.domain.model.UsageEventType;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class RecordUsageEventServiceTests {

    private static final Instant OCCURRED_AT = Instant.parse("2026-12-14T10:00:00Z");

    private final InMemoryUsageEvents stored = new InMemoryUsageEvents();
    private final RecordUsageEventService record = new RecordUsageEventService(stored);

    @Test
    void storesTheEventWithItsOriginalInstant() {
        UserId user = UserId.newId();

        record.record(new RecordUsageEventCommand(user, UsageEventType.USER_REGISTERED, 0, OCCURRED_AT));

        assertThat(stored.all()).singleElement().satisfies(event -> {
            assertThat(event.userId()).isEqualTo(user);
            assertThat(event.type()).isEqualTo(UsageEventType.USER_REGISTERED);
            assertThat(event.characters()).isZero();
            assertThat(event.occurredAt()).isEqualTo(OCCURRED_AT);
        });
    }

    @Test
    void erasingTheUsageOfADeletedUserKeepsEveryoneElses() {
        UserId deleted = UserId.newId();
        UserId other = UserId.newId();
        record.record(new RecordUsageEventCommand(deleted, UsageEventType.USER_REGISTERED, 0, OCCURRED_AT));
        record.record(new RecordUsageEventCommand(deleted, UsageEventType.NOTEBOOK_CREATED, 10, OCCURRED_AT));
        record.record(new RecordUsageEventCommand(other, UsageEventType.USER_REGISTERED, 0, OCCURRED_AT));

        new EraseUsageOfUserService(stored).erase(new EraseUsageOfUserCommand(deleted));

        assertThat(stored.all()).extracting(UsageEvent::userId).containsExactly(other);
    }
}
