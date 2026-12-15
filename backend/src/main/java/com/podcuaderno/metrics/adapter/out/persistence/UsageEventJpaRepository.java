package com.podcuaderno.metrics.adapter.out.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface UsageEventJpaRepository extends JpaRepository<UsageEventJpaEntity, UUID> {

    /** Bulk delete: never loads the rows. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from UsageEventJpaEntity e where e.userId = :userId")
    void deleteByUser(@Param("userId") UUID userId);
}
