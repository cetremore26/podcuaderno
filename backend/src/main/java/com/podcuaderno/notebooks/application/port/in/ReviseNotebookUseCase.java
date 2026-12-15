package com.podcuaderno.notebooks.application.port.in;

/** Saves the topics and concepts of a notebook from the editor, detecting changes made elsewhere (HU-11). */
public interface ReviseNotebookUseCase {

    /** Another user's notebook is reported exactly like a missing one (docs/05 §5.4). */
    RevisedNotebook revise(ReviseNotebookCommand command);
}
