import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-8">
      <main className="max-w-lg text-center space-y-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-100">
            Piano Mastery
          </h1>
          <p className="mt-3 text-lg text-zinc-400">
            Master piano pieces through evidence-based learning.
            Spaced repetition, prerequisite graphs, and real-time MIDI evaluation.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition-colors hover:bg-blue-500"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="rounded-lg border border-zinc-700 px-6 py-3 font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800"
          >
            Create Account
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 text-left">
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <h3 className="font-medium text-zinc-200">MIDI Keyboard</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Connect via USB-B. Real-time note detection with sub-ms precision.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <h3 className="font-medium text-zinc-200">Sheet Music</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Notes light up green/red as you play. Learn real notation.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <h3 className="font-medium text-zinc-200">Mastery Learning</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Skills build on each other. No skipping prerequisites.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <h3 className="font-medium text-zinc-200">Spaced Repetition</h3>
            <p className="mt-1 text-sm text-zinc-500">
              SM-2 algorithm keeps mastered skills fresh over time.
            </p>
          </div>
        </div>

        <Link
          href="/test-midi"
          className="inline-block text-sm text-zinc-500 hover:text-zinc-300"
        >
          Test your MIDI connection &rarr;
        </Link>
      </main>
    </div>
  );
}
