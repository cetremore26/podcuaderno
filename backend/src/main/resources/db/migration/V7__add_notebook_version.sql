-- Notebooks module (HU-11). Optimistic concurrency of the editor: every saved change increments the version (ADR-0015).
ALTER TABLE notebooks ADD COLUMN version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0);

-- The editor reads topics and concepts in order; the composite indexes replace the single-column ones.
CREATE INDEX topics_notebook_position_idx ON topics (notebook_id, position);
CREATE INDEX concepts_topic_position_idx ON concepts (topic_id, position);
DROP INDEX topics_notebook_id_idx;
DROP INDEX concepts_topic_id_idx;
