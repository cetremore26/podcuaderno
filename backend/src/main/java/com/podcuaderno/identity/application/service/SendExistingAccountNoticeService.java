package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.SendExistingAccountNoticeCommand;
import com.podcuaderno.identity.application.port.in.SendExistingAccountNoticeUseCase;
import com.podcuaderno.identity.application.port.out.EmailSender;
import com.podcuaderno.identity.application.port.out.ExistingAccountNoticeTracker;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.model.User;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class SendExistingAccountNoticeService implements SendExistingAccountNoticeUseCase {

    private final UserRepository users;
    private final ExistingAccountNoticeTracker notices;
    private final EmailSender emailSender;
    private final Clock clock;

    SendExistingAccountNoticeService(
            UserRepository users, ExistingAccountNoticeTracker notices, EmailSender emailSender, Clock clock) {
        this.users = users;
        this.notices = notices;
        this.emailSender = emailSender;
        this.clock = clock;
    }

    @Override
    public void send(SendExistingAccountNoticeCommand command) {
        Instant now = clock.instant();
        users.findById(command.userId())
                .filter(User::isActive)
                .filter(user -> notices.tryRecord(user.id(), now))
                .ifPresent(user -> notify(user, now));
    }

    private void notify(User user, Instant now) {
        try {
            emailSender.sendExistingAccountNotice(user.email());
        } catch (RuntimeException failure) {
            // The event stays incomplete and Modulith retries it; the cooldown must not swallow that retry.
            notices.forget(user.id(), now);
            throw failure;
        }
    }
}
