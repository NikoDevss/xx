import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatTokens } from '@/lib/utils';
import Link from 'next/link';
import { AdminBalanceAdjust } from '@/components/admin/AdminBalanceAdjust';

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || !['admin', 'superadmin', 'support'].includes(profile.role)) {
    redirect('/dashboard');
  }

  const { count: userCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true });

  const { data: wallets } = await supabase.from('wallets').select('balance');
  const totalTokens = wallets?.reduce((sum, w) => sum + Number(w.balance), 0) ?? 0;

  const { count: roundCount } = await supabase
    .from('game_rounds')
    .select('*', { count: 'exact', head: true });

  const { data: recentActions } = await supabase
    .from('admin_actions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  return (
    <div className="min-h-screen bg-zinc-950">
      <header className="border-b border-zinc-800 bg-zinc-950/90 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-zinc-400 hover:text-white text-sm">
              ← Dashboard
            </Link>
            <h1 className="font-semibold">Admin Panel</h1>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
              {profile.role}
            </span>
          </div>
          <nav className="flex gap-2 text-sm">
            <Link href="/admin/users" className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700">
              Users
            </Link>
            <Link href="/admin" className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700">
              Overview
            </Link>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-sm text-zinc-500">Total Users</p>
            <p className="text-2xl font-bold">{userCount ?? 0}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-sm text-zinc-500">Tokens in circulation</p>
            <p className="text-2xl font-bold text-emerald-400">{formatTokens(totalTokens)}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-sm text-zinc-500">Total game rounds</p>
            <p className="text-2xl font-bold">{roundCount ?? 0}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-sm text-zinc-500">System</p>
            <p className="text-2xl font-bold text-emerald-400">Online</p>
          </div>
        </div>

        {/* Quick actions */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h2 className="font-semibold mb-4">Adjust user balance</h2>
            <AdminBalanceAdjust />
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h2 className="font-semibold mb-4">Quick links</h2>
            <div className="space-y-2">
              <Link
                href="/admin/users"
                className="block w-full text-left px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition"
              >
                → Manage users (ban, roles, view)
              </Link>
              <div className="px-4 py-3 rounded-xl bg-zinc-800/50 text-zinc-500 text-sm">
                Game config editor (coming)
              </div>
              <div className="px-4 py-3 rounded-xl bg-zinc-800/50 text-zinc-500 text-sm">
                Promo codes manager (coming)
              </div>
              <div className="px-4 py-3 rounded-xl bg-zinc-800/50 text-zinc-500 text-sm">
                Transaction explorer (coming)
              </div>
            </div>
          </div>
        </div>

        {/* Recent admin actions */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-zinc-800 font-semibold">
            Recent admin actions
          </div>
          <div className="divide-y divide-zinc-800">
            {(!recentActions || recentActions.length === 0) && (
              <p className="px-5 py-8 text-center text-zinc-600 text-sm">No actions yet</p>
            )}
            {recentActions?.map((a) => (
              <div key={a.id} className="px-5 py-3 flex justify-between text-sm">
                <div>
                  <span className="font-medium capitalize">{a.action_type.replace(/_/g, ' ')}</span>
                  <span className="text-zinc-500 ml-2 text-xs">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
                <span className="text-zinc-400 text-xs font-mono">
                  {a.target_user_id?.slice(0, 8)}…
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
