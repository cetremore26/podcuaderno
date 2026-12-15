package com.podcuaderno.identity.adapter.out.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.shared.domain.UserId;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class InMemoryExistingAccountNoticeTrackerTests {

    private static final Instant NOW = Instant.parse("2026-12-15T10:00:00Z");
    private static final UserId ANA = UserId.newId();

    private final InMemoryExistingAccountNoticeTracker tracker = new InMemoryExistingAccountNoticeTracker();

    @Test
    void recordsOneNoticePerAccountWithinTheCooldown() {
        assertThat(tracker.tryRecord(ANA, NOW)).isTrue();
        assertThat(tracker.tryRecord(ANA, NOW.plus(Duration.ofMinutes(14)))).isFalse();
        assertThat(tracker.tryRecord(UserId.newId(), NOW)).isTrue();

        assertThat(tracker.tryRecord(ANA, NOW.plus(Duration.ofMinutes(15)))).isTrue();
        assertThat(tracker.tryRecord(ANA, NOW.plus(Duration.ofMinutes(16)))).isFalse();
    }

    @Test
    void forgetUndoesOnlyTheGivenRecord() {
        tracker.tryRecord(ANA, NOW);

        tracker.forget(ANA, NOW.minusSeconds(1));
        assertThat(tracker.tryRecord(ANA, NOW.plusSeconds(1))).isFalse();

        tracker.forget(ANA, NOW);
        assertThat(tracker.trackedAccounts()).isZero();
        assertThat(tracker.tryRecord(ANA, NOW.plusSeconds(1))).isTrue();
    }

    @Test
    void prunesExpiredAccountsWhenTheMapGrowsTooLarge() {
        Instant old = NOW.minus(Duration.ofHours(1));
        for (int i = 0; i < InMemoryExistingAccountNoticeTracker.PRUNE_THRESHOLD; i++) {
            tracker.tryRecord(UserId.newId(), old);
        }

        tracker.tryRecord(ANA, NOW);

        assertThat(tracker.trackedAccounts()).isOne();
        assertThat(tracker.tryRecord(ANA, NOW.plusSeconds(1))).isFalse();
    }
}
