package com.podcuaderno.importing.adapter.out.document;

import java.math.BigInteger;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.apache.poi.xwpf.usermodel.XWPFAbstractNum;
import org.apache.poi.xwpf.usermodel.XWPFNum;
import org.apache.poi.xwpf.usermodel.XWPFNumbering;
import org.apache.poi.xwpf.usermodel.XWPFStyle;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTDecimalNumber;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTLvl;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTNumLvl;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTNumPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTP;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPPrGeneral;

/**
 * Numbered and bulleted paragraphs (ADR-0020, the same rule as Markdown in ADR-0013): each item is a line without its
 * bullet, and the items of a decimal level keep «N.». Counters follow Word: one per list and level, they continue
 * across other paragraphs, and a deeper level starts again after an item of a higher one.
 */
final class DocxListNumbering {

    private static final int LEVELS = 9;
    private static final String DECIMAL = "decimal";

    private final XWPFNumbering numbering;
    private final DocxHeadingLevels styles;
    private final Map<BigInteger, Integer[]> counters = new HashMap<>();

    DocxListNumbering(XWPFNumbering numbering, DocxHeadingLevels styles) {
        this.numbering = numbering;
        this.styles = styles;
    }

    /**
     * Empty when the paragraph is not a list item; else the prefix of its line: «N. » for a decimal level and an
     * empty string for bullets and every other format.
     */
    Optional<String> prefixOf(CTP paragraph) {
        Item item = itemOf(paragraph);
        if (item == null) {
            return Optional.empty();
        }
        CTLvl level = levelDefinition(item);
        int number = count(item, startOf(item, level));
        boolean decimal = level != null && (level.getNumFmt() == null || isDecimal(level));
        return Optional.of(decimal ? number + ". " : "");
    }

    private Item itemOf(CTP paragraph) {
        CTPPr properties = paragraph.getPPr();
        BigInteger numberingId = null;
        BigInteger levelIndex = null;
        if (properties != null && properties.isSetNumPr()) {
            CTNumPr direct = properties.getNumPr();
            numberingId = valueOf(direct.getNumId());
            levelIndex = valueOf(direct.getIlvl());
        }
        if (numberingId == null || levelIndex == null) {
            CTNumPr inherited = inheritedNumbering(paragraph);
            if (inherited != null) {
                numberingId = numberingId == null ? valueOf(inherited.getNumId()) : numberingId;
                levelIndex = levelIndex == null ? valueOf(inherited.getIlvl()) : levelIndex;
            }
        }
        if (numberingId == null || numberingId.signum() <= 0) {
            return null; // numId 0 removes the numbering
        }
        int level = levelIndex == null ? 0 : Math.clamp(levelIndex.intValue(), 0, LEVELS - 1);
        return new Item(numberingId, level);
    }

    private CTNumPr inheritedNumbering(CTP paragraph) {
        List<XWPFStyle> chain = styles.styleChain(styles.styleIdOf(paragraph));
        for (XWPFStyle style : chain) {
            CTPPrGeneral properties = style.getCTStyle().getPPr();
            if (properties != null && properties.isSetNumPr()) {
                return properties.getNumPr();
            }
        }
        return null;
    }

    private CTLvl levelDefinition(Item item) {
        if (numbering == null) {
            return null;
        }
        XWPFNum list = numbering.getNum(item.numberingId());
        if (list == null) {
            return null;
        }
        for (CTNumLvl override : list.getCTNum().getLvlOverrideArray()) {
            if (isLevel(override.getIlvl(), item.level()) && override.getLvl() != null) {
                return override.getLvl();
            }
        }
        CTDecimalNumber abstractId = list.getCTNum().getAbstractNumId();
        XWPFAbstractNum definition = abstractId == null ? null : numbering.getAbstractNum(abstractId.getVal());
        if (definition == null) {
            return null;
        }
        for (CTLvl level : definition.getCTAbstractNum().getLvlArray()) {
            if (isLevel(level.getIlvl(), item.level())) {
                return level;
            }
        }
        return null;
    }

    private int startOf(Item item, CTLvl level) {
        XWPFNum list = numbering == null ? null : numbering.getNum(item.numberingId());
        if (list != null) {
            for (CTNumLvl override : list.getCTNum().getLvlOverrideArray()) {
                if (isLevel(override.getIlvl(), item.level()) && override.getStartOverride() != null) {
                    return override.getStartOverride().getVal().intValue();
                }
            }
        }
        return level != null && level.getStart() != null
                ? level.getStart().getVal().intValue()
                : 1;
    }

    private int count(Item item, int start) {
        Integer[] levels = counters.computeIfAbsent(item.numberingId(), id -> new Integer[LEVELS]);
        int number = levels[item.level()] == null ? start : levels[item.level()] + 1;
        levels[item.level()] = number;
        for (int deeper = item.level() + 1; deeper < LEVELS; deeper++) {
            levels[deeper] = null;
        }
        return number;
    }

    private static boolean isDecimal(CTLvl level) {
        return level.getNumFmt().getVal() != null
                && DECIMAL.equals(level.getNumFmt().getVal().toString());
    }

    private static boolean isLevel(BigInteger value, int level) {
        return value != null && value.intValue() == level;
    }

    private static BigInteger valueOf(CTDecimalNumber number) {
        return number == null ? null : number.getVal();
    }

    private record Item(BigInteger numberingId, int level) {}
}
