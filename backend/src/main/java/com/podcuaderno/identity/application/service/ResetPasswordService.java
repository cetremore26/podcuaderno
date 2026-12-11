package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.ResetPasswordCommand;
import com.podcuaderno.identity.application.port.in.ResetPasswordUseCase;
import com.podcuaderno.identity.application.port.out.LoginAttemptTracker;
import com.podcuaderno.identity.application.port.out.PasswordHasher;
import com.podcuaderno.identity.application.port.out.PasswordResetTokenRepository;
import com.podcuaderno.identity.application.port.out.RefreshTokenRepository;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.identity.domain.model.PasswordPolicy;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.TokenHash;
import com.podcuaderno.identity.domain.model.User;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class ResetPasswordService implements ResetPasswordUseCase {

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordHasher hasher;
    private final LoginAttemptTracker loginAttempts;
    private final Clock clock;

    ResetPasswordService(
            UserRepository users,
            PasswordResetTokenRepository tokens,
            RefreshTokenRepository refreshTokens,
            PasswordHasher hasher,
            LoginAttemptTracker loginAttempts,
            Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.refreshTokens = refreshTokens;
        this.hasher = hasher;
        this.loginAttempts = loginAttempts;
        this.clock = clock;
    }

    @Override
    public void reset(ResetPasswordCommand command) {
        Instant now = clock.instant();
        PasswordResetToken token = tokens.findByHashForUpdate(TokenHash.of(command.token()))
                .filter(candidate -> candidate.isUsable(now))
                .orElseThrow(InvalidPasswordResetTokenException::new);
        PasswordPolicy.validate(command.newPassword()); // a weak password keeps the link usable
        User user = users.findById(token.userId()).orElseThrow(InvalidPasswordResetTokenException::new);
        token.markUsed(now);
        user.resetPassword(hasher.hash(command.newPassword()), now);
        tokens.save(token);
        tokens.invalidateAllOf(user.id(), now); // other pending links stop working
        users.save(user);
        refreshTokens.revokeAllOf(user.id(), now); // every open session ends (ADR-0014)
        loginAttempts.clear(user.email());
    }
}
