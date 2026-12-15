package com.podcuaderno.notebooks.domain.model;

import com.podcuaderno.notebooks.domain.exception.InvalidNotebookStructureException;
import com.podcuaderno.notebooks.domain.exception.NotebookChangedException;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Aggregate root: a notebook of one student, with its topics and concepts (HU-06, HU-07). Its version grows with every
 * saved change, so the editor detects changes made elsewhere (HU-11, ADR-0015).
 */
public final class Notebook {

    private final NotebookId id;
    private final UserId owner;
    private final Instant createdAt;
    private List<Topic> topics;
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

    /**
     * Replaces every topic and concept with the ones the editor sent (HU-11, ADR-0015). Positions follow the order of
     * the drafts. Identical contents are not a change, whatever the version, so an exact retry never conflicts.
     *
     * @return whether the contents changed, and so the version grew by one
     * @throws NotebookChangedException if the contents differ and the notebook was saved after the expected version
     */
    public boolean revise(NotebookRevision revision, Instant now) {
        Objects.requireNonNull(revision, "revision must not be null");
        List<Topic> revised = IntStream.range(0, revision.topics().size())
                .mapToObj(position -> revision.topics().get(position).toTopic(position))
                .toList();
        NotebookLimits.requireWithinTopics(revised);
        requireUniqueIds(revised);
        if (revised.equals(topics)) {
            return false;
        }
        if (revision.expectedVersion() != version) {
            throw new NotebookChangedException();
        }
        topics = revised;
        updatedAt = Objects.requireNonNull(now, "now must not be null");
        version++;
        return true;
    }

    private static void requireUniqueIds(List<Topic> topics) {
        Set<UUID> ids = new HashSet<>();
        for (Topic topic : topics) {
            if (!ids.add(topic.id().value())) {
                throw new InvalidNotebookStructureException();
            }
            for (Concept concept : topic.concepts()) {
                if (!ids.add(concept.id().value())) {
                    throw new InvalidNotebookStructureException();
                }
            }
        }
    }

    /**
     * Ids of the revision that are not topics or concepts of this notebook: they must not exist anywhere else. A topic
     * id reused as a concept id, or the other way round, also counts as new.
     */
    public Set<UUID> newIds(NotebookRevision revision) {
        Set<UUID> topicIds = topics.stream().map(topic -> topic.id().value()).collect(Collectors.toSet());
        Set<UUID> conceptIds = concepts().map(concept -> concept.id().value()).collect(Collectors.toSet());
        Set<UUID> newIds = new HashSet<>();
        for (TopicDraft topic : revision.topics()) {
            if (!topicIds.contains(topic.id().value())) {
                newIds.add(topic.id().value());
            }
            topic.concepts().stream()
                    .map(concept -> concept.id().value())
                    .filter(id -> !conceptIds.contains(id))
                    .forEach(newIds::add);
        }
        return newIds;
    }

    /** Characters to listen to: the text to listen to of each concept, or else its text (RNF-11, HU-12). */
    public int characterCount() {
        return concepts().mapToInt(concept -> concept.textToListen().length()).sum();
    }

    /** Characters of the concept texts as written, also limited to 200 000 (ADR-0015). */
    public int textCharacterCount() {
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
