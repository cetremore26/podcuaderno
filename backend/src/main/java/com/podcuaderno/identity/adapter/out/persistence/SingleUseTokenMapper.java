package com.podcuaderno.identity.adapter.out.persistence;

import com.podcuaderno.identity.domain.model.SingleUseToken;
import com.podcuaderno.identity.domain.model.TokenHash;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

final class SingleUseTokenMapper {

    /** Constructor of a concrete single-use token table. */
    @FunctionalInterface
    interface EntityFactory<E extends SingleUseTokenJpaEntity> {
        E create(
                UUID id, UUID userId, String tokenHash, Instant createdAt, Instant expiresAt, @Nullable Instant usedAt);
    }

    private SingleUseTokenMapper() {}

    static <E extends SingleUseTokenJpaEntity> E toEntity(UUID id, SingleUseToken token, EntityFactory<E> factory) {
        return factory.create(
                id,
                token.userId().value(),
                token.tokenHash().value(),
                token.createdAt(),
                token.expiresAt(),
                token.usedAt().orElse(null));
    }

    static SingleUseToken toDomain(SingleUseTokenJpaEntity entity) {
        return SingleUseToken.restore(
                new UserId(entity.getUserId()),
                new TokenHash(entity.getTokenHash()),
                entity.getCreatedAt(),
                entity.getExpiresAt(),
                entity.getUsedAt());
    }
}
