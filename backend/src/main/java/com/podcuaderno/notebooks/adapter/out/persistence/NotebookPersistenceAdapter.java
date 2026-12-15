package com.podcuaderno.notebooks.adapter.out.persistence;

import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Runs inside the transaction of the calling application service. */
@Component
class NotebookPersistenceAdapter implements NotebookRepository {

    private final NotebookJpaRepository jpa;
    private final NotebookContentsSync contents;

    NotebookPersistenceAdapter(NotebookJpaRepository jpa, NotebookContentsSync contents) {
        this.jpa = jpa;
        this.contents = contents;
    }

    @Override
    public Optional<Notebook> findById(NotebookId id) {
        return jpa.findById(id.value()).map(this::toDomain);
    }

    @Override
    public Optional<Notebook> findByIdForUpdate(NotebookId id) {
        return jpa.findWithLockById(id.value()).map(this::toDomain);
    }

    private Notebook toDomain(NotebookJpaEntity root) {
        return NotebookMapper.toDomain(root, contents.topicsOf(root.getId()), contents.conceptsOf(root.getId()));
    }

    @Override
    public List<NotebookSummary> findSummariesByOwner(UserId owner) {
        return jpa.findByOwnerIdOrderByUpdatedAtDesc(owner.value()).stream()
                .map(NotebookMapper::toSummary)
                .toList();
    }

    @Override
    public boolean containsAnyTopicOrConcept(Set<UUID> ids) {
        return contents.containsAny(ids);
    }

    @Override
    public void save(Notebook notebook) {
        Optional<NotebookJpaEntity> stored = jpa.findById(notebook.id().value());
        if (stored.isPresent()) {
            stored.get().revise(notebook.title().value(), notebook.updatedAt(), notebook.version());
            contents.update(notebook);
        } else {
            jpa.save(NotebookMapper.toNewEntity(notebook));
            contents.insert(notebook);
        }
    }

    @Override
    public void delete(NotebookId id) {
        jpa.deleteNotebook(id.value());
    }

    @Override
    public void deleteAllOwnedBy(UserId owner) {
        jpa.deleteByOwner(owner.value());
    }
}
