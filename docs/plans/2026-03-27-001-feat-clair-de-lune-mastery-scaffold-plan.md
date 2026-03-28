---
title: "feat: Clair de Lune Mastery Scaffold — Interactive Piano Learning Platform"
type: feat
status: active
date: 2026-03-27
---

# Clair de Lune Mastery Scaffold

## Overview

Build a web-based, interactive piano learning application that connects to a MIDI keyboard (Yamaha YDP-103 via USB-B) and uses a mastery-based pedagogical framework inspired by The Math Academy Way. The piece "Clair de Lune" by Debussy is the initial curriculum, but the architecture supports **adding new songs over time** via a Claude Code-powered skill decomposition workflow.

The system deconstructs pieces into a Directed Acyclic Graph (DAG) of atomic skills — theory, rhythm, technique, and sectional synthesis — and enforces strict mastery-based progression with spaced repetition and interleaving. Sheet music is rendered via VexFlow with real-time hit/miss highlighting as the user plays.

## Problem Statement / Motivation

Traditional piano learning apps (Simply Piano, Flowkey) use a "falling blocks" gamification model that prioritizes engagement over genuine skill acquisition. They lack:

- **Prerequisite enforcement**: Users attempt pieces without mastering component skills
- **Spaced repetition**: Mastered material is never revisited, leading to decay
- **Interleaving**: Practicing one skill in isolation doesn't build transfer
- **Granular assessment**: Pass/fail on entire pieces vs. atomic skill evaluation

This app applies evidence-based learning science (mastery learning, spaced repetition, interleaving) to piano pedagogy, creating a system that identifies the exact boundary of a user's ability and serves targeted practice.

## Proposed Solution

### Core Loop

```
┌─────────────────────────────────────────────────┐
│                  Daily Session                   │
│                                                  │
│  1. Generate queue (review + frontier nodes)     │
│  2. Present exercise with sheet music            │
│  3. User plays on MIDI keyboard                  │
│  4. Evaluate pitch (100%) + rhythm (>90%)        │
│  5. Update mastery state + SM-2 schedule         │
│  6. Repeat until queue empty                     │
│                                                  │
│  On 3 consecutive passes → Mark Mastered         │
│  On 3 consecutive fails  → Lock + review prereqs │
└─────────────────────────────────────────────────┘
```

### Multi-Song Architecture

The system is designed as a **song library** rather than a single-piece tutor:

- Each song has its own DAG of skill nodes
- **Atomic skills are shared across songs** (e.g., "Db Major Scale" is a prerequisite for both Clair de Lune and other Db Major pieces)
- New songs are added via a **Claude Code ingestion workflow**: analyze the score → identify constituent atomic skills → generate skill nodes with MIDI payloads → wire prerequisites into the existing DAG
- Family members each get their own user account with independent progress tracking

## Technical Architecture

### Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Framework | Next.js 16 (App Router, TypeScript) | SSR, file-system routing, Server Actions |
| Styling | Tailwind CSS v4 | Zero-config with Next.js, utility-first |
| State Management | Zustand 5 | Transient updates for 60fps MIDI without re-renders |
| Sheet Music | VexFlow 5.0 | SVG rendering, per-note styling for hit/miss |
| MIDI | Web MIDI API + custom hooks | Direct hardware access, `performance.now()` timing |
| Database | Supabase (PostgreSQL) | Managed Postgres, RLS, real-time subscriptions |
| Auth | Supabase Auth (email/password + magic link) | Native RLS integration via `auth.uid()` |
| Client SDK | `@supabase/supabase-js` + `@supabase/ssr` | SSR-compatible auth cookies, direct DB access |

### Architecture Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                        Browser (Chrome/Edge)                  │
│                                                              │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  VexFlow     │  │  Zustand     │  │  Web MIDI API      │ │
│  │  (SVG Sheet  │  │  (Transient  │  │  (USB-B Yamaha     │ │
│  │   Music)     │◄─┤   Updates)   │◄─┤   YDP-103)         │ │
│  └─────────────┘  └──────┬───────┘  └────────────────────┘ │
│                           │                                   │
│  ┌────────────────────────┴──────────────────────────────┐  │
│  │              Next.js App Router (React 19)             │  │
│  │  • Server Components (data fetching, DAG queries)     │  │
│  │  • Client Components (MIDI, Canvas, Practice UI)      │  │
│  │  • Server Actions (progress updates, mastery writes)  │  │
│  └───────────────────────┬───────────────────────────────┘  │
└──────────────────────────┼───────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────┐
│                     Supabase                                  │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │  Auth     │  │  PostgreSQL   │  │  Row Level Security    │ │
│  │  (JWT)    │  │  (DAG, Users, │  │  (user-scoped access)  │ │
│  │          │  │   Progress)   │  │                        │ │
│  └──────────┘  └──────────────┘  └────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### Key Technical Decisions

