package fixtures.architecture.sample.application.port.out;

import fixtures.architecture.sample.domain.model.SampleId;

public interface SampleReader {

    SampleId read(byte[] content);
}
