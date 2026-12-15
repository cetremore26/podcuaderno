package com.podcuaderno.identity.adapter.in.web;

import com.podcuaderno.identity.application.port.in.DeleteAccountUseCase;
import com.podcuaderno.shared.adapter.in.web.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/account")
@Tag(name = "Account", description = "My account and its deletion (HU-04)")
class AccountController {

    private final DeleteAccountUseCase deleteAccount;
    private final RefreshTokenCookies cookies;

    AccountController(DeleteAccountUseCase deleteAccount, RefreshTokenCookies cookies) {
        this.deleteAccount = deleteAccount;
        this.cookies = cookies;
    }

    @PostMapping("/deletions")
    @Operation(
            summary = "Delete my account and all my data",
            description = "Confirmed by typing the account's email, ignoring case and surrounding spaces (422 "
                    + "email-confirmation-mismatch otherwise). Deletes the account, its consents and every session "
                    + "at once; notebooks and usage events are erased right after (ADR-0017). Deletes the refresh "
                    + "cookie. Answers 204, also when the account was already deleted.")
    ResponseEntity<Void> delete(
            @Valid @RequestBody AccountDeletionRequest body,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser user) {
        deleteAccount.delete(body.toCommand(user.id()));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookies.clear().toString())
                .build();
    }
}
