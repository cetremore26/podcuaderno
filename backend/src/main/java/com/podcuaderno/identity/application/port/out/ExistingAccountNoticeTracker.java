package com.podcuaderno.identity.application.port.out;

import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;

/** Remembers when each account was last told that someone tried to register with its email. */
public interface ExistingAccountNoticeTracker {

    /**
     * Records {@code now} as the last notice of the account, atomically, unless {@code ExistingAccountNotice} forbids
     * another one yet.
     *
     * @return true when the notice may be sent
     */
    boolean tryRecord(UserId userId, Instant now);

    /** Undoes {@link #tryRecord} after a failed send, so the retry is not blocked by the cooldown. */
    void forget(UserId userId, Instant recordedAt);
}
