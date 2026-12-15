package com.podcuaderno.metrics.application.service;

import com.podcuaderno.metrics.application.port.out.UsageEventRepository;
import com.podcuaderno.metrics.domain.model.UsageEvent;
import com.podcuaderno.shared.domain.UserId;
import java.util.ArrayList;
import java.util.List;

/** In-memory fake of {@link UsageEventRepository} for service tests. */
class InMemoryUsageEvents implements UsageEventRepository {

    private final List<UsageEvent> events = new ArrayList<>();

    @Override
    public void save(UsageEvent event) {
        events.add(event);
    }

    @Override
    public void deleteAllOf(UserId userId) {
        events.removeIf(event -> event.userId().equals(userId));
    }

    List<UsageEvent> all() {
        return List.copyOf(events);
    }
}
