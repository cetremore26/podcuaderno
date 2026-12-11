package com.podcuaderno.importing.application.port.out;

import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.RawDocument;

/** Strategy for each file format (docs/05 §5.5). HU-08 adds a DOCX reader without touching the service. */
public interface DocumentReader {

    DocumentFormat format();

    /** Reads the bytes into clean blocks; rejects unreadable content with a business rule violation. */
    RawDocument read(byte[] content);
}
