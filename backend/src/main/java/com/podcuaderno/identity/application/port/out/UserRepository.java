package com.podcuaderno.identity.application.port.out;

import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.util.Optional;

public interface UserRepository {

    void save(User user);

    Optional<User> findById(UserId id);

    Optional<User> findByEmail(EmailAddress email);

    boolean existsByEmail(EmailAddress email);

    /**
     * Deletes the account. The database cascades to its consents, verification and reset links and refresh tokens
     * (ADR-0017).
     */
    void delete(UserId id);
}
