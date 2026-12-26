package com.podcuaderno.importing.domain.model;

/** Elements that cannot be listened to, so they are left out of the notebook and reported (ADR-0013, ADR-0020). */
public enum OmittedElementKind {
    CODE_BLOCK,
    IMAGE,
    TABLE,
    HTML,
    /** Word text boxes. */
    TEXT_BOX,
    /** Word equations. */
    EQUATION,
    /** Word footnotes and endnotes, counted by their references in the text. */
    FOOTNOTE,
    /** The automatic table of contents of Word, which would repeat every heading. */
    TABLE_OF_CONTENTS
}
