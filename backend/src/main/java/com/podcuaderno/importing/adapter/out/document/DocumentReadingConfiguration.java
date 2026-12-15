package com.podcuaderno.importing.adapter.out.document;

import com.podcuaderno.importing.application.port.out.DocumentReader;
import com.podcuaderno.importing.application.port.out.DocumentReaderFactory;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Builds the reader factory with every format reader of this adapter; HU-08 only adds a DOCX reader. */
@Configuration(proxyBeanMethods = false)
class DocumentReadingConfiguration {

    @Bean
    DocumentReaderFactory documentReaderFactory(List<DocumentReader> readers) {
        return new DocumentReaderFactory(readers);
    }
}
