"use client";

import {
  useRef,
  useEffect,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import type { ExpectedNote } from "@/types/midi";

// Map MIDI number to VexFlow key string (e.g., 60 → "c/4", 61 → "c#/4")
const NOTE_NAMES = [
  "c",
  "c#",
  "d",
  "d#",
  "e",
  "f",
  "f#",
  "g",
  "g#",
  "a",
  "a#",
  "b",
];

function midiToVexKey(midiNumber: number): string {
  const octave = Math.floor(midiNumber / 12) - 1;
  const noteIndex = midiNumber % 12;
  return `${NOTE_NAMES[noteIndex]}/${octave}`;
}

// Map duration in beats to VexFlow duration string
function beatsToDuration(beats: number): string {
  if (beats >= 3) return "w";
  if (beats >= 1.5) return "hd";
  if (beats >= 1) return "h";
  if (beats >= 0.75) return "qd";
  if (beats >= 0.5) return "q";
  if (beats >= 0.25) return "8";
  return "16";
}

export interface SheetMusicHandle {
  colorNote: (noteId: string, color: string) => void;
  resetColors: () => void;
}

interface SheetMusicProps {
  notes: ExpectedNote[];
  width?: number;
  height?: number;
  clef?: "treble" | "bass";
  keySignature?: string;
  timeSignature?: string;
}

export const SheetMusic = forwardRef<SheetMusicHandle, SheetMusicProps>(
  function SheetMusic(
    {
      notes,
      width = 800,
      height = 200,
      clef = "treble",
      keySignature = "Db",
      timeSignature = "9/8",
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const noteMapRef = useRef<Map<string, unknown>>(new Map());

    const renderSheet = useCallback(async () => {
      if (!containerRef.current) return;

      const VexFlow = await import("vexflow");
      const { Renderer, Stave, StaveNote, Voice, Formatter, Beam } = VexFlow;

      // Clear previous render (safe — no user content, just resetting VexFlow SVG)
      while (containerRef.current.firstChild) {
        containerRef.current.removeChild(containerRef.current.firstChild);
      }
      noteMapRef.current.clear();

      const renderer = new Renderer(
        containerRef.current,
        Renderer.Backends.SVG
      );
      renderer.resize(width, height);
      const context = renderer.getContext();

      if (notes.length === 0) {
        const stave = new Stave(10, 40, width - 20);
        stave.addClef(clef).addKeySignature(keySignature).addTimeSignature(timeSignature);
        stave.setContext(context).draw();
        return;
      }

      // Group notes by beat offset to detect chords
      const beatGroups = new Map<number, ExpectedNote[]>();
      for (const note of notes) {
        const offset = note.beat_offset;
        if (!beatGroups.has(offset)) {
          beatGroups.set(offset, []);
        }
        beatGroups.get(offset)!.push(note);
      }

      const staveNotes: InstanceType<typeof StaveNote>[] = [];
      const sortedOffsets = [...beatGroups.keys()].sort((a, b) => a - b);

      for (const offset of sortedOffsets) {
        const group = beatGroups.get(offset)!;
        const keys = group.map((n) => midiToVexKey(n.midi_number));
        const duration = beatsToDuration(group[0].duration_beats);

        const staveNote = new StaveNote({ keys, duration, clef });

        for (const note of group) {
          noteMapRef.current.set(note.id, staveNote);
        }

        staveNotes.push(staveNote);
      }

      const stave = new Stave(10, 40, width - 20);
      stave.addClef(clef).addKeySignature(keySignature).addTimeSignature(timeSignature);
      stave.setContext(context).draw();

      const voice = new Voice({ numBeats: 9, beatValue: 8 }).setStrict(false);
      voice.addTickables(staveNotes);

      new Formatter().joinVoices([voice]).format([voice], width - 80);

      const beams = Beam.generateBeams(staveNotes);
      voice.draw(context, stave);
      beams.forEach((beam) => beam.setContext(context).draw());
    }, [notes, width, height, clef, keySignature, timeSignature]);

    useImperativeHandle(
      ref,
      () => ({
        colorNote: (noteId: string, color: string) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- VexFlow types are complex; we use runtime checks
          const staveNote = noteMapRef.current.get(noteId) as any;
          if (!staveNote) return;

          // VexFlow 5: setStyle colors the notehead, stem, and flag
          if (typeof staveNote.setStyle === "function") {
            staveNote.setStyle({ fillStyle: color, strokeStyle: color });
          }

          // Directly update SVG elements for immediate visual feedback
          const svgEl = staveNote.getSVGElement?.();
          if (svgEl) {
            svgEl.querySelectorAll("path, rect, ellipse").forEach(
              (el: SVGElement) => {
                el.setAttribute("fill", color);
                el.setAttribute("stroke", color);
              }
            );
          }
        },
        resetColors: () => {
          renderSheet();
        },
      }),
      [renderSheet]
    );

    useEffect(() => {
      renderSheet();
    }, [renderSheet]);

    return (
      <div
        ref={containerRef}
        className="sheet-music-container bg-white rounded-lg overflow-hidden"
        style={{ width, height }}
      />
    );
  }
);
