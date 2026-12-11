package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.domain.model.OmittedElementKind;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;
import org.commonmark.ext.gfm.tables.TableBlock;
import org.commonmark.node.Code;
import org.commonmark.node.FencedCodeBlock;
import org.commonmark.node.HardLineBreak;
import org.commonmark.node.Heading;
import org.commonmark.node.HtmlBlock;
import org.commonmark.node.HtmlInline;
import org.commonmark.node.Image;
import org.commonmark.node.IndentedCodeBlock;
import org.commonmark.node.ListBlock;
import org.commonmark.node.Node;
import org.commonmark.node.OrderedList;
import org.commonmark.node.Paragraph;
import org.commonmark.node.SoftLineBreak;
import org.commonmark.node.Text;
import org.commonmark.node.ThematicBreak;

/** Plain text of Markdown nodes, without markup: emphasis keeps its words and links lose their URL (ADR-0013). */
final class InlineText {

    private static final String LIST_ITEM_SEPARATOR = "\n";
    private static final int DEFAULT_START_NUMBER = 1;

    private InlineText() {}

    /** The text of a heading or paragraph; images are omitted and counted, inline HTML is dropped. */
    static String of(Node block, Consumer<OmittedElementKind> omit) {
        StringBuilder text = new StringBuilder();
        appendInlines(block, text, omit);
        return text.toString();
    }

    /** One line per item, numbered from the list's start when ordered; nested lists follow on their own lines. */
    static String ofList(ListBlock list, Consumer<OmittedElementKind> omit) {
        List<String> lines = new ArrayList<>();
        appendList(list, lines, omit);
        return String.join(LIST_ITEM_SEPARATOR, lines);
    }

    private static void appendInlines(Node parent, StringBuilder text, Consumer<OmittedElementKind> omit) {
        for (Node child = parent.getFirstChild(); child != null; child = child.getNext()) {
            switch (child) {
                case Text literal -> text.append(literal.getLiteral());
                case Code code -> text.append(code.getLiteral());
                case SoftLineBreak _ -> text.append(' ');
                case HardLineBreak _ -> text.append('\n');
                case Image _ -> omit.accept(OmittedElementKind.IMAGE);
                case HtmlInline _ -> {
                    // inline HTML is never rendered nor read aloud
                }
                default -> appendInlines(child, text, omit); // emphasis, strong emphasis and links
            }
        }
    }

    private static void appendList(ListBlock list, List<String> lines, Consumer<OmittedElementKind> omit) {
        boolean ordered = list instanceof OrderedList;
        int number = list instanceof OrderedList orderedList
                ? Objects.requireNonNullElse(orderedList.getMarkerStartNumber(), DEFAULT_START_NUMBER)
                : DEFAULT_START_NUMBER;
        for (Node item = list.getFirstChild(); item != null; item = item.getNext()) {
            StringBuilder line = new StringBuilder();
            List<String> nested = new ArrayList<>();
            appendItemContent(item, line, nested, omit);
            if (!line.isEmpty()) {
                lines.add(ordered ? number + ". " + line : line.toString());
            }
            lines.addAll(nested);
            number++;
        }
    }

    /** The paragraphs of an item join with a space; sublists go to the following lines. */
    private static void appendItemContent(
            Node container, StringBuilder line, List<String> nested, Consumer<OmittedElementKind> omit) {
        for (Node child = container.getFirstChild(); child != null; child = child.getNext()) {
            switch (child) {
                case ListBlock sublist -> appendList(sublist, nested, omit);
                case Paragraph _, Heading _ -> appendWord(line, of(child, omit));
                case FencedCodeBlock _, IndentedCodeBlock _ -> omit.accept(OmittedElementKind.CODE_BLOCK);
                case HtmlBlock _ -> omit.accept(OmittedElementKind.HTML);
                case TableBlock _ -> omit.accept(OmittedElementKind.TABLE);
                case ThematicBreak _ -> {
                    // nothing to read
                }
                default -> appendItemContent(child, line, nested, omit); // quotes inside an item
            }
        }
    }

    private static void appendWord(StringBuilder line, String text) {
        if (text.isBlank()) {
            return;
        }
        if (!line.isEmpty()) {
            line.append(' ');
        }
        line.append(text);
    }
}
