package com.podcuaderno.importing.adapter.out.document;

import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.NUMBERING;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.SPANISH_WORD_STYLES;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.docx;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.encrypted;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.item;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.oldWord;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.p;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.run;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.style;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.styled;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.withEntry;
import static com.podcuaderno.importing.adapter.out.document.DocxFixtures.zipWith;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.domain.exception.DocumentTooLongException;
import com.podcuaderno.importing.domain.exception.PasswordProtectedDocumentException;
import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.HeadingBlock;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.ParagraphBlock;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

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
    void theFirstTitleStyleIsTheTitleOfTheDocumentAndIsNotRepeated() {
        RawDocument document = read(styled("Ttulo", "")
                + styled("Ttulo", "Bases de datos")
                + styled("Subttulo", "Segundo semestre")
                + styled("Ttulo", "Otro título")
                + styled("Ttulo1", "Tema"));

        assertThat(document.title()).isEqualTo("Bases de datos");
        assertThat(document.blocks())
                .containsExactly(
                        new ParagraphBlock("Segundo semestre"),
                        new ParagraphBlock("Otro título"),
                        new HeadingBlock(1, "Tema"));
    }

    @Test
    void aDocumentWithoutTitleStyleHasNoTitle() {
        assertThat(read(p("Texto")).title()).isEmpty();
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

    private RawDocument readList(String body) {
        return reader.read(docx(SPANISH_WORD_STYLES, NUMBERING, body));
    }

    @Test
    void consecutiveListItemsAreOneBlockAndDecimalItemsKeepTheirNumber() {
        RawDocument document = readList(p("Pasos:")
                + item(1, 0, "Identifica el infinitivo.")
                + item(1, 0, "Quita la terminación.")
                + p("Y además:")
                + item(2, 0, "Primera idea")
                + p("")
                + item(2, 0, "Segunda idea"));

        assertThat(document.blocks())
                .containsExactly(
                        new ParagraphBlock("Pasos:"),
                        new ParagraphBlock("1. Identifica el infinitivo.\n2. Quita la terminación."),
                        new ParagraphBlock("Y además:"),
                        new ParagraphBlock("Primera idea\nSegunda idea"));
    }

    @Test
    void numbersContinueAcrossParagraphsAndDeeperLevelsStartAgain() {
        RawDocument document = readList(item(1, 0, "Uno")
                + item(1, 1, "letra")
                + item(1, 2, "detalle")
                + item(1, 2, "otro detalle")
                + item(1, 0, "Dos")
                + item(1, 2, "detalle nuevo")
                + p("Pausa")
                + item(1, 0, "Tres")
                + item(3, 0, "Cinco"));

        assertThat(document.blocks())
                .containsExactly(
                        new ParagraphBlock("1. Uno\nletra\n1. detalle\n2. otro detalle\n2. Dos\n1. detalle nuevo"),
                        new ParagraphBlock("Pausa"),
                        new ParagraphBlock("3. Tres\n5. Cinco"));
    }

    @Test
    void aListOfAnUnknownNumberingIsStillAList() {
        RawDocument document = reader.read(docx(SPANISH_WORD_STYLES, null, item(7, 0, "Uno") + item(7, 0, "Dos")));

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("Uno\nDos"));
    }

    @Test
    void aHeadingClosesTheList() {
        RawDocument document = readList(item(2, 0, "Idea") + styled("Ttulo2", "Concepto") + p("Texto"));

        assertThat(document.blocks())
                .containsExactly(
                        new ParagraphBlock("Idea"), new HeadingBlock(2, "Concepto"), new ParagraphBlock("Texto"));
    }

    @Test
    void tablesAreOmittedAndCounted() {
        String table = "<w:tbl><w:tr><w:tc>" + p("Celda") + "</w:tc></w:tr></w:tbl>";

        RawDocument document = read(p("Antes") + table + p("Después") + table);

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("Antes"), new ParagraphBlock("Después"));
        assertThat(document.omitted()).containsExactly(new OmittedElement(OmittedElementKind.TABLE, 2));
    }

    @Test
    void imagesTextBoxesEquationsAndFootnotesAreOmittedAndCounted() {
        String picture = "<w:r><w:drawing><wp:inline><a:graphic><a:graphicData uri=\"pic\"/></a:graphic>"
                + "</wp:inline></w:drawing></w:r>";
        String textBox = "<w:r><mc:AlternateContent><mc:Choice Requires=\"wps\"><w:drawing><wp:anchor><a:graphic>"
                + "<a:graphicData uri=\"wps\"><wps:wsp><wps:txbx><w:txbxContent>" + p("En la caja")
                + "</w:txbxContent></wps:txbx></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing>"
                + "</mc:Choice><mc:Fallback><w:pict><v:shape><v:textbox><w:txbxContent>" + p("En la caja")
                + "</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r>";
        String oldTextBox = "<w:r><w:pict><v:shape><v:textbox><w:txbxContent>" + p("Vieja")
                + "</w:txbxContent></v:textbox></v:shape></w:pict></w:r>";
        String embedded = "<w:r><w:object/></w:r>";
        String equation = "<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>";
        String footnote = "<w:r><w:footnoteReference w:id=\"1\"/></w:r>";
        String endnote = "<w:r><w:endnoteReference w:id=\"2\"/></w:r>";

        RawDocument document = read("<w:p>" + run("La figura") + picture + run(" y la caja") + textBox + "</w:p>"
                + "<w:p>" + oldTextBox + embedded + run("Según") + equation + run(" la fuente") + footnote + endnote
                + "</w:p>");

        assertThat(document.blocks())
                .containsExactly(new ParagraphBlock("La figura y la caja"), new ParagraphBlock("Según la fuente"));
        assertThat(document.omitted())
                .containsExactly(
                        new OmittedElement(OmittedElementKind.IMAGE, 2),
                        new OmittedElement(OmittedElementKind.TEXT_BOX, 2),
                        new OmittedElement(OmittedElementKind.EQUATION, 1),
                        new OmittedElement(OmittedElementKind.FOOTNOTE, 2));
    }

    @Test
    void theTableOfContentsOfWordIsOmittedAndCountedOnce() {
        String contents = "<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val=\"Table of Contents\"/>"
                + "<w:docPartUnique/></w:docPartObj></w:sdtPr><w:sdtContent>" + p("Contenido")
                + styled("TDC1", "Tema 1") + styled("TDC2", "Concepto 1") + "</w:sdtContent></w:sdt>";

        RawDocument document = read(contents + styled("Ttulo1", "Tema 1") + p("Texto"));

        assertThat(document.blocks()).containsExactly(new HeadingBlock(1, "Tema 1"), new ParagraphBlock("Texto"));
        assertThat(document.omitted()).containsExactly(new OmittedElement(OmittedElementKind.TABLE_OF_CONTENTS, 1));
    }

    @Test
    void tableOfContentsParagraphsWithoutAControlAreOmittedAndCountedOncePerTable() {
        String styles = SPANISH_WORD_STYLES
                + style("ContentsHeading", "Contents Heading", "Normal", null, false)
                + style("Contents1", "Contents 1", "Normal", null, false);

        RawDocument document = reader.read(docx(
                styles,
                null,
                styled("ContentsHeading", "Índice")
                        + styled("Contents1", "Tema 1")
                        + styled("TDC1", "Tema 2")
                        + p("Texto")
                        + styled("TDC1", "Otra vez")));

        assertThat(document.blocks()).containsExactly(new ParagraphBlock("Texto"));
        assertThat(document.omitted()).containsExactly(new OmittedElement(OmittedElementKind.TABLE_OF_CONTENTS, 2));
    }

    @Test
    void otherContentControlsAreNotATableOfContents() {
        String control = "<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val=\"Cover Pages\"/></w:docPartObj>"
                + "</w:sdtPr><w:sdtContent>" + p("Portada") + "</w:sdtContent></w:sdt>";

        assertThat(read(control).blocks()).containsExactly(new ParagraphBlock("Portada"));
    }

    private static final String DOCUMENT_PART = "word/document.xml";

    private static String documentPart(String body) {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><w:document" + DocxFixtures.NAMESPACES + "><w:body>" + body
                + "</w:body></w:document>";
    }

    @Test
    void aPictureRenamedToDocxIsUnreadable() {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 13};

        assertThatThrownBy(() -> reader.read(png)).isInstanceOf(UnreadableDocumentException.class);
        assertThatThrownBy(() -> reader.read(new byte[] {'P'})).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void anOldWordFileRenamedToDocxIsUnreadable() {
        assertThatThrownBy(() -> reader.read(oldWord())).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void aBrokenOle2ContainerIsUnreadable() {
        byte[] header = Arrays.copyOf(oldWord(), 600);

        assertThatThrownBy(() -> reader.read(header)).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void aZipWithoutTheWordDocumentIsUnreadable() {
        assertThatThrownBy(() -> reader.read(zipWith("hola.txt", "Hola")))
                .isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void aTruncatedDocumentIsUnreadable() {
        byte[] whole = docx(p("Texto completo"));

        assertThatThrownBy(() -> reader.read(Arrays.copyOf(whole, whole.length / 2)))
                .isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void malformedXmlIsUnreadable() {
        byte[] broken = withEntry(docx(p("Texto")), DOCUMENT_PART, "<w:document><w:body><w:p>");

        assertThatThrownBy(() -> reader.read(broken)).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void aDocumentWithAPasswordIsProtected() {
        byte[] locked = encrypted(docx(p("Secreto")), "candado");

        assertThatThrownBy(() -> reader.read(locked)).isInstanceOf(PasswordProtectedDocumentException.class);
    }

    @Test
    void aZipBombIsUnreadable() {
        String bomb = documentPart("<w:p><w:r><w:t>" + "a".repeat(20_000_000) + "</w:t></w:r></w:p>");

        assertThatThrownBy(() -> reader.read(withEntry(docx(p("Texto")), DOCUMENT_PART, bomb)))
                .isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void externalEntitiesAreNeverResolved(@TempDir Path folder) throws IOException {
        Path secret = Files.writeString(folder.resolve("secreto.txt"), "CONTENIDO-PRIVADO", StandardCharsets.UTF_8);
        String document = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                + "<!DOCTYPE w:document [<!ENTITY secreto SYSTEM \"" + secret.toUri() + "\">]>"
                + documentPart("<w:p><w:r><w:t>&secreto;</w:t></w:r></w:p>").substring(38);

        byte[] attack = withEntry(docx(p("Texto")), DOCUMENT_PART, document);

        assertThatThrownBy(() -> reader.read(attack)).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void readingStopsAsSoonAsTheTextIsTooLong() {
        Random random = new Random(42);
        StringBuilder paragraphs = new StringBuilder();
        for (int paragraph = 0; paragraph < 450; paragraph++) {
            StringBuilder words = new StringBuilder();
            for (int letter = 0; letter < 1_000; letter++) {
                words.append(random.nextInt(6) == 0 ? ' ' : (char) ('a' + random.nextInt(26)));
            }
            paragraphs.append(p(words.toString()));
        }

        assertThatThrownBy(() -> reader.read(docx(paragraphs.toString()))).isInstanceOf(DocumentTooLongException.class);
    }
}
