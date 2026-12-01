'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens } from '@/lib/utils';
import { diceResult, generateSeed } from '@/lib/provably-fair-browser';

export default function DicePage() {
  const [balance, setBalance] = useState(0);
  const [betAmount, setBetAmount] = useState(10);
  const [target, setTarget] = useState(50);
  const [condition, setCondition] = useState<'over' | 'under'>('under');
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [lastWin, setLastWin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<{ roll: number; win: boolean }[]>([]);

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

  // Win chance & multiplier
  const winChance = condition === 'under' ? target : 100 - target;
  const multiplier = winChance > 0 ? (99 / winChance) : 0; // ~1% house edge

  async function roll() {
    if (loading || betAmount <= 0 || betAmount > balance) return;
    setLoading(true);
    setError('');
    setLastWin(null);

    try {
      const clientSeed = generateSeed();
      const serverSeed = generateSeed(32);
      const nonce = Date.now() % 100000;
      const rollValue = await diceResult(serverSeed, clientSeed, nonce);

      const won =
        condition === 'under' ? rollValue < target : rollValue > target;

      // Optimistic update
      if (won) {
        const payout = betAmount * multiplier;
        setBalance((b) => b - betAmount + payout);
        setLastWin(true);
      } else {
        setBalance((b) => b - betAmount);
        setLastWin(false);
      }

      setLastRoll(rollValue);
      setHistory((h) => [{ roll: rollValue, win: won }, ...h].slice(0, 15));
    } catch (err: any) {
      setError(err.message || 'Roll failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Dice</h1>
        <div className="text-sm text-zinc-400">
          Balance: <span className="font-mono text-emerald-400">{formatTokens(balance)}</span>
        </div>
      </div>

      {/* Result display */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 mb-6 text-center">
        <p className="text-sm text-zinc-500 mb-2">Last roll</p>
        <p
          className={`text-6xl font-bold tabular-nums ${
            lastWin === true
              ? 'text-emerald-400'
              : lastWin === false
              ? 'text-red-400'
              : 'text-zinc-300'
          }`}
        >
          {lastRoll !== null ? lastRoll.toFixed(2) : '—'}
        </p>
        {lastWin !== null && (
          <p className={`mt-2 font-medium ${lastWin ? 'text-emerald-400' : 'text-red-400'}`}>
            {lastWin ? 'You won!' : 'You lost'}
          </p>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">Bet amount</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={betAmount}
                onChange={(e) => setBetAmount(Math.max(0, Number(e.target.value)))}
                className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono"
              />
              <button
                type="button"
                onClick={() => setBetAmount((v) => Math.max(1, Math.floor(v / 2)))}
                className="px-3 rounded-xl bg-zinc-800 text-sm"
              >
                ½
              </button>
              <button
                type="button"
                onClick={() => setBetAmount((v) => v * 2)}
                className="px-3 rounded-xl bg-zinc-800 text-sm"
              >
                2×
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">
              Roll {condition === 'under' ? 'Under' : 'Over'}
            </label>
            <input
              type="range"
              min={2}
              max={98}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
            <div className="flex justify-between text-sm mt-1">
              <span className="font-mono text-lg">{target.toFixed(0)}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCondition('under')}
                  className={`px-3 py-1 rounded-lg text-sm ${
                    condition === 'under' ? 'bg-emerald-500 text-black' : 'bg-zinc-800'
                  }`}
                >
                  Under
                </button>
                <button
                  type="button"
                  onClick={() => setCondition('over')}
                  className={`px-3 py-1 rounded-lg text-sm ${
                    condition === 'over' ? 'bg-emerald-500 text-black' : 'bg-zinc-800'
                  }`}
                >
                  Over
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-zinc-950 rounded-xl p-3">
              <p className="text-zinc-500">Win chance</p>
              <p className="font-mono font-semibold">{winChance.toFixed(2)}%</p>
            </div>
            <div className="bg-zinc-950 rounded-xl p-3">
              <p className="text-zinc-500">Multiplier</p>
              <p className="font-mono font-semibold text-emerald-400">
                {multiplier.toFixed(4)}x
              </p>
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            onClick={roll}
            disabled={loading || betAmount <= 0 || betAmount > balance}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl transition"
          >
            {loading ? 'Rolling…' : `Roll · Potential win ${formatTokens(betAmount * multiplier)}`}
          </button>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Recent rolls</h3>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {history.length === 0 && (
              <p className="text-sm text-zinc-600">No rolls yet</p>
            )}
            {history.map((h, i) => (
              <div
                key={i}
                className="flex justify-between text-sm py-1 border-b border-zinc-800/50"
              >
                <span className="font-mono">{h.roll.toFixed(2)}</span>
                <span className={h.win ? 'text-emerald-400' : 'text-red-400'}>
                  {h.win ? 'Win' : 'Loss'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
