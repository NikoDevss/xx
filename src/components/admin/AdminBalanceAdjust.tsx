'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens } from '@/lib/utils';

export function AdminBalanceAdjust() {
  const [username, setUsername] = useState('');
  const [amount, setAmount] = useState(1000);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleAdjust() {
    setLoading(true);
    setMessage('');
    setError('');

    try {
      const supabase = createClient();

      // Find user by username
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, username')
        .eq('username', username.toLowerCase().trim())
        .single();

      if (profileError || !profile) {
        throw new Error('User not found');
      }

      const { error: rpcError } = await supabase.rpc('adjust_balance', {
        p_user_id: profile.id,
        p_amount: amount,
        p_type: 'admin_adjust',
        p_description: `Admin adjustment by staff`,
      });

      if (rpcError) throw rpcError;

      setMessage(
        `Successfully adjusted ${profile.username} by ${formatTokens(amount)} tokens`
      );
      setUsername('');
    } catch (err: any) {
      setError(err.message || 'Adjustment failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-end">
      <div className="flex-1">
        <label className="block text-sm text-zinc-400 mb-1">Username</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="playername"
          className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5"
        />
      </div>
      <div className="w-40">
        <label className="block text-sm text-zinc-400 mb-1">Amount (+/-)</label>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono"
        />
      </div>
      <button
        onClick={handleAdjust}
        disabled={loading || !username}
        className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-xl"
      >
        {loading ? 'Working…' : 'Adjust'}
      </button>

      {message && (
        <p className="w-full text-sm text-emerald-400 mt-2">{message}</p>
      )}
      {error && <p className="w-full text-sm text-red-400 mt-2">{error}</p>}
    </div>
  );
}
