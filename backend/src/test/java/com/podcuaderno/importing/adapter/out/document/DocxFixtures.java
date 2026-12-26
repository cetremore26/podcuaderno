package com.podcuaderno.importing.adapter.out.document;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import org.apache.poi.openxml4j.exceptions.InvalidFormatException;
import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.poifs.crypt.EncryptionInfo;
import org.apache.poi.poifs.crypt.EncryptionMode;
import org.apache.poi.poifs.crypt.Encryptor;
import org.apache.poi.poifs.filesystem.POIFSFileSystem;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.xmlbeans.XmlException;
import org.apache.xmlbeans.XmlOptions;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTBody;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTNumbering;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTStyles;

/** Word documents built with Apache POI from small pieces of WordprocessingML, one rule per test. */
public final class DocxFixtures {

    static final String NAMESPACES = " xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\""
            + " xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\""
            + " xmlns:m=\"http://schemas.openxmlformats.org/officeDocument/2006/math\""
            + " xmlns:mc=\"http://schemas.openxmlformats.org/markup-compatibility/2006\""
            + " xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\""
            + " xmlns:wps=\"http://schemas.microsoft.com/office/word/2010/wordprocessingShape\""
            + " xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\""
            + " xmlns:v=\"urn:schemas-microsoft-com:vml\"";

    /** The styles of Word in Spanish: the ids are translated, the names of the built-in styles are not. */
    static final String SPANISH_WORD_STYLES = style("Normal", "Normal", null, null, true)
            + style("Ttulo", "Title", "Normal", null, false)
            + style("Subttulo", "Subtitle", "Normal", null, false)
            + style("Ttulo1", "heading 1", "Normal", 0, false)
            + style("Ttulo2", "heading 2", "Normal", 1, false)
            + style("Ttulo3", "heading 3", "Normal", 2, false)
            + style("TDC1", "toc 1", "Normal", null, false)
            + style("TDC2", "toc 2", "Normal", null, false)
            + style("Prrafodelista", "List Paragraph", "Normal", null, false);

    /** Parses the content of the wrapping element into the type, without the element itself. */
    private static final XmlOptions CONTENT_ONLY = new XmlOptions().setLoadReplaceDocumentElement(null);

    /** List 1 is decimal with lettered sub-items, list 2 has bullets and list 3 is list 1 starting at 5. */
    static final String NUMBERING = "<w:abstractNum w:abstractNumId=\"0\">"
            + "<w:lvl w:ilvl=\"0\"><w:start w:val=\"1\"/><w:numFmt w:val=\"decimal\"/><w:lvlText w:val=\"%1.\"/></w:lvl>"
            + "<w:lvl w:ilvl=\"1\"><w:start w:val=\"1\"/><w:numFmt w:val=\"lowerLetter\"/><w:lvlText w:val=\"%2)\"/></w:lvl>"
            + "<w:lvl w:ilvl=\"2\"><w:start w:val=\"1\"/><w:numFmt w:val=\"decimal\"/><w:lvlText w:val=\"%3.\"/></w:lvl>"
            + "</w:abstractNum>"
            + "<w:abstractNum w:abstractNumId=\"1\">"
            + "<w:lvl w:ilvl=\"0\"><w:numFmt w:val=\"bullet\"/><w:lvlText w:val=\"•\"/></w:lvl>"
            + "</w:abstractNum>"
            + "<w:num w:numId=\"1\"><w:abstractNumId w:val=\"0\"/></w:num>"
            + "<w:num w:numId=\"2\"><w:abstractNumId w:val=\"1\"/></w:num>"
            + "<w:num w:numId=\"3\"><w:abstractNumId w:val=\"0\"/>"
            + "<w:lvlOverride w:ilvl=\"0\"><w:startOverride w:val=\"5\"/></w:lvlOverride></w:num>";

    private DocxFixtures() {}

    public static byte[] docx(String body) {
        return docx(SPANISH_WORD_STYLES, null, body);
    }

