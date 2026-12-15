package com.podcuaderno.notebooks.application.port.out;

import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface NotebookRepository {

    Optional<Notebook> findById(NotebookId id);

    /**
     * Like {@link #findById}, but locks the notebook until the transaction ends, so two saves of the same notebook
     * never interleave (ADR-0015).
     */
    Optional<Notebook> findByIdForUpdate(NotebookId id);

    /** The owner's notebooks, most recently modified first. */
    List<NotebookSummary> findSummariesByOwner(UserId owner);

    /** Whether any of these ids is a stored topic or concept, of any notebook (ADR-0015). */
    boolean containsAnyTopicOrConcept(Set<UUID> ids);

    /** Inserts a new notebook, or writes the changes of a stored one: title, version, topics and concepts. */
    void save(Notebook notebook);

    /** Deletes the notebook; the database cascades to its topics and concepts. */
    void delete(NotebookId id);

    /** Deletes every notebook of the owner; the database cascades to their topics and concepts (ADR-0017). */
    void deleteAllOwnedBy(UserId owner);
}
