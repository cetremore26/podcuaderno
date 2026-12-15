package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.RequestPasswordResetCommand;
import com.podcuaderno.identity.application.port.in.RequestPasswordResetUseCase;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.event.PasswordResetRequested;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.shared.application.port.out.DomainEventPublisher;
import java.time.Clock;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class RequestPasswordResetService implements RequestPasswordResetUseCase {

    private final UserRepository users;
    private final DomainEventPublisher events;
    private final Clock clock;

    RequestPasswordResetService(UserRepository users, DomainEventPublisher events, Clock clock) {
        this.users = users;
        this.events = events;
        this.clock = clock;
    }

    @Override
    public void request(RequestPasswordResetCommand command) {
        // Pending or active: the email is sent asynchronously, so the response never reveals whether the account
        // exists.
        users.findByEmail(new EmailAddress(command.email()))
                .ifPresent(user -> events.publish(new PasswordResetRequested(user.id(), clock.instant())));
    }
}
