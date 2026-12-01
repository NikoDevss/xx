'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens } from '@/lib/utils';
import { generateSeed, hmacSha256Hex } from '@/lib/provably-fair-browser';

const GRID = 25; // 5x5

function hashToFloat(hash: string, offset = 0): number {
  const slice = hash.slice(offset * 8, offset * 8 + 8);
  const int = parseInt(slice, 16);
  return int / 0x100000000;
}

async function generateMines(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  mineCount: number
): Promise<number[]> {
  const mines = new Set<number>();
  let cursor = 0;

  while (mines.size < mineCount) {
    const hash = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
    const float = hashToFloat(hash);
    const remaining = GRID - mines.size;
    let index = Math.floor(float * remaining);

    let freeCount = 0;
    for (let i = 0; i < GRID; i++) {
      if (!mines.has(i)) {
        if (freeCount === index) {
          mines.add(i);
          break;
        }
        freeCount++;
      }
    }
    cursor++;
  }
  return Array.from(mines).sort((a, b) => a - b);
}

export default function MinesPage() {
  const [balance, setBalance] = useState(0);
  const [betAmount, setBetAmount] = useState(10);
  const [mineCount, setMineCount] = useState(3);
  const [mines, setMines] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [gameActive, setGameActive] = useState(false);
  const [busted, setBusted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const gemsFound = revealed.size;
  const safeTiles = GRID - mineCount;
  // Simple multiplier: grows with each gem
  const multiplier =
    gemsFound === 0
      ? 1
      : Math.pow((GRID - mineCount) / (GRID - mineCount - gemsFound + 1), gemsFound) * 0.99;

  const potentialWin = betAmount * multiplier;

  async function startGame() {
    if (loading || betAmount <= 0 || betAmount > balance) return;
    setLoading(true);
    setError('');
    setBusted(false);
    setRevealed(new Set());

    try {
      const clientSeed = generateSeed();
      const serverSeed = generateSeed(32);
      const nonce = Date.now() % 100000;
      const minePositions = await generateMines(serverSeed, clientSeed, nonce, mineCount);

      setMines(minePositions);
      setBalance((b) => b - betAmount);
      setGameActive(true);
    } catch (err: any) {
      setError(err.message || 'Failed to start');
    } finally {
      setLoading(false);
    }
  }

  function revealTile(index: number) {
    if (!gameActive || busted || revealed.has(index)) return;

    if (mines.includes(index)) {
      // Hit a mine
      setRevealed((prev) => new Set([...prev, index]));
      setBusted(true);
      setGameActive(false);
      // reveal all mines
      setTimeout(() => {
        setRevealed(new Set([...mines, ...revealed, index]));
      }, 300);
    } else {
      setRevealed((prev) => new Set([...prev, index]));
    }
  }

  function cashOut() {
    if (!gameActive || busted || gemsFound === 0) return;
    setBalance((b) => b + potentialWin);
    setGameActive(false);
  }

  function reset() {
    setGameActive(false);
    setBusted(false);
    setRevealed(new Set());
    setMines([]);
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Mines</h1>
        <div className="text-sm text-zinc-400">
          Balance: <span className="font-mono text-emerald-400">{formatTokens(balance)}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-[1fr_280px] gap-6">
        {/* Grid */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: GRID }).map((_, i) => {
              const isRevealed = revealed.has(i);
              const isMine = mines.includes(i);
              const showMine = isRevealed && isMine;
              const showGem = isRevealed && !isMine;

              return (
                <button
                  key={i}
                  onClick={() => revealTile(i)}
                  disabled={!gameActive || isRevealed}
                  className={`
                    aspect-square rounded-xl text-2xl font-bold transition-all
                    ${!isRevealed && gameActive ? 'bg-zinc-800 hover:bg-zinc-700 cursor-pointer' : ''}
                    ${!isRevealed && !gameActive ? 'bg-zinc-800/50' : ''}
                    ${showGem ? 'bg-emerald-500/20 text-emerald-400' : ''}
                    ${showMine ? 'bg-red-500/30 text-red-400' : ''}
                    ${busted && isMine && !isRevealed ? 'bg-red-500/10' : ''}
                  `}
                >
                  {showGem ? '💎' : showMine ? '💣' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
            {!gameActive ? (
              <>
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
                    Mines: {mineCount}
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={mineCount}
                    onChange={(e) => setMineCount(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
                {error && <p className="text-sm text-red-400">{error}</p>}
                <button
                  onClick={startGame}
                  disabled={loading || betAmount <= 0 || betAmount > balance}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl"
                >
                  {loading ? 'Starting…' : 'Start Game'}
                </button>
              </>
            ) : (
              <>
                <div className="text-center">
                  <p className="text-sm text-zinc-500">Current multiplier</p>
                  <p className="text-3xl font-bold text-emerald-400">
                    {multiplier.toFixed(2)}x
                  </p>
                  <p className="text-sm text-zinc-400 mt-1">
                    Gems: {gemsFound} / {safeTiles}
                  </p>
                </div>

                {busted ? (
                  <div className="text-center">
                    <p className="text-red-400 font-semibold mb-3">You hit a mine!</p>
                    <button
                      onClick={reset}
                      className="w-full bg-zinc-700 hover:bg-zinc-600 text-white font-semibold py-3 rounded-xl"
                    >
                      Play again
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={cashOut}
                    disabled={gemsFound === 0}
                    className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-semibold py-3 rounded-xl"
                  >
                    Cash out {formatTokens(potentialWin)}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-sm text-zinc-400">
            <p className="font-medium text-zinc-300 mb-1">How to play</p>
            <ul className="space-y-1">
              <li>• Choose bet and number of mines</li>
              <li>• Click tiles to reveal gems</li>
              <li>• Avoid the mines</li>
              <li>• Cash out anytime to secure winnings</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
