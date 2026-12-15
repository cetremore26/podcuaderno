package com.podcuaderno.notebooks.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/**
 * A concept row with an explicit foreign key: moving a concept to another topic updates {@code topic_id} instead of
 * deleting the row (ADR-0015).
 */
@Entity
@Table(name = "concepts")
class ConceptJpaEntity {

    @Id
    private UUID id;

    @Column(name = "topic_id", nullable = false)
    private UUID topicId;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String text;

    protected ConceptJpaEntity() {}

    ConceptJpaEntity(UUID id, UUID topicId, int position, String title, String text) {
        this.id = id;
        this.topicId = topicId;
        this.position = position;
        this.title = title;
        this.text = text;
    }

    /** Dirty checking writes the row only if a value really changed. */
    void moveTo(UUID newTopicId, int newPosition) {
        this.topicId = newTopicId;
        this.position = newPosition;
    }

    void rewrite(String newTitle, String newText) {
        this.title = newTitle;
        this.text = newText;
    }

    UUID getId() {
        return id;
    }

    UUID getTopicId() {
        return topicId;
    }

    int getPosition() {
        return position;
    }

    String getTitle() {
        return title;
    }

    String getText() {
        return text;
    }
}
