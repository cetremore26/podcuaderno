package com.podcuaderno.importing.application.port.in;

import com.podcuaderno.importing.domain.model.DetectedStructure;

/** Previews the structure of notes without storing anything (HU-07, HU-09, docs/05 §5.5). */
public interface ImportDocumentUseCase {

    /** An uploaded {@code .txt}, {@code .md} or {@code .markdown} file. */
    DetectedStructure importFile(ImportFileCommand command);

    /** Pasted text: Markdown when it has {@code #} or {@code ##} headings, plain text otherwise. */
    DetectedStructure importText(ImportTextCommand command);
}
