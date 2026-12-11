package com.podcuaderno.importing.adapter.out.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.domain.exception.DocumentTooLongException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.HeadingBlock;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class MarkdownDocumentReaderTests {

    private final MarkdownDocumentReader reader = new MarkdownDocumentReader();

    @Test
    void readsMarkdown() {
        assertThat(reader.format()).isEqualTo(DocumentFormat.MARKDOWN);
    }

    @Test
    void hashAndDoubleHashAreHeadingsOfLevelOneAndTwo() {
        RawDocument document = read("# Tema\n\n## Concepto\n\nTexto del concepto.\n");

        assertThat(document.blocks())
                .containsExactly(
                        new HeadingBlock(1, "Tema"),
                        new HeadingBlock(2, "Concepto"),
                        new ParagraphBlock("Texto del concepto."));
        assertThat(document.omitted()).isEmpty();
    }

    @Test
    void setextUnderlinesAreHeadingsToo() {
        assertThat(read("Tema\n====\n\nConcepto\n--------\n").blocks())
                .containsExactly(new HeadingBlock(1, "Tema"), new HeadingBlock(2, "Concepto"));
    }

    @Test
    void aHashInsideAFencedBlockIsNotAHeadingAndTheBlockIsOmitted() {
        RawDocument document = read("Antes\n\n```\n# no es título\n```\n\n    # sangrado\n");

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("Antes"));
        assertThat(document.omitted()).containsExactly(new OmittedElement(OmittedElementKind.CODE_BLOCK, 2));
    }

    @Test
    void inlineMarkupKeepsOnlyItsText() {
        RawDocument document = read("Un *énfasis*, una **negrita**, `código` y un [enlace](https://ejemplo.com).\n"
                + "Sigue la línea.  \nOtra línea con <b>html</b>.");

        assertThat(document.blocks())
                .containsExactly(new ParagraphBlock(
                        "Un énfasis, una negrita, código y un enlace. Sigue la línea.\n" + "Otra línea con html."));
    }

    @Test
    void imagesTablesAndHtmlAreOmittedAndCounted() {
        RawDocument document = read("Texto ![diagrama](d.png) final.\n\n"
                + "| a | b |\n|---|---|\n| 1 | 2 |\n\n"
                + "<div>\nbloque\n</div>\n\n"
                + "![sola](s.png)\n");

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("Texto final."));
        assertThat(document.omitted())
                .containsExactlyInAnyOrder(
                        new OmittedElement(OmittedElementKind.IMAGE, 2),
                        new OmittedElement(OmittedElementKind.TABLE, 1),
                        new OmittedElement(OmittedElementKind.HTML, 1));
    }

    @Test
    void bulletListsAreOneParagraphWithOneLinePerItem() {
        RawDocument document = read("- uno\n- **dos**\n  - anidado\n- tres\n\n  con otro párrafo\n");

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("uno\ndos\nanidado\ntres con otro párrafo"));
    }

    @Test
    void orderedListsKeepTheirNumbersFromTheStart() {
        RawDocument document = read("3. tres\n4. cuatro\n5. ```\n   x\n   ```\n");

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("3. tres\n4. cuatro"));
        assertThat(document.omitted()).containsExactly(new OmittedElement(OmittedElementKind.CODE_BLOCK, 1));
    }

    @Test
    void blocksInsideListItemsAreReadOrOmitted() {
        RawDocument document = read("- > citado\n- # título\n- <div>x</div>\n- ***\n- | a |\n  |---|\n  | 1 |\n");

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("citado\ntítulo"));
        assertThat(document.omitted())
                .containsExactlyInAnyOrder(
                        new OmittedElement(OmittedElementKind.HTML, 1),
                        new OmittedElement(OmittedElementKind.TABLE, 1));
    }

    @Test
    void quotesAreNormalParagraphs() {
        RawDocument document = read("> Una cita\n> larga.\n\n---\n\nDespués.");

        assertThat(document.blocks())
                .containsExactly(new ParagraphBlock("Una cita larga."), new ParagraphBlock("Después."));
    }

    @Test
    void sourcesLongerThan400000CharactersAreRejectedBeforeParsing() {
        byte[] content = "a".repeat(400_001).getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> reader.read(content)).isInstanceOf(DocumentTooLongException.class);
    }

    private RawDocument read(String markdown) {
        return reader.read(markdown.getBytes(StandardCharsets.UTF_8));
    }
}
