package com.podcuaderno.notebooks.adapter.out.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface NotebookJpaRepository extends JpaRepository<NotebookJpaEntity, UUID> {

    List<NotebookSummaryView> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId);

    /** Locks the root row until the transaction ends, so two saves of the same notebook run one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<NotebookJpaEntity> findWithLockById(UUID id);

    /** Bulk delete: the database cascades to topics and concepts without loading them. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from NotebookJpaEntity n where n.id = :id")
    void deleteNotebook(@Param("id") UUID id);

    /** Bulk delete of an owner's notebooks: the database cascades to topics and concepts without loading them. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from NotebookJpaEntity n where n.ownerId = :ownerId")
    void deleteByOwner(@Param("ownerId") UUID ownerId);
}
