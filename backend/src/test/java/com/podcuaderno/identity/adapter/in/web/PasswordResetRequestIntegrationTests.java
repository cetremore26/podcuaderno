package com.podcuaderno.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.podcuaderno.IntegrationTest;
import com.podcuaderno.RecordingEmailSender;
import com.podcuaderno.RecordingEmailSender.EmailKind;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class PasswordResetRequestIntegrationTests {

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private RecordingEmailSender emails;

    @Autowired
    private JdbcTemplate jdbc;

    private MvcTestResult post(String uri, String body) {
        return mvc.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    private MvcTestResult requestReset(String email) {
        return post("/api/v1/auth/password-resets", "{\"email\": \"%s\"}".formatted(email));
    }

    private String registered() {
        String email = UUID.randomUUID() + "@correo.com";
        post("/api/v1/auth/registrations", """
                {"email": "%s", "password": "contraseña-segura", "privacyPolicyAccepted": true, "privacyPolicyVersion": "1.0"}
                """.formatted(email));
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastTokenFor(email).isPresent());
        return email;
    }

    @Test
    void aRegisteredEmailReceivesAResetLink() {
        String email = registered();

        MvcTestResult result = requestReset(email);

        assertThat(result).hasStatus(HttpStatus.ACCEPTED);
        assertThat(result.getResponse().getContentAsByteArray()).isEmpty();
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastPasswordResetTokenFor(email).isPresent());
        String token = emails.lastPasswordResetTokenFor(email).orElseThrow();
        Integer storedClearTokens = jdbc.queryForObject(
                "select count(*) from password_reset_tokens where token_hash = ?", Integer.class, token);
        assertThat(storedClearTokens).isZero();
        assertThat(emails.lastTokenFor(email)).isNotEqualTo(emails.lastPasswordResetTokenFor(email));
    }

    @Test
    void anUnknownEmailGetsTheSameAnswerAndNoEmail() {
        String email = UUID.randomUUID() + "@correo.com";

        MvcTestResult result = requestReset(email);

        assertThat(result).hasStatus(HttpStatus.ACCEPTED);
        assertThat(result.getResponse().getContentAsByteArray()).isEmpty();
        assertThat(emails.sentTo(email)).isEmpty();
    }

    @Test
    void twoRequestsInARowSendASingleEmail() {
        String email = registered();

        assertThat(requestReset(email)).hasStatus(HttpStatus.ACCEPTED);
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastPasswordResetTokenFor(email).isPresent());
        assertThat(requestReset(email)).hasStatus(HttpStatus.ACCEPTED);

        await().during(Duration.ofSeconds(1))
                .atMost(Duration.ofSeconds(3))
                .until(() -> emails.sentTo(email, EmailKind.PASSWORD_RESET).size() == 1);
    }

    @Test
    void aMalformedEmailIsABadRequest() {
        assertThat(requestReset("no-es-un-correo")).hasStatus(HttpStatus.BAD_REQUEST);
    }
}
