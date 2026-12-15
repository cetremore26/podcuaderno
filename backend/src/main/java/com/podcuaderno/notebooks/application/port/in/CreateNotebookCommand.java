package com.podcuaderno.notebooks.application.port.in;

import com.podcuaderno.shared.domain.UserId;
import java.util.List;
import java.util.Objects;

/** A new notebook: empty (HU-06) or with the structure confirmed from imported notes (HU-07). */
public record CreateNotebookCommand(UserId owner, String title, List<TopicInput> topics) {

    public CreateNotebookCommand {
        Objects.requireNonNull(owner, "owner must not be null");
        Objects.requireNonNull(title, "title must not be null");
        topics = List.copyOf(Objects.requireNonNull(topics, "topics must not be null"));
    }

    public CreateNotebookCommand(UserId owner, String title) {
        this(owner, title, List.of());
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "CreateNotebookCommand[owner=" + owner + ", " + topics.size() + " topics]";
    }
}
