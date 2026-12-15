package com.podcuaderno.importing.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.adapter.out.document.TestDocumentReaders;
import com.podcuaderno.importing.application.port.in.ImportFileCommand;
import com.podcuaderno.importing.application.port.in.ImportTextCommand;
import com.podcuaderno.importing.domain.exception.EmptyDocumentException;
import com.podcuaderno.importing.domain.exception.UnsupportedFileTypeException;
import com.podcuaderno.importing.domain.model.DetectedConcept;
import com.podcuaderno.importing.domain.model.DetectedStructure;
import com.podcuaderno.importing.domain.model.StructureSource;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class ImportDocumentServiceTests {

    private final ImportDocumentService service = new ImportDocumentService(TestDocumentReaders.factory());

    @Test
    void anUnsupportedExtensionIsRejected() {
        ImportFileCommand command = new ImportFileCommand("clase-3.pdf", bytes("%PDF-1.7"));

        assertThatThrownBy(() -> service.importFile(command)).isInstanceOf(UnsupportedFileTypeException.class);
    }

    @Test
    void anEmptyFileIsRejected() {
        ImportFileCommand command = new ImportFileCommand("vacio.txt", new byte[0]);

        assertThatThrownBy(() -> service.importFile(command)).isInstanceOf(EmptyDocumentException.class);
    }

    @Test
    void aMarkdownFileIsReadWithItsHeadingsAndNamedAfterTheFile() {
        DetectedStructure structure =
                service.importFile(new ImportFileCommand("bases_de_datos.md", bytes("# Tema\n\n## Concepto\n\nTexto")));

        assertThat(structure.suggestedTitle()).isEqualTo("Bases de datos");
        assertThat(structure.source()).isEqualTo(StructureSource.HEADINGS);
        assertThat(structure.topics().getFirst().concepts()).containsExactly(new DetectedConcept("Concepto", "Texto"));
    }

    @Test
    void pastedTextWithHeadingsIsReadAsMarkdown() {
        DetectedStructure structure = service.importText(new ImportTextCommand("# Tema\n\n## *Concepto*\n\nTexto"));

        assertThat(structure.source()).isEqualTo(StructureSource.HEADINGS);
        assertThat(structure.suggestedTitle()).isEqualTo("Tema");
        assertThat(structure.topics().getFirst().concepts()).containsExactly(new DetectedConcept("Concepto", "Texto"));
    }

    @Test
    void pastedTextWithoutHeadingsIsPlainTextSplitByParagraphs() {
        DetectedStructure structure = service.importText(new ImportTextCommand("2*3*4 es 24\n\nOtro *párrafo*"));

        assertThat(structure.source()).isEqualTo(StructureSource.PARAGRAPHS);
        assertThat(structure.suggestedTitle()).isEqualTo("Mis apuntes");
        assertThat(structure.topics().getFirst().concepts())
                .extracting(DetectedConcept::text)
                .containsExactly("2*3*4 es 24", "Otro *párrafo*");
    }

    @Test
    void commandsNeverPrintTheNotes() {
        ImportFileCommand file = new ImportFileCommand("secreto.md", bytes("apuntes privados"));

        assertThat(file.toString()).doesNotContain("secreto", "apuntes").contains("16 bytes");
        assertThat(new ImportTextCommand("apuntes privados").toString()).doesNotContain("apuntes");
        assertThat(file)
                .isEqualTo(new ImportFileCommand("secreto.md", bytes("apuntes privados")))
                .hasSameHashCodeAs(new ImportFileCommand("secreto.md", bytes("apuntes privados")))
                .isNotEqualTo(new ImportFileCommand("secreto.md", bytes("otros")))
                .isNotEqualTo(new ImportFileCommand("otro.md", bytes("apuntes privados")))
                .isNotEqualTo("secreto.md");
    }

    private static byte[] bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }
}
