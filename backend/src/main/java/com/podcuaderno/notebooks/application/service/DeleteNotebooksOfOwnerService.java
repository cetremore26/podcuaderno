package com.podcuaderno.notebooks.application.service;

import com.podcuaderno.notebooks.application.port.in.DeleteNotebooksOfOwnerCommand;
import com.podcuaderno.notebooks.application.port.in.DeleteNotebooksOfOwnerUseCase;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class DeleteNotebooksOfOwnerService implements DeleteNotebooksOfOwnerUseCase {

    private final NotebookRepository notebooks;

    DeleteNotebooksOfOwnerService(NotebookRepository notebooks) {
        this.notebooks = notebooks;
    }

    @Override
    public void deleteAll(DeleteNotebooksOfOwnerCommand command) {
        notebooks.deleteAllOwnedBy(command.owner());
    }
}
