package com.podcuaderno.importing.application.port.out;

import com.podcuaderno.importing.domain.exception.UnsupportedFileTypeException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Picks the reader of a format among the strategies available at runtime (ADR-0013). Plain Java: the document
 * adapter builds it with every {@link DocumentReader} it provides.
 */
public final class DocumentReaderFactory {

    private final Map<DocumentFormat, DocumentReader> readers;

    public DocumentReaderFactory(List<DocumentReader> available) {
        Map<DocumentFormat, DocumentReader> byFormat = new EnumMap<>(DocumentFormat.class);
        for (DocumentReader reader : available) {
            if (byFormat.putIfAbsent(reader.format(), reader) != null) {
                throw new IllegalStateException("Two readers for " + reader.format());
            }
        }
        this.readers = Collections.unmodifiableMap(byFormat);
    }

    public DocumentReader readerFor(DocumentFormat format) {
        DocumentReader reader = readers.get(format);
        if (reader == null) {
            throw new UnsupportedFileTypeException();
        }
        return reader;
    }
}
