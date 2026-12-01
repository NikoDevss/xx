'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens, formatMultiplier } from '@/lib/utils';
import { crashResult, generateSeed } from '@/lib/provably-fair-browser';

type Phase = 'waiting' | 'running' | 'crashed';

export default function CrashPage() {
  const [balance, setBalance] = useState(0);
  const [betAmount, setBetAmount] = useState(10);
  const [autoCashout, setAutoCashout] = useState(2);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [multiplier, setMultiplier] = useState(1);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);
  const [hasBet, setHasBet] = useState(false);
  const [cashedOut, setCashedOut] = useState(false);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const animRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const crashPointRef = useRef(1);

  // Load wallet
  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', user.id)
        .single();
      if (data) setBalance(Number(data.balance));
    }
    load();
  }, []);

  const stopAnimation = useCallback(() => {
    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  const runCrash = useCallback((point: number) => {
    setPhase('running');
    setMultiplier(1);
    setCrashPoint(point);
    crashPointRef.current = point;
    startTimeRef.current = performance.now();

    const animate = (now: number) => {
      const elapsed = (now - startTimeRef.current) / 1000;
      // Smooth growth curve
      const current = Math.pow(Math.E, 0.06 * elapsed);
      if (current >= crashPointRef.current) {
        setMultiplier(crashPointRef.current);
        setPhase('crashed');
        stopAnimation();
        // After short delay go back to waiting
        setTimeout(() => {
          setPhase('waiting');
          setHasBet(false);
          setCashedOut(false);
          setLastWin(null);
        }, 2500);
        return;
      }
      setMultiplier(current);
      animRef.current = requestAnimationFrame(animate);
    };
    animRef.current = requestAnimationFrame(animate);
  }, [stopAnimation]);

  async function placeBet() {
    if (phase !== 'waiting' || loading) return;
    setError('');
    setLoading(true);
    setLastWin(null);
    setCashedOut(false);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not logged in');

      if (betAmount <= 0 || betAmount > balance) {
        throw new Error('Invalid bet amount');
      }

      // Demo: generate result client-side. Production moves this + balance lock to a server action.
      const clientSeed = generateSeed();
      const serverSeed = generateSeed(32);
      const nonce = Date.now() % 100000;
      const point = await crashResult(serverSeed, clientSeed, nonce, 0.01);

      // Optimistic balance update (real version uses adjust_balance RPC)
      const newBalance = balance - betAmount;
      setBalance(newBalance);
      setHasBet(true);
      setHistory((h) => [point, ...h].slice(0, 12));

      // Start the round
      runCrash(point);
    } catch (err: any) {
      setError(err.message || 'Bet failed');
    } finally {
      setLoading(false);
    }
  }

  function cashOut() {
    if (phase !== 'running' || !hasBet || cashedOut) return;
    setCashedOut(true);
    const win = betAmount * multiplier;
    setLastWin(win);
    setBalance((b) => b + win);
    // Animation continues until natural crash
  }

  // Cleanup
  useEffect(() => {
    return () => stopAnimation();
  }, [stopAnimation]);

  const canBet = phase === 'waiting' && !loading;
  const canCashOut = phase === 'running' && hasBet && !cashedOut;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Crash</h1>
        <div className="text-sm text-zinc-400">
          Balance: <span className="font-mono text-emerald-400">{formatTokens(balance)}</span>
        </div>
      </div>

      {/* Game area */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden mb-6">
        <div className="relative h-72 flex items-center justify-center bg-gradient-to-b from-zinc-900 to-zinc-950">
          {phase === 'waiting' && (
            <div className="text-center">
              <p className="text-zinc-500 text-sm mb-1">Next round</p>
              <p className="text-4xl font-bold text-zinc-300">Place your bet</p>
            </div>
          )}

          {phase === 'running' && (
            <div className="text-center">
              <p
                className={`text-6xl font-bold tabular-nums transition-colors ${
                  cashedOut ? 'text-emerald-400' : 'text-white'
                }`}
              >
                {formatMultiplier(multiplier)}
              </p>
              {cashedOut && lastWin !== null && (
                <p className="text-emerald-400 mt-2 font-medium">
                  +{formatTokens(lastWin)} tokens
                </p>
              )}
            </div>
          )}

          {phase === 'crashed' && (
            <div className="text-center">
              <p className="text-5xl font-bold text-red-500 tabular-nums">
                {formatMultiplier(crashPoint || 1)}
              </p>
              <p className="text-red-400 mt-2">Crashed</p>
              {cashedOut && lastWin !== null && (
                <p className="text-emerald-400 mt-1">You won {formatTokens(lastWin)}</p>
              )}
              {hasBet && !cashedOut && (
                <p className="text-zinc-500 mt-1">You lost {formatTokens(betAmount)}</p>
              )}
            </div>
          )}
        </div>

        {/* History strip */}
        <div className="flex gap-2 px-4 py-3 border-t border-zinc-800 overflow-x-auto">
          {history.map((m, i) => (
            <span
              key={i}
              className={`text-xs font-mono px-2 py-1 rounded-md shrink-0 ${
                m >= 2 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
              }`}
            >
              {formatMultiplier(m)}
            </span>
          ))}
          {history.length === 0 && (
            <span className="text-xs text-zinc-600">History will appear here</span>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">Bet amount</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={betAmount}
                onChange={(e) => setBetAmount(Math.max(0, Number(e.target.value)))}
                disabled={!canBet}
                className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="button"
                onClick={() => setBetAmount((v) => Math.max(1, Math.floor(v / 2)))}
                disabled={!canBet}
                className="px-3 rounded-xl bg-zinc-800 text-sm hover:bg-zinc-700 disabled:opacity-40"
              >
                ½
              </button>
              <button
                type="button"
                onClick={() => setBetAmount((v) => v * 2)}
                disabled={!canBet}
                className="px-3 rounded-xl bg-zinc-800 text-sm hover:bg-zinc-700 disabled:opacity-40"
              >
                2×
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1.5">
              Auto cash-out at
            </label>
            <input
              type="number"
              min={1.01}
              step={0.1}
              value={autoCashout}
              onChange={(e) => setAutoCashout(Number(e.target.value))}
              disabled={!canBet}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          {canBet ? (
            <button
              onClick={placeBet}
              disabled={loading || betAmount <= 0 || betAmount > balance}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl transition"
            >
              {loading ? 'Placing…' : `Bet ${formatTokens(betAmount)}`}
            </button>
          ) : canCashOut ? (
            <button
              onClick={cashOut}
              className="w-full bg-amber-500 hover:bg-amber-400 text-black font-semibold py-3 rounded-xl transition animate-pulse"
            >
              Cash out {formatMultiplier(multiplier)} ({formatTokens(betAmount * multiplier)})
            </button>
          ) : (
            <button
              disabled
              className="w-full bg-zinc-800 text-zinc-500 font-semibold py-3 rounded-xl cursor-not-allowed"
            >
              {phase === 'running' ? 'Round in progress…' : 'Waiting…'}
            </button>
          )}
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h3 className="font-semibold mb-3">How Crash works</h3>
          <ul className="text-sm text-zinc-400 space-y-2">
            <li>• Place a bet before the round starts.</li>
            <li>• The multiplier starts at 1.00× and rises.</li>
            <li>• Cash out at any time to lock your profit.</li>
            <li>• If it crashes before you cash out, you lose the bet.</li>
            <li>• Results are generated with a provably fair algorithm.</li>
          </ul>
          <p className="text-xs text-zinc-600 mt-4">
            Demo mode: results are generated client-side for speed. Full version moves the seed logic + balance lock to secure server actions.
          </p>
        </div>
      </div>
    </div>
  );
}
