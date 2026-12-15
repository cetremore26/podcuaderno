package com.podcuaderno.identity.adapter.out.persistence;

import com.podcuaderno.identity.application.port.out.PasswordResetTokenRepository;
import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.TokenHash;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
class PasswordResetTokenPersistenceAdapter implements PasswordResetTokenRepository {

    private final PasswordResetTokenJpaRepository jpa;

    PasswordResetTokenPersistenceAdapter(PasswordResetTokenJpaRepository jpa) {
        this.jpa = jpa;
    }

    @Override
    public void save(PasswordResetToken token) {
        jpa.save(PasswordResetTokenMapper.toEntity(token));
    }

    @Override
    public Optional<PasswordResetToken> findByHash(TokenHash hash) {
        return jpa.findByTokenHash(hash.value()).map(PasswordResetTokenMapper::toDomain);
    }

    @Override
    public Optional<PasswordResetToken> findByHashForUpdate(TokenHash hash) {
        return jpa.findWithLockByTokenHash(hash.value()).map(PasswordResetTokenMapper::toDomain);
    }

    @Override
    public Optional<Instant> findLatestIssuedAt(UserId userId) {
        return jpa.findFirstByUserIdOrderByCreatedAtDesc(userId.value()).map(SingleUseTokenJpaEntity::getCreatedAt);
    }

    @Override
    public void invalidateAllOf(UserId userId, Instant now) {
        jpa.invalidateAllByUserId(userId.value(), now);
    }
}
