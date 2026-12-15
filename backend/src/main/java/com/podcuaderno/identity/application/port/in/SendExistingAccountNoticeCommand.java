package com.podcuaderno.identity.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.Objects;

public record SendExistingAccountNoticeCommand(UserId userId) {

    public SendExistingAccountNoticeCommand {
        Objects.requireNonNull(userId, "userId must not be null");
    }
}
