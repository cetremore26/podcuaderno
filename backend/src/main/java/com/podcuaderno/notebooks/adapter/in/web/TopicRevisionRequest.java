package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.TopicDraftInput;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** A topic of the editor's snapshot, with its concepts in order. */
record TopicRevisionRequest(
        @NotNull UUID id,
        @NotBlank @Size(max = 150) String title,
        @NotNull @Size(max = 5_000) List<@NotNull @Valid ConceptRevisionRequest> concepts) {

    TopicDraftInput toInput() {
        return new TopicDraftInput(
                id,
                title,
                concepts.stream().map(ConceptRevisionRequest::toInput).toList());
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "TopicRevisionRequest[***]";
    }
}
