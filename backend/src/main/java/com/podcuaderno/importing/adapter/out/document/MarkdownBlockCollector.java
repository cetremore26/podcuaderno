package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.domain.model.DocumentBlock;
import com.podcuaderno.importing.domain.model.HeadingBlock;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.commonmark.ext.gfm.tables.TableBlock;
import org.commonmark.node.AbstractVisitor;
import org.commonmark.node.BulletList;
import org.commonmark.node.CustomBlock;
import org.commonmark.node.FencedCodeBlock;
import org.commonmark.node.Heading;
import org.commonmark.node.HtmlBlock;
import org.commonmark.node.IndentedCodeBlock;
import org.commonmark.node.OrderedList;
import org.commonmark.node.Paragraph;

/**
 * Collects headings and paragraphs; code, tables, images and HTML are omitted and counted. Quotes keep the default
 * visit, so their paragraphs become blocks; thematic breaks add nothing.
 */
final class MarkdownBlockCollector extends AbstractVisitor {

    private final List<DocumentBlock> blocks = new ArrayList<>();
    private final Map<OmittedElementKind, Integer> omitted = new EnumMap<>(OmittedElementKind.class);

    @Override
    public void visit(Heading heading) {
        blocks.add(new HeadingBlock(heading.getLevel(), InlineText.of(heading, this::omit)));
    }

    @Override
    public void visit(Paragraph paragraph) {
        blocks.add(new ParagraphBlock(InlineText.of(paragraph, this::omit)));
    }

    /** A whole list is one paragraph, one line per item; its children are not visited again. */
    @Override
    public void visit(BulletList list) {
        blocks.add(new ParagraphBlock(InlineText.ofList(list, this::omit)));
    }

    @Override
    public void visit(OrderedList list) {
        blocks.add(new ParagraphBlock(InlineText.ofList(list, this::omit)));
    }

    @Override
    public void visit(FencedCodeBlock code) {
        omit(OmittedElementKind.CODE_BLOCK);
    }

    @Override
    public void visit(IndentedCodeBlock code) {
        omit(OmittedElementKind.CODE_BLOCK);
    }

    @Override
    public void visit(HtmlBlock html) {
        omit(OmittedElementKind.HTML);
    }

    @Override
    public void visit(CustomBlock block) {
        if (block instanceof TableBlock) {
            omit(OmittedElementKind.TABLE);
        } else {
            visitChildren(block);
        }
    }

    void omit(OmittedElementKind kind) {
        omitted.merge(kind, 1, Integer::sum);
    }

    RawDocument document() {
        List<OmittedElement> counts = omitted.entrySet().stream()
                .map(entry -> new OmittedElement(entry.getKey(), entry.getValue()))
                .toList();
        return new RawDocument(blocks, counts);
    }
}
