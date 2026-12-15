package com.podcuaderno.shared.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.shared.domain.exception.AuthenticationFailedException;
import com.podcuaderno.shared.domain.exception.BusinessRuleViolationException;
import com.podcuaderno.shared.domain.exception.ConflictException;
import com.podcuaderno.shared.domain.exception.RateLimitExceededException;
import com.podcuaderno.shared.domain.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@WebMvcTest(GlobalExceptionHandlerTests.ThrowingController.class)
@Import({SecurityConfiguration.class, JwtConfiguration.class, GlobalExceptionHandlerTests.ThrowingController.class})
class GlobalExceptionHandlerTests {

    @Autowired
    private MockMvcTester mvc;

    @Test
    @WithMockUser
    void resourceNotFoundIsMappedTo404WithoutExposingIdentifiers() {
        MvcTestResult result = mvc.get().uri("/test/not-found").exchange();

        assertProblem(result, HttpStatus.NOT_FOUND, "/errors/not-found");
        assertThat(result).bodyText().doesNotContain("secret-id-42");
    }

    @Test
    @WithMockUser
    void businessRuleViolationIsMappedTo422WithItsMessage() {
        MvcTestResult result = mvc.get().uri("/test/business-rule").exchange();

        assertProblem(result, HttpStatus.UNPROCESSABLE_CONTENT, "/errors/business-rule");
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("position is out of range");
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("business-rule");
    }

    @Test
    @WithMockUser
    void businessRuleViolationExposesItsOwnCode() {
        MvcTestResult result = mvc.get().uri("/test/coded-business-rule").exchange();

        assertProblem(result, HttpStatus.UNPROCESSABLE_CONTENT, "/errors/business-rule");
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("invalid-title");
    }

    @Test
    @WithMockUser
    void conflictIsMappedTo409WithItsCode() {
        MvcTestResult result = mvc.get().uri("/test/conflict").exchange();

        assertProblem(result, HttpStatus.CONFLICT, "/errors/conflict");
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("notebook-changed");
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("the notebook changed elsewhere");
    }

    @Test
    @WithMockUser
    void authenticationFailureIsMappedTo401WithAGenericDetail() {
        MvcTestResult result = mvc.get().uri("/test/authentication-failed").exchange();

        assertProblem(result, HttpStatus.UNAUTHORIZED, "/errors/unauthenticated");
        assertThat(result)
                .bodyJson()
                .extractingPath("$.detail")
                .isEqualTo("The credentials or the session are not valid.");
        assertThat(result).bodyText().doesNotContain("wrong password for ana");
    }

    @Test
    @WithMockUser
    void rateLimitIsMappedTo429WithRetryAfterRoundedUpToSeconds() {
        MvcTestResult result = mvc.get().uri("/test/rate-limit").exchange();

        assertProblem(result, HttpStatus.TOO_MANY_REQUESTS, "/errors/rate-limit");
        assertThat(result).hasHeader(HttpHeaders.RETRY_AFTER, "91");
        assertThat(result).bodyJson().extractingPath("$.retryAfterSeconds").isEqualTo(91);
    }

    @Test
    @WithMockUser
    void rateLimitNeverAsksToWaitLessThanOneSecond() {
        MvcTestResult result = mvc.get().uri("/test/rate-limit-elapsed").exchange();

        assertThat(result).hasHeader(HttpHeaders.RETRY_AFTER, "1");
    }

    @Test
    @WithMockUser
    void invalidRequestBodyIsMappedTo400() {
        MvcTestResult result = mvc.post()
                .uri("/test/validation")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"\"}")
                .exchange();

        assertProblem(result, HttpStatus.BAD_REQUEST, "/errors/validation");
    }

    @Test
    @WithMockUser
    void oversizedUploadIsMappedTo413() {
        MvcTestResult result = mvc.get().uri("/test/too-large").exchange();

        assertProblem(result, HttpStatus.CONTENT_TOO_LARGE, "/errors/payload-too-large");
    }

    @Test
    @WithMockUser
    void unexpectedErrorIsMappedTo500WithCorrelationIdAndNoInternals() {
        MvcTestResult result = mvc.get().uri("/test/unexpected").exchange();

        assertProblem(result, HttpStatus.INTERNAL_SERVER_ERROR, "/errors/internal");
        assertThat(result).bodyJson().extractingPath("$.correlationId").isNotNull();
        assertThat(result).bodyText().doesNotContain("boom").doesNotContain("IllegalStateException");
    }

    @Test
    void requestWithoutUserIsMappedTo401() {
        MvcTestResult result = mvc.get().uri("/test/not-found").exchange();

        assertProblem(result, HttpStatus.UNAUTHORIZED, "/errors/unauthenticated");
    }

    private static void assertProblem(MvcTestResult result, HttpStatus status, String type) {
        assertThat(result).hasStatus(status).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo(type);
    }

    @RestController
    @RequestMapping("/test")
    static class ThrowingController {

        @GetMapping("/not-found")
        void notFound() {
            throw new SampleNotFoundException();
        }

        @GetMapping("/business-rule")
        void businessRule() {
            throw new SampleRuleViolationException();
        }

        @GetMapping("/coded-business-rule")
        void codedBusinessRule() {
            throw new SampleCodedRuleViolationException();
        }

        @GetMapping("/conflict")
        void conflict() {
            throw new SampleConflictException();
        }

        @GetMapping("/authentication-failed")
        void authenticationFailed() {
            throw new SampleAuthenticationFailedException();
        }

        @GetMapping("/rate-limit")
        void rateLimit() {
            throw new SampleRateLimitExceededException(Duration.ofSeconds(90).plusMillis(1));
        }

        @GetMapping("/rate-limit-elapsed")
        void rateLimitElapsed() {
            throw new SampleRateLimitExceededException(Duration.ZERO);
        }

        @PostMapping("/validation")
        void validation(@Valid @RequestBody SampleRequest request) {
            // Never reached: validation fails before.
        }

        @GetMapping("/too-large")
        void tooLarge() {
            throw new MaxUploadSizeExceededException(5_242_880);
        }

        @GetMapping("/unexpected")
        void unexpected() {
            throw new IllegalStateException("boom");
        }
    }

    record SampleRequest(@NotBlank String name) {}

    static class SampleNotFoundException extends ResourceNotFoundException {
        SampleNotFoundException() {
            super("sample secret-id-42 not found");
        }
    }

    static class SampleRuleViolationException extends BusinessRuleViolationException {
        SampleRuleViolationException() {
            super("position is out of range");
        }
    }

    static class SampleCodedRuleViolationException extends BusinessRuleViolationException {
        SampleCodedRuleViolationException() {
            super("invalid-title", "title must have between 1 and 150 characters");
        }
    }

    static class SampleConflictException extends ConflictException {
        SampleConflictException() {
            super("notebook-changed", "the notebook changed elsewhere");
        }
    }

    static class SampleAuthenticationFailedException extends AuthenticationFailedException {
        SampleAuthenticationFailedException() {
            super("wrong password for ana");
        }
    }

    static class SampleRateLimitExceededException extends RateLimitExceededException {
        SampleRateLimitExceededException(Duration retryAfter) {
            super("too many attempts", retryAfter);
        }
    }
}