    public static byte[] docx(String styles, String numbering, String body) {
        try (XWPFDocument document = new XWPFDocument()) {
            if (styles != null) {
                document.createStyles().setStyles(CTStyles.Factory.parse(element("styles", styles), CONTENT_ONLY));
            }
            if (numbering != null) {
                document.createNumbering()
                        .setNumbering(CTNumbering.Factory.parse(element("numbering", numbering), CONTENT_ONLY));
            }
            document.getDocument().setBody(CTBody.Factory.parse(element("body", body), CONTENT_ONLY));
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            document.write(bytes);
            return bytes.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        } catch (XmlException exception) {
            throw new IllegalArgumentException(exception);
        }
    }

    /** The same package with one entry replaced, or added when it is missing. */
    static byte[] withEntry(byte[] docx, String name, String content) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        boolean replaced = false;
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(docx));
                ZipOutputStream out = new ZipOutputStream(bytes)) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                out.putNextEntry(new ZipEntry(entry.getName()));
                if (entry.getName().equals(name)) {
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    replaced = true;
                } else {
                    in.transferTo(out);
                }
                out.closeEntry();
            }
            if (!replaced) {
                out.putNextEntry(new ZipEntry(name));
                out.write(content.getBytes(StandardCharsets.UTF_8));
                out.closeEntry();
            }
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
        return bytes.toByteArray();
    }

    /** A ZIP file with one text entry and nothing of Word. */
    public static byte[] zipWith(String name, String content) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream out = new ZipOutputStream(bytes)) {
            out.putNextEntry(new ZipEntry(name));
            out.write(content.getBytes(StandardCharsets.UTF_8));
            out.closeEntry();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
        return bytes.toByteArray();
    }

    /** The document encrypted as Word does when it is protected with a password: an OLE2 container. */
    public static byte[] encrypted(byte[] docx, String secret) {
        try (POIFSFileSystem container = new POIFSFileSystem()) {
            Encryptor encryptor = new EncryptionInfo(EncryptionMode.standard).getEncryptor();
            encryptor.confirmPassword(secret);
            try (OPCPackage source = OPCPackage.open(new ByteArrayInputStream(docx));
                    OutputStream encryptedStream = encryptor.getDataStream(container)) {
                source.save(encryptedStream);
            }
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            container.writeFilesystem(bytes);
            return bytes.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        } catch (GeneralSecurityException | InvalidFormatException exception) {
            throw new IllegalStateException(exception);
        }
    }

    /** A Word 97-2003 file renamed to {@code .docx}: an OLE2 container without encryption. */
    public static byte[] oldWord() {
        try (POIFSFileSystem container = new POIFSFileSystem()) {
            container.createDocument(new ByteArrayInputStream(new byte[512]), "WordDocument");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            container.writeFilesystem(bytes);
            return bytes.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    static String style(String id, String name, String basedOn, Integer outlineLevel, boolean isDefault) {
        return "<w:style w:type=\"paragraph\" w:styleId=\"" + id + "\"" + (isDefault ? " w:default=\"1\"" : "") + ">"
                + "<w:name w:val=\"" + name + "\"/>"
                + (basedOn == null ? "" : "<w:basedOn w:val=\"" + basedOn + "\"/>")
                + (outlineLevel == null ? "" : "<w:pPr><w:outlineLvl w:val=\"" + outlineLevel + "\"/></w:pPr>")
                + "</w:style>";
    }

    /** A paragraph with one run of text. */
    public static String p(String text) {
        return "<w:p>" + run(text) + "</w:p>";
    }

    /** A paragraph with a style and one run of text. */
    public static String styled(String styleId, String text) {
        return "<w:p><w:pPr><w:pStyle w:val=\"" + styleId + "\"/></w:pPr>" + run(text) + "</w:p>";
    }

    /** An item of a numbered or bulleted list. */
    static String item(int list, int level, String text) {
        return "<w:p><w:pPr><w:pStyle w:val=\"Prrafodelista\"/><w:numPr><w:ilvl w:val=\"" + level + "\"/>"
                + "<w:numId w:val=\"" + list + "\"/></w:numPr></w:pPr>" + run(text) + "</w:p>";
    }

    static String run(String text) {
        return "<w:r><w:t xml:space=\"preserve\">" + text + "</w:t></w:r>";
    }

    private static String element(String name, String content) {
        return "<w:" + name + NAMESPACES + ">" + content + "</w:" + name + ">";
    }
}
