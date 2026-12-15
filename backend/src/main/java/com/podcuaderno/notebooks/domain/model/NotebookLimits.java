package com.podcuaderno.notebooks.domain.model;

import com.podcuaderno.notebooks.domain.exception.NotebookTooLongException;
import com.podcuaderno.notebooks.domain.exception.TooManyConceptsException;
import java.util.Collection;
import java.util.IntSummaryStatistics;
import java.util.List;
import java.util.stream.Stream;

/**
 * Size of a notebook (RNF-11, ADR-0013 and ADR-0015). Must match {@code ImportLimits} of importing and the
 * {@code limits.ts} files of {@code frontend/src/features/import} and {@code frontend/src/features/editor}: modules do
 * not know each other, so the values are repeated on purpose.
 */
public final class NotebookLimits {

    /** The sum of the concept texts, in UTF-16 code units like JavaScript's {@code length}. */
    public static final int MAX_CHARACTERS = 200_000;

    public static final int MAX_TOPICS = 500;
    public static final int MAX_CONCEPTS = 5_000;

    private NotebookLimits() {}

    /** A notebook being created from imported notes (HU-07). */
    static void requireWithin(List<NewTopic> topics) {
        require(
                topics.size(),
                topics.stream().flatMap(topic -> topic.concepts().stream().map(NewConcept::text)));
    }

    /** A notebook revised in the editor (HU-11). */
    static void requireWithinTopics(Collection<Topic> topics) {
        require(
                topics.size(),
                topics.stream().flatMap(topic -> topic.concepts().stream().map(Concept::text)));
    }

    private static void require(int topicCount, Stream<String> texts) {
        IntSummaryStatistics lengths = texts.mapToInt(String::length).summaryStatistics();
        if (topicCount > MAX_TOPICS || lengths.getCount() > MAX_CONCEPTS) {
            throw new TooManyConceptsException();
        }
        if (lengths.getSum() > MAX_CHARACTERS) {
            throw new NotebookTooLongException();
        }
    }
}
