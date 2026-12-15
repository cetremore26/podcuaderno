package com.podcuaderno.notebooks.domain.model;

import java.util.List;
import java.util.Objects;

/**
 * Every topic and concept of a notebook as the editor leaves them, and the version the editor started from (ADR-0015).
 */
public record NotebookRevision(long expectedVersion, List<TopicDraft> topics) {

    public NotebookRevision {
        topics = List.copyOf(Objects.requireNonNull(topics, "topics must not be null"));
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "NotebookRevision[expectedVersion=" + expectedVersion + ", " + topics.size() + " topics]";
    }
}
