package com.podcuaderno.identity.adapter.out.persistence;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface UserJpaRepository extends JpaRepository<UserJpaEntity, UUID> {

    Optional<UserJpaEntity> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Bulk delete: the database cascades to the account's consents, links and refresh tokens. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from UserJpaEntity u where u.id = :id")
    void deleteUser(@Param("id") UUID id);
}
