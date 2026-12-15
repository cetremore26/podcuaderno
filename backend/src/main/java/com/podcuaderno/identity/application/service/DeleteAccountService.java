package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.DeleteAccountCommand;
import com.podcuaderno.identity.application.port.in.DeleteAccountUseCase;
import com.podcuaderno.identity.application.port.out.LoginAttemptTracker;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.event.UserDeleted;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.application.port.out.DomainEventPublisher;
import java.time.Clock;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class DeleteAccountService implements DeleteAccountUseCase {

    private final UserRepository users;
    private final LoginAttemptTracker loginAttempts;
    private final DomainEventPublisher events;
    private final Clock clock;

    DeleteAccountService(
            UserRepository users, LoginAttemptTracker loginAttempts, DomainEventPublisher events, Clock clock) {
        this.users = users;
        this.loginAttempts = loginAttempts;
        this.events = events;
        this.clock = clock;
    }

    @Override
    public void delete(DeleteAccountCommand command) {
        Optional<User> found = users.findById(command.requester());
        if (found.isEmpty()) {
            return; // already deleted: the request is idempotent
        }
        User user = found.get();
        user.requireDeletionConfirmedBy(command.confirmationEmail());
        users.delete(user.id()); // the database cascades consents, links and refresh tokens: every session ends
        loginAttempts.clear(user.email());
        events.publish(new UserDeleted(user.id(), clock.instant())); // notebooks and metrics erase their data
    }
}
