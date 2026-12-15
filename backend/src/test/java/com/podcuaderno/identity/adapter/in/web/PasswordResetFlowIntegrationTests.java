package com.podcuaderno.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.podcuaderno.IntegrationTest;
import com.podcuaderno.RecordingEmailSender;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class PasswordResetFlowIntegrationTests {

    private static final String OLD_PASSWORD = "contraseña-segura";
    private static final String NEW_PASSWORD = "otra-contraseña-segura";

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private RecordingEmailSender emails;

    private MvcTestResult post(String uri, String body) {
        return mvc.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    private String registered() {
        String email = UUID.randomUUID() + "@correo.com";
        post("/api/v1/auth/registrations", """
                {"email": "%s", "password": "%s", "privacyPolicyAccepted": true, "privacyPolicyVersion": "1.0"}
                """.formatted(email, OLD_PASSWORD));
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastTokenFor(email).isPresent());
        return email;
    }

    private void verify(String email) {
        post(
                "/api/v1/auth/email-verifications/confirmations",
                "{\"token\": \"%s\"}".formatted(emails.lastTokenFor(email).orElseThrow()));
    }

    private MvcTestResult logIn(String email, String password) {
        return post("/api/v1/auth/login", "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password));
    }

    private String resetLinkFor(String email) {
        assertThat(post("/api/v1/auth/password-resets", "{\"email\": \"%s\"}".formatted(email)))
                .hasStatus(HttpStatus.ACCEPTED);
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastPasswordResetTokenFor(email).isPresent());
        return emails.lastPasswordResetTokenFor(email).orElseThrow();
    }

    private MvcTestResult check(String token) {
        return post("/api/v1/auth/password-resets/checks", "{\"token\": \"%s\"}".formatted(token));
    }

    private MvcTestResult confirm(String token, String password) {
        return post(
                "/api/v1/auth/password-resets/confirmations",
                "{\"token\": \"%s\", \"password\": \"%s\"}".formatted(token, password));
    }

    @Test
    void theEmailedLinkChangesThePasswordOnceAndClosesEverySession() {
        String email = registered();
        verify(email);
        MvcTestResult login = logIn(email, OLD_PASSWORD);
        assertThat(login).hasStatusOk();
        Cookie refreshCookie = login.getResponse().getCookie(RefreshTokenCookies.NAME);
        assertThat(refreshCookie).isNotNull();
        String token = resetLinkFor(email);

        assertThat(check(token)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(confirm(token, NEW_PASSWORD)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(logIn(email, OLD_PASSWORD)).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(logIn(email, NEW_PASSWORD)).hasStatusOk();
        assertThat(mvc.post()
                        .uri("/api/v1/auth/refresh")
                        .cookie(new Cookie(RefreshTokenCookies.NAME, refreshCookie.getValue())))
                .hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(confirm(token, "tercera-contraseña"))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("invalid-password-reset-token");
        assertThat(check(token))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("invalid-password-reset-token");
    }

    @Test
    void aPendingAccountThatResetsItsPasswordCanLogIn() {
        String email = registered();
        String token = resetLinkFor(email);

        assertThat(confirm(token, NEW_PASSWORD)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(logIn(email, NEW_PASSWORD)).hasStatusOk();
    }

    @Test
    void theApiDocumentationListsTheConfirmationEndpoint() {
        assertThat(mvc.get().uri("/v3/api-docs"))
                .hasStatusOk()
                .bodyText()
                .contains("/api/v1/auth/password-resets/confirmations")
                .contains("/api/v1/auth/password-resets/checks");
    }
}
