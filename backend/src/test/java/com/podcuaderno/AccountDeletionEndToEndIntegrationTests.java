package com.podcuaderno;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.jayway.jsonpath.JsonPath;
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

/** HU-04 across modules: after deleting the account, no module keeps any data of that user (ADR-0017). */
@IntegrationTest
class AccountDeletionEndToEndIntegrationTests {

    private static final String PASSWORD = "contraseña-segura";
    private static final Duration WAIT = Duration.ofSeconds(10);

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

    private MvcTestResult post(String uri, String accessToken, String body) {
        return mvc.post()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    /** Registers, verifies and logs in a new student; returns the access token. */
    private String loggedInStudent(String email) throws Exception {
        post("/api/v1/auth/registrations", """
                {"email": "%s", "password": "%s", "privacyPolicyAccepted": true, "privacyPolicyVersion": "1.0"}
                """.formatted(email, PASSWORD));
        await().atMost(WAIT).until(() -> emails.lastTokenFor(email).isPresent());
        post(
                "/api/v1/auth/email-verifications/confirmations",
                "{\"token\": \"%s\"}".formatted(emails.lastTokenFor(email).orElseThrow()));
        MvcTestResult login =
                post("/api/v1/auth/login", "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, PASSWORD));
        assertThat(login).hasStatusOk();
        return JsonPath.read(login.getResponse().getContentAsString(), "$.accessToken");
    }

    private int count(String sql, Object... arguments) {
        Integer count = jdbc.queryForObject(sql, Integer.class, arguments);
        return count == null ? 0 : count;
    }

    private int notebooksOf(UUID user) {
        return count("select count(*) from notebooks where owner_id = ?", user);
    }

    private int topicsOf(UUID user) {
        return count(
                "select count(*) from topics t join notebooks n on n.id = t.notebook_id where n.owner_id = ?", user);
    }

    private int conceptsOf(UUID user) {
        return count("""
                select count(*) from concepts c
                join topics t on t.id = c.topic_id join notebooks n on n.id = t.notebook_id
                where n.owner_id = ?
                """, user);
    }

    private int usageEventsOf(UUID user) {
        return count("select count(*) from usage_events where user_id = ?", user);
    }

    private int outstandingDeletionsOf(UUID user) {
        return count(
                "select count(*) from event_publication where event_type like '%UserDeleted' "
                        + "and completion_date is null and serialized_event like ?",
                "%" + user + "%");
    }

    @Test
    void deletingTheAccountErasesTheDataOfEveryModule() throws Exception {
        String email = UUID.randomUUID() + "@correo.com";
        String accessToken = loggedInStudent(email);
        UUID user = jdbc.queryForObject("select id from users where email = ?", UUID.class, email);
        assertThat(post("/api/v1/notebooks", accessToken, """
                        {"title": "Bases de datos", "topics": [
                          {"title": "Modelo relacional", "concepts": [
                            {"title": "Tablas", "text": "Filas y columnas."}, {"title": "Llaves", "text": "Únicas."}]}]}
                        """)).hasStatus(HttpStatus.CREATED);
        await().atMost(WAIT)
                .until(() ->
                        count("select count(*) from usage_events where user_id = ? and type = 'NOTEBOOK_CREATED'", user)
                                == 1);
        assertThat(conceptsOf(user)).isEqualTo(2);

        assertThat(post("/api/v1/account/deletions", accessToken, "{\"email\": \"%s\"}".formatted(email)))
                .hasStatus(HttpStatus.NO_CONTENT);

        await().atMost(WAIT).untilAsserted(() -> {
            assertThat(notebooksOf(user)).as("notebooks").isZero();
            assertThat(topicsOf(user)).as("topics").isZero();
            assertThat(conceptsOf(user)).as("concepts").isZero();
            assertThat(usageEventsOf(user)).as("usage events").isZero();
            assertThat(outstandingDeletionsOf(user))
                    .as("outstanding publications")
                    .isZero();
        });
        assertThat(count("select count(*) from users where id = ?", user)).isZero();
    }
}
