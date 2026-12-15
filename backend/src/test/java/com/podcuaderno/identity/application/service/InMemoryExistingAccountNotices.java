package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.out.ExistingAccountNoticeTracker;
import com.podcuaderno.identity.domain.model.ExistingAccountNotice;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/** In-memory fake of {@link ExistingAccountNoticeTracker} for service tests; applies the same domain rule. */
class InMemoryExistingAccountNotices implements ExistingAccountNoticeTracker {

    private final Map<UserId, Instant> lastSent = new HashMap<>();

    @Override
    public boolean tryRecord(UserId userId, Instant now) {
        if (!ExistingAccountNotice.allowsAnother(lastSent.get(userId), now)) {
            return false;
        }
        lastSent.put(userId, now);
        return true;
    }

    @Override
    public void forget(UserId userId, Instant recordedAt) {
        lastSent.remove(userId, recordedAt);
    }

    boolean remembers(UserId userId) {
        return lastSent.containsKey(userId);
    }
}
