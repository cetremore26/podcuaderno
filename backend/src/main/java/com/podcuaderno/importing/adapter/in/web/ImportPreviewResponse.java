package com.podcuaderno.importing.adapter.in.web;

import com.podcuaderno.importing.domain.model.DetectedConcept;
import com.podcuaderno.importing.domain.model.DetectedStructure;
import com.podcuaderno.importing.domain.model.DetectedTopic;
import com.podcuaderno.importing.domain.model.OmittedElement;
import java.util.List;

/** The proposed structure, without ids: nothing is stored until the student saves the notebook. */
record ImportPreviewResponse(
        String suggestedTitle,
        String structure,
        int topicCount,
        int conceptCount,
        int characterCount,
        List<OmittedElementResponse> omitted,
        List<TopicPreview> topics) {

    static ImportPreviewResponse from(DetectedStructure detected) {
        return new ImportPreviewResponse(
                detected.suggestedTitle(),
                detected.source().name(),
                detected.topicCount(),
                detected.conceptCount(),
                detected.characterCount(),
                detected.omitted().stream().map(OmittedElementResponse::from).toList(),
                detected.topics().stream().map(TopicPreview::from).toList());
    }

    record OmittedElementResponse(String kind, int count) {

        static OmittedElementResponse from(OmittedElement element) {
            return new OmittedElementResponse(element.kind().name(), element.count());
        }
    }

    record TopicPreview(String title, List<ConceptPreview> concepts) {

        static TopicPreview from(DetectedTopic topic) {
            return new TopicPreview(
                    topic.title(),
                    topic.concepts().stream().map(ConceptPreview::from).toList());
        }
    }

    record ConceptPreview(String title, String text) {

        static ConceptPreview from(DetectedConcept concept) {
            return new ConceptPreview(concept.title(), concept.text());
        }
    }
}
