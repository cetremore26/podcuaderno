package com.podcuaderno.identity.adapter.out.persistence;

import com.podcuaderno.identity.domain.model.PasswordResetToken;
import com.podcuaderno.identity.domain.model.PasswordResetTokenId;

final class PasswordResetTokenMapper {

    private PasswordResetTokenMapper() {}

    static PasswordResetTokenJpaEntity toEntity(PasswordResetToken token) {
        return SingleUseTokenMapper.toEntity(token.id().value(), token.token(), PasswordResetTokenJpaEntity::new);
    }

    static PasswordResetToken toDomain(PasswordResetTokenJpaEntity entity) {
        return PasswordResetToken.restore(
                new PasswordResetTokenId(entity.getId()), SingleUseTokenMapper.toDomain(entity));
    }
}
