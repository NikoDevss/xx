'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens, formatMultiplier } from '@/lib/utils';
import { crashResult, generateSeed } from '@/lib/provably-fair-browser';
import { motion, AnimatePresence } from 'framer-motion';

export default function LimboPage() {
  const [balance, setBalance] = useState(0);
  const [betAmount, setBetAmount] = useState(10);
  const [target, setTarget] = useState(2);
  const [result, setResult] = useState<number | null>(null);
  const [won, setWon] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ result: number; target: number; won: boolean }[]>([]);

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

  const winChance = target > 1 ? (99 / target) : 0;
  const multiplier = target;

  async function play() {
    if (loading || betAmount <= 0 || betAmount > balance || target < 1.01) return;
    setLoading(true);
    setWon(null);
    setResult(null);

    try {
      const clientSeed = generateSeed();
      const serverSeed = generateSeed(32);
      const nonce = Date.now() % 100000;
      const point = await crashResult(serverSeed, clientSeed, nonce, 0.01);

      const isWin = point >= target;

      if (isWin) {
        const payout = betAmount * target;
        setBalance((b) => b - betAmount + payout);
      } else {
        setBalance((b) => b - betAmount);
      }

      setResult(point);
      setWon(isWin);
      setHistory((h) => [{ result: point, target, won: isWin }, ...h].slice(0, 12));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Limbo</h1>
        <div className="text-sm text-zinc-400">
          Balance: <span className="font-mono text-emerald-400">{formatTokens(balance)}</span>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-10 mb-6 flex flex-col items-center justify-center min-h-[220px]">
        <AnimatePresence mode="wait">
          {result === null ? (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="text-zinc-500 text-sm mb-1">Target multiplier</p>
              <p className="text-5xl font-bold text-zinc-300">{formatMultiplier(target)}</p>
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <p
                className={`text-6xl font-bold tabular-nums ${
                  won ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatMultiplier(result)}
              </p>
              <p className={`mt-2 font-medium ${won ? 'text-emerald-400' : 'text-red-400'}`}>
                {won ? `Won ${formatTokens(betAmount * target)}` : 'Busted'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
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
            <label className="block text-sm text-zinc-400 mb-1.5">
              Target multiplier: {formatMultiplier(target)}
            </label>
            <input
              type="range"
              min={1.01}
              max={100}
              step={0.01}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
            <div className="flex justify-between text-xs text-zinc-500 mt-1">
              <span>1.01x</span>
              <span>Win chance ≈ {winChance.toFixed(2)}%</span>
              <span>100x</span>
            </div>
          </div>

          <button
            onClick={play}
            disabled={loading || betAmount <= 0 || betAmount > balance}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl transition"
          >
            {loading ? 'Playing…' : `Play · Potential ${formatTokens(betAmount * target)}`}
          </button>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Recent</h3>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {history.length === 0 && <p className="text-sm text-zinc-600">No plays yet</p>}
            {history.map((h, i) => (
              <div key={i} className="flex justify-between text-sm py-1 border-b border-zinc-800/60">
                <span className="font-mono">{formatMultiplier(h.result)}</span>
                <span className="text-zinc-500">target {formatMultiplier(h.target)}</span>
                <span className={h.won ? 'text-emerald-400' : 'text-red-400'}>
                  {h.won ? 'Win' : 'Loss'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
