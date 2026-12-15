package com.podcuaderno.notebooks.application.service;

import com.podcuaderno.notebooks.application.port.in.NotebookSummary;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookId;
import com.podcuaderno.shared.domain.UserId;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/** In-memory fake of {@link NotebookRepository} for service tests. */
class InMemoryNotebooks implements NotebookRepository {

    private final Map<NotebookId, Notebook> notebooks = new LinkedHashMap<>();
    private int saves;

    @Override
    public Optional<Notebook> findById(NotebookId id) {
        return Optional.ofNullable(notebooks.get(id));
    }

    @Override
    public Optional<Notebook> findByIdForUpdate(NotebookId id) {
        return findById(id);
    }

    @Override
    public List<NotebookSummary> findSummariesByOwner(UserId owner) {
        return notebooks.values().stream()
                .filter(notebook -> notebook.isOwnedBy(owner))
                .sorted(Comparator.comparing(Notebook::updatedAt).reversed())
                .map(NotebookSummary::of)
                .toList();
    }

    @Override
    public boolean containsAnyTopicOrConcept(Set<UUID> ids) {
        return notebooks.values().stream()
                .flatMap(notebook -> notebook.topics().stream())
                .flatMap(topic -> Stream.concat(
                        Stream.of(topic.id().value()),
                        topic.concepts().stream().map(concept -> concept.id().value())))
                .anyMatch(ids::contains);
    }

    @Override
    public void save(Notebook notebook) {
        saves++;
        notebooks.put(notebook.id(), notebook);
    }

    @Override
    public void delete(NotebookId id) {
        notebooks.remove(id);
    }

    @Override
    public void deleteAllOwnedBy(UserId owner) {
        notebooks.values().removeIf(notebook -> notebook.isOwnedBy(owner));
    }

    int count() {
        return notebooks.size();
    }

    int saves() {
        return saves;
    }
}
