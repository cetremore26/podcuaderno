package com.podcuaderno.notebooks.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** A topic row with an explicit foreign key, so a topic is never deleted as an orphan of a collection (ADR-0015). */
@Entity
@Table(name = "topics")
class TopicJpaEntity {

    @Id
    private UUID id;

    @Column(name = "notebook_id", nullable = false, updatable = false)
    private UUID notebookId;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private String title;

    protected TopicJpaEntity() {}

    TopicJpaEntity(UUID id, UUID notebookId, int position, String title) {
        this.id = id;
        this.notebookId = notebookId;
        this.position = position;
        this.title = title;
    }

    /** Dirty checking writes the row only if a value really changed. */
    void reposition(int newPosition, String newTitle) {
        this.position = newPosition;
        this.title = newTitle;
    }

    UUID getId() {
        return id;
    }

    UUID getNotebookId() {
        return notebookId;
    }

    int getPosition() {
        return position;
    }

    String getTitle() {
        return title;
    }
}
