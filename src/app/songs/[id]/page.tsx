import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function SongDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: song } = await supabase
    .from("songs")
    .select("*")
    .eq("id", id)
    .single();
  if (!song) redirect("/dashboard");

  // Get all nodes for this song
  const { data: songNodes } = await supabase
    .from("song_nodes")
    .select("node_id, tier")
    .eq("song_id", id)
    .order("tier", { ascending: true });

  const nodeIds = (songNodes ?? []).map((sn) => sn.node_id);

  const { data: nodes } = await supabase
    .from("skill_nodes")
    .select("*")
    .in("id", nodeIds);

  const { data: progress } = await supabase
    .from("user_progress")
    .select("node_id, status, consecutive_passes")
    .eq("user_id", user.id)
    .in("node_id", nodeIds);

  const tierMap = new Map((songNodes ?? []).map((sn) => [sn.node_id, sn.tier]));
  const progressMap = new Map(
    (progress ?? []).map((p) => [p.node_id, p])
  );

  const orderedNodes = (nodes ?? [])
    .map((n) => ({
      ...n,
      tier: tierMap.get(n.id) ?? 1,
      progress: progressMap.get(n.id),
    }))
    .sort((a, b) => a.tier - b.tier);

  const hasStarted = (progress ?? []).length > 0;

  const statusColors: Record<string, string> = {
    Mastered: "bg-green-500",
    Needs_Review: "bg-green-500",
    Available: "bg-blue-500",
    Locked: "bg-zinc-600",
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          href="/dashboard"
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          &larr; Back to Dashboard
        </Link>

        <div>
          <h1 className="text-2xl font-bold">{song.title}</h1>
          <p className="text-zinc-400">
            {song.composer} — {song.key_signature}, {song.time_signature} at{" "}
            {song.default_bpm} BPM
          </p>
        </div>

        {!hasStarted && (
          <Link
            href={`/diagnostic/${song.id}`}
            className="inline-block rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-500"
          >
            Start Diagnostic Assessment
          </Link>
        )}

        {/* Skill Tree */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Skill Tree</h2>

          {[1, 2, 3].map((tier) => {
            const tierNodes = orderedNodes.filter((n) => n.tier === tier);
            if (tierNodes.length === 0) return null;

            return (
              <div key={tier}>
                <h3 className="mb-2 text-sm font-medium text-zinc-500 uppercase tracking-wider">
                  Tier {tier}
                  {tier === 1
                    ? " — Foundations"
                    : tier === 2
                    ? " — Micro-Skills"
                    : " — Sections"}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {tierNodes.map((node) => {
                    const status = node.progress?.status ?? "Locked";
                    return (
                      <Link
                        key={node.id}
                        href={
                          status === "Locked"
                            ? "#"
                            : `/practice/${node.id}`
                        }
                        className={`rounded-lg border p-4 transition-colors ${
                          status === "Locked"
                            ? "border-zinc-800 bg-zinc-900/30 opacity-50 cursor-not-allowed"
                            : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-600"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className={`h-2.5 w-2.5 rounded-full ${statusColors[status]}`}
                          />
                          <span className="text-xs text-zinc-500">
                            {status}
                          </span>
                        </div>
                        <h4 className="mt-1 font-medium text-zinc-200">
                          {node.title}
                        </h4>
                        <p className="mt-1 text-xs text-zinc-500">
                          {node.category} — {node.practice_bpm}/{node.target_bpm} BPM
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
