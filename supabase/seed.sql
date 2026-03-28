-- Seed: Clair de Lune by Claude Debussy
-- Song + 9 skill nodes + prerequisite DAG

-- Insert the song
INSERT INTO songs (id, title, composer, key_signature, time_signature, default_bpm) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Clair de Lune', 'Claude Debussy', 'Db Major', '9/8', 54);

-- Tier 1: Core Foundations
INSERT INTO skill_nodes (id, title, category, description, practice_bpm, target_bpm, is_shared, midi_payload) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Db Major Key Signature (5 flats)', 'Theory',
   'Identify and play the five flats of Db Major: Bb, Eb, Ab, Db, Gb. Play the Db major scale ascending and descending.',
   60, 60, true,
   '{"metadata":{"bpm":60,"time_signature":[4,4],"tolerance_ms":300,"mode":"wait"},"expected_notes":[
     {"id":"f1-1","midi_number":61,"beat_offset":1.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-2","midi_number":63,"beat_offset":2.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-3","midi_number":65,"beat_offset":3.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-4","midi_number":66,"beat_offset":4.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-5","midi_number":68,"beat_offset":5.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-6","midi_number":70,"beat_offset":6.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-7","midi_number":72,"beat_offset":7.0,"duration_beats":1.0,"hand":"right"},
     {"id":"f1-8","midi_number":73,"beat_offset":8.0,"duration_beats":1.0,"hand":"right"}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000002', '9/8 Compound Meter Pulse', 'Rhythm',
   'Feel and tap the 9/8 compound meter: 3 groups of 3 eighth notes. Accent beats 1, 4, and 7.',
   40, 54, true,
   '{"metadata":{"bpm":40,"time_signature":[9,8],"tolerance_ms":250,"mode":"wait"},"expected_notes":[
     {"id":"f2-1","midi_number":60,"beat_offset":1.0,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-2","midi_number":60,"beat_offset":1.5,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-3","midi_number":60,"beat_offset":2.0,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-4","midi_number":60,"beat_offset":2.5,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-5","midi_number":60,"beat_offset":3.0,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-6","midi_number":60,"beat_offset":3.5,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-7","midi_number":60,"beat_offset":4.0,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-8","midi_number":60,"beat_offset":4.5,"duration_beats":0.5,"hand":"right"},
     {"id":"f2-9","midi_number":60,"beat_offset":5.0,"duration_beats":0.5,"hand":"right"}
   ]}'::jsonb);

-- Tier 2: Component Micro-Skills
INSERT INTO skill_nodes (id, title, category, description, practice_bpm, target_bpm, is_shared, midi_payload) VALUES
  ('b0000000-0000-0000-0000-000000000003', 'F Minor & Eb Minor Triad Shapes', 'Theory',
   'Play F minor (F-Ab-C) and Eb minor (Eb-Gb-Bb) triads in root position and inversions.',
   50, 60, true,
   '{"metadata":{"bpm":50,"time_signature":[4,4],"tolerance_ms":250,"mode":"wait"},"expected_notes":[
     {"id":"s1-1","midi_number":65,"beat_offset":1.0,"duration_beats":1.0,"hand":"right"},
     {"id":"s1-2","midi_number":68,"beat_offset":1.0,"duration_beats":1.0,"hand":"right"},
     {"id":"s1-3","midi_number":72,"beat_offset":1.0,"duration_beats":1.0,"hand":"right"},
     {"id":"s1-4","midi_number":63,"beat_offset":3.0,"duration_beats":1.0,"hand":"right"},
     {"id":"s1-5","midi_number":66,"beat_offset":3.0,"duration_beats":1.0,"hand":"right"},
     {"id":"s1-6","midi_number":70,"beat_offset":3.0,"duration_beats":1.0,"hand":"right"}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000004', '2-against-3 Polyrhythm Tapping', 'Rhythm',
   'Tap a 2-against-3 polyrhythm: right hand plays 3 evenly spaced notes while left hand plays 2.',
   40, 54, false,
   '{"metadata":{"bpm":40,"time_signature":[3,4],"tolerance_ms":250,"mode":"wait"},"expected_notes":[
     {"id":"s2-1","midi_number":60,"beat_offset":1.0,"duration_beats":0.67,"hand":"right"},
     {"id":"s2-2","midi_number":48,"beat_offset":1.0,"duration_beats":1.0,"hand":"left"},
     {"id":"s2-3","midi_number":60,"beat_offset":1.67,"duration_beats":0.67,"hand":"right"},
     {"id":"s2-4","midi_number":60,"beat_offset":2.33,"duration_beats":0.67,"hand":"right"},
     {"id":"s2-5","midi_number":48,"beat_offset":2.0,"duration_beats":1.0,"hand":"left"}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000005', 'Right-Hand Double Thirds Legato', 'Technique',
   'Play a sequence of parallel thirds legato with the right hand, maintaining even tone.',
   40, 54, false,
   '{"metadata":{"bpm":40,"time_signature":[4,4],"tolerance_ms":250,"mode":"wait"},"expected_notes":[
     {"id":"s3-1","midi_number":65,"beat_offset":1.0,"duration_beats":1.0,"hand":"right","finger":1},
     {"id":"s3-2","midi_number":68,"beat_offset":1.0,"duration_beats":1.0,"hand":"right","finger":3},
     {"id":"s3-3","midi_number":66,"beat_offset":2.0,"duration_beats":1.0,"hand":"right","finger":1},
     {"id":"s3-4","midi_number":70,"beat_offset":2.0,"duration_beats":1.0,"hand":"right","finger":3},
     {"id":"s3-5","midi_number":68,"beat_offset":3.0,"duration_beats":1.0,"hand":"right","finger":1},
     {"id":"s3-6","midi_number":72,"beat_offset":3.0,"duration_beats":1.0,"hand":"right","finger":3}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000006', 'Left-Hand Arpeggio Wrist Pivot (10th span)', 'Technique',
   'Practice left-hand arpeggiated chords spanning a 10th, using wrist pivot to connect smoothly.',
   40, 54, false,
   '{"metadata":{"bpm":40,"time_signature":[9,8],"tolerance_ms":300,"mode":"wait"},"expected_notes":[
     {"id":"s4-1","midi_number":49,"beat_offset":1.0,"duration_beats":0.5,"hand":"left","finger":5},
     {"id":"s4-2","midi_number":56,"beat_offset":1.5,"duration_beats":0.5,"hand":"left","finger":3},
     {"id":"s4-3","midi_number":61,"beat_offset":2.0,"duration_beats":0.5,"hand":"left","finger":1},
     {"id":"s4-4","midi_number":49,"beat_offset":3.0,"duration_beats":0.5,"hand":"left","finger":5},
     {"id":"s4-5","midi_number":56,"beat_offset":3.5,"duration_beats":0.5,"hand":"left","finger":3},
     {"id":"s4-6","midi_number":61,"beat_offset":4.0,"duration_beats":0.5,"hand":"left","finger":1}
   ]}'::jsonb);

