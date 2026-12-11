package com.podcuaderno.importing.adapter.in.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Pasted notes. The size cap is a format guard; the RNF-11 limits are business rules (ADR-0013). */
record PastedTextRequest(@NotBlank @Size(max = 1_000_000) String text) {

    /** Never logs the notes. */
    @Override
    public String toString() {
        return "PastedTextRequest[***]";
    }
}
