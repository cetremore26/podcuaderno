package com.podcuaderno.notebooks.application.service;

import com.podcuaderno.notebooks.application.port.in.ConceptDraftInput;
import com.podcuaderno.notebooks.application.port.in.ReviseNotebookCommand;
import com.podcuaderno.notebooks.application.port.in.ReviseNotebookUseCase;
import com.podcuaderno.notebooks.application.port.in.RevisedNotebook;
import com.podcuaderno.notebooks.application.port.in.TopicDraftInput;
import com.podcuaderno.notebooks.application.port.out.NotebookRepository;
import com.podcuaderno.notebooks.domain.exception.InvalidNotebookStructureException;
import com.podcuaderno.notebooks.domain.exception.NotebookNotFoundException;
import com.podcuaderno.notebooks.domain.model.ConceptDraft;
import com.podcuaderno.notebooks.domain.model.ConceptId;
import com.podcuaderno.notebooks.domain.model.Notebook;
import com.podcuaderno.notebooks.domain.model.NotebookRevision;
import com.podcuaderno.notebooks.domain.model.SpokenText;
import com.podcuaderno.notebooks.domain.model.Title;
import com.podcuaderno.notebooks.domain.model.TopicDraft;
import com.podcuaderno.notebooks.domain.model.TopicId;
import java.time.Clock;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class ReviseNotebookService implements ReviseNotebookUseCase {

    private final NotebookRepository notebooks;
    private final Clock clock;

    ReviseNotebookService(NotebookRepository notebooks, Clock clock) {
        this.notebooks = notebooks;
        this.clock = clock;
    }

    @Override
    public RevisedNotebook revise(ReviseNotebookCommand command) {
        // Another user's notebook answers exactly like a missing one (HU-06, docs/05 §5.4).
        // The lock makes two saves of the same notebook run one after the other (ADR-0015).
        Notebook notebook = notebooks
                .findByIdForUpdate(command.notebookId())
                .filter(n -> n.isOwnedBy(command.requester()))
                .orElseThrow(() -> new NotebookNotFoundException(command.notebookId()));
        NotebookRevision revision = toRevision(command);
        Set<UUID> newIds = notebook.newIds(revision);
        if (!newIds.isEmpty() && notebooks.containsAnyTopicOrConcept(newIds)) {
            throw new InvalidNotebookStructureException();
        }
        if (notebook.revise(revision, clock.instant())) {
            notebooks.save(notebook);
        }
        return RevisedNotebook.of(notebook);
    }

    private static NotebookRevision toRevision(ReviseNotebookCommand command) {
        return new NotebookRevision(
                command.expectedVersion(),
                command.topics().stream().map(ReviseNotebookService::toDraft).toList());
    }

    private static TopicDraft toDraft(TopicDraftInput topic) {
        return new TopicDraft(
                new TopicId(topic.id()),
                new Title(topic.title()),
                topic.concepts().stream().map(ReviseNotebookService::toDraft).toList());
    }

    private static ConceptDraft toDraft(ConceptDraftInput concept) {
        return new ConceptDraft(
                new ConceptId(concept.id()),
                new Title(concept.title()),
                concept.text(),
                SpokenText.of(concept.spokenText()));
    }
}
