-- Performance indexes for common query patterns

-- user_progress: most queried table (daily queue, frontier, review checks)
CREATE INDEX idx_user_progress_user_id ON user_progress (user_id);
CREATE INDEX idx_user_progress_status ON user_progress (user_id, status);
CREATE INDEX idx_user_progress_review ON user_progress (user_id, next_review_date)
  WHERE status = 'Needs_Review';

-- node_dependencies: DAG traversal
CREATE INDEX idx_node_deps_prereq ON node_dependencies (prerequisite_id);
CREATE INDEX idx_node_deps_target ON node_dependencies (target_id);

-- song_nodes: song-level queries
CREATE INDEX idx_song_nodes_song ON song_nodes (song_id);
CREATE INDEX idx_song_nodes_node ON song_nodes (node_id);
