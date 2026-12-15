package com.podcuaderno.identity.adapter.out.security;

import com.podcuaderno.identity.application.port.out.ExistingAccountNoticeTracker;
import com.podcuaderno.identity.domain.model.ExistingAccountNotice;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.stereotype.Component;

/**
 * Last notice per account, kept in memory like the failed logins: one deployment, and a restart only resets the
 * cooldown (ADR-0009). Keyed by user id, so no email is kept. Old entries are pruned when the map grows beyond
 * {@value #PRUNE_THRESHOLD} accounts.
 */
@Component
class InMemoryExistingAccountNoticeTracker implements ExistingAccountNoticeTracker {

    static final int PRUNE_THRESHOLD = 10_000;

    private final Map<UserId, Instant> lastSent = new ConcurrentHashMap<>();

    @Override
    public boolean tryRecord(UserId userId, Instant now) {
        AtomicBoolean recorded = new AtomicBoolean();
        lastSent.compute(userId, (id, last) -> {
            if (!ExistingAccountNotice.allowsAnother(last, now)) {
                return last;
            }
            recorded.set(true);
            return now;
        });
        if (recorded.get() && lastSent.size() > PRUNE_THRESHOLD) {
            lastSent.values().removeIf(sentAt -> ExistingAccountNotice.allowsAnother(sentAt, now));
        }
        return recorded.get();
    }

    @Override
    public void forget(UserId userId, Instant recordedAt) {
        lastSent.remove(userId, recordedAt);
    }

    int trackedAccounts() {
        return lastSent.size();
    }
}
