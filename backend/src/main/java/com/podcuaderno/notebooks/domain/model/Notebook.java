package com.podcuaderno.notebooks.domain.model;

import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Aggregate root: a notebook of one student, with its topics and concepts (HU-06, HU-07). Its version grows with every
 * saved change, so the editor detects changes made elsewhere (HU-11, ADR-0015).
 */
public final class Notebook {

    private final NotebookId id;
    private final UserId owner;
    private final List<Topic> topics;
    private final Instant createdAt;
    private Title title;
    private Instant updatedAt;
    private long version;

    private Notebook(
            NotebookId id,
            UserId owner,
            Title title,
            List<Topic> topics,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.owner = Objects.requireNonNull(owner, "owner must not be null");
        this.title = Objects.requireNonNull(title, "title must not be null");
        this.topics = List.copyOf(Objects.requireNonNull(topics, "topics must not be null"));
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
        if (version < 0) {
            throw new IllegalArgumentException("version must not be negative");
        }
        this.version = version;
    }

    /** A new, empty notebook (HU-06). */
    public static Notebook create(NotebookId id, UserId owner, Title title, Instant now) {
        return create(id, owner, title, List.of(), now);
    }

    /** A new notebook with the structure confirmed from imported notes (HU-07), within the RNF-11 limits. */
    public static Notebook create(NotebookId id, UserId owner, Title title, List<NewTopic> newTopics, Instant now) {
        NotebookLimits.requireWithin(newTopics);
        List<Topic> topics = IntStream.range(0, newTopics.size())
                .mapToObj(position -> newTopics.get(position).toTopic(position))
                .toList();
        return new Notebook(id, owner, title, topics, now, now, 0);
    }

    public static Notebook restore(
            NotebookId id,
            UserId owner,
            Title title,
            List<Topic> topics,
            Instant createdAt,
            Instant updatedAt,
            long version) {
        return new Notebook(id, owner, title, topics, createdAt, updatedAt, version);
    }

    /** Renaming to the same title is not a modification and keeps {@link #updatedAt()} and {@link #version()}. */
    public void rename(Title newTitle, Instant now) {
        Objects.requireNonNull(newTitle, "newTitle must not be null");
        if (!title.equals(newTitle)) {
            title = newTitle;
            updatedAt = Objects.requireNonNull(now, "now must not be null");
            version++;
        }
    }

    /** Characters to listen to: the sum of the concept texts (RNF-11). */
    public int characterCount() {
        return concepts().mapToInt(concept -> concept.text().length()).sum();
    }

    public int conceptCount() {
        return (int) concepts().count();
    }

    private Stream<Concept> concepts() {
        return topics.stream().flatMap(topic -> topic.concepts().stream());
    }

    public boolean isOwnedBy(UserId userId) {
        return owner.equals(userId);
    }

    public NotebookId id() {
        return id;
    }

    public UserId owner() {
        return owner;
    }

    public Title title() {
        return title;
    }

    public List<Topic> topics() {
        return topics;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    /** Grows by one with every saved change (ADR-0015). */
    public long version() {
        return version;
    }
}
