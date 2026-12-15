package com.podcuaderno.notebooks.domain.model;

import com.podcuaderno.notebooks.domain.exception.NotebookTooLongException;
import com.podcuaderno.notebooks.domain.exception.TooManyConceptsException;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import java.util.stream.Stream;

/**
 * Size of a notebook (RNF-11, ADR-0013 and ADR-0015). Must match {@code ImportLimits} of importing and the
 * {@code limits.ts} files of {@code frontend/src/features/import} and {@code frontend/src/features/editor}: modules do
 * not know each other, so the values are repeated on purpose.
 */
public final class NotebookLimits {

    /**
     * Both the sum of the concept texts and the sum of what is listened to (the text to listen to, or else the text), in
     * UTF-16 code units like JavaScript's {@code length}.
     */
    public static final int MAX_CHARACTERS = 200_000;

    public static final int MAX_TOPICS = 500;
    public static final int MAX_CONCEPTS = 5_000;

    private NotebookLimits() {}

    /** A notebook being created from imported notes (HU-07): nothing has a text to listen to yet. */
    static void requireWithin(List<NewTopic> topics) {
        require(
                topics.size(),
                topics.stream()
                        .flatMap(topic -> topic.concepts().stream())
                        .map(concept ->
                                new Size(concept.text().length(), concept.text().length())));
    }

    /** A notebook revised in the editor (HU-11, HU-12). */
    static void requireWithinTopics(Collection<Topic> topics) {
        require(
                topics.size(),
                topics.stream()
                        .flatMap(topic -> topic.concepts().stream())
                        .map(concept -> new Size(
                                concept.text().length(), concept.textToListen().length())));
    }

    private static void require(int topicCount, Stream<Size> concepts) {
        int conceptCount = 0;
        long text = 0;
        long listened = 0;
        for (Iterator<Size> sizes = concepts.iterator(); sizes.hasNext(); ) {
            Size size = sizes.next();
            conceptCount++;
            text += size.text();
            listened += size.listened();
        }
        if (topicCount > MAX_TOPICS || conceptCount > MAX_CONCEPTS) {
            throw new TooManyConceptsException();
        }
        if (text > MAX_CHARACTERS || listened > MAX_CHARACTERS) {
            throw new NotebookTooLongException();
        }
    }

    private record Size(int text, int listened) {}
}
