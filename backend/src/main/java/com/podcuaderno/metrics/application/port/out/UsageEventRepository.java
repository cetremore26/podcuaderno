package com.podcuaderno.metrics.application.port.out;

import com.podcuaderno.metrics.domain.model.UsageEvent;
import com.podcuaderno.shared.domain.UserId;

public interface UsageEventRepository {

    void save(UsageEvent event);

    /** Deletes every usage event of the user (ADR-0017). */
    void deleteAllOf(UserId userId);
}
