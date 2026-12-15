package com.podcuaderno.notebooks.application.port.in;

import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import java.util.List;
import java.util.Objects;

/** Every topic and concept of a notebook as the editor leaves them, and the version it started from (ADR-0015). */
public record ReviseNotebookCommand(
        UserId requester, NotebookId notebookId, long expectedVersion, List<TopicDraftInput> topics) {

    public ReviseNotebookCommand {
        Objects.requireNonNull(requester, "requester must not be null");
        Objects.requireNonNull(notebookId, "notebookId must not be null");
        topics = List.copyOf(Objects.requireNonNull(topics, "topics must not be null"));
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ReviseNotebookCommand[requester=" + requester + ", notebookId=" + notebookId + ", expectedVersion="
                + expectedVersion + ", " + topics.size() + " topics]";
    }
}
