CREATE SCHEMA IF NOT EXISTS ai_notes;

CREATE TABLE IF NOT EXISTS ai_notes.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(120) NOT NULL,
  summary varchar(1200) NOT NULL,
  category varchar(24) NOT NULL CHECK (category IN ('Belajar', 'Kerja', 'Ide', 'Pribadi')),
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notes_tags_limit CHECK (cardinality(tags) <= 8)
);

CREATE INDEX IF NOT EXISTS notes_created_at_idx
  ON ai_notes.notes (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS notes_category_created_at_idx
  ON ai_notes.notes (category, created_at DESC, id DESC);
