package com.podcuaderno.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.podcuaderno.identity.application.port.in.AccountDetails;
import com.podcuaderno.identity.application.port.in.DeleteAccountCommand;
import com.podcuaderno.identity.application.port.in.DeleteAccountUseCase;
import com.podcuaderno.identity.application.port.in.GetAccountUseCase;
import com.podcuaderno.identity.domain.exception.AccountNotFoundException;
import com.podcuaderno.identity.domain.exception.EmailConfirmationMismatchException;
import com.podcuaderno.shared.adapter.in.web.ApiSecurityTestConfiguration;
import com.podcuaderno.shared.adapter.in.web.TestAccessTokens;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(AccountController.class)
@Import({ApiSecurityTestConfiguration.class, RefreshTokenCookies.class})
class AccountControllerTests {

    private static final Instant CREATED = Instant.parse("2026-12-14T10:00:00Z");
    private static final UserId USER = UserId.newId();

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private GetAccountUseCase getAccount;

    @MockitoBean
    private DeleteAccountUseCase deleteAccount;

    private String bearer() {
        return "Bearer " + TestAccessTokens.issue(jwtEncoder, USER);
    }

    private MvcTestResult delete(String body) {
        return mvc.post()
                .uri("/api/v1/account/deletions")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .exchange();
    }

    @Test
    void getAnswersTheAccountDetails() {
        when(getAccount.get(USER)).thenReturn(new AccountDetails("ana@correo.com", CREATED, "1.0", CREATED));

        MvcTestResult result = mvc.get()
                .uri("/api/v1/account")
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .exchange();

        assertThat(result).hasStatusOk();
        assertThat(result).bodyJson().extractingPath("$.email").isEqualTo("ana@correo.com");
        assertThat(result).bodyJson().extractingPath("$.createdAt").isEqualTo("2026-12-14T10:00:00Z");
        assertThat(result).bodyJson().extractingPath("$.privacyPolicyVersion").isEqualTo("1.0");
        assertThat(result)
                .bodyJson()
                .extractingPath("$.privacyPolicyAcceptedAt")
                .isEqualTo("2026-12-14T10:00:00Z");
    }

    @Test
    void getAnswers404WhenTheAccountWasDeleted() {
        when(getAccount.get(USER)).thenThrow(new AccountNotFoundException());

        assertThat(mvc.get().uri("/api/v1/account").header(HttpHeaders.AUTHORIZATION, bearer()))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void deletionAnswers204AndDeletesTheRefreshCookie() {
        MvcTestResult result = delete("{\"email\": \"ana@correo.com\"}");

        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .startsWith("pc_refresh=;")
                .contains("Max-Age=0", "Path=/api/v1/auth", "HttpOnly", "SameSite=Strict");
        verify(deleteAccount).delete(new DeleteAccountCommand(USER, "ana@correo.com"));
    }

    @Test
    void deletionAnswers400WithoutAnEmail() {
        assertThat(delete("{\"email\": \" \"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(delete("{}")).hasStatus(HttpStatus.BAD_REQUEST);
        verify(deleteAccount, never()).delete(any());
    }

    @Test
    void deletionAnswers422WhenTheEmailDoesNotMatch() {
        doThrow(new EmailConfirmationMismatchException()).when(deleteAccount).delete(any());

        MvcTestResult result = delete("{\"email\": \"luis@correo.com\"}");

        assertThat(result).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("email-confirmation-mismatch");
        assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
    }

    @Test
    void bothEndpointsRequireASession() {
        assertThat(mvc.get().uri("/api/v1/account")).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(mvc.post()
                        .uri("/api/v1/account/deletions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"ana@correo.com\"}"))
                .hasStatus(HttpStatus.UNAUTHORIZED);
        verify(deleteAccount, never()).delete(any());
    }
}
