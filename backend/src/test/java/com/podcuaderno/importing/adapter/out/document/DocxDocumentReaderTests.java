package com.podcuaderno.importing.adapter.out.document;

import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.SPANISH_WORD_STYLES;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.docx;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.p;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.run;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.style;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.styled;
import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.HeadingBlock;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import org.junit.jupiter.api.Test;

class DocxDocumentReaderTests {

    private final DocxDocumentReader reader = new DocxDocumentReader();

    private RawDocument read(String body) {
        return reader.read(docx(body));
    }

    @Test
    void readsWord() {
        assertThat(reader.format()).isEqualTo(DocumentFormat.DOCX);
    }

    @Test
    void headingOneAndTwoOfSpanishWordAreTopicsAndConcepts() {
        RawDocument document =
                read(styled("Ttulo1", "Modelo relacional") + styled("Ttulo2", "Tablas") + p("Filas y columnas."));

        assertThat(document.blocks())
                .containsExactly(
                        new HeadingBlock(1, "Modelo relacional"),
                        new HeadingBlock(2, "Tablas"),
                        new ParagraphBlock("Filas y columnas."));
    }

    @Test
    void textBeforeTheFirstHeadingIsKept() {
        assertThat(read(p("Apuntes de la clase.") + styled("Ttulo1", "Tema")).blocks())
                .containsExactly(new ParagraphBlock("Apuntes de la clase."), new HeadingBlock(1, "Tema"));
    }

    @Test
    void headingThreeAndDeeperStayAsHeadingsUpToSix() {
        String styles = SPANISH_WORD_STYLES + style("Ttulo8", "heading 8", "Normal", 7, false);

        RawDocument document =
                reader.read(docx(styles, null, styled("Ttulo3", "Detalle") + styled("Ttulo8", "Muy profundo")));

        assertThat(document.blocks())
                .containsExactly(new HeadingBlock(3, "Detalle"), new HeadingBlock(6, "Muy profundo"));
    }

    @Test
    void aBuiltInHeadingNameWithoutOutlineLevelIsAHeading() {
        String styles = style("Heading1", "heading 1", null, null, false)
                + style("Ttulo2", "Título 2", null, null, false)
                + style("Comentario", "Comentario", null, null, false);

        RawDocument document = reader.read(docx(
                styles,
                null,
                styled("Heading1", "Tema") + styled("Ttulo2", "Concepto") + styled("Comentario", "Texto")));

        assertThat(document.blocks())
                .containsExactly(
                        new HeadingBlock(1, "Tema"), new HeadingBlock(2, "Concepto"), new ParagraphBlock("Texto"));
    }

    @Test
    void aCustomStyleBasedOnHeadingOneInheritsItsOutlineLevel() {
        String styles = SPANISH_WORD_STYLES + style("MiTema", "Mi tema", "Ttulo1", null, false);

        assertThat(reader.read(docx(styles, null, styled("MiTema", "Tema propio")))
                        .blocks())
                .containsExactly(new HeadingBlock(1, "Tema propio"));
    }

    @Test
    void theOutlineLevelOfTheParagraphWinsOverItsStyle() {
        String direct = "<w:p><w:pPr><w:outlineLvl w:val=\"1\"/></w:pPr>" + run("Concepto") + "</w:p>";
        String bodyText = "<w:p><w:pPr><w:pStyle w:val=\"Ttulo1\"/><w:outlineLvl w:val=\"9\"/></w:pPr>"
                + run("No es tema") + "</w:p>";

        assertThat(read(direct + bodyText).blocks())
                .containsExactly(new HeadingBlock(2, "Concepto"), new ParagraphBlock("No es tema"));
    }

    @Test
    void stylesThatInheritFromEachOtherInALoopAreNotHeadings() {
        String styles = style("A", "A", "B", null, false) + style("B", "B", "A", null, false);

        assertThat(reader.read(docx(styles, null, styled("A", "Texto"))).blocks())
                .containsExactly(new ParagraphBlock("Texto"));
    }

