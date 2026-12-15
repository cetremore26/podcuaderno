package com.podcuaderno.metrics.application.service;

import com.podcuaderno.metrics.application.port.in.EraseUsageOfUserCommand;
import com.podcuaderno.metrics.application.port.in.EraseUsageOfUserUseCase;
import com.podcuaderno.metrics.application.port.out.UsageEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class EraseUsageOfUserService implements EraseUsageOfUserUseCase {

    private final UsageEventRepository usageEvents;

    EraseUsageOfUserService(UsageEventRepository usageEvents) {
        this.usageEvents = usageEvents;
    }

    @Override
    public void erase(EraseUsageOfUserCommand command) {
        usageEvents.deleteAllOf(command.userId());
    }
}
