'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatTokens } from '@/lib/utils';

export default function WalletPage() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [amount, setAmount] = useState(1000);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: wallet } = await supabase
      .from('wallets')
      .select('balance')
      .eq('user_id', user.id)
      .single();

    if (wallet) setBalance(Number(wallet.balance));

    const { data: txs } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (txs) setTransactions(txs);
  }

  useEffect(() => {
    load();
  }, []);

  async function simulateDeposit() {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not logged in');

      // Call the secure adjust_balance function
      const { data, error: rpcError } = await supabase.rpc('adjust_balance', {
        p_user_id: user.id,
        p_amount: amount,
        p_type: 'deposit',
        p_description: 'Simulated token deposit (play money only)',
      });

      if (rpcError) throw rpcError;

      setMessage(`Successfully deposited ${formatTokens(amount)} tokens`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Deposit failed');
    } finally {
      setLoading(false);
    }
  }

  async function simulateWithdraw() {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not logged in');

      if (amount > balance) throw new Error('Insufficient balance');

      const { error: rpcError } = await supabase.rpc('adjust_balance', {
        p_user_id: user.id,
        p_amount: -amount,
        p_type: 'withdrawal',
        p_description: 'Simulated token withdrawal (play money only)',
      });

      if (rpcError) throw rpcError;

      setMessage(`Successfully withdrew ${formatTokens(amount)} tokens`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Withdrawal failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Wallet</h1>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 mb-6">
        <p className="text-sm text-zinc-400 mb-1">Available balance</p>
        <p className="text-4xl font-bold font-mono text-emerald-400">
          {formatTokens(balance)} <span className="text-lg text-zinc-500">TOKEN</span>
        </p>
        <p className="text-xs text-zinc-600 mt-2">
          Play-money only. These tokens have no real-world value.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-8">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h2 className="font-semibold">Simulate Deposit</h2>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono"
          />
          <button
            onClick={simulateDeposit}
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-2.5 rounded-xl"
          >
            Deposit tokens
          </button>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h2 className="font-semibold">Simulate Withdrawal</h2>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 font-mono"
          />
          <button
            onClick={simulateWithdraw}
            disabled={loading}
            className="w-full bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl"
          >
            Withdraw tokens
          </button>
        </div>
      </div>

      {message && (
        <div className="mb-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-xl px-4 py-3">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-800 font-semibold">
          Recent transactions
        </div>
        <div className="divide-y divide-zinc-800">
          {transactions.length === 0 && (
            <p className="px-5 py-8 text-center text-zinc-600 text-sm">
              No transactions yet
            </p>
          )}
          {transactions.map((tx) => (
            <div key={tx.id} className="px-5 py-3 flex items-center justify-between text-sm">
              <div>
                <p className="font-medium capitalize">{tx.type.replace('_', ' ')}</p>
                <p className="text-xs text-zinc-500">
                  {new Date(tx.created_at).toLocaleString()}
                </p>
              </div>
              <span
                className={`font-mono font-medium ${
                  tx.amount >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {tx.amount >= 0 ? '+' : ''}
                {formatTokens(tx.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
