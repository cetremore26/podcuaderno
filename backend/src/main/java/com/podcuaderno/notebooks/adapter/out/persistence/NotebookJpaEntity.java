package com.podcuaderno.notebooks.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Persistable;

/**
 * The root row of a notebook. Topics and concepts are separate entities with explicit foreign keys, synchronised by id
 * ({@link NotebookContentsSync}). Implements {@link Persistable} so saving a new notebook inserts it without a select.
 */
@Entity
@Table(name = "notebooks")
class NotebookJpaEntity implements Persistable<UUID> {

    @Id
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(nullable = false)
    private String title;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    // Compared by the domain (ADR-0015); not JPA's @Version, which ignores changes to topics and concepts.
    @Column(nullable = false)
    private long version;

    @Transient
    private boolean newRow;

    protected NotebookJpaEntity() {}

    NotebookJpaEntity(UUID id, UUID ownerId, String title, Instant createdAt, Instant updatedAt, long version) {
        this.id = id;
        this.ownerId = ownerId;
        this.title = title;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.version = version;
        this.newRow = true;
    }

    @PostLoad
    @PostPersist
    void markStored() {
        newRow = false;
    }

    @Override
    public boolean isNew() {
        return newRow;
    }

    void revise(String newTitle, Instant newUpdatedAt, long newVersion) {
        this.title = newTitle;
        this.updatedAt = newUpdatedAt;
        this.version = newVersion;
    }

    @Override
    public UUID getId() {
        return id;
    }

    UUID getOwnerId() {
        return ownerId;
    }

    String getTitle() {
        return title;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }

    long getVersion() {
        return version;
    }
}
