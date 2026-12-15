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
class RegistrationIntegrationTests {

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private RecordingEmailSender emails;

    private MvcTestResult register(String email, String password) {
        return mvc.post()
                .uri("/api/v1/auth/registrations")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": "%s", "password": "%s", "privacyPolicyAccepted": true, "privacyPolicyVersion": "1.0"}
                        """.formatted(email, password))
                .exchange();
    }

    @Test
    void registeringTheSameEmailTwiceLooksIdenticalAndStoresOneAccount() {
        String email = UUID.randomUUID() + "@correo.com";

        MvcTestResult first = register(email, "contraseña-segura");
        MvcTestResult second = register(email.toUpperCase(java.util.Locale.ROOT), "otra-contraseña");

        assertThat(first).hasStatus(HttpStatus.ACCEPTED);
        assertThat(second).hasStatus(HttpStatus.ACCEPTED);
        assertThat(second.getResponse().getContentAsByteArray())
                .isEqualTo(first.getResponse().getContentAsByteArray());
        Integer accounts = jdbc.queryForObject("select count(*) from users where email = ?", Integer.class, email);
        assertThat(accounts).isOne();
    }

    @Test
    void storesThePendingAccountWithTheAcceptedPolicyVersion() {
        String email = UUID.randomUUID() + "@correo.com";

        register(email, "contraseña-segura");

        String status = jdbc.queryForObject("select status from users where email = ?", String.class, email);
        String version = jdbc.queryForObject(
                "select c.policy_version from consents c join users u on u.id = c.user_id where u.email = ?",
                String.class,
                email);
        String hash = jdbc.queryForObject("select password_hash from users where email = ?", String.class, email);
        assertThat(status).isEqualTo("PENDING_VERIFICATION");
        assertThat(version).isEqualTo("1.0");
        assertThat(hash).startsWith("{argon2id}").doesNotContain("contraseña-segura");
    }

    private String registerAndWaitForTheLink(String email) {
        register(email, "contraseña-segura");
        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.lastTokenFor(email).isPresent());
        return emails.lastTokenFor(email).orElseThrow();
    }

    private void activate(String token) {
        assertThat(mvc.post()
                        .uri("/api/v1/auth/email-verifications/confirmations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\": \"%s\"}".formatted(token))
                        .exchange())
                .hasStatus(HttpStatus.NO_CONTENT);
    }

    @Test
    void theOwnerOfAnActiveAccountIsWarnedOnceWithinTheCooldown() {
        String email = UUID.randomUUID() + "@correo.com";
        activate(registerAndWaitForTheLink(email));

        MvcTestResult first = register(email, "otra-contraseña");
        MvcTestResult second = register(email, "otra-contraseña");

        assertThat(first).hasStatus(HttpStatus.ACCEPTED);
        assertThat(first.getResponse().getContentAsByteArray()).isEmpty();
        assertThat(second).hasStatus(HttpStatus.ACCEPTED);
        await().atMost(Duration.ofSeconds(10))
                .until(() -> !emails.sentTo(email, EmailKind.EXISTING_ACCOUNT).isEmpty());
        await().during(Duration.ofSeconds(1))
                .atMost(Duration.ofSeconds(3))
                .until(() -> emails.sentTo(email, EmailKind.EXISTING_ACCOUNT).size() == 1);
        assertThat(emails.sentTo(email, EmailKind.VERIFICATION)).hasSize(1);
    }

    @Test
    void aPendingAccountGetsANewVerificationLinkInsteadOfTheNotice() {
        String email = UUID.randomUUID() + "@correo.com";
        String firstToken = registerAndWaitForTheLink(email);
        // Moves the first link out of the cooldown of "send another link".
        jdbc.update(
                "update email_verification_tokens set created_at = created_at - interval '3 minutes' "
                        + "where user_id = (select id from users where email = ?)",
                email);

        assertThat(register(email, "contraseña-segura")).hasStatus(HttpStatus.ACCEPTED);

        await().atMost(Duration.ofSeconds(10))
                .until(() -> emails.sentTo(email, EmailKind.VERIFICATION).size() == 2);
        assertThat(emails.lastTokenFor(email))
                .hasValueSatisfying(token -> assertThat(token).isNotEqualTo(firstToken));
        assertThat(emails.sentTo(email, EmailKind.EXISTING_ACCOUNT)).isEmpty();
    }
}
