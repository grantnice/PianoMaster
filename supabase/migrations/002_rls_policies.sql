-- Row Level Security policies
-- All tables use (select auth.uid()) for performance (cached per-statement)

-- users: read/update own row only
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON users
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "Users update own profile" ON users
  FOR UPDATE TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "Users insert own profile" ON users
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);

-- skill_nodes: readable by all authenticated (curriculum is shared)
ALTER TABLE skill_nodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read all nodes" ON skill_nodes
  FOR SELECT TO authenticated USING (true);

-- songs: readable by all, writable by creator
ALTER TABLE songs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read all songs" ON songs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create own songs" ON songs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = created_by);

-- song_nodes: readable by all (song-node mapping is shared)
ALTER TABLE song_nodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read song nodes" ON song_nodes
  FOR SELECT TO authenticated USING (true);

-- node_dependencies: readable by all (DAG structure is shared)
ALTER TABLE node_dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read dependencies" ON node_dependencies
  FOR SELECT TO authenticated USING (true);

-- user_progress: users can only read/write their own progress
ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own progress" ON user_progress
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users insert own progress" ON user_progress
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users update own progress" ON user_progress
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id);
