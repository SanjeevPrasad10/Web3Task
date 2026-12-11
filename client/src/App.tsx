import { useEffect, useState } from 'react';

interface HealthStatus {
  ok: boolean;
  service?: string;
  env?: string;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    fetch('/health')
      .then((res) => res.json())
      .then((data: HealthStatus) => setHealth(data))
      .catch(() => setError('Backend server not reachable yet.'));
  }, []);

  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
        <h1 className="text-xl font-bold tracking-tight text-white">
          SyncTube Watch Party
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Phase 0 setup ready — React + TypeScript + Vite + Express.
        </p>

        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm">
          <div className="font-medium text-slate-300">Server Health Check</div>
          {health ? (
            <p className="mt-1 text-emerald-400">
              Online ({health.service} · {health.env})
            </p>
          ) : error ? (
            <p className="mt-1 text-amber-400">{error}</p>
          ) : (
            <p className="mt-1 text-slate-500">Checking /health...</p>
          )}
        </div>
      </div>
    </main>
  );
}
