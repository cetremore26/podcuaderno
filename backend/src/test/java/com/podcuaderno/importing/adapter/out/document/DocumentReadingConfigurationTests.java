package com.podcuaderno.importing.adapter.out.document;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.importing.application.port.out.DocumentReaderFactory;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import java.util.List;
import org.junit.jupiter.api.Test;

class DocumentReadingConfigurationTests {

    @Test
    void theFactoryKnowsEveryReaderOfTheAdapter() {
        DocumentReaderFactory factory = new DocumentReadingConfiguration()
                .documentReaderFactory(
                        List.of(new PlainTextDocumentReader(), new MarkdownDocumentReader(), new DocxDocumentReader()));

        assertThat(factory.readerFor(DocumentFormat.PLAIN_TEXT)).isInstanceOf(PlainTextDocumentReader.class);
        assertThat(factory.readerFor(DocumentFormat.MARKDOWN)).isInstanceOf(MarkdownDocumentReader.class);
        assertThat(factory.readerFor(DocumentFormat.DOCX)).isInstanceOf(DocxDocumentReader.class);
    }
}
