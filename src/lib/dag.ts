import { createClient } from "@/utils/supabase/server";
import type { NodeStatus } from "@/types/midi";

/**
 * Get root nodes (no prerequisites) for a given song.
 */
export async function getRootNodes(songId: string) {
  const supabase = await createClient();

  // Get all node IDs for this song
  const { data: songNodes } = await supabase
    .from("song_nodes")
    .select("node_id")
    .eq("song_id", songId);

  if (!songNodes?.length) return [];

  const nodeIds = songNodes.map((sn) => sn.node_id);

  // Get dependencies where target is one of our nodes
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("target_id")
    .in("target_id", nodeIds);

  const hasPrereq = new Set((deps ?? []).map((d) => d.target_id));

  // Root nodes = song nodes with no prerequisites
  const rootIds = nodeIds.filter((id) => !hasPrereq.has(id));

  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", rootIds);

  return nodes ?? [];
}

/**
 * Get the knowledge frontier: nodes where all prerequisites are mastered
 * but the node itself is not yet mastered.
 */
export async function getKnowledgeFrontier(userId: string, songId: string) {
  const supabase = await createClient();

  // Get all nodes for this song
  const { data: songNodes } = await supabase
    .from("song_nodes")
    .select("node_id")
    .eq("song_id", songId);

  if (!songNodes?.length) return [];
  const nodeIds = songNodes.map((sn) => sn.node_id);

  // Get user progress for these nodes
  const { data: progress } = await supabase
    .from("user_progress")
    .select("node_id, status")
    .eq("user_id", userId)
    .in("node_id", nodeIds);

  const statusMap = new Map<string, NodeStatus>();
  for (const p of progress ?? []) {
    statusMap.set(p.node_id, p.status);
  }

  // Get all dependencies for these nodes
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("prerequisite_id, target_id")
    .in("target_id", nodeIds);

  // Build prerequisite map: target -> [prerequisites]
  const prereqMap = new Map<string, string[]>();
  for (const d of deps ?? []) {
    if (!prereqMap.has(d.target_id)) prereqMap.set(d.target_id, []);
    prereqMap.get(d.target_id)!.push(d.prerequisite_id);
  }

  // Frontier: not mastered, all prereqs mastered (or has no prereqs)
  const frontierIds = nodeIds.filter((id) => {
    const status = statusMap.get(id);
    if (status === "Mastered" || status === "Needs_Review") return false;

    const prereqs = prereqMap.get(id) ?? [];
    return prereqs.every((pId) => {
      const pStatus = statusMap.get(pId);
      return pStatus === "Mastered" || pStatus === "Needs_Review";
    });
  });

  if (frontierIds.length === 0) return [];

  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", frontierIds);

  return nodes ?? [];
}

/**
 * Get the daily practice queue: interleaved review + frontier nodes.
 */
export async function getDailyQueue(userId: string) {
  const supabase = await createClient();

  // 1. Review nodes: mastered nodes due for spaced repetition
  const { data: reviewProgress } = await supabase
    .from("user_progress")
    .select("node_id, next_review_date")
    .eq("user_id", userId)
    .eq("status", "Needs_Review")
    .lte("next_review_date", new Date().toISOString())
    .order("next_review_date", { ascending: true })
    .limit(3);

  const reviewIds = (reviewProgress ?? []).map((p) => p.node_id);

  // 2. Frontier nodes: available nodes whose prereqs are all mastered
  // Get all songs this user has progress on
  const { data: userNodes } = await supabase
    .from("user_progress")
    .select("node_id, status")
    .eq("user_id", userId);

  const statusMap = new Map<string, NodeStatus>();
  for (const p of userNodes ?? []) {
    statusMap.set(p.node_id, p.status);
  }

  const availableIds = (userNodes ?? [])
    .filter((p) => p.status === "Available")
    .map((p) => p.node_id);

  // Check prerequisites for available nodes
  let frontierIds: string[] = [];
  if (availableIds.length > 0) {
    const { data: deps } = await supabase
      .from("node_dependencies")
      .select("prerequisite_id, target_id")
      .in("target_id", availableIds);

    const prereqMap = new Map<string, string[]>();
    for (const d of deps ?? []) {
      if (!prereqMap.has(d.target_id)) prereqMap.set(d.target_id, []);
      prereqMap.get(d.target_id)!.push(d.prerequisite_id);
    }

    frontierIds = availableIds
      .filter((id) => {
        const prereqs = prereqMap.get(id) ?? [];
        return prereqs.every((pId) => {
          const s = statusMap.get(pId);
          return s === "Mastered" || s === "Needs_Review";
        });
      })
      .slice(0, 2);
  }

  // 3. If queue would be empty, pull forward nearest upcoming review
  if (reviewIds.length === 0 && frontierIds.length === 0) {
    const { data: upcoming } = await supabase
      .from("user_progress")
      .select("node_id")
      .eq("user_id", userId)
      .eq("status", "Needs_Review")
      .order("next_review_date", { ascending: true })
      .limit(1);

    if (upcoming?.length) {
      reviewIds.push(upcoming[0].node_id);
    }
  }

  // 4. Interleave: review, frontier, review, frontier, review
  const allIds = new Set<string>();
  const queue: string[] = [];
  const maxLen = Math.max(reviewIds.length, frontierIds.length);

  for (let i = 0; i < maxLen; i++) {
    if (i < reviewIds.length && !allIds.has(reviewIds[i])) {
      queue.push(reviewIds[i]);
      allIds.add(reviewIds[i]);
    }
    if (i < frontierIds.length && !allIds.has(frontierIds[i])) {
      queue.push(frontierIds[i]);
      allIds.add(frontierIds[i]);
    }
  }

  if (queue.length === 0) return [];

  // Fetch full node data
  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", queue);

  // Return in queue order
  const nodeMap = new Map((nodes ?? []).map((n) => [n.id, n]));
  return queue.map((id) => nodeMap.get(id)).filter(Boolean);
}

/**
 * Get immediate prerequisites of a node (for failure scaffolding).
 */
export async function getPrerequisites(nodeId: string) {
  const supabase = await createClient();

  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("prerequisite_id")
    .eq("target_id", nodeId);

  if (!deps?.length) return [];

  const prereqIds = deps.map((d) => d.prerequisite_id);

  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", prereqIds);

  return nodes ?? [];
}
