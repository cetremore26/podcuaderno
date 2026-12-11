package fixtures.architecture.sample.adapter.out.document;

import fixtures.architecture.sample.application.port.out.SampleReader;
import fixtures.architecture.sample.domain.model.SampleId;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Outbound document adapter implementing an application port (ADR-0013). */
@Component
public class SampleDocumentReader implements SampleReader {

    @Override
    public SampleId read(byte[] content) {
        return new SampleId(UUID.nameUUIDFromBytes(content));
    }
}
