import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Fetch user profile
  const { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch songs with progress
  const { data: songs } = await supabase.from("songs").select("*");

  // Fetch user progress for all nodes
  const { data: progress } = await supabase
    .from("user_progress")
    .select("node_id, status")
    .eq("user_id", user.id);

  // Count nodes per song for progress calculation
  const { data: songNodes } = await supabase.from("song_nodes").select("song_id, node_id");

  const songProgress = (songs ?? []).map((song) => {
    const nodeIds = (songNodes ?? [])
      .filter((sn) => sn.song_id === song.id)
      .map((sn) => sn.node_id);

    const mastered = (progress ?? []).filter(
      (p) =>
        nodeIds.includes(p.node_id) &&
        (p.status === "Mastered" || p.status === "Needs_Review")
    ).length;

    return {
      ...song,
      totalNodes: nodeIds.length,
      masteredNodes: mastered,
      progressPercent: nodeIds.length > 0 ? Math.round((mastered / nodeIds.length) * 100) : 0,
    };
  });

  return (
    <DashboardClient
      userId={user.id}
      profile={profile}
      songs={songProgress}
    />
  );
}
