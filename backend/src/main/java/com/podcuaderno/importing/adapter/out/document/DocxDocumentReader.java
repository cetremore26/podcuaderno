package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReader;
import com.podcuaderno.importing.domain.exception.DocumentTooLongException;
import com.podcuaderno.importing.domain.exception.PasswordProtectedDocumentException;
import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import com.podcuaderno.importing.domain.model.DocumentFormat;
import com.podcuaderno.importing.domain.model.RawDocument;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.apache.poi.poifs.filesystem.FileMagic;
import org.apache.poi.poifs.filesystem.POIFSFileSystem;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;

/**
 * Word with Apache POI (ADR-0020). No exception of the library leaves this class: a file that is not a Word document
 * is a 422 {@code unreadable-file} and one with a password a 422 {@code protected-file}, never a 500.
 */
@Component
class DocxDocumentReader implements DocumentReader {

    /** The entry of an encrypted Office file; a {@code .doc} renamed to {@code .docx} does not have it. */
    private static final String ENCRYPTION_ENTRY = "EncryptionInfo";

    DocxDocumentReader() {
        DocxSafety.apply();
    }

    @Override
    public DocumentFormat format() {
        return DocumentFormat.DOCX;
    }

    @Override
    public RawDocument read(byte[] content) {
        FileMagic magic = magicOf(content);
        if (magic == FileMagic.OLE2) {
            throw isEncrypted(content) ? new PasswordProtectedDocumentException() : new UnreadableDocumentException();
        }
        if (magic != FileMagic.OOXML) {
            throw new UnreadableDocumentException();
        }
        try (XWPFDocument document = new XWPFDocument(new ByteArrayInputStream(content))) {
            return DocxBodyWalker.read(document);
        } catch (DocumentTooLongException | UnreadableDocumentException rule) {
            throw rule;
        } catch (IOException | RuntimeException unreadable) {
            throw new UnreadableDocumentException();
        }
    }

    private static FileMagic magicOf(byte[] content) {
        try {
            return FileMagic.valueOf(content);
        } catch (RuntimeException unknown) {
            return FileMagic.UNKNOWN;
        }
    }

    /** Word saves a document with a password as an OLE2 container with the encryption information. */
    private static boolean isEncrypted(byte[] content) {
        try (POIFSFileSystem container = new POIFSFileSystem(new ByteArrayInputStream(content))) {
            return container.getRoot().hasEntry(ENCRYPTION_ENTRY);
        } catch (IOException | RuntimeException unreadable) {
            return false;
        }
    }
}
