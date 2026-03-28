// Core MIDI types for the practice evaluation system

export interface PracticeNodePayload {
  metadata: {
    bpm: number;
    time_signature: [number, number]; // e.g., [9, 8] for Clair de Lune
    tolerance_ms: number; // timing tolerance window (e.g., 200ms)
    mode: "strict" | "wait"; // 'strict' fails on missed window, 'wait' pauses
  };
  expected_notes: ExpectedNote[];
}

export interface ExpectedNote {
  id: string;
  midi_number: number; // 60 = Middle C, 61 = C#, etc.
  beat_offset: number; // when this note should be played relative to start
  duration_beats: number; // how long to hold (for legato evaluation)
  hand: "left" | "right";
  velocity_target?: number; // optional dynamic control (pp = ~30, ff = ~100)
  finger?: number; // 1-5 fingering suggestion
}

export interface PlayedNote {
  midi_number: number;
  velocity: number;
  timestamp: number; // DOMHighResTimeStamp from performance.now()
  released_at?: number;
}

export interface NoteResult {
  expected: ExpectedNote;
  played: PlayedNote | null; // null = missed
  timing_offset_ms: number; // negative = early, positive = late
  grade: "perfect" | "good" | "ok" | "miss";
}

export interface AttemptResult {
  pitch_accuracy: number; // 0-1 (1 = 100%)
  rhythm_accuracy: number; // 0-1
  note_results: NoteResult[];
  passed: boolean;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: "connected" | "disconnected";
}

// Skill node status in the DAG
export type NodeStatus = "Locked" | "Available" | "Mastered" | "Needs_Review";

export type SkillCategory = "Theory" | "Rhythm" | "Technique" | "Section";

export interface SkillNode {
  id: string;
  title: string;
  category: SkillCategory;
  description: string;
  midi_payload: PracticeNodePayload;
  practice_bpm: number;
  target_bpm: number;
  is_shared: boolean;
}

export interface UserProgress {
  user_id: string;
  node_id: string;
  status: NodeStatus;
  consecutive_passes: number;
  consecutive_fails: number;
  last_practiced: string | null;
  next_review_date: string | null;
  easiness_factor: number;
  sm2_interval: number;
  sm2_repetition: number;
}
