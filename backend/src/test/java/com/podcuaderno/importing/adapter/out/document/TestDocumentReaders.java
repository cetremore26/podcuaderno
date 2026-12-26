package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReaderFactory;
import java.util.List;

/** The real readers for tests outside this package, without starting Spring. */
public final class TestDocumentReaders {

    private TestDocumentReaders() {}

    public static DocumentReaderFactory factory() {
        return new DocumentReadingConfiguration()
                .documentReaderFactory(
                        List.of(new PlainTextDocumentReader(), new MarkdownDocumentReader(), new DocxDocumentReader()));
    }
}
