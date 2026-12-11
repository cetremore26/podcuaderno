package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.TopicInput;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** A topic of a new notebook. Its concepts may be empty. */
record TopicRequest(
        @NotBlank @Size(max = 150) String title,
        @NotNull @Size(max = 5_000) List<@NotNull @Valid ConceptRequest> concepts) {

    TopicInput toInput() {
        return new TopicInput(
                title, concepts.stream().map(ConceptRequest::toInput).toList());
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "TopicRequest[***]";
    }
}
