package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.ReviseNotebookCommand;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Every topic and concept of a notebook as the editor leaves them, and the version it started from (ADR-0015). */
record NotebookRevisionRequest(
        @NotNull @PositiveOrZero Long version,
        @NotNull @Size(max = 500) List<@NotNull @Valid TopicRevisionRequest> topics) {

    ReviseNotebookCommand toCommand(UserId requester, NotebookId notebookId) {
        return new ReviseNotebookCommand(
                requester,
                notebookId,
                version,
                topics.stream().map(TopicRevisionRequest::toInput).toList());
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "NotebookRevisionRequest[version=" + version + "]";
    }
}
