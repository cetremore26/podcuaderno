package com.podcuaderno.identity.adapter.out.persistence;

import com.podcuaderno.identity.domain.model.EmailVerificationToken;
import com.podcuaderno.identity.domain.model.EmailVerificationTokenId;

final class EmailVerificationTokenMapper {

    private EmailVerificationTokenMapper() {}

    static EmailVerificationTokenJpaEntity toEntity(EmailVerificationToken token) {
        return SingleUseTokenMapper.toEntity(token.id().value(), token.token(), EmailVerificationTokenJpaEntity::new);
    }

    static EmailVerificationToken toDomain(EmailVerificationTokenJpaEntity entity) {
        return EmailVerificationToken.restore(
                new EmailVerificationTokenId(entity.getId()), SingleUseTokenMapper.toDomain(entity));
    }
}
