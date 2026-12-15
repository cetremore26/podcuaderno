package com.podcuaderno.notebooks.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.Objects;

/** Every notebook of an account that was deleted (HU-04). */
public record DeleteNotebooksOfOwnerCommand(UserId owner) {

    public DeleteNotebooksOfOwnerCommand {
        Objects.requireNonNull(owner, "owner must not be null");
    }
}
