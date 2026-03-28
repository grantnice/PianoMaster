"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SheetMusic, type SheetMusicHandle } from "@/components/SheetMusic";
import { MidiStatus } from "@/components/MidiStatus";
import { midiStore } from "@/stores/midi-store";
import { useStore } from "zustand";
import { evaluateAttempt } from "@/lib/evaluator";
import { recordAttempt, initializeSongProgress } from "@/actions/progress";
import type { SkillNode, PracticeNodePayload, NodeStatus } from "@/types/midi";

interface DiagnosticNode extends SkillNode {
  tier: number;
}

interface DiagnosticClientProps {
  userId: string;
  song: { id: string; title: string; composer: string };
  nodes: DiagnosticNode[];
  dependencies: { prerequisite_id: string; target_id: string }[];
  existingProgress: { node_id: string; status: NodeStatus }[];
}

type DiagState = "init" | "testing" | "countdown" | "recording" | "result" | "complete";

export function DiagnosticClient({
  userId,
  song,
  nodes,
  dependencies,
  existingProgress,
}: DiagnosticClientProps) {
  const router = useRouter();
  const sheetRef = useRef<SheetMusicHandle>(null);
  const isConnected = useStore(midiStore, (s) => s.isConnected);

  // Track which nodes have been tested
  const [testedNodes, setTestedNodes] = useState<Map<string, "passed" | "failed">>(
    () => {
      const map = new Map<string, "passed" | "failed">();
      for (const p of existingProgress) {
        if (p.status === "Mastered" || p.status === "Needs_Review") {
          map.set(p.node_id, "passed");
        }
      }
      return map;
    }
  );

  const [currentNodeIndex, setCurrentNodeIndex] = useState(() => {
    // Find first untested node
    const tested = new Set(existingProgress.filter(
      (p) => p.status === "Mastered" || p.status === "Needs_Review"
    ).map((p) => p.node_id));
    return nodes.findIndex((n) => !tested.has(n.id));
  });

  const [diagState, setDiagState] = useState<DiagState>(
    currentNodeIndex < 0 ? "complete" : "init"
  );
  const [countdown, setCountdown] = useState(3);
  const [lastPassed, setLastPassed] = useState<boolean | null>(null);

  const currentNode = currentNodeIndex >= 0 ? nodes[currentNodeIndex] : null;

  // Find the next node to test: either the next untested node
  // whose prerequisites have all been passed (or are root nodes)
  const findNextNode = useCallback(
    (tested: Map<string, "passed" | "failed">) => {
      for (let i = 0; i < nodes.length; i++) {
        if (tested.has(nodes[i].id)) continue;

        // Check if this node's prerequisites are all passed
        const prereqs = dependencies
          .filter((d) => d.target_id === nodes[i].id)
          .map((d) => d.prerequisite_id);

        if (prereqs.length === 0) return i; // root node
        if (prereqs.every((p) => tested.get(p) === "passed")) return i;
        // If any prereq was failed, skip (this branch stops)
        if (prereqs.some((p) => tested.get(p) === "failed")) {
          tested.set(nodes[i].id, "failed"); // cascade
          continue;
        }
      }
      return -1; // all tested or no more reachable
    },
    [nodes, dependencies]
  );

  const startDiagnostic = useCallback(async () => {
    await initializeSongProgress(userId, song.id);
    setDiagState("testing");
  }, [userId, song.id]);

  const finishAttemptRef = useRef<() => void>(() => {});

  const finishAttempt = useCallback(async () => {
    if (!currentNode) return;

    const playedNotes = midiStore.getState().stopRecording();
    const recordingStart = midiStore.getState().recordingStartTime ?? performance.now();
    const payload = currentNode.midi_payload as unknown as PracticeNodePayload;

    const result = evaluateAttempt(
      payload,
      playedNotes,
      currentNode.practice_bpm,
      recordingStart
    );

    // Color notes
    for (const nr of result.note_results) {
      if (sheetRef.current) {
        sheetRef.current.colorNote(
          nr.expected.id,
          nr.grade === "miss" ? "#ef4444" : "#22c55e"
        );
      }
    }

    const passed = result.passed;
    setLastPassed(passed);

    // Update tested map
    const newTested = new Map(testedNodes);
    newTested.set(currentNode.id, passed ? "passed" : "failed");
    setTestedNodes(newTested);

    // Record to database (mark as mastered if passed during diagnostic)
    if (passed) {
      // Simulate 3 passes for instant mastery during diagnostic
      await recordAttempt(userId, currentNode.id, { ...result, passed: true }, false);
      await recordAttempt(userId, currentNode.id, { ...result, passed: true }, false);
      await recordAttempt(userId, currentNode.id, { ...result, passed: true }, false);
    }

    // Find next node
    const nextIdx = findNextNode(newTested);
    if (nextIdx < 0) {
      setDiagState("complete");
    } else {
      setCurrentNodeIndex(nextIdx);
      setDiagState("result");
    }
  }, [currentNode, testedNodes, userId, findNextNode]);

  useEffect(() => {
    finishAttemptRef.current = finishAttempt;
  }, [finishAttempt]);

  const startAttempt = useCallback(() => {
    setDiagState("countdown");
    setLastPassed(null);
    sheetRef.current?.resetColors();

    let count = 3;
    setCountdown(count);
    const timer = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(timer);
        midiStore.getState().startRecording();
        setDiagState("recording");

        if (currentNode) {
          const payload = currentNode.midi_payload as unknown as PracticeNodePayload;
          const maxBeat = Math.max(
            ...payload.expected_notes.map((n) => n.beat_offset + n.duration_beats)
          );
          const durationMs = maxBeat * (60000 / currentNode.practice_bpm) + 2000;

          setTimeout(() => {
            finishAttemptRef.current();
          }, durationMs);
        }
      }
    }, 1000);
  }, [currentNode]);

  const testedCount = testedNodes.size;
  const totalCount = nodes.length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">
            Diagnostic: {song.title}
          </h1>
          <p className="text-zinc-400">{song.composer}</p>
          <p className="mt-2 text-sm text-zinc-500">
            Testing your skills to find your starting point.
            Node {testedCount + 1} of ~{totalCount}
          </p>
        </div>

        {/* Progress bar */}
        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-blue-500 transition-all"
            style={{ width: `${(testedCount / totalCount) * 100}%` }}
          />
        </div>

        <MidiStatus />

        {diagState === "init" && (
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-8 text-center">
            <p className="text-zinc-300">
              This diagnostic will test you on each skill from the basics up.
              Play each exercise on your MIDI keyboard.
            </p>
            <button
              onClick={startDiagnostic}
              disabled={!isConnected}
              className="mt-6 rounded-lg bg-blue-600 px-8 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-40"
            >
              Begin Diagnostic
            </button>
          </div>
        )}

        {diagState === "complete" && (
          <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-8 text-center">
            <h2 className="text-xl font-semibold text-green-400">
              Diagnostic Complete!
            </h2>
            <p className="mt-2 text-zinc-300">
              Passed: {[...testedNodes.values()].filter((v) => v === "passed").length} / {testedCount} nodes tested.
              Your practice queue is ready.
            </p>
            <button
              onClick={() => router.push("/dashboard")}
              className="mt-6 rounded-lg bg-green-600 px-8 py-3 font-medium text-white hover:bg-green-500"
            >
              Go to Dashboard
            </button>
          </div>
        )}

        {currentNode && diagState !== "init" && diagState !== "complete" && (
          <>
            {/* Current node info */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="flex items-center gap-3">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    currentNode.category === "Theory"
                      ? "bg-blue-500/20 text-blue-400"
                      : currentNode.category === "Rhythm"
                      ? "bg-purple-500/20 text-purple-400"
                      : currentNode.category === "Technique"
                      ? "bg-amber-500/20 text-amber-400"
                      : "bg-green-500/20 text-green-400"
                  }`}
                >
                  Tier {currentNode.tier} — {currentNode.category}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-semibold">{currentNode.title}</h2>
              <p className="mt-1 text-sm text-zinc-400">{currentNode.description}</p>
            </div>

            {/* Sheet music */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
              <SheetMusic
                ref={sheetRef}
                notes={(currentNode.midi_payload as unknown as PracticeNodePayload).expected_notes}
                width={750}
                height={200}
              />
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between">
              {lastPassed !== null && (
                <span
                  className={`text-sm font-medium ${
                    lastPassed ? "text-green-400" : "text-red-400"
                  }`}
                >
                  {lastPassed ? "Passed! Moving to next skill..." : "Failed — marking as frontier."}
                </span>
              )}

              <div className="ml-auto flex items-center gap-3">
                {diagState === "countdown" && (
                  <span className="text-4xl font-bold text-blue-400 tabular-nums">
                    {countdown}
                  </span>
                )}
                {diagState === "recording" && (
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
                    <span className="text-sm text-red-400">Playing...</span>
                  </div>
                )}
                {(diagState === "testing" || diagState === "result") && (
                  <button
                    onClick={startAttempt}
                    disabled={!isConnected}
                    className="rounded-lg bg-blue-600 px-6 py-2 font-medium text-white hover:bg-blue-500 disabled:opacity-40"
                  >
                    {diagState === "result" ? "Next" : "Play"}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
