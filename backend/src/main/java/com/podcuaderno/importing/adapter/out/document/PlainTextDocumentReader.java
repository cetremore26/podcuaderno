package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReader;
import com.podcuaderno.importing.domain.model.DocumentBlock;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.ImportLimits;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.Paragraphs;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.util.List;
import org.springframework.stereotype.Component;

/** Plain text: markup is never interpreted, so a {@code .txt} has paragraphs but no headings (ADR-0013). */
@Component
class PlainTextDocumentReader implements DocumentReader {

    @Override
    public DocumentFormat format() {
        return DocumentFormat.PLAIN_TEXT;
    }

    @Override
    public RawDocument read(byte[] content) {
        String text = TextDecoding.decode(content);
        ImportLimits.requireReadableLength(text.length());
        List<DocumentBlock> paragraphs = Paragraphs.split(text).stream()
                .<DocumentBlock>map(ParagraphBlock::new)
                .toList();
        return new RawDocument(paragraphs, List.of());
    }
}
