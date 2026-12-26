package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import com.podcuaderno.importing.domain.model.DocumentBlock;
import com.podcuaderno.importing.domain.model.HeadingBlock;
import com.podcuaderno.importing.domain.model.ImportLimits;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import javax.xml.namespace.QName;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.xmlbeans.XmlCursor;
import org.apache.xmlbeans.XmlObject;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTP;

/**
 * Walks the body of a Word document in order and keeps what the student sees as the final version (ADR-0020): text
 * runs, hyperlinks, field results, smart tags, content controls and tracked insertions. Deletions, hidden text and
 * field codes are skipped; comments, headers and footers live in other parts and are never read. Tables, images,
 * text boxes, equations, footnotes and the table of contents are omitted and counted.
 */
final class DocxBodyWalker {

    static final String WORD = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    static final String MARKUP_COMPATIBILITY = "http://schemas.openxmlformats.org/markup-compatibility/2006";
    static final String MATH = "http://schemas.openxmlformats.org/officeDocument/2006/math";

    /** Entries and title of a table of contents: {@code toc N} in Word, {@code Contents N} in LibreOffice. */
    private static final Pattern TABLE_OF_CONTENTS_STYLE = Pattern.compile("(?:toc|contents) ?(?:[1-9]|heading)");

    /** The «Title» style: Word keeps the built-in name in English; other programs may translate it. */
    private static final Pattern TITLE_STYLE = Pattern.compile("title|t[ií]tulo");

    /** Content controls and custom XML can nest; a document that nests deeper than this is not a real one. */
    private static final int MAX_DEPTH = 64;

    private final DocxHeadingLevels headings;
    private final DocxListNumbering numbering;
    private final List<DocumentBlock> blocks = new ArrayList<>();
    private final Map<OmittedElementKind, Integer> omitted = new EnumMap<>(OmittedElementKind.class);
    private final StringBuilder list = new StringBuilder();
    private boolean afterTableOfContents;
    private String title = "";
    private int characters;

    private DocxBodyWalker(XWPFDocument document) {
        this.headings = new DocxHeadingLevels(document.getStyles());
        this.numbering = new DocxListNumbering(document.getNumbering(), headings);
    }

    static RawDocument read(XWPFDocument document) {
        DocxBodyWalker walker = new DocxBodyWalker(document);
        walker.visitBlocks(document.getDocument().getBody(), 0);
        return walker.document();
    }

    private RawDocument document() {
        closeList();
        List<OmittedElement> counts = omitted.entrySet().stream()
                .map(entry -> new OmittedElement(entry.getKey(), entry.getValue()))
                .toList();
        return new RawDocument(blocks, counts, title);
    }

    /** Children of the body, a content control or custom XML: paragraphs, tables and nested containers. */
    private void visitBlocks(XmlObject container, int depth) {
        requireDepth(depth);
        for (XmlObject child : children(container)) {
            switch (wordName(child)) {
                case "p" -> visitParagraph((CTP) child);
                case "tbl" -> omitBlock(OmittedElementKind.TABLE);
                case "sdt" -> {
                    if (isTableOfContents(child)) {
                        omitTableOfContents();
                    } else {
                        visitBlocks(contentOf(child), depth + 1);
                    }
                }
                case "customXml", "ins", "moveTo" -> visitBlocks(child, depth + 1);
                default -> {
                    // section properties, bookmarks, deletions and moved-from content add nothing
                }
            }
        }
    }

    private void visitParagraph(CTP paragraph) {
        if (TABLE_OF_CONTENTS_STYLE.matcher(headings.ownStyleName(paragraph)).matches()) {
            omitTableOfContents();
            return;
        }
        afterTableOfContents = false;
        String text = paragraphText(paragraph);
        int level = headings.levelOf(paragraph);
        if (level != DocxHeadingLevels.BODY_TEXT) {
            closeList();
            blocks.add(new HeadingBlock(Math.min(level, HeadingBlock.MAX_LEVEL), text));
            return;
        }
        if (title.isEmpty()
                && !text.isBlank()
                && TITLE_STYLE.matcher(headings.ownStyleName(paragraph)).matches()) {
            title = text; // the first «Title» names the notebook and is not repeated as a paragraph
            return;
        }
        Optional<String> listPrefix = numbering.prefixOf(paragraph);
        if (listPrefix.isPresent()) {
            addListItem(listPrefix.get(), text);
        } else if (!text.isBlank()) {
            closeList();
            blocks.add(new ParagraphBlock(text));
        }
    }

