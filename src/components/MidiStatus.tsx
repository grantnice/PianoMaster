"use client";

import { useMidi } from "@/hooks/useMidi";

export function MidiStatus() {
  const { inputs, selectedInput, isConnected, isSupported, error, selectInput } =
    useMidi();

  if (!isSupported) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400">
        <p className="font-medium">Browser Not Supported</p>
        <p className="mt-1 text-sm text-red-400/80">
          Web MIDI API is not available. Please use Chrome, Edge, or Firefox.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-amber-400">
        <p className="font-medium">MIDI Access Error</p>
        <p className="mt-1 text-sm text-amber-400/80">{error}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-4">
      <div className="flex items-center gap-3">
        <div
          className={`h-3 w-3 rounded-full ${
            isConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-zinc-500"
          }`}
        />
        <span className="font-medium text-zinc-200">
          {isConnected
            ? `Connected: ${selectedInput?.name}`
            : "No MIDI keyboard detected"}
        </span>
      </div>

      {inputs.length > 1 && (
        <div className="mt-3">
          <label className="text-sm text-zinc-400">Select device:</label>
          <select
            className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-700 px-3 py-1.5 text-sm text-zinc-200"
            value={selectedInput?.id ?? ""}
            onChange={(e) => selectInput(e.target.value)}
          >
            {inputs.map((input) => (
              <option key={input.id} value={input.id}>
                {input.name} ({input.manufacturer}) — {input.state}
              </option>
            ))}
          </select>
        </div>
      )}

      {!isConnected && inputs.length === 0 && (
        <p className="mt-2 text-sm text-zinc-500">
          Connect your MIDI keyboard via USB and refresh.
        </p>
      )}
    </div>
  );
}
