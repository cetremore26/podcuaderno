package com.podcuaderno.importing.adapter.out.document;

import java.math.BigInteger;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.poi.xwpf.usermodel.XWPFStyle;
import org.apache.poi.xwpf.usermodel.XWPFStyles;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTDecimalNumber;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTP;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPPrGeneral;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTStyle;

/**
 * Heading level of a Word paragraph (ADR-0020): its effective outline level, set on the paragraph or inherited along
 * the {@code basedOn} chain of its style; else the built-in style name {@code heading N} (Word keeps it in English
 * even when the interface says «Título 1») or «Título N».
 */
final class DocxHeadingLevels {

    /** Not a heading. */
    static final int BODY_TEXT = 0;

    /** {@code w:outlineLvl} 9 means body text; 0 to 8 are the levels 1 to 9. */
    private static final int OUTLINE_BODY_TEXT = 9;

    /** A broken document could make styles inherit from each other in a loop. */
    private static final int MAX_STYLE_CHAIN = 20;

    private static final Pattern HEADING_NAME = Pattern.compile("(?:heading|t[ií]tulo) ?([1-9])");

    private final XWPFStyles styles;
    private final String defaultStyleId;

    DocxHeadingLevels(XWPFStyles styles) {
        this.styles = styles;
        this.defaultStyleId = styles == null ? null : defaultParagraphStyleId(styles);
    }

    /** The heading level from 1 to 9, or {@link #BODY_TEXT}. */
    int levelOf(CTP paragraph) {
        CTPPr properties = paragraph.getPPr();
        if (properties != null && properties.isSetOutlineLvl()) {
            return fromOutline(properties.getOutlineLvl());
        }
        List<XWPFStyle> chain = styleChain(styleIdOf(paragraph));
        for (XWPFStyle style : chain) {
            CTPPrGeneral styleProperties = style.getCTStyle().getPPr();
            if (styleProperties != null && styleProperties.isSetOutlineLvl()) {
                return fromOutline(styleProperties.getOutlineLvl());
            }
        }
        for (XWPFStyle style : chain) {
            Matcher name = HEADING_NAME.matcher(nameOf(style));
            if (name.matches()) {
                return Integer.parseInt(name.group(1));
            }
        }
        return BODY_TEXT;
    }

    /** The style of the paragraph and the ones it is based on, nearest first. */
    List<XWPFStyle> styleChain(String styleId) {
        List<XWPFStyle> chain = new ArrayList<>();
        if (styles == null) {
            return chain;
        }
        Set<String> seen = new HashSet<>();
        String current = styleId;
        while (current != null && chain.size() < MAX_STYLE_CHAIN && seen.add(current)) {
            XWPFStyle style = styles.getStyle(current);
            if (style == null) {
                break;
            }
            chain.add(style);
            current = style.getBasisStyleID();
        }
        return chain;
    }

    /** The style set on the paragraph, or the default paragraph style. */
    String styleIdOf(CTP paragraph) {
        CTPPr properties = paragraph.getPPr();
        if (properties != null && properties.isSetPStyle()) {
            return properties.getPStyle().getVal();
        }
        return defaultStyleId;
    }

    /** The lower-case name of the style of the paragraph itself, or an empty string. */
    String ownStyleName(CTP paragraph) {
        List<XWPFStyle> chain = styleChain(styleIdOf(paragraph));
        return chain.isEmpty() ? "" : nameOf(chain.getFirst());
    }

    private static int fromOutline(CTDecimalNumber outline) {
        BigInteger value = outline.getVal();
        if (value == null || value.signum() < 0 || value.intValue() >= OUTLINE_BODY_TEXT) {
            return BODY_TEXT;
        }
        return value.intValue() + 1;
    }

    private static String nameOf(XWPFStyle style) {
        String name = style.getName();
        return name == null ? "" : name.strip().toLowerCase(Locale.ROOT);
    }

    private static String defaultParagraphStyleId(XWPFStyles styles) {
        for (XWPFStyle style : styles.getStyles()) {
            CTStyle definition = style.getCTStyle();
            if (style.getType() != null
                    && "paragraph".equals(style.getType().toString())
                    && definition.isSetDefault()
                    && isOn(definition.getDefault())) {
                return style.getStyleId();
            }
        }
        return null;
    }

    private static boolean isOn(Object value) {
        return value instanceof Boolean flag ? flag : "1".equals(String.valueOf(value)) || "true".equals(value);
    }
}
