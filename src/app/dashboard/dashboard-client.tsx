"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import type { SkillNode } from "@/types/midi";

interface SongWithProgress {
  id: string;
  title: string;
  composer: string;
  totalNodes: number;
  masteredNodes: number;
  progressPercent: number;
}

interface DashboardClientProps {
  userId: string;
  profile: { display_name: string | null; xp_total: number } | null;
  songs: SongWithProgress[];
}

export function DashboardClient({ userId, profile, songs }: DashboardClientProps) {
  const [queue, setQueue] = useState<SkillNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadQueue() {
      const supabase = createClient();

      // Get review nodes
      const { data: reviews } = await supabase
        .from("user_progress")
        .select("node_id")
        .eq("user_id", userId)
        .eq("status", "Needs_Review")
        .lte("next_review_date", new Date().toISOString())
        .order("next_review_date", { ascending: true })
        .limit(3);

      // Get available nodes
      const { data: available } = await supabase
        .from("user_progress")
        .select("node_id")
        .eq("user_id", userId)
        .eq("status", "Available")
        .limit(2);

      const allIds = [
        ...(reviews ?? []).map((r: { node_id: string }) => r.node_id),
        ...(available ?? []).map((a: { node_id: string }) => a.node_id),
      ];

      if (allIds.length > 0) {
        const { data: nodes } = await supabase
          .from("skill_nodes")
          .select("*")
          .in("id", allIds);
        setQueue((nodes as SkillNode[]) ?? []);
      }
      setLoading(false);
    }
    loadQueue();
  }, [userId]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">Piano Mastery</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-400">
              XP: {profile?.xp_total ?? 0}
            </span>
            <Link
              href="/settings"
              className="text-sm text-zinc-400 hover:text-zinc-200"
            >
              Settings
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 p-6">
        {/* Daily Practice Queue */}
        <section>
          <h2 className="text-lg font-semibold text-zinc-200">
            Today&apos;s Practice
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <div className="col-span-full text-zinc-500">Loading queue...</div>
            ) : queue.length === 0 ? (
              <div className="col-span-full rounded-lg border border-zinc-800 bg-zinc-900/50 p-6 text-center">
                <p className="text-zinc-400">No practice items today.</p>
                <p className="mt-1 text-sm text-zinc-500">
                  Select a song to start a diagnostic assessment.
                </p>
              </div>
            ) : (
              queue.map((node) => (
                <Link
                  key={node.id}
                  href={`/practice/${node.id}`}
                  className="group rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 transition-colors hover:border-zinc-600 hover:bg-zinc-800/50"
                >
                  <div className="flex items-start justify-between">
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                        node.category === "Theory"
                          ? "bg-blue-500/20 text-blue-400"
                          : node.category === "Rhythm"
                          ? "bg-purple-500/20 text-purple-400"
                          : node.category === "Technique"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-green-500/20 text-green-400"
                      }`}
                    >
                      {node.category}
                    </span>
                  </div>
                  <h3 className="mt-2 font-medium text-zinc-200 group-hover:text-white">
                    {node.title}
                  </h3>
                  <p className="mt-1 text-sm text-zinc-500 line-clamp-2">
                    {node.description}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Song Library */}
        <section>
          <h2 className="text-lg font-semibold text-zinc-200">Song Library</h2>
          <div className="mt-4 space-y-3">
            {songs.map((song) => (
              <Link
                key={song.id}
                href={`/songs/${song.id}`}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 transition-colors hover:border-zinc-600"
              >
                <div>
                  <h3 className="font-medium text-zinc-200">{song.title}</h3>
                  <p className="text-sm text-zinc-500">{song.composer}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-green-500 transition-all"
                      style={{ width: `${song.progressPercent}%` }}
                    />
                  </div>
                  <span className="text-sm text-zinc-400">
                    {song.progressPercent}%
                  </span>
                </div>
              </Link>
            ))}

            <Link
              href="/songs/new"
              className="flex items-center justify-center rounded-lg border border-dashed border-zinc-700 p-4 text-sm text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-300"
            >
              + Add New Song
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