    @Test
    void aDocumentWithoutStylesIsReadAsParagraphs() {
        assertThat(reader.read(docx(null, null, p("Uno") + p("Dos"))).blocks())
                .containsExactly(new ParagraphBlock("Uno"), new ParagraphBlock("Dos"));
    }

    @Test
    void insertionsAreKeptAndDeletionsAreDropped() {
        String body = "<w:p>" + run("La ")
                + "<w:ins w:id=\"1\" w:author=\"Ana\">" + run("nueva ") + "</w:ins>"
                + "<w:del w:id=\"2\" w:author=\"Ana\"><w:r><w:delText>vieja </w:delText></w:r></w:del>"
                + run("versión.") + "</w:p>";

        assertThat(read(body).blocks()).containsExactly(new ParagraphBlock("La nueva versión."));
    }

    @Test
    void hiddenTextIsDropped() {
        String body = "<w:p>" + run("Visible")
                + "<w:r><w:rPr><w:vanish/></w:rPr><w:t xml:space=\"preserve\"> oculto</w:t></w:r>"
                + "<w:r><w:rPr><w:vanish w:val=\"false\"/></w:rPr><w:t xml:space=\"preserve\"> y esto sí</w:t></w:r>"
                + "</w:p>";

        assertThat(read(body).blocks()).containsExactly(new ParagraphBlock("Visible y esto sí"));
    }

    @Test
    void lineBreaksAndTabsBecomeNewLinesAndSpaces() {
        String body = "<w:p><w:r><w:t>Uno</w:t><w:br/><w:t>Dos</w:t><w:tab/><w:t>tres</w:t><w:cr/>"
                + "<w:t>cuatro</w:t><w:br w:type=\"page\"/><w:t>-cinco</w:t><w:noBreakHyphen/><w:t>seis</w:t></w:r></w:p>";

        assertThat(read(body).blocks()).containsExactly(new ParagraphBlock("Uno\nDos tres\ncuatro-cinco-seis"));
    }

    @Test
    void hyperlinksSmartTagsAndContentControlsKeepTheirText() {
        String body = "<w:p><w:hyperlink r:id=\"rId99\">" + run("Wikipedia") + "</w:hyperlink>"
                + "<w:smartTag w:uri=\"x\" w:element=\"place\">" + run(" Bogotá") + "</w:smartTag>"
                + "<w:sdt><w:sdtPr/><w:sdtContent>" + run(" control") + "</w:sdtContent></w:sdt></w:p>"
                + "<w:sdt><w:sdtPr/><w:sdtContent>" + p("En un bloque") + "</w:sdtContent></w:sdt>";

        assertThat(read(body).blocks())
                .containsExactly(new ParagraphBlock("Wikipedia Bogotá control"), new ParagraphBlock("En un bloque"));
    }

    @Test
    void fieldsShowTheirResultAndNotTheirCode() {
        String body = "<w:p>" + run("Página ")
                + "<w:r><w:fldChar w:fldCharType=\"begin\"/></w:r>"
                + "<w:r><w:instrText xml:space=\"preserve\"> PAGE </w:instrText></w:r>"
                + "<w:r><w:fldChar w:fldCharType=\"separate\"/></w:r>"
                + run("3")
                + "<w:r><w:fldChar w:fldCharType=\"end\"/></w:r>"
                + "<w:fldSimple w:instr=\" NUMPAGES \">" + run(" de 9") + "</w:fldSimple></w:p>";

        assertThat(read(body).blocks()).containsExactly(new ParagraphBlock("Página 3 de 9"));
    }

    @Test
    void theFirstChoiceOfAlternateContentIsReadOnce() {
        String body = "<w:p><mc:AlternateContent><mc:Choice Requires=\"w14\">" + run("Elegido")
                + "</mc:Choice><mc:Fallback>" + run("Repetido") + "</mc:Fallback></mc:AlternateContent></w:p>";

        assertThat(read(body).blocks()).containsExactly(new ParagraphBlock("Elegido"));
    }
}
