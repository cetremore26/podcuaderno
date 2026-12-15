package com.podcuaderno.notebooks.application.service;

import com.podcuaderno.notebooks.application.port.in.GetNotebookUseCase;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import com.podcuaderno.notebooks.domain.exception.NotebookNotFoundException;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class GetNotebookService implements GetNotebookUseCase {

    private final NotebookRepository notebooks;

    GetNotebookService(NotebookRepository notebooks) {
        this.notebooks = notebooks;
    }

    @Override
    public Notebook get(UserId requester, NotebookId notebookId) {
        // Another user's notebook answers exactly like a missing one (HU-06, docs/05 §5.4).
        return notebooks
                .findById(notebookId)
                .filter(notebook -> notebook.isOwnedBy(requester))
                .orElseThrow(() -> new NotebookNotFoundException(notebookId));
    }
}
