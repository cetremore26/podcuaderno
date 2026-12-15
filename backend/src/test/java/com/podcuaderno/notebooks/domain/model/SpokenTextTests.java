package com.podcuaderno.notebooks.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class SpokenTextTests {

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   ", "\n\t"})
    void missingOrBlankTextIsNone(String value) {
        SpokenText spoken = SpokenText.of(value);

        assertThat(spoken).isEqualTo(SpokenText.NONE);
        assertThat(spoken.isPresent()).isFalse();
        assertThat(spoken.valueOrNull()).isNull();
        assertThat(spoken.orElse("SQL usa llaves.")).isEqualTo("SQL usa llaves.");
    }

    @Test
    void presentTextIsTrimmedAndReplacesTheText() {
        SpokenText spoken = SpokenText.of("  Ese cu ele usa llaves. ");

        assertThat(spoken.isPresent()).isTrue();
        assertThat(spoken.value()).isEqualTo("Ese cu ele usa llaves.");
        assertThat(spoken.valueOrNull()).isEqualTo("Ese cu ele usa llaves.");
        assertThat(spoken.orElse("SQL usa llaves.")).isEqualTo("Ese cu ele usa llaves.");
        assertThat(spoken).isEqualTo(new SpokenText("Ese cu ele usa llaves."));
    }

    @Test
    void neverPrintsTheNotes() {
        assertThat(SpokenText.of("Ese cu ele").toString()).doesNotContain("Ese cu ele");
        assertThat(SpokenText.NONE.toString()).contains("NONE");
        assertThatThrownBy(() -> new SpokenText(null)).isInstanceOf(NullPointerException.class);
    }
}
