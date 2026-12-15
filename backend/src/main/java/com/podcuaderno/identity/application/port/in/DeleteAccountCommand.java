package com.podcuaderno.identity.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.Objects;

/** Deletes the requester's account once the typed email matches it (HU-04). */
public record DeleteAccountCommand(UserId requester, String confirmationEmail) {

    public DeleteAccountCommand {
        Objects.requireNonNull(requester, "requester must not be null");
        Objects.requireNonNull(confirmationEmail, "confirmationEmail must not be null");
    }

    @Override
    public String toString() {
        return "DeleteAccountCommand[requester=" + requester + ", ***]";
    }
}