**VexFlow as thin `useRef` wrapper (no React wrapper library)**
VexFlow 5.0 has no maintained React wrapper. We'll create a `<SheetMusic>` client component that uses `useRef` for the container and `useEffect` for rendering. Notes are colored via `StaveNote.setStyle({ fillStyle, strokeStyle })` — green for hits, red for misses. SVG backend for DOM accessibility; Canvas backend as fallback if SVG performance is insufficient.

**Zustand transient updates for MIDI evaluation**
MIDI events arrive at up to 1000+ events/second during fast passages. Using React state would cause render storms. Instead:
- Raw MIDI events → Zustand store via `store.setState()` (no React render)
- Evaluation engine subscribes via `store.subscribe()` and reads via `useRef`
- Only UI-relevant state changes (note result, score update) trigger React renders
- VexFlow re-colors notes via direct SVG DOM mutation, not React re-render

**`performance.now()` as reference clock**
MIDI `event.timeStamp` uses the same DOMHighResTimeStamp as `performance.now()`, giving sub-millisecond precision. All timing calculations use this clock, never `Date.now()`.

**Beat-based MIDI payloads, not absolute timestamps**
Storing note positions as `beat_offset` rather than milliseconds allows dynamic tempo adjustment without rewriting payloads. Conversion: `targetMs = beat_offset * (60000 / bpm)`.

## Database Schema

### ERD

```mermaid
erDiagram
    users ||--o{ user_progress : "tracks"
    users ||--o{ songs : "owns (if user-created)"
    skill_nodes ||--o{ user_progress : "assessed by"
    skill_nodes ||--o{ node_dependencies : "is prerequisite"
    skill_nodes ||--o{ node_dependencies : "is target"
    songs ||--o{ song_nodes : "contains"
    skill_nodes ||--o{ song_nodes : "belongs to"

    users {
        uuid id PK
        timestamp created_at
        integer xp_total
        text display_name
    }

    songs {
        uuid id PK
        text title
        text composer
        text key_signature
        text time_signature
        integer default_bpm
        uuid created_by FK
        timestamp created_at
    }

    skill_nodes {
        uuid id PK
        text title
        enum category "Theory | Rhythm | Technique | Section"
        text description
        jsonb midi_payload "PracticeNodePayload"
        integer practice_bpm
        integer target_bpm
        boolean is_shared "true = cross-song atomic skill"
    }

    song_nodes {
        uuid song_id FK
        uuid node_id FK
        integer tier "ordering within the song DAG"
    }

    node_dependencies {
        uuid prerequisite_id FK
        uuid target_id FK
    }

    user_progress {
        uuid user_id FK
        uuid node_id FK
        enum status "Locked | Available | Mastered | Needs_Review"
        integer consecutive_passes
        integer consecutive_fails
        timestamp last_practiced
        timestamp next_review_date
        float easiness_factor "SM-2 EF, default 2.5"
        integer sm2_interval "days"
        integer sm2_repetition "consecutive correct count"
    }
```

### Table Details

**`songs`** — Song library. Each song owns a subset of skill nodes via `song_nodes`. `created_by` links to the user who ingested it (for family sharing).

**`skill_nodes`** — The atomic unit of learning. `is_shared = true` means this skill (e.g., "Db Major Scale") is reusable across songs. `practice_bpm` and `target_bpm` enable the two-tempo mastery system.

**`song_nodes`** — Junction table linking songs to their skill nodes with a `tier` for display ordering.

**`node_dependencies`** — Adjacency list for the DAG. `prerequisite_id` must be mastered before `target_id` becomes `Available`.

**`user_progress`** — Per-user, per-node state. Tracks both mastery progression (`consecutive_passes/fails`, `status`) and SM-2 spaced repetition parameters (`easiness_factor`, `sm2_interval`, `next_review_date`).

### Row Level Security Policies

```sql
-- users: users can read/update only their own row
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON users
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "Users update own profile" ON users
  FOR UPDATE TO authenticated USING ((select auth.uid()) = id);

-- skill_nodes: readable by all authenticated users (curriculum is shared)
ALTER TABLE skill_nodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read all nodes" ON skill_nodes
  FOR SELECT TO authenticated USING (true);

-- songs: readable by all, writable by creator
ALTER TABLE songs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read all songs" ON songs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create own songs" ON songs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = created_by);

-- node_dependencies: readable by all (DAG structure is shared)
ALTER TABLE node_dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read dependencies" ON node_dependencies
  FOR SELECT TO authenticated USING (true);

-- user_progress: users can only read/write their own progress
ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own progress" ON user_progress
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users insert own progress" ON user_progress
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users update own progress" ON user_progress
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id);
```

**Index strategy:**
```sql
CREATE INDEX idx_user_progress_user_id ON user_progress (user_id);
CREATE INDEX idx_user_progress_status ON user_progress (user_id, status);
CREATE INDEX idx_user_progress_review ON user_progress (user_id, next_review_date)
  WHERE status = 'Needs_Review';
CREATE INDEX idx_node_deps_prereq ON node_dependencies (prerequisite_id);
CREATE INDEX idx_node_deps_target ON node_dependencies (target_id);
CREATE INDEX idx_song_nodes_song ON song_nodes (song_id);
```

