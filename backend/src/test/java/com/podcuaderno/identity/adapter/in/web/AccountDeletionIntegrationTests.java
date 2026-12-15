package com.podcuaderno.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.jayway.jsonpath.JsonPath;
import com.podcuaderno.IntegrationTest;
import com.podcuaderno.RecordingEmailSender;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** HU-04 inside identity: the account, its consents, links and sessions disappear, and the email is free again. */
@IntegrationTest
class AccountDeletionIntegrationTests {

    private static final String PASSWORD = "contraseña-segura";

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

    private MvcTestResult register(String email) {
        return post("/api/v1/auth/registrations", """
                {"email": "%s", "password": "%s", "privacyPolicyAccepted": true, "privacyPolicyVersion": "1.0"}
                """.formatted(email, PASSWORD));
    }

    private void verify(String email, int verificationEmails) {
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.sentTo(email, RecordingEmailSender.EmailKind.VERIFICATION)
                                .size()
                        == verificationEmails);
        assertThat(post(
                        "/api/v1/auth/email-verifications/confirmations",
                        "{\"token\": \"%s\"}"
                                .formatted(emails.lastTokenFor(email).orElseThrow())))
                .hasStatus(HttpStatus.NO_CONTENT);
    }

    private MvcTestResult logIn(String email) {
        return post("/api/v1/auth/login", "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, PASSWORD));
    }

    private int rowsOf(String table, UUID userId) {
        String column = "users".equals(table) ? "id" : "user_id";
        return jdbc.queryForObject(
                "select count(*) from " + table + " where " + column + " = ?", Integer.class, userId);
    }

    @Test
    void deletingTheAccountErasesItsIdentityDataAndFreesTheEmail() throws Exception {
        String email = UUID.randomUUID() + "@correo.com";
        register(email);
        verify(email, 1);
        MvcTestResult login = logIn(email);
        assertThat(login).hasStatusOk();
        String accessToken = JsonPath.read(login.getResponse().getContentAsString(), "$.accessToken");
        String refreshToken =
                login.getResponse().getCookie(RefreshTokenCookies.NAME).getValue();
        UUID userId = jdbc.queryForObject("select id from users where email = ?", UUID.class, email);

        MvcTestResult deleted = mvc.post()
                .uri("/api/v1/account/deletions")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\"}".formatted(email.toUpperCase()))
                .exchange();

        assertThat(deleted).hasStatus(HttpStatus.NO_CONTENT);
        for (String table : new String[] {"users", "consents", "email_verification_tokens", "refresh_tokens"}) {
            assertThat(rowsOf(table, userId)).as(table).isZero();
        }
        assertThat(mvc.post().uri("/api/v1/auth/refresh").cookie(new Cookie(RefreshTokenCookies.NAME, refreshToken)))
                .hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(mvc.get().uri("/api/v1/account").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(logIn(email)).hasStatus(HttpStatus.UNAUTHORIZED);

        // The same email registers again as a new account and receives a new verification email.
        assertThat(register(email)).hasStatus(HttpStatus.ACCEPTED);
        verify(email, 2);
        assertThat(logIn(email)).hasStatusOk();
        assertThat(jdbc.queryForObject("select id from users where email = ?", UUID.class, email))
                .isNotEqualTo(userId);
    }

    @Test
    void theAccountShowsTheEmailAndTheAcceptedPolicy() throws Exception {
        String email = UUID.randomUUID() + "@correo.com";
        register(email);
        verify(email, 1);
        String accessToken = JsonPath.read(logIn(email).getResponse().getContentAsString(), "$.accessToken");

        MvcTestResult account = mvc.get()
                .uri("/api/v1/account")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .exchange();

        assertThat(account).hasStatusOk();
        assertThat(account).bodyJson().extractingPath("$.email").isEqualTo(email);
        assertThat(account).bodyJson().extractingPath("$.privacyPolicyVersion").isEqualTo("1.0");
    }
}
