package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.DeleteAccountCommand;
import com.podcuaderno.shared.domain.UserId;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The email the student typed to confirm the deletion; the domain compares it with the account's (HU-04). */
record AccountDeletionRequest(@NotBlank @Size(max = 254) String email) {

    DeleteAccountCommand toCommand(UserId requester) {
        return new DeleteAccountCommand(requester, email);
    }

    @Override
    public String toString() {
        return "AccountDeletionRequest[***]";
    }
}