## Core System Requirements

### 4.1 Diagnostic Assessment (Finding the Frontier)

**Flow:** Full bottom-up traversal of the selected song's DAG.

1. Query root nodes (no prerequisites) for the selected song
2. Present each root node as an exercise with sheet music
3. User plays on MIDI keyboard; system evaluates
4. If passed (100% pitch, >90% rhythm): mark as `Mastered`, unlock dependent nodes, continue upward
5. If failed: mark as `Available` (this is the frontier), stop traversing this branch
6. Repeat until all reachable branches are explored
7. Display frontier summary: "Here's where you'll start practicing"

**State persistence:** Progress is saved after each node evaluation. If the user closes the browser mid-diagnostic, they resume where they left off (partially completed diagnostic with some nodes already evaluated).

**Empty frontier edge case:** If the user masters everything (unlikely for Clair de Lune but possible for simple songs), show a congratulatory state and suggest reviewing at target tempo or adding a new song.

### 4.2 Practice Queue (Interleaving & Spaced Repetition)

**Daily queue generation algorithm (`getDailyQueue`):**

```
1. REVIEW nodes: Query user_progress WHERE status = 'Needs_Review'
   AND next_review_date <= NOW()
   ORDER BY next_review_date ASC
   LIMIT 3

2. FRONTIER nodes: Query user_progress WHERE status = 'Available'
   AND all prerequisites have status = 'Mastered'
   LIMIT 2

3. INTERLEAVE: Alternate [review, frontier, review, frontier, review]
   (if fewer of either type, fill with the other)

4. If queue is empty (no reviews due, no frontier available):
   - Pull forward the nearest upcoming review node
   - Never show an empty queue
```

**Session rules:**
- User can stop mid-session; unfinished items carry over
- Queue regenerates fresh each day (uncompleted items from yesterday are re-evaluated)
- No time limit on sessions

### 4.3 MIDI Evaluation Engine (Strict Mastery)

**Two-tempo mastery system:**
Each node has `practice_bpm` (slower) and `target_bpm` (performance speed).
1. User must first master the node at `practice_bpm`
2. Once mastered at practice tempo, the node status becomes `Available` at `target_bpm`
3. Mastery at `target_bpm` → full `Mastered` status with SM-2 scheduling

