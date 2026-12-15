package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.out.PasswordResetTokenRepository;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.PasswordResetTokenId;
import com.podcuaderno.identity.domain.model.SingleUseToken;
import com.podcuaderno.identity.domain.model.TokenHash;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** In-memory fake of {@link PasswordResetTokenRepository} for service tests. */
class InMemoryPasswordResetTokens implements PasswordResetTokenRepository {

    private final Map<PasswordResetTokenId, PasswordResetToken> tokens = new LinkedHashMap<>();

    @Override
    public void save(PasswordResetToken token) {
        tokens.put(token.id(), token);
    }

    @Override
    public Optional<PasswordResetToken> findByHash(TokenHash hash) {
        return tokens.values().stream()
                .filter(token -> token.token().tokenHash().equals(hash))
                .findFirst();
    }

    @Override
    public Optional<PasswordResetToken> findByHashForUpdate(TokenHash hash) {
        return findByHash(hash);
    }

    @Override
    public Optional<Instant> findLatestIssuedAt(UserId userId) {
        return tokens.values().stream()
                .filter(token -> token.userId().equals(userId))
                .map(token -> token.token().createdAt())
                .max(Comparator.naturalOrder());
    }

    @Override
    public void invalidateAllOf(UserId userId, Instant now) {
        tokens.replaceAll(
                (id, token) -> token.userId().equals(userId) && !token.token().isUsed()
                        ? PasswordResetToken.restore(id, usedAt(token.token(), now))
                        : token);
    }

    private static SingleUseToken usedAt(SingleUseToken token, Instant now) {
        return SingleUseToken.restore(token.userId(), token.tokenHash(), token.createdAt(), token.expiresAt(), now);
    }

    List<PasswordResetToken> all() {
        return List.copyOf(tokens.values());
    }

    int count() {
        return tokens.size();
    }
}
