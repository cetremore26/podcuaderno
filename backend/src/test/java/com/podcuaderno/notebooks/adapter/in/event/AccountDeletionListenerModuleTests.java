package com.podcuaderno.notebooks.adapter.in.event;

import static org.assertj.core.api.Assertions.assertThat;

import com.podcuaderno.TestcontainersConfiguration;
import com.podcuaderno.identity.domain.event.UserDeleted;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.Scenario;

/** The notebooks module on its own: a deleted account loses its notebooks, topics and concepts (ADR-0017). */
@ApplicationModuleTest(extraIncludes = "shared")
@Import(TestcontainersConfiguration.class)
class AccountDeletionListenerModuleTests {

    @Autowired
    private JdbcTemplate jdbc;

    private void notebookWithAConceptOf(UserId owner) {
        UUID notebook = UUID.randomUUID();
        UUID topic = UUID.randomUUID();
        jdbc.update(
                "insert into notebooks (id, owner_id, title, created_at, updated_at) values (?, ?, 'Cálculo', now(), now())",
                notebook,
                owner.value());
        jdbc.update(
                "insert into topics (id, notebook_id, position, title) values (?, ?, 0, 'Límites')", topic, notebook);
        jdbc.update(
                "insert into concepts (id, topic_id, position, title, text) values (?, ?, 0, 'Definición', 'Texto')",
                UUID.randomUUID(),
                topic);
    }

    private int notebooksOf(UserId owner) {
        Integer count =
                jdbc.queryForObject("select count(*) from notebooks where owner_id = ?", Integer.class, owner.value());
        return count == null ? 0 : count;
    }

    private int conceptsOf(UserId owner) {
        Integer count = jdbc.queryForObject("""
                select count(*) from concepts c
                join topics t on t.id = c.topic_id join notebooks n on n.id = t.notebook_id
                where n.owner_id = ?
                """, Integer.class, owner.value());
        return count == null ? 0 : count;
    }

    @Test
    void erasesOnlyTheNotebooksOfTheDeletedAccount(Scenario scenario) {
        UserId deleted = UserId.newId();
        UserId other = UserId.newId();
        notebookWithAConceptOf(deleted);
        notebookWithAConceptOf(deleted);
        notebookWithAConceptOf(other);

        scenario.publish(new UserDeleted(deleted, Instant.now()))
                .andWaitForStateChange(() -> notebooksOf(deleted), count -> count == 0)
                .andVerify(count -> {
                    assertThat(conceptsOf(deleted)).isZero();
                    assertThat(notebooksOf(other)).isOne();
                    assertThat(conceptsOf(other)).isOne();
                });
    }
}
