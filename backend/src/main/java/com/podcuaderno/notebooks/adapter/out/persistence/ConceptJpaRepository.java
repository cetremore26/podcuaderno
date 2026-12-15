package com.podcuaderno.notebooks.adapter.out.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ConceptJpaRepository extends JpaRepository<ConceptJpaEntity, UUID> {

    /** Every concept of a notebook in one query, ordered within each topic. */
    @Query("""
            select c from ConceptJpaEntity c
            where c.topicId in (select t.id from TopicJpaEntity t where t.notebookId = :notebookId)
            order by c.topicId, c.position
            """)
    List<ConceptJpaEntity> findAllOfNotebook(@Param("notebookId") UUID notebookId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from ConceptJpaEntity c where c.id in :ids")
    void deleteConcepts(@Param("ids") Collection<UUID> ids);

    boolean existsByIdIn(Collection<UUID> ids);
}
