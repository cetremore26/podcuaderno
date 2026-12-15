package com.podcuaderno.metrics.adapter.in.event;

import com.podcuaderno.identity.domain.event.UserDeleted;
import com.podcuaderno.identity.domain.event.UserRegistered;
import com.podcuaderno.metrics.application.port.in.EraseUsageOfUserCommand;
import com.podcuaderno.metrics.application.port.in.EraseUsageOfUserUseCase;
import com.podcuaderno.metrics.application.port.in.RecordUsageEventCommand;
import com.podcuaderno.metrics.application.port.in.RecordUsageEventUseCase;
import com.podcuaderno.metrics.domain.model.UsageEventType;
import com.podcuaderno.notebooks.domain.event.NotebookCreated;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Turns events of other modules into usage events, and erases them when the account is deleted, after the transaction
 * of the other module commits (ADR-0003, ADR-0017).
 */
@Component
class UsageEventListener {

    private final RecordUsageEventUseCase recordUsageEvent;
    private final EraseUsageOfUserUseCase eraseUsageOfUser;

    UsageEventListener(RecordUsageEventUseCase recordUsageEvent, EraseUsageOfUserUseCase eraseUsageOfUser) {
        this.recordUsageEvent = recordUsageEvent;
        this.eraseUsageOfUser = eraseUsageOfUser;
    }

    @ApplicationModuleListener
    void on(UserRegistered event) {
        recordUsageEvent.record(
                new RecordUsageEventCommand(event.userId(), UsageEventType.USER_REGISTERED, 0, event.occurredAt()));
    }

    @ApplicationModuleListener
    void on(NotebookCreated event) {
        recordUsageEvent.record(new RecordUsageEventCommand(
                event.ownerId(), UsageEventType.NOTEBOOK_CREATED, event.characters(), event.occurredAt()));
    }

    @ApplicationModuleListener
    void on(UserDeleted event) {
        eraseUsageOfUser.erase(new EraseUsageOfUserCommand(event.userId()));
    }
}
