/**
 * Provably Fair utilities for the play-money casino demo.
 * Uses HMAC-SHA256 (server_seed as key, client_seed:nonce as message).
 * This is a standard construction used by many crypto casinos.
 */

import { createHmac, createHash, randomBytes } from 'crypto';

export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

export function generateServerSeed(): string {
  return randomBytes(32).toString('hex');
}

export function generateClientSeed(): string {
  return randomBytes(16).toString('hex');
}

/**
 * Core HMAC used by most games.
 * message format: `${clientSeed}:${nonce}` or `${clientSeed}:${nonce}:${cursor}`
 */
export function hmacSha256(serverSeed: string, message: string): string {
  return createHmac('sha256', serverSeed).update(message).digest('hex');
}

/**
 * Convert first 4 bytes of hex hash to a float in [0, 1)
 */
export function hashToFloat(hash: string, offset = 0): number {
  const slice = hash.slice(offset * 8, offset * 8 + 8);
  const int = parseInt(slice, 16);
  return int / 0x100000000; // 2^32
}

/**
 * Dice: returns number between 0.00 and 99.99 (or 0-100 depending on implementation)
 * Common: floor(float * 10001) / 100  → 0.00 to 100.00
 */
export function diceResult(serverSeed: string, clientSeed: string, nonce: number): number {
  const hash = hmacSha256(serverSeed, `${clientSeed}:${nonce}`);
  const float = hashToFloat(hash);
  // 0.00 – 100.00 inclusive style used by many sites
  return Math.floor(float * 10001) / 100;
}

/**
 * Crash multiplier with house edge.
 * Classic formula family: max(1, (1 - edge) / (1 - r)) floored to 2 decimals
 * or the 2^32 version. We use the clean (1-edge)/(1-r) form.
 */
export function crashResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  houseEdge = 0.01
): number {
  const hash = hmacSha256(serverSeed, `${clientSeed}:${nonce}`);
  const r = hashToFloat(hash);

  // Instant bust chance equal to house edge
  if (r < houseEdge) {
    return 1.0;
  }

  const multiplier = (1 - houseEdge) / (1 - r);
  // Floor to 2 decimal places, minimum 1.00
  return Math.max(1, Math.floor(multiplier * 100) / 100);
}

/**
 * Limbo – same math as Crash but usually player picks target.
 */
export function limboResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  houseEdge = 0.01
): number {
  return crashResult(serverSeed, clientSeed, nonce, houseEdge);
}

/**
 * Mines: generate a set of unique mine positions on a 5x5 (25) grid.
 * Returns sorted array of mine indexes (0-24).
 */
export function minesResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  mineCount: number,
  gridSize = 25
): number[] {
  const mines = new Set<number>();
  let cursor = 0;

  while (mines.size < mineCount) {
    const hash = hmacSha256(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
    const float = hashToFloat(hash);
    const remaining = gridSize - mines.size;
    // Map to remaining tiles
    let index = Math.floor(float * remaining);

    // Find the actual tile index among free ones
    let freeCount = 0;
    for (let i = 0; i < gridSize; i++) {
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

/**
 * Plinko: sequence of left/right decisions for N rows.
 * Returns number of "right" bounces (bucket index 0..rows)
 */
export function plinkoResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  rows: number
): { path: ('L' | 'R')[]; bucket: number } {
  const path: ('L' | 'R')[] = [];
  let rights = 0;

  for (let i = 0; i < rows; i++) {
    const hash = hmacSha256(serverSeed, `${clientSeed}:${nonce}:${i}`);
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

/**
 * Verify a revealed server seed against its previously shown hash.
 */
export function verifyServerSeed(seed: string, expectedHash: string): boolean {
  return sha256(seed) === expectedHash;
}

/**
 * Full verification helper for a dice round.
 */
export function verifyDice(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  expectedRoll: number
): boolean {
  const computed = diceResult(serverSeed, clientSeed, nonce);
  return Math.abs(computed - expectedRoll) < 0.001;
}
