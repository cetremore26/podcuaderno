package com.podcuaderno.notebooks.application.port.in;

import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;

/** One notebook of the requester with its topics and concepts, read only (HU-07). */
public interface GetNotebookUseCase {

    /** Another user's notebook is reported exactly like a missing one (docs/05 §5.4). */
    Notebook get(UserId requester, NotebookId notebookId);
}
