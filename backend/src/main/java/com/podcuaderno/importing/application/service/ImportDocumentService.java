package com.podcuaderno.importing.application.service;

import com.podcuaderno.importing.application.port.in.ImportDocumentUseCase;
import com.podcuaderno.importing.application.port.in.ImportFileCommand;
import com.podcuaderno.importing.application.port.in.ImportTextCommand;
import com.podcuaderno.importing.application.port.out.DocumentReaderFactory;
import com.podcuaderno.importing.domain.exception.EmptyDocumentException;
import com.podcuaderno.importing.domain.exception.UnsupportedFileTypeException;
import com.podcuaderno.importing.domain.model.DetectedStructure;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.StructureDetector;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;

/** Reads notes and proposes topics and concepts. Not transactional: nothing is stored (ADR-0013). */
@Service
class ImportDocumentService implements ImportDocumentUseCase {

    private final DocumentReaderFactory readers;

    ImportDocumentService(DocumentReaderFactory readers) {
        this.readers = readers;
    }

    @Override
    public DetectedStructure importFile(ImportFileCommand command) {
        DocumentFormat format =
                DocumentFormat.fromFileName(command.fileName()).orElseThrow(UnsupportedFileTypeException::new);
        if (command.content().length == 0) {
            throw new EmptyDocumentException();
        }
        return StructureDetector.detect(readers.readerFor(format).read(command.content()), command.fileName());
    }

    @Override
    public DetectedStructure importText(ImportTextCommand command) {
        String text = command.text();
        return StructureDetector.detect(
                readers.readerFor(DocumentFormat.sniff(text)).read(text.getBytes(StandardCharsets.UTF_8)));
    }
}
