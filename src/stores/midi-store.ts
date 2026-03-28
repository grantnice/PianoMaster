import { createStore } from "zustand/vanilla";
import type { PlayedNote } from "@/types/midi";

export interface MidiState {
  // Active notes currently being held down (for UI display)
  activeNotes: Map<number, PlayedNote>;
  // Event buffer for evaluation engine (cleared after each attempt)
  eventBuffer: PlayedNote[];
  // Connection state
  isConnected: boolean;
  // Whether a practice session is actively recording
  isRecording: boolean;
  // Timestamp when recording started (for relative timing)
  recordingStartTime: number | null;
}

export interface MidiActions {
  noteOn: (midiNumber: number, velocity: number, timestamp: number) => void;
  noteOff: (midiNumber: number, timestamp: number) => void;
  setConnectionStatus: (connected: boolean) => void;
  startRecording: () => void;
  stopRecording: () => PlayedNote[];
  clearBuffer: () => void;
}

export type MidiStore = MidiState & MidiActions;

export const midiStore = createStore<MidiStore>()((set, get) => ({
  activeNotes: new Map(),
  eventBuffer: [],
  isConnected: false,
  isRecording: false,
  recordingStartTime: null,

  noteOn: (midiNumber, velocity, timestamp) => {
    const state = get();
    const note: PlayedNote = {
      midi_number: midiNumber,
      velocity,
      timestamp,
    };

    const newActive = new Map(state.activeNotes);
    newActive.set(midiNumber, note);

    if (state.isRecording) {
      set({
        activeNotes: newActive,
        eventBuffer: [...state.eventBuffer, note],
      });
    } else {
      set({ activeNotes: newActive });
    }
  },

  noteOff: (midiNumber, timestamp) => {
    const state = get();
    const newActive = new Map(state.activeNotes);
    const note = newActive.get(midiNumber);
    if (note) {
      note.released_at = timestamp;
    }
    newActive.delete(midiNumber);
    set({ activeNotes: newActive });
  },

  setConnectionStatus: (connected) => set({ isConnected: connected }),

  startRecording: () =>
    set({
      isRecording: true,
      recordingStartTime: performance.now(),
      eventBuffer: [],
    }),

  stopRecording: () => {
    const buffer = get().eventBuffer;
    set({
      isRecording: false,
      recordingStartTime: null,
    });
    return buffer;
  },

  clearBuffer: () => set({ eventBuffer: [] }),
}));

// React hook wrapper — use selectors to avoid unnecessary re-renders
// For 60fps transient updates, use midiStore.subscribe() directly instead
export const useMidiStore = midiStore;
