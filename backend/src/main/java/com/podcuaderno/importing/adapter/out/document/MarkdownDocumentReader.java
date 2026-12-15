package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReader;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.ImportLimits;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.util.List;
import org.commonmark.ext.gfm.tables.TablesExtension;
import org.commonmark.parser.Parser;
import org.springframework.stereotype.Component;

/** Markdown with commonmark-java and GFM tables. The tree is walked, never rendered to HTML (ADR-0013). */
@Component
class MarkdownDocumentReader implements DocumentReader {

    private final Parser parser =
            Parser.builder().extensions(List.of(TablesExtension.create())).build();

    @Override
    public DocumentFormat format() {
        return DocumentFormat.MARKDOWN;
    }

    @Override
    public RawDocument read(byte[] content) {
        String text = TextDecoding.decode(content);
        ImportLimits.requireReadableLength(text.length()); // before parsing (R-09)
        MarkdownBlockCollector collector = new MarkdownBlockCollector();
        parser.parse(text).accept(collector);
        return collector.document();
    }
}
