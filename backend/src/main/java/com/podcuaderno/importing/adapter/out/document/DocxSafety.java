package com.podcuaderno.importing.adapter.out.document;

import org.apache.poi.openxml4j.util.ZipSecureFile;

/**
 * Limits of Apache POI against ZIP bombs (ADR-0020, R-17). They are global to POI, which only this adapter uses, and
 * are set when the reader is created. The 5 MiB upload limit and the 400 000 characters of {@code ImportLimits} stay.
 */
final class DocxSafety {

    /** An entry that expands more than 100 times is a ZIP bomb. */
    static final double MIN_INFLATE_RATIO = 0.01;

    static final long MAX_ENTRY_SIZE = 50L * 1024 * 1024;
    static final long MAX_FILE_COUNT = 1_000;
    static final long MAX_TEXT_SIZE = 1_000_000;

    private DocxSafety() {}

    static void apply() {
        ZipSecureFile.setMinInflateRatio(MIN_INFLATE_RATIO);
        ZipSecureFile.setMaxEntrySize(MAX_ENTRY_SIZE);
        ZipSecureFile.setMaxFileCount(MAX_FILE_COUNT);
        ZipSecureFile.setMaxTextSize(MAX_TEXT_SIZE);
    }
}
