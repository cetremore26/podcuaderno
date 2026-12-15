package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Bytes of an uploaded text file to a string (ADR-0013): the BOM wins; without it strict UTF-8, then Windows-1252, the
 * ANSI code page of old Notepad files. Binary content is rejected.
 */
final class TextDecoding {

    private static final byte[] UTF8_BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
    private static final byte[] UTF16LE_BOM = {(byte) 0xFF, (byte) 0xFE};
    private static final byte[] UTF16BE_BOM = {(byte) 0xFE, (byte) 0xFF};
    private static final Charset WINDOWS_1252 = Charset.forName("windows-1252");
    private static final char NUL = (char) 0x0000;
    private static final char REPLACEMENT = (char) 0xFFFD;
    private static final double MAX_REPLACEMENT_RATIO = 0.01;

    private TextDecoding() {}

    static String decode(byte[] bytes) {
        String text =
                withBom(bytes).orElseGet(() -> strictUtf8(bytes).orElseGet(() -> new String(bytes, WINDOWS_1252)));
        requireText(text);
        return text;
    }

    private static Optional<String> withBom(byte[] bytes) {
        if (startsWith(bytes, UTF8_BOM)) {
            return Optional.of(decodeAfter(bytes, UTF8_BOM, StandardCharsets.UTF_8));
        }
        if (startsWith(bytes, UTF16LE_BOM)) {
            return Optional.of(decodeAfter(bytes, UTF16LE_BOM, StandardCharsets.UTF_16LE));
        }
        if (startsWith(bytes, UTF16BE_BOM)) {
            return Optional.of(decodeAfter(bytes, UTF16BE_BOM, StandardCharsets.UTF_16BE));
        }
        return Optional.empty();
    }

    /** Malformed sequences become replacement characters, which {@link #requireText} then counts. */
    private static String decodeAfter(byte[] bytes, byte[] bom, Charset charset) {
        return new String(bytes, bom.length, bytes.length - bom.length, charset);
    }

    private static Optional<String> strictUtf8(byte[] bytes) {
        try {
            return Optional.of(StandardCharsets.UTF_8
                    .newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes))
                    .toString());
        } catch (CharacterCodingException notUtf8) {
            return Optional.empty();
        }
    }

    private static boolean startsWith(byte[] bytes, byte[] prefix) {
        if (bytes.length < prefix.length) {
            return false;
        }
        for (int index = 0; index < prefix.length; index++) {
            if (bytes[index] != prefix[index]) {
                return false;
            }
        }
        return true;
    }

    /** NUL bytes mean binary content or UTF-16 without BOM; many replacement characters mean a wrong encoding. */
    private static void requireText(String text) {
        long replacements = 0;
        for (int index = 0; index < text.length(); index++) {
            char character = text.charAt(index);
            if (character == NUL) {
                throw new UnreadableDocumentException();
            }
            if (character == REPLACEMENT) {
                replacements++;
            }
        }
        if (replacements > text.length() * MAX_REPLACEMENT_RATIO) {
            throw new UnreadableDocumentException();
        }
    }
}
