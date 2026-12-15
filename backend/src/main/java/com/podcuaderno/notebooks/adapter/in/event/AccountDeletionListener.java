package com.podcuaderno.notebooks.adapter.in.event;

import com.podcuaderno.identity.domain.event.UserDeleted;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebooksOfOwnerCommand;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebooksOfOwnerUseCase;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Erases the notebooks of a deleted account after identity commits the deletion (HU-04, ADR-0017). */
@Component
class AccountDeletionListener {

    private final DeleteNotebooksOfOwnerUseCase deleteNotebooksOfOwner;

    AccountDeletionListener(DeleteNotebooksOfOwnerUseCase deleteNotebooksOfOwner) {
        this.deleteNotebooksOfOwner = deleteNotebooksOfOwner;
    }

    @ApplicationModuleListener
    void on(UserDeleted event) {
        deleteNotebooksOfOwner.deleteAll(new DeleteNotebooksOfOwnerCommand(event.userId()));
    }
}
