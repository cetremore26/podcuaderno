package com.podcuaderno.identity.application.port.out;

import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.TokenHash;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Optional;

public interface PasswordResetTokenRepository {

    void save(PasswordResetToken token);

    Optional<PasswordResetToken> findByHash(TokenHash hash);

    /** Reads the token and locks its row until the transaction ends, so the link cannot be used twice at once. */
    Optional<PasswordResetToken> findByHashForUpdate(TokenHash hash);

    /** When the most recent link of the user was issued, to enforce the request cooldown. */
    Optional<Instant> findLatestIssuedAt(UserId userId);

    /** Marks every unused link of the user as used, so older emails stop working. */
    void invalidateAllOf(UserId userId, Instant now);
}