    /** Consecutive list items form one block, one line per item; blank paragraphs between them do not split it. */
    private void addListItem(String prefix, String text) {
        if (text.isBlank()) {
            return;
        }
        if (!list.isEmpty()) {
            list.append('\n');
        }
        list.append(prefix).append(text.strip());
    }

    private void closeList() {
        if (!list.isEmpty()) {
            blocks.add(new ParagraphBlock(list.toString()));
            list.setLength(0);
        }
    }

    private void omitBlock(OmittedElementKind kind) {
        closeList();
        afterTableOfContents = false;
        omit(kind);
    }

    /** The paragraphs of one table of contents are counted once. */
    private void omitTableOfContents() {
        closeList();
        if (!afterTableOfContents) {
            omit(OmittedElementKind.TABLE_OF_CONTENTS);
        }
        afterTableOfContents = true;
    }

    private void omit(OmittedElementKind kind) {
        omitted.merge(kind, 1, Integer::sum);
    }

    /** A block content control from the «Table of Contents» gallery, as Word and LibreOffice write it. */
    private static boolean isTableOfContents(XmlObject contentControl) {
        for (XmlObject property : children(contentControl)) {
            if ("sdtPr".equals(wordName(property))) {
                for (XmlObject part : children(property)) {
                    if ("docPartObj".equals(wordName(part))) {
                        for (XmlObject gallery : children(part)) {
                            if ("docPartGallery".equals(wordName(gallery))
                                    && attribute(gallery, "val").startsWith("Table of Contents")) {
                                return true;
                            }
                        }
                    }
                }
            }
        }
        return false;
    }

    private String paragraphText(CTP paragraph) {
        StringBuilder text = new StringBuilder();
        appendInline(paragraph, text, 0);
        return text.toString();
    }

    /** Runs and the inline containers that hold them, in document order. */
    private void appendInline(XmlObject parent, StringBuilder text, int depth) {
        requireDepth(depth);
        for (XmlObject child : children(parent)) {
            QName name = nameOf(child);
            if (MARKUP_COMPATIBILITY.equals(name.getNamespaceURI())) {
                appendAlternative(child, text, depth);
                continue;
            }
            if (MATH.equals(name.getNamespaceURI())) {
                if ("oMath".equals(name.getLocalPart()) || "oMathPara".equals(name.getLocalPart())) {
                    omit(OmittedElementKind.EQUATION);
                }
                continue;
            }
            switch (wordName(child)) {
                case "r" -> appendRun(child, text, depth);
                case "hyperlink", "smartTag", "customXml", "ins", "moveTo", "fldSimple", "dir", "bdo" ->
                    appendInline(child, text, depth + 1);
                case "sdt" -> appendInline(contentOf(child), text, depth + 1);
                default -> {
                    // properties, deletions, bookmarks, comment marks and proofing marks add no text
                }
            }
        }
    }

    /** {@code mc:AlternateContent}: the first choice is what Word shows; the fallback repeats it. */
    private void appendAlternative(XmlObject alternate, StringBuilder text, int depth) {
        List<XmlObject> options = children(alternate);
        if (!options.isEmpty()) {
            appendInline(options.getFirst(), text, depth + 1);
        }
    }

