package com.podcuaderno.importing.adapter.in.web;

import com.podcuaderno.importing.application.port.in.ImportDocumentUseCase;
import com.podcuaderno.importing.application.port.in.ImportFileCommand;
import com.podcuaderno.importing.application.port.in.ImportTextCommand;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.Objects;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/imports")
@Tag(
        name = "Imports",
        description = "Preview of pasted text or uploaded .txt, .md and .docx files (HU-07, HU-08, HU-09)."
                + " Nothing is stored. A .docx that is not a Word document answers 422 unreadable-file, and one with"
                + " a password 422 protected-file (ADR-0020).")
class ImportController {

    private final ImportDocumentUseCase importDocument;

    ImportController(ImportDocumentUseCase importDocument) {
        this.importDocument = importDocument;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            summary = "Preview the structure of an uploaded .txt, .md or .docx file",
            description = "The extension gives the format; other extensions, .doc included, answer 422"
                    + " unsupported-file-type. Files over 5 MB answer 413. In Word, Heading 1 and Heading 2 (or their"
                    + " outline levels) are topics and concepts and the Title style is the suggested title. Code"
                    + " blocks, tables, images, HTML, text boxes, equations, footnotes and the table of contents are"
                    + " omitted and counted. A .docx that is not a Word document answers 422 unreadable-file, and one"
                    + " with a password 422 protected-file.")
    ImportPreviewResponse importFile(@RequestPart("file") MultipartFile file) throws IOException {
        String name = Objects.requireNonNullElse(file.getOriginalFilename(), "");
        return ImportPreviewResponse.from(importDocument.importFile(new ImportFileCommand(name, file.getBytes())));
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
            summary = "Preview the structure of pasted text",
            description = "Markdown headings are used when present.")
    ImportPreviewResponse importText(@Valid @RequestBody PastedTextRequest body) {
        return ImportPreviewResponse.from(importDocument.importText(new ImportTextCommand(body.text())));
    }
}
