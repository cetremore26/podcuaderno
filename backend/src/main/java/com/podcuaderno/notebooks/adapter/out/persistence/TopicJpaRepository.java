package com.podcuaderno.notebooks.adapter.out.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface TopicJpaRepository extends JpaRepository<TopicJpaEntity, UUID> {

    List<TopicJpaEntity> findByNotebookIdOrderByPosition(UUID notebookId);

    /** Bulk delete: the database cascades to the concepts still in these topics. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from TopicJpaEntity t where t.id in :ids")
    void deleteTopics(@Param("ids") Collection<UUID> ids);

    boolean existsByIdIn(Collection<UUID> ids);
}