**Pitch evaluation:**
- 100% of expected notes must be played (correct MIDI number)
- Note-on events only (note-off timing not evaluated)
- Events within 50ms of each other treated as simultaneous (chord tolerance)
- Sustain pedal CC messages (CC#64) are filtered out of pitch evaluation
- Extra notes NOT in the expected set are ignored (not penalized) — this prevents pedal bleed from causing failures

**Rhythm evaluation:**
- Each note's onset is compared to its expected time: `targetMs = beat_offset * (60000 / bpm)`
- Per-note timing score: `1.0 - clamp(|actual - expected| / tolerance_ms, 0, 1)`
- Overall rhythmic accuracy = average of all per-note timing scores
- Threshold: >90% average rhythmic accuracy
- `tolerance_ms` is per-node (stored in `midi_payload.metadata`), default 200ms for practice tempo

**Mastery progression:**
- 3 consecutive passes (pitch + rhythm thresholds met) → status changes to `Mastered`
- Any failure resets `consecutive_passes` to 0

**Failure scaffolding:**
- 3 consecutive failures → node status changes to `Locked`
- System identifies immediate prerequisites and adds them to the queue for review
- Prerequisite review requires 1 pass (not full re-mastery) to unlock the locked node
- Regression is limited to 1 level of prerequisites — if the user fails prerequisites too, offer the same prerequisite at reduced tempo rather than regressing further

**Review failures (spaced repetition):**
- Failing a `Needs_Review` node does NOT trigger the 3-failure lock
- Instead, SM-2 parameters are updated: interval shortened, ease factor reduced
- Node is rescheduled for review sooner
- This prevents punishing users for forgetting material they previously mastered

### 4.4 SM-2 Spaced Repetition Algorithm

When a node is marked `Mastered`, initialize SM-2:
- `easiness_factor = 2.5`
- `sm2_interval = 1` (review tomorrow)
- `sm2_repetition = 0`

**Grade mapping from practice quality:**

| Condition | SM-2 Grade |
|-----------|-----------|
| 100% pitch, >95% rhythm | 5 (perfect) |
| 100% pitch, >90% rhythm | 4 (correct with hesitation) |
| 100% pitch, >85% rhythm | 3 (correct with difficulty) |
| <100% pitch or <85% rhythm | 2 (incorrect) |

On each review:
```
if grade >= 3:
  repetition += 1
  interval = case repetition: 0→1, 1→6, else→round(interval * EF)
else:
  repetition = 0, interval = 1

EF = EF + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))
EF = max(EF, 1.3)
next_review_date = now + interval days
status = 'Needs_Review'
```

### 4.5 Song Ingestion Workflow (Multi-Song Support)

**Goal:** Allow users to add new songs using Claude Code to decompose the piece into atomic skills.

**Workflow:**

1. User provides: song title, composer, key signature, time signature, BPM
2. Claude Code analyzes the piece (from sheet music PDF, MusicXML, or description) and:
   - Identifies constituent atomic skills (scales, arpeggios, chord shapes, rhythmic patterns, techniques)
   - Checks existing shared skill nodes — reuses them if they already exist
   - Creates new skill nodes only for skills not yet in the database
   - Generates `midi_payload` JSON for each new node (expected notes with `beat_offset`, MIDI numbers)
   - Defines sectional synthesis nodes (measures grouped by phrase)
   - Wires prerequisite dependencies
3. Output: SQL insert statements or Supabase API calls to add the song, nodes, and dependencies
4. User reviews and confirms before insertion

**Shared skill reuse example:**
- Clair de Lune requires "Db Major Scale" → creates shared node `is_shared = true`
- Later, user adds Chopin's "Raindrop" Prelude (also Db Major) → reuses the same node
- User's mastery of that skill carries across both songs

## MIDI Connection & Hardware

### USB-B Connection Flow

The Yamaha YDP-103 connects via USB-B cable (Type-B on piano, Type-A on computer). No MIDI interface needed.

```
Browser: navigator.requestMIDIAccess()
  ├── Permission denied → Show instructions: "Please allow MIDI access in your browser"
  ├── API not supported → Show: "Please use Chrome or Edge. Safari/Firefox not supported."
  └── Permission granted
      ├── No devices found → Show: "No MIDI keyboard detected. Check USB connection."
      └── Device(s) found → Show device picker (if multiple)
          └── Selected → Run calibration test
              └── "Press middle C on your keyboard"
              └── Verify: noteOn with MIDI number 60 received
              └── Ready for practice
```

### MIDI Disconnection During Practice

- Detect via `MIDIAccess.onstatechange` event
- Immediately pause the session (freeze timer, freeze evaluation)
- Show reconnection overlay: "Keyboard disconnected. Plug it back in to continue."
- Current attempt is voided (neither pass nor fail)
- On reconnection: resume from the same node, same attempt count

### Browser Compatibility

| Browser | Support | Action |
|---------|---------|--------|
| Chrome 43+ | ✅ Full | Primary target |
| Edge (Chromium) | ✅ Full | Supported |
| Firefox 109+ | ✅ Full | Supported |
| Safari | ❌ None | Show compatibility message |
| iOS/Android | ❌ None | Show "Desktop only" message |

## UI / UX Design

### Page Structure

```
/                     → Landing page (marketing + login)
/login                → Supabase Auth (email/password + magic link)
/signup               → Registration
/dashboard            → Song library + daily queue overview
/songs/[id]           → Song detail (DAG visualization, progress)
/practice/[nodeId]    → Practice view (sheet music + MIDI evaluation)
/diagnostic/[songId]  → Diagnostic assessment flow
/settings             → MIDI device selection, account settings
```

### Practice View (`/practice/[nodeId]`)

```
┌─────────────────────────────────────────────────────┐
│  ◀ Back to Queue    Node: "RH Double Thirds"   ♩=60 │
│─────────────────────────────────────────────────────│
│                                                      │
│  ┌────────────────────────────────────────────────┐ │
│  │                                                │ │
│  │         VexFlow Sheet Music Render             │ │
│  │         (notes light up green/red              │ │
│  │          as user plays in real-time)            │ │
│  │                                                │ │
│  └────────────────────────────────────────────────┘ │
│                                                      │
│  ┌────────────────────────────────────────────────┐ │
│  │  Attempt 2/3  │  Pitch: 100%  │  Rhythm: 87%  │ │
│  └────────────────────────────────────────────────┘ │
│                                                      │
│  [ Start ]  [ Metronome: ON ]  [ Tempo: ♩=50 ]     │
│                                                      │
│  Prerequisites: ✅ F1  ✅ S1                         │
└─────────────────────────────────────────────────────┘
```

### Dashboard (`/dashboard`)

```
┌─────────────────────────────────────────────────────┐
│  Clair de Lune Mastery    XP: 1,240    👤 Settings  │
│─────────────────────────────────────────────────────│
│                                                      │
│  TODAY'S PRACTICE                                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │ 📝 Review │ │ 🆕 New   │ │ 📝 Review │            │
│  │ S1: F min │ │ M1:      │ │ S3: RH    │            │
│  │ Triads    │ │ Theme A  │ │ Thirds    │            │
│  └──────────┘ └──────────┘ └──────────┘            │
│                                                      │
│  SONG LIBRARY                                        │
│  ┌─────────────────────────────────┐                │
│  │ 🎹 Clair de Lune — Debussy     │  Progress: 40% │
│  │ 🎹 Gymnopédie No.1 — Satie     │  Progress: 0%  │
│  │ + Add New Song                   │                │
│  └─────────────────────────────────┘                │
│                                                      │
│  SKILL GRAPH                                         │
│  [Interactive DAG visualization]                     │
│  🟢 Mastered  🔵 Available  🔴 Locked  ⬜ Unknown   │
└─────────────────────────────────────────────────────┘
```

## Implementation Phases

### Phase 1: Foundation (Setup & MIDI I/O)

**Goal:** Next.js app with MIDI connectivity and basic sheet music rendering.

**Tasks:**
- [ ] `npx create-next-app@latest piano --typescript --tailwind --app --src-dir` — scaffold project
- [ ] Install dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `zustand`, `vexflow`
- [ ] Create `src/hooks/useMidi.ts` — Web MIDI API hook
  - `navigator.requestMIDIAccess()`, device enumeration, noteOn/noteOff parsing
  - Connection state management, disconnection detection via `onstatechange`
  - Expose: `{ inputs, selectedInput, isConnected, selectInput }`
- [ ] Create `src/stores/midi-store.ts` — Zustand store with transient update pattern
  - Active notes state (for UI), event buffer (for evaluation engine)
  - `subscribe()` pattern for 60fps consumers (VexFlow, evaluation)
- [ ] Create `src/components/SheetMusic.tsx` — VexFlow wrapper (`'use client'`)
  - `useRef` container, `useEffect` render lifecycle
  - Accept `expectedNotes` prop, render as standard notation
  - Expose `colorNote(noteId, color)` method for hit/miss highlighting
- [ ] Create `src/components/MidiStatus.tsx` — connection status indicator
- [ ] Create test page at `/test-midi` — play notes, see them on sheet music

**Files:**
- `src/hooks/useMidi.ts`
- `src/stores/midi-store.ts`
- `src/components/SheetMusic.tsx`
- `src/components/MidiStatus.tsx`
- `src/app/test-midi/page.tsx`

### Phase 2: Database & Auth

**Goal:** Supabase schema, RLS policies, auth flow.

**Tasks:**
- [ ] Set up Supabase project, configure env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- [ ] Write SQL migration: create all 6 tables (`users`, `songs`, `skill_nodes`, `song_nodes`, `node_dependencies`, `user_progress`)
- [ ] Write SQL migration: RLS policies (as specified in schema section)
- [ ] Write SQL migration: indexes (as specified in schema section)
- [ ] Create `src/utils/supabase/client.ts` — browser client factory
- [ ] Create `src/utils/supabase/server.ts` — server client factory (async `cookies()`)
- [ ] Create `src/utils/supabase/middleware.ts` — `updateSession` for auth token refresh
- [ ] Create `src/proxy.ts` (Next.js 16) — calls `updateSession`, matcher excludes static files
- [ ] Build auth pages: `/login`, `/signup` with Supabase Auth (email/password + magic link)
- [ ] Seed database: Clair de Lune song + all skill nodes (F1, F2, S1-S4, M1-M3) + dependencies

**Files:**
- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_rls_policies.sql`
- `supabase/migrations/003_indexes.sql`
- `supabase/seed.sql` (Clair de Lune data)
- `src/utils/supabase/client.ts`
- `src/utils/supabase/server.ts`
- `src/utils/supabase/middleware.ts`
- `src/proxy.ts`
- `src/app/login/page.tsx`
- `src/app/signup/page.tsx`

### Phase 3: Evaluation Engine & Graph Traversal

**Goal:** The core learning loop — MIDI evaluation, DAG queries, mastery progression.

**Tasks:**
- [ ] Create `src/types/midi.ts` — `PracticeNodePayload`, `ExpectedNote`, `PlayedNote`, `NoteResult` interfaces
- [ ] Create `src/lib/evaluator.ts` — MIDI evaluation engine
  - `evaluateAttempt(payload, playedNotes, bpm)` → pitch accuracy %, rhythm accuracy %, per-note results
  - Beat-to-ms conversion: `beat_offset * (60000 / bpm)`
  - Tolerance window matching (greedy nearest-match algorithm)
  - Chord tolerance: events within 50ms treated as simultaneous
  - Sustain pedal filtering
- [ ] Create `src/lib/sm2.ts` — SM-2 algorithm implementation
  - `calculateSM2(currentState, grade)` → `{ interval, repetition, easinessFactor, nextReviewDate }`
  - Grade mapping from pitch/rhythm percentages
- [ ] Create `src/lib/dag.ts` — DAG traversal utilities
  - `getKnowledgeFrontier(userId, songId)` — nodes where all prereqs mastered but node is not
  - `getDailyQueue(userId)` — interleaved review + frontier nodes
  - `getPrerequisites(nodeId)` — immediate prerequisites for failure scaffolding
  - `getRootNodes(songId)` — entry points for diagnostic
- [ ] Create `src/actions/progress.ts` — Server Actions
  - `recordAttempt(userId, nodeId, pitchAccuracy, rhythmAccuracy)` — updates `user_progress`
  - `unlockDependents(userId, nodeId)` — when a node is mastered, set dependents to `Available`
  - `lockAndScaffold(userId, nodeId)` — on 3 failures, lock node and queue prerequisites

**Files:**
- `src/types/midi.ts`
- `src/lib/evaluator.ts`
- `src/lib/sm2.ts`
- `src/lib/dag.ts`
- `src/actions/progress.ts`

### Phase 4: Practice UI & Session Flow

**Goal:** The full practice experience — sheet music, real-time evaluation, session management.

**Tasks:**
- [ ] Build `src/app/dashboard/page.tsx` — song library, daily queue overview, DAG visualization
- [ ] Build `src/app/practice/[nodeId]/page.tsx` — practice view
  - Load node data (sheet music payload, tempo, description)
  - Render sheet music via `<SheetMusic>` component
  - Real-time MIDI evaluation: subscribe to Zustand store, run evaluator, color notes
  - Attempt counter, accuracy display, pass/fail feedback
  - Metronome toggle (visual beat indicator + optional audio click)
  - Tempo display (practice vs. target)
- [ ] Build `src/app/diagnostic/[songId]/page.tsx` — diagnostic assessment
  - Bottom-up DAG traversal, one node at a time
  - Progress indicator: "Testing node 3 of ~12"
  - Auto-advance on pass, stop branch on fail
  - Resume support (partially completed diagnostic persisted)
- [ ] Build `src/components/DagVisualization.tsx` — interactive skill graph
  - Color-coded nodes: 🟢 Mastered, 🔵 Available, 🔴 Locked, ⬜ Unknown
  - Click node to see details
- [ ] Build session flow: queue → practice → result → next node → session complete

**Files:**
- `src/app/dashboard/page.tsx`
- `src/app/practice/[nodeId]/page.tsx`
- `src/app/diagnostic/[songId]/page.tsx`
- `src/components/DagVisualization.tsx`
- `src/components/PracticeResult.tsx`
- `src/components/SessionQueue.tsx`
- `src/components/Metronome.tsx`

### Phase 5: Song Ingestion & Multi-Song Support

**Goal:** Add new songs via Claude Code workflow.

**Tasks:**
- [ ] Create `scripts/ingest-song.ts` — CLI script for Claude Code song ingestion
  - Input: song metadata (title, composer, key, time sig, BPM)
  - Uses Claude to analyze the piece and output skill node JSON
  - Cross-references existing shared skill nodes to avoid duplication
  - Outputs SQL insert statements for review
- [ ] Build `src/app/songs/[id]/page.tsx` — song detail page with progress overview
- [ ] Build `src/app/songs/new/page.tsx` — "Add New Song" form (metadata entry)
- [ ] Build song selection flow on dashboard
- [ ] Test with second song (e.g., Gymnopédie No. 1 by Satie)

**Files:**
- `scripts/ingest-song.ts`
- `src/app/songs/[id]/page.tsx`
- `src/app/songs/new/page.tsx`

### Phase 6: Polish & Edge Cases

**Goal:** Error handling, browser compatibility, UX refinement.

**Tasks:**
- [ ] Browser compatibility detection (show message for Safari/mobile)
- [ ] MIDI disconnection handling (pause, void attempt, reconnect overlay)
- [ ] Empty queue state (pull forward nearest review)
- [ ] Loading states for all data-dependent pages
- [ ] Error boundaries for VexFlow rendering failures
- [ ] XP/gamification display on dashboard
- [ ] Account settings page (display name, device preferences)
- [ ] Password reset flow via Supabase Auth

**Files:**
- `src/components/BrowserCheck.tsx`
- `src/components/MidiReconnect.tsx`
- `src/app/settings/page.tsx`

## Alternative Approaches Considered

### Sheet Music: OSMD (OpenSheetMusicDisplay) vs VexFlow

OSMD is built on top of VexFlow and renders MusicXML. It would allow importing standard `.musicxml` files instead of hand-crafting MIDI payloads. However:
- **Rejected because:** OSMD adds a heavy dependency layer and its per-note styling API is less direct than VexFlow's `setStyle()`. For our use case (dynamic hit/miss coloring during real-time play), raw VexFlow gives more control.
- **Future consideration:** If the song ingestion workflow evolves to import MusicXML files, OSMD could replace VexFlow.

### State: React Context vs Zustand

React Context with `useReducer` could manage state without an external library. However:
- **Rejected because:** Context re-renders all consumers on any state change. With MIDI events at 1000+/sec, this would destroy performance. Zustand's transient update pattern (subscribe + ref) is specifically designed for this use case.

### Backend: Supabase vs custom API

A custom Express/Hono API server would give more control over business logic.
- **Rejected because:** The DAG queries and progress updates are simple CRUD operations that Supabase handles natively. RLS provides security without API boilerplate. Server Actions handle the few pieces of business logic (mastery transitions, SM-2 calculations).

### Evaluation: Falling blocks vs sheet music

The original PRD mentioned "falling blocks" (Guitar Hero style). User explicitly requested sheet music instead.
- **Sheet music is pedagogically superior:** It develops actual sight-reading skills. Falling blocks create a visual-motor mapping that doesn't transfer to reading real music.

## System-Wide Impact

### Interaction Graph

```
MIDI Event → Zustand store.setState()
  → Evaluation engine (subscribe) → NoteResult
    → VexFlow note coloring (direct SVG mutation)
    → Attempt state update (React state)
      → On attempt complete → Server Action: recordAttempt()
        → Supabase user_progress UPDATE
          → If 3 passes → unlockDependents() → UPDATE dependent nodes
          → If 3 fails → lockAndScaffold() → UPDATE node + queue prereqs
        → SM-2 recalculation → UPDATE next_review_date
```

### Error Propagation

| Error | Source | Handling |
|-------|--------|----------|
| MIDI permission denied | Browser | Show instructions overlay, block practice |
| MIDI disconnection | Hardware | Pause session, void attempt, show reconnect |
| Supabase auth expired | Network | Middleware refreshes token; if fail, redirect to login |
| Supabase query failure | Network | Retry with exponential backoff; show error toast |
| VexFlow render failure | Library | Error boundary catches, shows fallback "Cannot render sheet music" |
| SM-2 calculation error | Logic | Log error, use safe defaults (interval=1, EF=2.5) |

### State Lifecycle Risks

- **Partial mastery update:** If `recordAttempt` succeeds but `unlockDependents` fails, the user is stuck with a mastered node but locked dependents. **Mitigation:** Both operations run in a single Supabase RPC function (database transaction).
- **Diagnostic abandonment:** If user leaves mid-diagnostic, partially evaluated nodes are persisted. On return, the system detects incomplete diagnostic and resumes. **Mitigation:** Query for nodes with `status != 'Unknown'` to find where the diagnostic left off.
- **SM-2 date drift:** If a user doesn't practice for weeks, many nodes become overdue simultaneously. **Mitigation:** Queue generation caps review nodes at 3 per session, prioritizing most overdue first.

### Integration Test Scenarios

1. **Full mastery cycle:** Create user → diagnostic (pass F1, fail S1) → frontier = [S1] → practice S1 at practice tempo → 3 passes → mastered → appears in review queue after SM-2 interval → pass review → interval increases
2. **Failure cascade:** User fails M1 3 times → M1 locked → prerequisites S1, S3 served for review → pass S1 → pass S3 → M1 unlocked → retry
3. **MIDI disconnect during attempt:** Start practice → play 50% of notes → disconnect → attempt voided → reconnect → resume same node with fresh attempt
4. **Cross-song skill sharing:** Master "Db Major Scale" via Clair de Lune → add Chopin Raindrop → "Db Major Scale" already mastered → DAG frontier starts at higher tier
5. **Empty queue handling:** All frontier nodes locked, no reviews due → system pulls forward nearest upcoming review → queue is never empty

## Acceptance Criteria

### Functional Requirements

- [ ] User can create account and log in via email/password or magic link
- [ ] User can connect Yamaha YDP-103 (or any MIDI keyboard) via Web MIDI API
- [ ] Sheet music renders correctly via VexFlow for all skill nodes
- [ ] Notes highlight green (hit) or red (miss) in real-time as user plays
- [ ] MIDI evaluation accurately grades pitch (100% threshold) and rhythm (>90%)
- [ ] Diagnostic assessment traverses DAG bottom-up and establishes knowledge frontier
- [ ] Daily queue interleaves review and frontier nodes
- [ ] 3 consecutive passes → node marked Mastered
- [ ] 3 consecutive failures → node locked, prerequisites served for review
- [ ] SM-2 algorithm correctly schedules review dates
- [ ] Review failures update SM-2 (shorter interval) without triggering 3-failure lock
- [ ] Practice tempo → target tempo two-stage mastery works correctly
- [ ] Song library supports multiple songs with shared skill nodes
- [ ] MIDI disconnection pauses session and voids current attempt
- [ ] Unsupported browsers see a clear compatibility message

### Non-Functional Requirements

- [ ] MIDI evaluation latency < 10ms (from noteOn to evaluation result)
- [ ] VexFlow re-render (note coloring) < 16ms (60fps target)
- [ ] Page load < 2s on broadband
- [ ] All user data scoped via RLS (no cross-user data leakage)
- [ ] Works on Chrome, Edge, Firefox (desktop only)

### Quality Gates

- [ ] Unit tests for: SM-2 algorithm, evaluation engine, DAG traversal queries
- [ ] Integration tests for: mastery cycle, failure cascade, MIDI disconnect
- [ ] Manual test: play through Clair de Lune diagnostic with physical Yamaha YDP-103

## Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Diagnostic completion rate | >80% of new users | Complete diagnostic without abandoning |
| Daily practice sessions | >3 per week per active user | Count sessions started |
| Node mastery rate | Steady upward progression | Track nodes mastered over time |
| Spaced repetition adherence | >70% of reviews completed on schedule | Compare review dates vs actual practice |
| Song library growth | 3+ songs within first month | Count songs ingested |

## Dependencies & Prerequisites

| Dependency | Type | Risk |
|-----------|------|------|
| Web MIDI API browser support | Technical | Medium — Safari unsupported, but Chrome/Edge/Firefox cover most desktop users |
| VexFlow 5.0 stability | Library | Low — mature library, active development |
| Supabase free tier limits | Infrastructure | Low — generous for personal/family use; upgrade if needed |
| USB-B cable / MIDI keyboard | Hardware | Low — user already has Yamaha YDP-103 |
| Accurate MIDI payloads for Clair de Lune | Content | High — must be hand-verified against the actual score |

## Risk Analysis & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| VexFlow real-time coloring is too slow for fast passages | Medium | High | Use SVG backend with direct DOM mutation (not full re-render). Fallback: batch color updates on requestAnimationFrame |
| 100% pitch accuracy is too strict (MIDI noise) | Medium | High | Filter sustain pedal, chord tolerance, ignore extra notes. Adjustable via `midi_payload.metadata.tolerance_ms` |
| SM-2 intervals feel wrong for piano (vs flashcards) | Low | Medium | Tune initial parameters. Piano motor memory decays differently than declarative memory — may need shorter initial intervals |
| Song ingestion quality (Claude-generated MIDI payloads) | Medium | Medium | Human review step required. Test each payload with physical keyboard before committing |
| Supabase latency for DAG queries | Low | Low | Recursive CTEs are fast on small DAGs (<100 nodes). Add indexes on dependency table |

## Future Considerations

- **Audio playback:** Play reference recordings of exercises so users know what the piece should sound like
- **Metronome audio:** Audible click track (currently visual only in MVP)
- **Progress sharing:** Family dashboard showing each member's progress across songs
- **Mobile companion:** Read-only progress viewer for phones (no MIDI, just stats)
- **MIDI recording:** Save user performances for playback and self-review
- **AI-powered feedback:** Use Claude to analyze common mistakes and suggest targeted practice strategies
- **MusicXML import:** Accept standard sheet music files instead of hand-crafted MIDI payloads
- **Sight-reading mode:** Present unfamiliar passages for sight-reading practice

## Knowledge Graph: Clair de Lune Seed Data

### Node Definitions

| ID | Title | Category | Tier | Practice BPM | Target BPM |
|----|-------|----------|------|-------------|------------|
| F1 | Db Major Key Signature (5 flats) | Theory | 1 | 60 | 60 |
| F2 | 9/8 Compound Meter Pulse | Rhythm | 1 | 40 | 54 |
| S1 | F Minor & Eb Minor Triad Shapes | Theory | 2 | 50 | 60 |
| S2 | 2-against-3 Polyrhythm Tapping | Rhythm | 2 | 40 | 54 |
| S3 | Right-Hand Double Thirds Legato | Technique | 2 | 40 | 54 |
| S4 | Left-Hand Arpeggio Wrist Pivot (10th span) | Technique | 2 | 40 | 54 |
| M1 | Theme A: Measures 1-14 | Section | 3 | 40 | 54 |
| M2 | Arpeggios: Measures 15-26 | Section | 3 | 36 | 50 |
| M3 | Climax: Measures 27-42 | Section | 3 | 32 | 46 |

### Prerequisite DAG

```mermaid
graph TD
    F1[F1: Db Major Key Sig] --> S1[S1: F min / Eb min Triads]
    F1 --> S3[S3: RH Double Thirds]
    F1 --> S4[S4: LH Arpeggio Pivot]
    F2[F2: 9/8 Compound Meter] --> S2[S2: 2-against-3 Polyrhythm]
    S1 --> M1[M1: Theme A mm.1-14]
    S3 --> M1
    M1 --> M2[M2: Arpeggios mm.15-26]
    S4 --> M2
    M2 --> M3[M3: Climax mm.27-42]
    S2 --> M3

    style F1 fill:#4ade80
    style F2 fill:#4ade80
    style S1 fill:#60a5fa
    style S2 fill:#60a5fa
    style S3 fill:#60a5fa
    style S4 fill:#60a5fa
    style M1 fill:#f97316
    style M2 fill:#f97316
    style M3 fill:#f97316
```

## Sources & References

### Technical Documentation
- [VexFlow 5.0 GitHub](https://github.com/vexflow/vexflow) — Sheet music rendering
- [VexFlow Coloring & Styling Notes Wiki](https://github.com/0xfe/vexflow/wiki/Coloring-&-Styling-Notes)
- [Web MIDI API — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API)
- [@react-midi/hooks](https://github.com/nicorobo/react-midi-hooks) — React MIDI hooks
- [SM-2 Algorithm Source](https://super-memory.com/english/ol/sm2source.htm) — Spaced repetition
- [supermemo npm](https://github.com/VienDinhCom/supermemo) — SM-2 TypeScript implementation
- [Supabase SSR Auth for Next.js](https://supabase.com/docs/guides/auth/server-side/nextjs)
- [Supabase RLS Best Practices](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Zustand Next.js Guide](https://zustand.docs.pmnd.rs/learn/guides/nextjs)
- [PostgreSQL Recursive CTEs for Graphs](https://www.fusionbox.com/blog/detail/graph-algorithms-in-a-database-recursive-ctes-and-topological-sort-with-postgres/620/)

### Pedagogical Framework
- The Math Academy Way — mastery learning, DAG prerequisites, spaced repetition, interleaving
