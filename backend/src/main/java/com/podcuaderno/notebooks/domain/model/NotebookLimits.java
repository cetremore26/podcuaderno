package com.podcuaderno.notebooks.domain.model;

import com.podcuaderno.notebooks.domain.exception.NotebookTooLongException;
import com.podcuaderno.notebooks.domain.exception.TooManyConceptsException;
import java.util.List;

/**
 * Size of a notebook (RNF-11, ADR-0013). Must match {@code ImportLimits} of importing and
 * {@code frontend/src/features/import/model/limits.ts}: modules do not know each other, so the values are repeated on
 * purpose.
 */
public final class NotebookLimits {

    /** The sum of the concept texts, in UTF-16 code units like JavaScript's {@code length}. */
    public static final int MAX_CHARACTERS = 200_000;

    public static final int MAX_TOPICS = 500;
    public static final int MAX_CONCEPTS = 5_000;

    private NotebookLimits() {}

    static void requireWithin(List<NewTopic> topics) {
        int concepts = 0;
        long characters = 0;
        for (NewTopic topic : topics) {
            concepts += topic.concepts().size();
            for (NewConcept concept : topic.concepts()) {
                characters += concept.text().length();
            }
        }
        if (topics.size() > MAX_TOPICS || concepts > MAX_CONCEPTS) {
            throw new TooManyConceptsException();
        }
        if (characters > MAX_CHARACTERS) {
            throw new NotebookTooLongException();
        }
    }
}
