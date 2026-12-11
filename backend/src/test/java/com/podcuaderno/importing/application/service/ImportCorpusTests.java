package com.podcuaderno.importing.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.importing.adapter.out.document.TestDocumentReaders;
import com.podcuaderno.importing.application.port.in.ImportFileCommand;
import com.podcuaderno.importing.domain.model.DetectedStructure;
import com.podcuaderno.importing.domain.model.OmittedElement;
import com.podcuaderno.importing.domain.model.OmittedElementKind;
import com.podcuaderno.importing.domain.model.StructureSource;
import java.io.IOException;
import java.io.InputStream;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Preliminary evidence of OE-1: ten synthetic documents, each detected as a student would expect. */
class ImportCorpusTests {

    private final ImportDocumentService service = new ImportDocumentService(TestDocumentReaders.factory());

    @ParameterizedTest(name = "{0}")
    @CsvSource(delimiter = '|', textBlock = """
                01-solo-temas.md             | HEADINGS   | 3 | 3 | Modelo relacional | Modelo relacional
                02-temas-y-conceptos.md      | HEADINGS   | 2 | 3 | Modelo relacional | Tablas
                03-solo-conceptos.md         | HEADINGS   | 1 | 4 | 03 solo conceptos | Célula
                04-preambulo.md              | HEADINGS   | 2 | 3 | Introducción      | Introducción
                05-parrafos.txt              | PARAGRAPHS | 1 | 3 | 05 parrafos       | La fotosíntesis convierte la luz del
                06-una-linea-por-parrafo.txt | PARAGRAPHS | 1 | 5 | 06 una linea por parrafo | Newton formuló tres leyes del movimiento
                07-listas.md                 | HEADINGS   | 1 | 2 | Verbos irregulares | Presente
                08-codigo-y-tabla.md         | HEADINGS   | 1 | 2 | Programación      | Variables
                09-setext.md                 | HEADINGS   | 1 | 2 | Química orgánica  | Hidrocarburos
                10-windows-1252.txt          | PARAGRAPHS | 1 | 3 | 10 windows 1252   | Señales de tránsito
                """)
    void detectsTheExpectedStructure(
            String file, StructureSource source, int topics, int concepts, String firstTopic, String firstConcept)
            throws IOException {
        DetectedStructure structure = detect(file);

        assertThat(structure.source()).isEqualTo(source);
        assertThat(structure.topicCount()).isEqualTo(topics);
        assertThat(structure.conceptCount()).isEqualTo(concepts);
        assertThat(structure.topics().getFirst().title()).isEqualTo(firstTopic);
        assertThat(structure.topics().getFirst().concepts().getFirst().title()).isEqualTo(firstConcept);
    }

    @Test
    void codeBlocksAndTablesAreReportedAndNeverBecomeHeadings() throws IOException {
        DetectedStructure structure = detect("08-codigo-y-tabla.md");

        assertThat(structure.omitted())
                .containsExactly(
                        new OmittedElement(OmittedElementKind.CODE_BLOCK, 1),
                        new OmittedElement(OmittedElementKind.TABLE, 1));
        assertThat(structure.topics().getFirst().concepts().get(1).text()).isEqualTo("Cada valor tiene un tipo.");
    }

    @Test
    void listsKeepOneLinePerItemAndTheirNumbers() throws IOException {
        DetectedStructure structure = detect("07-listas.md");

        assertThat(structure.topics().getFirst().concepts().get(1).text())
                .isEqualTo(
                        "1. Identifica el infinitivo.\n2. Quita la terminación.\n3. Agrega la terminación del tiempo.");
    }

    private DetectedStructure detect(String file) throws IOException {
        try (InputStream content =
                Objects.requireNonNull(getClass().getResourceAsStream("/importing/corpus/" + file), file)) {
            return service.importFile(new ImportFileCommand(file, content.readAllBytes()));
        }
    }
}
