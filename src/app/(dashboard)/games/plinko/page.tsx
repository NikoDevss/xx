'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens } from '@/lib/utils';
import { generateSeed, hmacSha256Hex } from '@/lib/provably-fair-browser';

const MULTIPLIERS: Record<number, number[]> = {
  8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
  16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
};

function hashToFloat(hash: string): number {
  const slice = hash.slice(0, 8);
  return parseInt(slice, 16) / 0x100000000;
}

async function plinkoPath(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  rows: number
): Promise<{ path: ('L' | 'R')[]; bucket: number }> {
  const path: ('L' | 'R')[] = [];
  let rights = 0;
  for (let i = 0; i < rows; i++) {
    const hash = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}:${i}`);
    const float = hashToFloat(hash);
    if (float < 0.5) {
      path.push('L');
    } else {
      path.push('R');
      rights++;
    }
  }
  return { path, bucket: rights };
}

export default function PlinkoPage() {
  const [balance, setBalance] = useState(0);
  const [betAmount, setBetAmount] = useState(10);
  const [rows, setRows] = useState(12);
  const [lastBucket, setLastBucket] = useState<number | null>(null);
  const [lastMultiplier, setLastMultiplier] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ bucket: number; mult: number }[]>([]);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('wallets').select('balance').eq('user_id', user.id).single();
      if (data) setBalance(Number(data.balance));
    }
    load();
  }, []);

  const multipliers = MULTIPLIERS[rows] || MULTIPLIERS[12];

  async function drop() {
    if (loading || betAmount <= 0 || betAmount > balance) return;
    setLoading(true);

    try {
      const clientSeed = generateSeed();
      const serverSeed = generateSeed(32);
      const nonce = Date.now() % 100000;
      const { bucket } = await plinkoPath(serverSeed, clientSeed, nonce, rows);
      const mult = multipliers[bucket] ?? 1;

      const won = betAmount * mult;
      setBalance((b) => b - betAmount + won);
      setLastBucket(bucket);
      setLastMultiplier(mult);
      setHistory((h) => [{ bucket, mult }, ...h].slice(0, 12));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Plinko</h1>
        <div className="text-sm text-zinc-400">
          Balance: <span className="font-mono text-emerald-400">{formatTokens(balance)}</span>
        </div>
      </div>

      {/* Multiplier display */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 mb-6">
        <div className="flex justify-center gap-1 flex-wrap mb-6">
          {multipliers.map((m, i) => (
            <div
              key={i}
              className={`min-w-[48px] text-center py-2 rounded-lg text-sm font-mono font-semibold ${
                lastBucket === i
                  ? 'bg-emerald-500 text-black scale-110'
                  : m >= 2
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : m < 1
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {m}x
            </div>
          ))}
        </div>

        <div className="text-center">
          {lastMultiplier !== null ? (
            <p className="text-3xl font-bold text-emerald-400">
              {lastMultiplier}x
            </p>
          ) : (
            <p className="text-zinc-500">Drop the ball</p>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">Bet amount</label>
            <input
              type="number"
              min={1}
              value={betAmount}
              onChange={(e) => setBetAmount(Math.max(0, Number(e.target.value)))}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono"
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">Rows</label>
            <div className="flex gap-2">
              {[8, 12, 16].map((r) => (
                <button
                  key={r}
                  onClick={() => setRows(r)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium ${
                    rows === r ? 'bg-emerald-500 text-black' : 'bg-zinc-800'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={drop}
            disabled={loading || betAmount <= 0 || betAmount > balance}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl"
          >
            {loading ? 'Dropping…' : 'Drop Ball'}
          </button>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Recent drops</h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {history.length === 0 && (
              <p className="text-sm text-zinc-600">No drops yet</p>
            )}
            {history.map((h, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span>Bucket {h.bucket}</span>
                <span className={h.mult >= 1 ? 'text-emerald-400' : 'text-red-400'}>
                  {h.mult}x
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
