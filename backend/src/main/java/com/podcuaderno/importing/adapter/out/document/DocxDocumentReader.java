package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReader;
import com.podcuaderno.importing.domain.exception.DocumentTooLongException;
import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;

/**
 * Word with Apache POI (ADR-0020). No exception of the library leaves this class: anything it cannot read is a 422
 * {@code unreadable-file}, never a 500.
 */
@Component
class DocxDocumentReader implements DocumentReader {

    @Override
    public DocumentFormat format() {
        return DocumentFormat.DOCX;
    }

    @Override
    public RawDocument read(byte[] content) {
        try (XWPFDocument document = new XWPFDocument(new ByteArrayInputStream(content))) {
            return DocxBodyWalker.read(document);
        } catch (DocumentTooLongException | UnreadableDocumentException rule) {
            throw rule;
        } catch (IOException | RuntimeException unreadable) {
            throw new UnreadableDocumentException();
        }
    }
}
