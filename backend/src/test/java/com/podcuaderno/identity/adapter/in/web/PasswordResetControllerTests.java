package com.podcuaderno.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenCommand;
import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenUseCase;
import com.podcuaderno.identity.application.port.in.RequestPasswordResetCommand;
import com.podcuaderno.identity.application.port.in.RequestPasswordResetUseCase;
import com.podcuaderno.identity.application.port.in.ResetPasswordCommand;
import com.podcuaderno.identity.application.port.in.ResetPasswordUseCase;
import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.shared.adapter.in.web.ApiSecurityTestConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(PasswordResetController.class)
@Import(ApiSecurityTestConfiguration.class)
class PasswordResetControllerTests {

    @Autowired
    private MockMvcTester mvc;

    @MockitoBean
    private RequestPasswordResetUseCase requestPasswordReset;

    @MockitoBean
    private CheckPasswordResetTokenUseCase checkPasswordResetToken;

    @MockitoBean
    private ResetPasswordUseCase resetPassword;

    private MvcTestResult post(String uri, String body) {
        return mvc.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    @Test
    void requestingALinkAnswers202WithoutABody() {
        MvcTestResult result = post("/api/v1/auth/password-resets", "{\"email\": \"ana@correo.com\"}");

        assertThat(result).hasStatus(HttpStatus.ACCEPTED);
        assertThat(result).bodyText().isEmpty();
        verify(requestPasswordReset).request(new RequestPasswordResetCommand("ana@correo.com"));
    }

    @Test
    void aUsableLinkAnswers204() {
        assertThat(post("/api/v1/auth/password-resets/checks", "{\"token\": \"abc\"}"))
                .hasStatus(HttpStatus.NO_CONTENT);

        verify(checkPasswordResetToken).check(new CheckPasswordResetTokenCommand("abc"));
    }

    @Test
    void aNewPasswordAnswers204() {
        assertThat(post(
                        "/api/v1/auth/password-resets/confirmations",
                        "{\"token\": \"abc\", \"password\": \"otra-contraseña\"}"))
                .hasStatus(HttpStatus.NO_CONTENT);

        verify(resetPassword).reset(new ResetPasswordCommand("abc", "otra-contraseña"));
    }

    @Test
    void aTokenOf101CharactersIsABadRequest() {
        String token = "a".repeat(101);

        assertThat(post("/api/v1/auth/password-resets/checks", "{\"token\": \"%s\"}".formatted(token)))
                .hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(post(
                        "/api/v1/auth/password-resets/confirmations",
                        "{\"token\": \"%s\", \"password\": \"otra-contraseña\"}".formatted(token)))
                .hasStatus(HttpStatus.BAD_REQUEST);
        verify(checkPasswordResetToken, never()).check(any());
        verify(resetPassword, never()).reset(any());
    }

    @Test
    void aPasswordOf7CharactersIsABadRequest() {
        MvcTestResult result =
                post("/api/v1/auth/password-resets/confirmations", "{\"token\": \"abc\", \"password\": \"1234567\"}");

        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo("/errors/validation");
        verify(resetPassword, never()).reset(any());
    }

    @Test
    void anInvalidLinkAnswers422WithItsCode() {
        doThrow(new InvalidPasswordResetTokenException())
                .when(checkPasswordResetToken)
                .check(any());

        MvcTestResult result = post("/api/v1/auth/password-resets/checks", "{\"token\": \"abc\"}");

        assertThat(result).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("invalid-password-reset-token");
    }

    @Test
    void requestsHideTheirData() {
        assertThat(new PasswordResetTokenRequest("abc")).hasToString("PasswordResetTokenRequest[***]");
        assertThat(new NewPasswordRequest("abc", "otra-contraseña")).hasToString("NewPasswordRequest[***]");
    }
}
