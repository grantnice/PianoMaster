import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { DiagnosticClient } from "./diagnostic-client";

interface Props {
  params: Promise<{ songId: string }>;
}

export default async function DiagnosticPage({ params }: Props) {
  const { songId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch song
  const { data: song } = await supabase
    .from("songs")
    .select("*")
    .eq("id", songId)
    .single();
  if (!song) redirect("/dashboard");

  // Fetch all nodes for this song with their tier
  const { data: songNodes } = await supabase
    .from("song_nodes")
    .select("node_id, tier")
    .eq("song_id", songId)
    .order("tier", { ascending: true });

  const nodeIds = (songNodes ?? []).map((sn) => sn.node_id);

  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", nodeIds);

  // Fetch dependencies
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("prerequisite_id, target_id")
    .in("target_id", nodeIds);

  // Fetch existing progress (for resume support)
  const { data: progress } = await supabase
    .from("user_progress")
    .select("node_id, status")
    .eq("user_id", user.id)
    .in("node_id", nodeIds);

  // Build node list with tier info
  const tierMap = new Map((songNodes ?? []).map((sn) => [sn.node_id, sn.tier]));
  const orderedNodes = (nodes ?? [])
    .map((n) => ({ ...n, tier: tierMap.get(n.id) ?? 1 }))
    .sort((a, b) => a.tier - b.tier);

  return (
    <DiagnosticClient
      userId={user.id}
      song={song}
      nodes={orderedNodes}
      dependencies={deps ?? []}
      existingProgress={progress ?? []}
    />
  );
}
