package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenCommand;
import com.podcuaderno.identity.application.port.in.CheckPasswordResetTokenUseCase;
import com.podcuaderno.identity.application.port.out.PasswordResetTokenRepository;
import com.podcuaderno.identity.domain.exception.InvalidPasswordResetTokenException;
import com.podcuaderno.identity.domain.model.TokenHash;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class CheckPasswordResetTokenService implements CheckPasswordResetTokenUseCase {

    private final PasswordResetTokenRepository tokens;
    private final Clock clock;

    CheckPasswordResetTokenService(PasswordResetTokenRepository tokens, Clock clock) {
        this.tokens = tokens;
        this.clock = clock;
    }

    @Override
    public void check(CheckPasswordResetTokenCommand command) {
        Instant now = clock.instant();
        tokens.findByHash(TokenHash.of(command.token()))
                .filter(token -> token.isUsable(now))
                .orElseThrow(InvalidPasswordResetTokenException::new);
    }
}
