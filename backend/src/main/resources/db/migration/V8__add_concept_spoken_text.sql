-- Notebooks module (HU-12). Optional text to listen to instead of the concept text; NULL means "listen to the text"
-- (ADR-0015).
ALTER TABLE concepts ADD COLUMN spoken_text TEXT CHECK (spoken_text IS NULL OR length(spoken_text) > 0);
