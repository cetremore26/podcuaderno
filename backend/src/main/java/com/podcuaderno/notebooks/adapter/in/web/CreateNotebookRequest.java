package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.CreateNotebookCommand;
import com.podcuaderno.shared.domain.UserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** Without {@code topics} the notebook is created empty (HU-06); with them, as confirmed from an import (HU-07). */
record CreateNotebookRequest(
        @NotBlank @Size(max = 150) String title,
        @Valid @Size(max = 500) @Nullable List<@NotNull @Valid TopicRequest> topics) {

    CreateNotebookCommand toCommand(UserId owner) {
        return new CreateNotebookCommand(
                owner,
                title,
                topics == null
                        ? List.of()
                        : topics.stream().map(TopicRequest::toInput).toList());
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "CreateNotebookRequest[***]";
    }
}
