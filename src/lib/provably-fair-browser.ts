/**
 * Browser-compatible provably fair helpers.
 * Uses the Web Crypto API (available in all modern browsers).
 */

async function sha256Hex(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSeed(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hashToFloat(hash: string, offset = 0): number {
  const slice = hash.slice(offset * 8, offset * 8 + 8);
  const int = parseInt(slice, 16);
  return int / 0x100000000;
}

export async function crashResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  houseEdge = 0.01
): Promise<number> {
  const hash = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}`);
  const r = hashToFloat(hash);

  if (r < houseEdge) return 1.0;

  const multiplier = (1 - houseEdge) / (1 - r);
  return Math.max(1, Math.floor(multiplier * 100) / 100);
}

export async function diceResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): Promise<number> {
  const hash = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}`);
  const float = hashToFloat(hash);
  return Math.floor(float * 10001) / 100;
}

export { sha256Hex, hmacSha256Hex };
