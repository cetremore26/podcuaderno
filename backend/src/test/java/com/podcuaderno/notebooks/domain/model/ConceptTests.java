package com.podcuaderno.notebooks.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ConceptTests {

    private static final Title TITLE = new Title("Llaves");

    @Test
    void theTextToListenIsTheSpokenTextWhenThereIsOne() {
        Concept concept =
                new Concept(ConceptId.newId(), 0, TITLE, "SQL usa llaves.", SpokenText.of("Ese cu ele usa llaves."));

        assertThat(concept.textToListen()).isEqualTo("Ese cu ele usa llaves.");
        assertThat(concept.text()).isEqualTo("SQL usa llaves.");
    }

    @Test
    void withoutSpokenTextTheTextIsListenedTo() {
        Concept concept = new Concept(ConceptId.newId(), 0, TITLE, "SQL usa llaves.");

        assertThat(concept.spokenText()).isEqualTo(SpokenText.NONE);
        assertThat(concept.textToListen()).isEqualTo("SQL usa llaves.");
    }

    @Test
    void requiresTheSpokenTextAndNeverPrintsTheNotes() {
        ConceptId id = ConceptId.newId();

        assertThatThrownBy(() -> new Concept(id, 0, TITLE, "x", null)).isInstanceOf(NullPointerException.class);
        assertThat(new Concept(id, 0, TITLE, "secreto", SpokenText.of("oculto")).toString())
                .doesNotContain("secreto", "oculto", "Llaves");
    }
}
