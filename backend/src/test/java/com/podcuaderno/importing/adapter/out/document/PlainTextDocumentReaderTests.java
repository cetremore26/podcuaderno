package com.podcuaderno.importing.adapter.out.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.domain.exception.DocumentTooLongException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class PlainTextDocumentReaderTests {

    private final PlainTextDocumentReader reader = new PlainTextDocumentReader();

    @Test
    void readsPlainText() {
        assertThat(reader.format()).isEqualTo(DocumentFormat.PLAIN_TEXT);
    }

    @Test
    void markupIsNotInterpretedAndBlankLinesSeparateParagraphs() {
        RawDocument document = read("# No es título\n*2*3*4*\n\nSegundo   párrafo.\n");

        assertThat(document.blocks())
                .containsExactly(new ParagraphBlock("# No es título\n*2*3*4*"), new ParagraphBlock("Segundo párrafo."));
        assertThat(document.omitted()).isEmpty();
    }

    @Test
    void withoutBlankLinesEachLineIsAParagraph() {
        assertThat(read("uno\r\ndos\r\n").blocks())
                .containsExactly(new ParagraphBlock("uno"), new ParagraphBlock("dos"));
    }

    @Test
    void sourcesLongerThan400000CharactersAreRejected() {
        byte[] content = "a".repeat(400_001).getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> reader.read(content)).isInstanceOf(DocumentTooLongException.class);
    }

    private RawDocument read(String text) {
        return reader.read(text.getBytes(StandardCharsets.UTF_8));
    }
}