-- Tier 3: Sectional Synthesis
INSERT INTO skill_nodes (id, title, category, description, practice_bpm, target_bpm, is_shared, midi_payload) VALUES
  ('b0000000-0000-0000-0000-000000000007', 'Theme A: Measures 1-14', 'Section',
   'Play the opening theme of Clair de Lune hands together. Focus on the gentle pp dynamic and legato thirds.',
   40, 54, false,
   '{"metadata":{"bpm":40,"time_signature":[9,8],"tolerance_ms":200,"mode":"wait"},"expected_notes":[
     {"id":"m1-1","midi_number":65,"beat_offset":1.0,"duration_beats":1.5,"hand":"right","velocity_target":30,"finger":1},
     {"id":"m1-2","midi_number":77,"beat_offset":1.0,"duration_beats":1.5,"hand":"right","velocity_target":35,"finger":5},
     {"id":"m1-3","midi_number":65,"beat_offset":2.5,"duration_beats":1.5,"hand":"right"},
     {"id":"m1-4","midi_number":77,"beat_offset":2.5,"duration_beats":1.5,"hand":"right"}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000008', 'Arpeggios: Measures 15-26', 'Section',
   'Play the arpeggiated middle section. Left hand provides the harmonic foundation with wide arpeggios.',
   36, 50, false,
   '{"metadata":{"bpm":36,"time_signature":[9,8],"tolerance_ms":200,"mode":"wait"},"expected_notes":[
     {"id":"m2-1","midi_number":49,"beat_offset":1.0,"duration_beats":0.5,"hand":"left","finger":5},
     {"id":"m2-2","midi_number":56,"beat_offset":1.5,"duration_beats":0.5,"hand":"left","finger":3},
     {"id":"m2-3","midi_number":61,"beat_offset":2.0,"duration_beats":0.5,"hand":"left","finger":1},
     {"id":"m2-4","midi_number":68,"beat_offset":2.5,"duration_beats":1.5,"hand":"right","finger":1},
     {"id":"m2-5","midi_number":73,"beat_offset":2.5,"duration_beats":1.5,"hand":"right","finger":3}
   ]}'::jsonb),

  ('b0000000-0000-0000-0000-000000000009', 'Climax: Measures 27-42', 'Section',
   'Play the emotional climax. Requires polyrhythmic control and dynamic contrast from pp to ff and back.',
   32, 46, false,
   '{"metadata":{"bpm":32,"time_signature":[9,8],"tolerance_ms":200,"mode":"wait"},"expected_notes":[
     {"id":"m3-1","midi_number":61,"beat_offset":1.0,"duration_beats":1.5,"hand":"right","velocity_target":80},
     {"id":"m3-2","midi_number":73,"beat_offset":1.0,"duration_beats":1.5,"hand":"right","velocity_target":80},
     {"id":"m3-3","midi_number":49,"beat_offset":1.0,"duration_beats":0.5,"hand":"left"},
     {"id":"m3-4","midi_number":56,"beat_offset":1.5,"duration_beats":0.5,"hand":"left"},
     {"id":"m3-5","midi_number":61,"beat_offset":2.0,"duration_beats":0.5,"hand":"left"}
   ]}'::jsonb);

-- Link all nodes to the Clair de Lune song
INSERT INTO song_nodes (song_id, node_id, tier) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 1), -- F1
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 1), -- F2
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', 2), -- S1
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000004', 2), -- S2
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005', 2), -- S3
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006', 2), -- S4
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000007', 3), -- M1
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000008', 3), -- M2
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000009', 3); -- M3

-- DAG prerequisite edges
INSERT INTO node_dependencies (prerequisite_id, target_id) VALUES
  -- F1 (Db Major) is prerequisite for S1, S3, S4
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003'), -- F1 -> S1
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005'), -- F1 -> S3
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006'), -- F1 -> S4
  -- F2 (9/8 Meter) is prerequisite for S2
  ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000004'), -- F2 -> S2
  -- S1, S3 are prerequisites for M1 (Theme A)
  ('b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000007'), -- S1 -> M1
  ('b0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000007'), -- S3 -> M1
  -- M1, S4 are prerequisites for M2 (Arpeggios)
  ('b0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000008'), -- M1 -> M2
  ('b0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000008'), -- S4 -> M2
  -- M2, S2 are prerequisites for M3 (Climax)
  ('b0000000-0000-0000-0000-000000000008', 'b0000000-0000-0000-0000-000000000009'), -- M2 -> M3
  ('b0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000009'); -- S2 -> M3
