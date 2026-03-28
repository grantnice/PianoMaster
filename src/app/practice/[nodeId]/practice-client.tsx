"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SheetMusic, type SheetMusicHandle } from "@/components/SheetMusic";
import { MidiStatus } from "@/components/MidiStatus";
import { midiStore } from "@/stores/midi-store";
import { useStore } from "zustand";
import { evaluateAttempt } from "@/lib/evaluator";
import { recordAttempt } from "@/actions/progress";
import type {
  SkillNode,
  UserProgress,
  PracticeNodePayload,
  AttemptResult,
} from "@/types/midi";

interface PracticeClientProps {
  userId: string;
  node: SkillNode;
  progress: UserProgress | null;
  prerequisites: { id: string; title: string; status: string }[];
  isReview: boolean;
}

type PracticeState = "ready" | "countdown" | "recording" | "evaluating" | "result";

export function PracticeClient({
  userId,
  node,
  progress,
  prerequisites,
  isReview,
}: PracticeClientProps) {
  const router = useRouter();
  const sheetRef = useRef<SheetMusicHandle>(null);
  const [practiceState, setPracticeState] = useState<PracticeState>("ready");
  const [countdown, setCountdown] = useState(3);
  const [lastResult, setLastResult] = useState<AttemptResult | null>(null);
  const [attemptMessage, setAttemptMessage] = useState<string | null>(null);
  const isConnected = useStore(midiStore, (s) => s.isConnected);

  const payload = node.midi_payload as unknown as PracticeNodePayload;
  const currentBpm = progress?.status === "Mastered" || progress?.status === "Needs_Review"
    ? node.target_bpm
    : node.practice_bpm;

  // Calculate expected duration of the exercise
  const maxBeat = Math.max(...payload.expected_notes.map((n) => n.beat_offset + n.duration_beats));
  const exerciseDurationMs = maxBeat * (60000 / currentBpm) + 2000; // +2s buffer

  // Use ref for finishAttempt so startPractice can reference it
  const finishAttemptRef = useRef<() => void>(() => {});

  const finishAttempt = useCallback(async () => {
    const playedNotes = midiStore.getState().stopRecording();
    const recordingStart = midiStore.getState().recordingStartTime ?? performance.now();
    setPracticeState("evaluating");

    const result = evaluateAttempt(payload, playedNotes, currentBpm, recordingStart);
    setLastResult(result);

    for (const noteResult of result.note_results) {
      if (sheetRef.current) {
        const color =
          noteResult.grade === "miss"
            ? "#ef4444"
            : noteResult.grade === "perfect"
            ? "#22c55e"
            : noteResult.grade === "good"
            ? "#84cc16"
            : "#eab308";
        sheetRef.current.colorNote(noteResult.expected.id, color);
      }
    }

    const response = await recordAttempt(userId, node.id, result, isReview);

    if ("mastered" in response && response.mastered) {
      setAttemptMessage("Mastered! Moving to target tempo.");
    } else if ("passed" in response && response.passed) {
      setAttemptMessage(
        `Passed! ${response.passesRemaining} more to master.`
      );
    } else if ("locked" in response && response.locked) {
      setAttemptMessage("Locked. Review prerequisites first.");
    } else if ("failed" in response && response.failed) {
      setAttemptMessage(
        `Not quite. ${response.failsBeforeLock} attempts before lock.`
      );
    } else if ("reviewFailed" in response && response.reviewFailed) {
      setAttemptMessage("Review scheduled sooner. Keep practicing!");
    }

    setPracticeState("result");
  }, [payload, currentBpm, userId, node.id, isReview]);

  useEffect(() => {
    finishAttemptRef.current = finishAttempt;
  }, [finishAttempt]);

  const startPractice = useCallback(() => {
    setPracticeState("countdown");
    setLastResult(null);
    setAttemptMessage(null);
    sheetRef.current?.resetColors();

    let count = 3;
    setCountdown(count);
    const timer = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(timer);
        midiStore.getState().startRecording();
        setPracticeState("recording");

        setTimeout(() => {
          finishAttemptRef.current();
        }, exerciseDurationMs);
      }
    }, 1000);
  }, [exerciseDurationMs]);

  const handleStop = useCallback(() => {
    if (practiceState === "recording") {
      finishAttempt();
    }
  }, [practiceState, finishAttempt]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="text-sm text-zinc-400 hover:text-zinc-200"
          >
            &larr; Back to Dashboard
          </Link>
          <div className="flex items-center gap-4 text-sm text-zinc-400">
            <span>
              {isReview ? "Review" : node.category}
            </span>
            <span className="font-mono">
              BPM: {currentBpm}
            </span>
          </div>
        </div>

        {/* Node Title */}
        <div>
          <h1 className="text-2xl font-bold">{node.title}</h1>
          <p className="mt-1 text-zinc-400">{node.description}</p>
        </div>

        {/* MIDI Status */}
        <MidiStatus />

        {/* Sheet Music */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
          <SheetMusic
            ref={sheetRef}
            notes={payload.expected_notes}
            width={750}
            height={200}
            keySignature={
              payload.metadata.time_signature[0] === 9 ? "Db" : "C"
            }
            timeSignature={`${payload.metadata.time_signature[0]}/${payload.metadata.time_signature[1]}`}
          />
        </div>

        {/* Controls & Status */}
        <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-6">
            {/* Attempt counter */}
            {progress && (
              <div className="text-sm text-zinc-400">
                Passes: {progress.consecutive_passes}/3
              </div>
            )}

            {/* Result display */}
            {lastResult && (
              <div className="flex gap-4 text-sm">
                <span
                  className={
                    lastResult.pitch_accuracy >= 1
                      ? "text-green-400"
                      : "text-red-400"
                  }
                >
                  Pitch: {Math.round(lastResult.pitch_accuracy * 100)}%
                </span>
                <span
                  className={
                    lastResult.rhythm_accuracy >= 0.9
                      ? "text-green-400"
                      : "text-amber-400"
                  }
                >
                  Rhythm: {Math.round(lastResult.rhythm_accuracy * 100)}%
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {practiceState === "countdown" && (
              <span className="text-4xl font-bold text-blue-400 tabular-nums">
                {countdown}
              </span>
            )}

            {practiceState === "recording" && (
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
                <span className="text-sm text-red-400">Recording...</span>
                <button
                  onClick={handleStop}
                  className="rounded bg-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-600"
                >
                  Stop
                </button>
              </div>
            )}

            {(practiceState === "ready" || practiceState === "result") && (
              <button
                onClick={startPractice}
                disabled={!isConnected}
                className="rounded-lg bg-blue-600 px-6 py-2 font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {practiceState === "result" ? "Try Again" : "Start"}
              </button>
            )}

            {practiceState === "evaluating" && (
              <span className="text-sm text-zinc-400">Evaluating...</span>
            )}
          </div>
        </div>

        {/* Attempt message */}
        {attemptMessage && (
          <div
            className={`rounded-lg border p-4 text-sm ${
              attemptMessage.includes("Mastered") || attemptMessage.includes("Passed")
                ? "border-green-500/30 bg-green-500/10 text-green-400"
                : attemptMessage.includes("Locked")
                ? "border-red-500/30 bg-red-500/10 text-red-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-400"
            }`}
          >
            {attemptMessage}
            {attemptMessage.includes("Locked") && (
              <button
                onClick={() => router.push("/dashboard")}
                className="ml-4 underline hover:no-underline"
              >
                Back to queue
              </button>
            )}
          </div>
        )}

        {/* Prerequisites */}
        {prerequisites.length > 0 && (
          <div className="text-sm text-zinc-500">
            Prerequisites:{" "}
            {prerequisites.map((p, i) => (
              <span key={p.id}>
                <span
                  className={
                    p.status === "Mastered" || p.status === "Needs_Review"
                      ? "text-green-400"
                      : "text-zinc-400"
                  }
                >
                  {p.status === "Mastered" || p.status === "Needs_Review"
                    ? "\u2713"
                    : "\u25cb"}{" "}
                  {p.title}
                </span>
                {i < prerequisites.length - 1 && "  "}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
