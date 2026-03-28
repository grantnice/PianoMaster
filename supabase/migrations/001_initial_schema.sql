-- Clair de Lune Mastery Scaffold: Initial Schema
-- 6 tables implementing the DAG-based mastery learning system

-- Custom types
CREATE TYPE skill_category AS ENUM ('Theory', 'Rhythm', 'Technique', 'Section');
CREATE TYPE node_status AS ENUM ('Locked', 'Available', 'Mastered', 'Needs_Review');

-- Users table (extends Supabase auth.users)
CREATE TABLE users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now() NOT NULL,
  xp_total integer DEFAULT 0 NOT NULL,
  display_name text
);

-- Songs library
CREATE TABLE songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  composer text NOT NULL,
  key_signature text NOT NULL,
  time_signature text NOT NULL,
  default_bpm integer NOT NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Skill nodes (the atomic units of learning)
CREATE TABLE skill_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category skill_category NOT NULL,
  description text NOT NULL DEFAULT '',
  midi_payload jsonb NOT NULL DEFAULT '{}',
  practice_bpm integer NOT NULL DEFAULT 60,
  target_bpm integer NOT NULL DEFAULT 60,
  is_shared boolean DEFAULT false NOT NULL
);

-- Junction: which nodes belong to which songs
CREATE TABLE song_nodes (
  song_id uuid REFERENCES songs(id) ON DELETE CASCADE,
  node_id uuid REFERENCES skill_nodes(id) ON DELETE CASCADE,
  tier integer NOT NULL DEFAULT 1,
  PRIMARY KEY (song_id, node_id)
);

-- DAG edges: prerequisite relationships
CREATE TABLE node_dependencies (
  prerequisite_id uuid REFERENCES skill_nodes(id) ON DELETE CASCADE,
  target_id uuid REFERENCES skill_nodes(id) ON DELETE CASCADE,
  PRIMARY KEY (prerequisite_id, target_id),
  CHECK (prerequisite_id != target_id)
);

-- Per-user, per-node progress tracking with SM-2 spaced repetition
CREATE TABLE user_progress (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  node_id uuid REFERENCES skill_nodes(id) ON DELETE CASCADE,
  status node_status DEFAULT 'Locked' NOT NULL,
  consecutive_passes integer DEFAULT 0 NOT NULL,
  consecutive_fails integer DEFAULT 0 NOT NULL,
  last_practiced timestamptz,
  next_review_date timestamptz,
  easiness_factor real DEFAULT 2.5 NOT NULL,
  sm2_interval integer DEFAULT 0 NOT NULL,
  sm2_repetition integer DEFAULT 0 NOT NULL,
  PRIMARY KEY (user_id, node_id)
);
