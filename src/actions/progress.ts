"use server";

import { createClient } from "@/utils/supabase/server";
import { calculateSM2, INITIAL_SM2 } from "@/lib/sm2";
import { attemptToSM2Grade } from "@/lib/evaluator";
import type { AttemptResult, NodeStatus } from "@/types/midi";

const PASSES_TO_MASTER = 3;
const FAILS_TO_LOCK = 3;

/**
 * Record a practice attempt and update mastery state.
 * Handles: consecutive passes/fails, mastery transitions, SM-2 scheduling.
 */
export async function recordAttempt(
  userId: string,
  nodeId: string,
  result: AttemptResult,
  isReview: boolean = false
) {
  const supabase = await createClient();

  // Get current progress
  const { data: progress } = await supabase
    .from("user_progress")
    .select("*")
    .eq("user_id", userId)
    .eq("node_id", nodeId)
    .single();

  if (!progress) return { error: "No progress record found" };

  const now = new Date().toISOString();

  if (result.passed) {
    const newPasses = progress.consecutive_passes + 1;

    if (newPasses >= PASSES_TO_MASTER) {
      // Node mastered! Initialize SM-2 scheduling
      const sm2Grade = attemptToSM2Grade(result);
      const sm2Result = calculateSM2(INITIAL_SM2, sm2Grade);

      const { error } = await supabase
        .from("user_progress")
        .update({
          status: "Needs_Review" as NodeStatus,
          consecutive_passes: newPasses,
          consecutive_fails: 0,
          last_practiced: now,
          next_review_date: sm2Result.next_review_date,
          easiness_factor: sm2Result.easiness_factor,
          sm2_interval: sm2Result.interval,
          sm2_repetition: sm2Result.repetition,
        })
        .eq("user_id", userId)
        .eq("node_id", nodeId);

      if (error) return { error: error.message };

      // Unlock dependent nodes
      await unlockDependents(userId, nodeId);

      // Update XP
      await supabase.rpc("increment_xp", { user_id: userId, amount: 100 });

      return { mastered: true };
    } else {
      // Passed but not yet mastered
      const { error } = await supabase
        .from("user_progress")
        .update({
          consecutive_passes: newPasses,
          consecutive_fails: 0,
          last_practiced: now,
        })
        .eq("user_id", userId)
        .eq("node_id", nodeId);

      if (error) return { error: error.message };
      return { passed: true, passesRemaining: PASSES_TO_MASTER - newPasses };
    }
  } else {
    // Failed attempt
    if (isReview) {
      // Review failure: update SM-2 (shorter interval), do NOT lock
      const sm2Grade = attemptToSM2Grade(result);
      const sm2Result = calculateSM2(
        {
          interval: progress.sm2_interval,
          repetition: progress.sm2_repetition,
          easiness_factor: progress.easiness_factor,
        },
        sm2Grade
      );

      const { error } = await supabase
        .from("user_progress")
        .update({
          last_practiced: now,
          next_review_date: sm2Result.next_review_date,
          easiness_factor: sm2Result.easiness_factor,
          sm2_interval: sm2Result.interval,
          sm2_repetition: sm2Result.repetition,
        })
        .eq("user_id", userId)
        .eq("node_id", nodeId);

      if (error) return { error: error.message };
      return { reviewFailed: true, nextReview: sm2Result.next_review_date };
    }

    const newFails = progress.consecutive_fails + 1;

    if (newFails >= FAILS_TO_LOCK) {
      // Lock the node and scaffold prerequisites
      const { error } = await supabase
        .from("user_progress")
        .update({
          status: "Locked" as NodeStatus,
          consecutive_passes: 0,
          consecutive_fails: newFails,
          last_practiced: now,
        })
        .eq("user_id", userId)
        .eq("node_id", nodeId);

      if (error) return { error: error.message };

      // Get prerequisites to serve for review
      const prereqs = await getPrerequisitesForScaffolding(userId, nodeId);
      return { locked: true, prerequisites: prereqs };
    } else {
      // Failed but not yet locked
      const { error } = await supabase
        .from("user_progress")
        .update({
          consecutive_passes: 0,
          consecutive_fails: newFails,
          last_practiced: now,
        })
        .eq("user_id", userId)
        .eq("node_id", nodeId);

      if (error) return { error: error.message };
      return { failed: true, failsBeforeLock: FAILS_TO_LOCK - newFails };
    }
  }
}

/**
 * When a node is mastered, unlock its dependent nodes (set to Available).
 */
async function unlockDependents(userId: string, nodeId: string) {
  const supabase = await createClient();

  // Find nodes that depend on this one
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("target_id")
    .eq("prerequisite_id", nodeId);

  if (!deps?.length) return;

  for (const dep of deps) {
    // Check if ALL prerequisites of the target are now mastered
    const { data: allPrereqs } = await supabase
      .from("node_dependencies")
      .select("prerequisite_id")
      .eq("target_id", dep.target_id);

    if (!allPrereqs?.length) continue;

    const prereqIds = allPrereqs.map((p) => p.prerequisite_id);
    const { data: prereqProgress } = await supabase
      .from("user_progress")
      .select("node_id, status")
      .eq("user_id", userId)
      .in("node_id", prereqIds);

    const allMastered = prereqIds.every((pId) => {
      const p = (prereqProgress ?? []).find((pp) => pp.node_id === pId);
      return p?.status === "Mastered" || p?.status === "Needs_Review";
    });

    if (allMastered) {
      // Unlock: upsert to Available
      await supabase.from("user_progress").upsert(
        {
          user_id: userId,
          node_id: dep.target_id,
          status: "Available" as NodeStatus,
          consecutive_passes: 0,
          consecutive_fails: 0,
          easiness_factor: 2.5,
          sm2_interval: 0,
          sm2_repetition: 0,
        },
        { onConflict: "user_id,node_id" }
      );
    }
  }
}

/**
 * Get prerequisites that need review after a node is locked.
 * Limited to 1 level of regression.
 */
async function getPrerequisitesForScaffolding(
  userId: string,
  nodeId: string
): Promise<string[]> {
  const supabase = await createClient();

  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("prerequisite_id")
    .eq("target_id", nodeId);

  return (deps ?? []).map((d) => d.prerequisite_id);
}

/**
 * Initialize progress for a user on a song (called at start of diagnostic).
 * Creates user_progress rows for all root nodes as Available.
 */
export async function initializeSongProgress(userId: string, songId: string) {
  const supabase = await createClient();

  // Get all nodes for this song
  const { data: songNodes } = await supabase
    .from("song_nodes")
    .select("node_id")
    .eq("song_id", songId);

  if (!songNodes?.length) return;

  // Get nodes with no prerequisites (roots)
  const nodeIds = songNodes.map((sn) => sn.node_id);
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("target_id")
    .in("target_id", nodeIds);

  const hasPrereq = new Set((deps ?? []).map((d) => d.target_id));

  // Create progress rows: roots as Available, others as Locked
  const rows = nodeIds.map((nodeId) => ({
    user_id: userId,
    node_id: nodeId,
    status: (hasPrereq.has(nodeId) ? "Locked" : "Available") as NodeStatus,
    consecutive_passes: 0,
    consecutive_fails: 0,
    easiness_factor: 2.5,
    sm2_interval: 0,
    sm2_repetition: 0,
  }));

  await supabase
    .from("user_progress")
    .upsert(rows, { onConflict: "user_id,node_id", ignoreDuplicates: true });
}
