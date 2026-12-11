package com.podcuaderno.importing.application.port.out;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.domain.exception.UnsupportedFileTypeException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.util.List;
import org.junit.jupiter.api.Test;

class DocumentReaderFactoryTests {

    @Test
    void picksTheReaderOfEachFormat() {
        DocumentReader plain = reader(DocumentFormat.PLAIN_TEXT);
        DocumentReader markdown = reader(DocumentFormat.MARKDOWN);

        DocumentReaderFactory factory = new DocumentReaderFactory(List.of(plain, markdown));

        assertThat(factory.readerFor(DocumentFormat.PLAIN_TEXT)).isSameAs(plain);
        assertThat(factory.readerFor(DocumentFormat.MARKDOWN)).isSameAs(markdown);
    }

    @Test
    void twoReadersForOneFormatAreAConfigurationError() {
        List<DocumentReader> readers = List.of(reader(DocumentFormat.MARKDOWN), reader(DocumentFormat.MARKDOWN));

        assertThatThrownBy(() -> new DocumentReaderFactory(readers))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MARKDOWN");
    }

    @Test
    void aFormatWithoutReaderIsNotSupported() {
        DocumentReaderFactory factory = new DocumentReaderFactory(List.of(reader(DocumentFormat.PLAIN_TEXT)));

        assertThatThrownBy(() -> factory.readerFor(DocumentFormat.MARKDOWN))
                .isInstanceOf(UnsupportedFileTypeException.class)
                .hasFieldOrPropertyWithValue("code", "unsupported-file-type");
    }

    private static DocumentReader reader(DocumentFormat format) {
        return new DocumentReader() {
            @Override
            public DocumentFormat format() {
                return format;
            }

            @Override
            public RawDocument read(byte[] content) {
                return new RawDocument(List.of(), List.of());
            }
        };
    }
}
