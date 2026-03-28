"use client";

import { useRef, useEffect, useState } from "react";
import { useStore } from "zustand";
import { MidiStatus } from "@/components/MidiStatus";
import { SheetMusic, type SheetMusicHandle } from "@/components/SheetMusic";
import { midiStore } from "@/stores/midi-store";
import type { ExpectedNote } from "@/types/midi";

// Demo notes: opening octave F4-F5 from Clair de Lune measure 1
const DEMO_NOTES: ExpectedNote[] = [
  {
    id: "demo-1",
    midi_number: 65, // F4
    beat_offset: 1.0,
    duration_beats: 1.5,
    hand: "right",
    velocity_target: 30,
    finger: 1,
  },
  {
    id: "demo-2",
    midi_number: 77, // F5
    beat_offset: 1.0,
    duration_beats: 1.5,
    hand: "right",
    velocity_target: 35,
    finger: 5,
  },
  {
    id: "demo-3",
    midi_number: 65, // F4
    beat_offset: 2.5,
    duration_beats: 1.5,
    hand: "right",
  },
  {
    id: "demo-4",
    midi_number: 77, // F5
    beat_offset: 2.5,
    duration_beats: 1.5,
    hand: "right",
  },
];

// MIDI number to note name for display
function midiToName(midi: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const octave = Math.floor(midi / 12) - 1;
  return `${names[midi % 12]}${octave}`;
}

export default function TestMidiPage() {
  const sheetRef = useRef<SheetMusicHandle>(null);
  const [playedNotes, setPlayedNotes] = useState<string[]>([]);
  const activeNotes = useStore(midiStore, (s) => s.activeNotes);
  const isConnected = useStore(midiStore, (s) => s.isConnected);

  // Track played notes and color sheet music
  useEffect(() => {
    const unsub = midiStore.subscribe((state, prev) => {
      // Check for new note-ons
      for (const [midi] of state.activeNotes) {
        if (!prev.activeNotes.has(midi)) {
          const name = midiToName(midi);
          setPlayedNotes((prev) => [`${name} (vel: ${state.activeNotes.get(midi)?.velocity})`, ...prev].slice(0, 20));

          // Color matching demo notes green
          const matchingNote = DEMO_NOTES.find((n) => n.midi_number === midi);
          if (matchingNote && sheetRef.current) {
            sheetRef.current.colorNote(matchingNote.id, "#22c55e");
          }
        }
      }
    });
    return unsub;
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">MIDI Test Page</h1>
          <p className="mt-2 text-zinc-400">
            Connect your keyboard and play notes to test the connection.
          </p>
        </div>

        <MidiStatus />

        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Sheet Music (Demo)</h2>
          <p className="text-sm text-zinc-400">
            Showing the opening octave from Clair de Lune (F4-F5). Play these
            notes on your keyboard — they&apos;ll turn green when hit.
          </p>
          <SheetMusic
            ref={sheetRef}
            notes={DEMO_NOTES}
            width={700}
            height={200}
            keySignature="Db"
            timeSignature="9/8"
          />
          <button
            onClick={() => sheetRef.current?.resetColors()}
            className="rounded bg-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-600 transition-colors"
          >
            Reset Colors
          </button>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold">Active Notes</h2>
            <div className="mt-4 flex min-h-[80px] flex-wrap gap-2 rounded-lg border border-zinc-700 bg-zinc-800/50 p-4">
              {activeNotes.size === 0 ? (
                <span className="text-zinc-500">
                  {isConnected
                    ? "Press a key on your keyboard..."
                    : "Connect a MIDI keyboard to begin"}
                </span>
              ) : (
                [...activeNotes.entries()].map(([midi, note]) => (
                  <span
                    key={midi}
                    className="inline-flex items-center gap-1 rounded-full bg-green-500/20 px-3 py-1 text-sm text-green-400 border border-green-500/30"
                  >
                    {midiToName(midi)}
                    <span className="text-green-500/60 text-xs">
                      v{note.velocity}
                    </span>
                  </span>
                ))
              )}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-semibold">Note History</h2>
            <div className="mt-4 max-h-[200px] overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-800/50 p-4 font-mono text-sm text-zinc-400">
              {playedNotes.length === 0 ? (
                <span className="text-zinc-500">No notes played yet</span>
              ) : (
                playedNotes.map((note, i) => (
                  <div key={i} className="py-0.5">
                    {note}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
