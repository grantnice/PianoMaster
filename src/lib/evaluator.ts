import type {
  PracticeNodePayload,
  PlayedNote,
  NoteResult,
  AttemptResult,
} from "@/types/midi";

function gradeFromOffset(offsetMs: number, toleranceMs: number): NoteResult["grade"] {
  const abs = Math.abs(offsetMs);
  if (abs <= toleranceMs * 0.25) return "perfect"; // within 25% of tolerance
  if (abs <= toleranceMs * 0.5) return "good"; // within 50%
  if (abs <= toleranceMs) return "ok"; // within tolerance
  return "miss";
}

function timingScore(offsetMs: number, toleranceMs: number): number {
  return Math.max(0, 1 - Math.abs(offsetMs) / toleranceMs);
}

/**
 * Convert beat offset to absolute milliseconds at a given BPM.
 * For compound meters (x/8), one beat = one eighth note.
 */
function beatToMs(beatOffset: number, bpm: number): number {
  // In compound time (9/8), the BPM typically refers to dotted quarter = 3 eighth notes
  // But our payloads use eighth-note beats as offsets, so:
  // ms per eighth note = 60000 / (bpm * 3) for compound time
  // However, for simplicity and flexibility, we treat BPM as beats-per-minute
  // where one "beat" matches the beat_offset unit in the payload.
  return beatOffset * (60000 / bpm);
}

/**
 * Evaluate a practice attempt by comparing played notes against expected notes.
 *
 * Algorithm:
 * 1. Compute target timestamps from beat offsets + BPM
 * 2. For each expected note, find the closest matching played note (same pitch, within tolerance)
 * 3. Grade each match by timing accuracy
 * 4. Calculate overall pitch and rhythm accuracy
 */
export function evaluateAttempt(
  payload: PracticeNodePayload,
  playedNotes: PlayedNote[],
  bpm: number,
  recordingStartTime: number
): AttemptResult {
  const { metadata, expected_notes } = payload;
  const toleranceMs = metadata.tolerance_ms;

  const results: NoteResult[] = [];
  const usedPlayed = new Set<number>();

  // Sort expected notes by beat offset for consistent processing
  const sortedExpected = [...expected_notes].sort(
    (a, b) => a.beat_offset - b.beat_offset
  );

  for (const expected of sortedExpected) {
    const targetMs = beatToMs(expected.beat_offset, bpm);

    // Find the closest matching played note (same pitch, within tolerance window)
    let bestMatch: PlayedNote | null = null;
    let bestOffset = Infinity;
    let bestIndex = -1;

    for (let i = 0; i < playedNotes.length; i++) {
      if (usedPlayed.has(i)) continue;
      if (playedNotes[i].midi_number !== expected.midi_number) continue;

      const playedRelativeMs = playedNotes[i].timestamp - recordingStartTime;
      const offset = playedRelativeMs - targetMs;

      if (
        Math.abs(offset) < Math.abs(bestOffset) &&
        Math.abs(offset) <= toleranceMs
      ) {
        bestMatch = playedNotes[i];
        bestOffset = offset;
        bestIndex = i;
      }
    }

    if (bestMatch !== null && bestIndex >= 0) {
      usedPlayed.add(bestIndex);
      results.push({
        expected,
        played: bestMatch,
        timing_offset_ms: bestOffset,
        grade: gradeFromOffset(bestOffset, toleranceMs),
      });
    } else {
      results.push({
        expected,
        played: null,
        timing_offset_ms: 0,
        grade: "miss",
      });
    }
  }

  // Calculate pitch accuracy: % of expected notes that were played (correct pitch)
  const pitchHits = results.filter((r) => r.played !== null).length;
  const pitchAccuracy = expected_notes.length > 0 ? pitchHits / expected_notes.length : 0;

  // Calculate rhythm accuracy: average timing score of matched notes
  const matchedResults = results.filter((r) => r.played !== null);
  const rhythmAccuracy =
    matchedResults.length > 0
      ? matchedResults.reduce(
          (sum, r) => sum + timingScore(r.timing_offset_ms, toleranceMs),
          0
        ) / expected_notes.length // divide by total expected, not just matched
      : 0;

  const passed = pitchAccuracy >= 1.0 && rhythmAccuracy >= 0.9;

  return {
    pitch_accuracy: pitchAccuracy,
    rhythm_accuracy: rhythmAccuracy,
    note_results: results,
    passed,
  };
}

/**
 * Map pitch/rhythm accuracy to SM-2 grade (0-5).
 */
export function attemptToSM2Grade(result: AttemptResult): number {
  if (result.pitch_accuracy >= 1.0 && result.rhythm_accuracy >= 0.95) return 5;
  if (result.pitch_accuracy >= 1.0 && result.rhythm_accuracy >= 0.9) return 4;
  if (result.pitch_accuracy >= 1.0 && result.rhythm_accuracy >= 0.85) return 3;
  return 2; // <100% pitch or <85% rhythm
}