    private void appendRun(XmlObject run, StringBuilder text, int depth) {
        if (isHidden(run)) {
            return;
        }
        for (XmlObject child : children(run)) {
            if (MARKUP_COMPATIBILITY.equals(nameOf(child).getNamespaceURI())) {
                List<XmlObject> options = children(child);
                if (!options.isEmpty()) {
                    appendRun(options.getFirst(), text, depth + 1);
                }
                continue;
            }
            switch (wordName(child)) {
                case "t" -> append(text, textOf(child));
                case "tab", "ptab" -> append(text, " ");
                case "br" -> appendBreak(child, text);
                case "cr" -> append(text, "\n");
                case "noBreakHyphen" -> append(text, "-");
                case "drawing", "pict" -> omit(kindOfDrawing(child));
                case "object" -> omit(OmittedElementKind.IMAGE);
                case "footnoteReference", "endnoteReference" -> omit(OmittedElementKind.FOOTNOTE);
                default -> {
                    // deleted text, field codes, symbols and properties are not read
                }
            }
        }
    }

    /** Pictures, charts, SmartArt and shapes are images; a drawing that holds text is a text box. */
    private static OmittedElementKind kindOfDrawing(XmlObject drawing) {
        return containsTextBox(drawing, 0) ? OmittedElementKind.TEXT_BOX : OmittedElementKind.IMAGE;
    }

    private static boolean containsTextBox(XmlObject element, int depth) {
        if (depth > MAX_DEPTH) {
            return false;
        }
        for (XmlObject child : children(element)) {
            String name = nameOf(child).getLocalPart();
            if ("txbxContent".equals(name) || "txbx".equals(name) || containsTextBox(child, depth + 1)) {
                return true;
            }
        }
        return false;
    }

    /** Line breaks become new lines; page and column breaks are ignored. */
    private void appendBreak(XmlObject lineBreak, StringBuilder text) {
        String type = attribute(lineBreak, "type");
        if (type.isEmpty() || "textWrapping".equals(type)) {
            append(text, "\n");
        }
    }

    private void append(StringBuilder text, String value) {
        characters += value.length();
        ImportLimits.requireReadableLength(characters); // stops as soon as the text is too long (R-09)
        text.append(value);
    }

    /** {@code w:vanish} in the run properties, unless it is explicitly turned off. */
    private static boolean isHidden(XmlObject run) {
        for (XmlObject property : children(run)) {
            if ("rPr".equals(wordName(property))) {
                for (XmlObject format : children(property)) {
                    if ("vanish".equals(wordName(format))) {
                        return isOn(attribute(format, "val"));
                    }
                }
            }
        }
        return false;
    }

    private static boolean isOn(String value) {
        return !("0".equals(value) || "false".equals(value) || "off".equals(value));
    }

    /** The {@code w:sdtContent} of a content control, or the control itself when it has none. */
    static XmlObject contentOf(XmlObject contentControl) {
        for (XmlObject child : children(contentControl)) {
            if ("sdtContent".equals(wordName(child))) {
                return child;
            }
        }
        return contentControl;
    }

    static List<XmlObject> children(XmlObject parent) {
        List<XmlObject> children = new ArrayList<>();
        try (XmlCursor cursor = parent.newCursor()) {
            if (cursor.toFirstChild()) {
                do {
                    children.add(cursor.getObject());
                } while (cursor.toNextSibling());
            }
        }
        return children;
    }

    static QName nameOf(XmlObject element) {
        try (XmlCursor cursor = element.newCursor()) {
            return cursor.getName();
        }
    }

    /** The local name of an element of the WordprocessingML namespace, or an empty string. */
    static String wordName(XmlObject element) {
        QName name = nameOf(element);
        return WORD.equals(name.getNamespaceURI()) ? name.getLocalPart() : "";
    }

    static String attribute(XmlObject element, String localName) {
        try (XmlCursor cursor = element.newCursor()) {
            String value = cursor.getAttributeText(new QName(WORD, localName));
            return value == null ? "" : value;
        }
    }

    private static String textOf(XmlObject element) {
        try (XmlCursor cursor = element.newCursor()) {
            return cursor.getTextValue();
        }
    }

    private static void requireDepth(int depth) {
        if (depth > MAX_DEPTH) {
            throw new UnreadableDocumentException();
        }
    }
}
