package com.podcuaderno.importing.adapter.out.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.importing.domain.exception.UnreadableDocumentException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class TextDecodingTests {

    private static final String TEXT = "Señor árbol";

    @Test
    void decodesUtf8WithoutBom() {
        assertThat(TextDecoding.decode(TEXT.getBytes(StandardCharsets.UTF_8))).isEqualTo(TEXT);
    }

    @Test
    void decodesUtf8WithBomAndDropsIt() {
        byte[] bytes =
                concat(new byte[] {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF}, TEXT.getBytes(StandardCharsets.UTF_8));

        assertThat(TextDecoding.decode(bytes)).isEqualTo(TEXT);
    }

    @Test
    void decodesUtf16LittleEndianWithBom() {
        byte[] bytes = concat(new byte[] {(byte) 0xFF, (byte) 0xFE}, TEXT.getBytes(StandardCharsets.UTF_16LE));

        assertThat(TextDecoding.decode(bytes)).isEqualTo(TEXT);
    }

    @Test
    void decodesUtf16BigEndianWithBom() {
        byte[] bytes = concat(new byte[] {(byte) 0xFE, (byte) 0xFF}, TEXT.getBytes(StandardCharsets.UTF_16BE));

        assertThat(TextDecoding.decode(bytes)).isEqualTo(TEXT);
    }

    @Test
    void fallsBackToWindows1252WhenTheBytesAreNotUtf8() {
        byte[] bytes = TEXT.getBytes(Charset.forName("windows-1252"));

        assertThat(bytes).contains((byte) 0xF1, (byte) 0xE1);
        assertThat(TextDecoding.decode(bytes)).isEqualTo(TEXT);
    }

    @Test
    void rejectsBinaryContent() {
        byte[] bytes = {0x50, 0x4B, 0x03, 0x04, 0x00, 0x00, 0x08, 0x00};

        assertThatThrownBy(() -> TextDecoding.decode(bytes))
                .isInstanceOf(UnreadableDocumentException.class)
                .hasFieldOrPropertyWithValue("code", "unreadable-file");
    }

    @Test
    void rejectsUtf16WithoutBom() {
        assertThatThrownBy(() -> TextDecoding.decode("Apuntes".getBytes(StandardCharsets.UTF_16LE)))
                .isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void rejectsTextWithManyReplacementCharacters() {
        byte[] malformed = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF, 0x61, (byte) 0xC3, 0x62, (byte) 0xC3, 0x63};

        assertThatThrownBy(() -> TextDecoding.decode(malformed)).isInstanceOf(UnreadableDocumentException.class);
    }

    @Test
    void decodesEmptyAndVeryShortContent() {
        assertThat(TextDecoding.decode(new byte[0])).isEmpty();
        assertThat(TextDecoding.decode(new byte[] {0x61})).isEqualTo("a");
    }

    private static byte[] concat(byte[] first, byte[] second) {
        byte[] bytes = new byte[first.length + second.length];
        System.arraycopy(first, 0, bytes, 0, first.length);
        System.arraycopy(second, 0, bytes, first.length, second.length);
        return bytes;
    }
}
