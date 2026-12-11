package com.podcuaderno.notebooks.adapter.in.web;

import com.podcuaderno.notebooks.application.port.in.ConceptInput;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A concept of a new notebook. Its text may be empty; the notebook limits are checked by the domain. */
record ConceptRequest(
        @NotBlank @Size(max = 150) String title,
        @NotNull @Size(max = 200_000) String text) {

    ConceptInput toInput() {
        return new ConceptInput(title, text);
    }

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "ConceptRequest[***]";
    }
}
