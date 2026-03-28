"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { MidiDeviceInfo } from "@/types/midi";
import { useMidiStore } from "@/stores/midi-store";

interface UseMidiReturn {
  inputs: MidiDeviceInfo[];
  selectedInput: MidiDeviceInfo | null;
  isConnected: boolean;
  isSupported: boolean;
  error: string | null;
  selectInput: (id: string) => void;
  requestAccess: () => Promise<void>;
}

export function useMidi(): UseMidiReturn {
  const [inputs, setInputs] = useState<MidiDeviceInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isSupported] = useState(() => typeof navigator !== "undefined" && "requestMIDIAccess" in navigator);
  const [error, setError] = useState<string | null>(null);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const activeInputRef = useRef<MIDIInput | null>(null);

  const handleMidiMessage = useCallback((event: MIDIMessageEvent) => {
    const [status, note, velocity] = event.data!;
    const command = status >> 4;
    // Filter sustain pedal CC messages (CC#64)
    if ((status & 0xf0) === 0xb0) return;

    if (command === 9 && velocity > 0) {
      // Note On
      useMidiStore.getState().noteOn(note, velocity, event.timeStamp);
    } else if (command === 8 || (command === 9 && velocity === 0)) {
      // Note Off (some Yamaha keyboards send noteOn with velocity 0)
      useMidiStore.getState().noteOff(note, event.timeStamp);
    }
  }, []);

  const updateInputList = useCallback((access: MIDIAccess) => {
    const deviceList: MidiDeviceInfo[] = [];
    access.inputs.forEach((input) => {
      deviceList.push({
        id: input.id,
        name: input.name || "Unknown MIDI Device",
        manufacturer: input.manufacturer || "Unknown",
        state: input.state as "connected" | "disconnected",
      });
    });
    setInputs(deviceList);

    // Auto-select first connected device if none selected
    if (!selectedInputId && deviceList.length > 0) {
      const connected = deviceList.find((d) => d.state === "connected");
      if (connected) {
        setSelectedInputId(connected.id);
      }
    }
  }, [selectedInputId]);

  const requestAccess = useCallback(async () => {
    if (!isSupported) {
      setError("Web MIDI API is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    try {
      const access = await navigator.requestMIDIAccess();
      midiAccessRef.current = access;
      updateInputList(access);

      // Listen for connect/disconnect
      access.onstatechange = () => {
        updateInputList(access);

        // Check if active input disconnected
        if (activeInputRef.current?.state === "disconnected") {
          setIsConnected(false);
          useMidiStore.getState().setConnectionStatus(false);
        }
      };

      setError(null);
    } catch {
      setError("MIDI access denied. Please allow MIDI access in your browser settings.");
    }
  }, [isSupported, updateInputList]);

  const selectInput = useCallback(
    (id: string) => {
      setSelectedInputId(id);
    },
    []
  );

  // Attach/detach MIDI message handler when selected input changes
  const connectToInput = useCallback(
    (inputId: string | null) => {
      const access = midiAccessRef.current;
      if (!access || !inputId) return;

      if (activeInputRef.current) {
        activeInputRef.current.onmidimessage = null;
      }

      const input = access.inputs.get(inputId);
      if (input && input.state === "connected") {
        input.onmidimessage = handleMidiMessage;
        activeInputRef.current = input;
        setIsConnected(true);
        useMidiStore.getState().setConnectionStatus(true);
      } else {
        activeInputRef.current = null;
        setIsConnected(false);
        useMidiStore.getState().setConnectionStatus(false);
      }
    },
    [handleMidiMessage]
  );

  useEffect(() => {
    connectToInput(selectedInputId); // eslint-disable-line -- MIDI connection state must sync when input changes
    return () => {
      if (activeInputRef.current) {
        activeInputRef.current.onmidimessage = null;
      }
    };
  }, [selectedInputId, connectToInput]);

  // Request access on mount
  useEffect(() => {
    requestAccess(); // eslint-disable-line -- intentional: request MIDI access once on mount
  }, [requestAccess]);

  const selectedInput = inputs.find((i) => i.id === selectedInputId) ?? null;

  return {
    inputs,
    selectedInput,
    isConnected,
    isSupported,
    error,
    selectInput,
    requestAccess,
  };
}
