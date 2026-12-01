import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatTokens } from '@/lib/utils';
import Link from 'next/link';
import { AdminUserActions } from '@/components/admin/AdminUserActions';

export default async function AdminUsersPage() {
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

  const { data: users } = await supabase
    .from('profiles')
    .select('id, username, display_name, role, is_banned, ban_reason, created_at, last_seen_at')
    .order('created_at', { ascending: false })
    .limit(100);

  const userIds = users?.map((u) => u.id) ?? [];
  const { data: wallets } = await supabase
    .from('wallets')
    .select('user_id, balance')
    .in('user_id', userIds);

  const balanceMap = new Map(wallets?.map((w) => [w.user_id, Number(w.balance)]));

  return (
    <div className="min-h-screen bg-zinc-950">
      <header className="border-b border-zinc-800 sticky top-0 bg-zinc-950/90 backdrop-blur z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <Link href="/admin" className="text-zinc-400 hover:text-white text-sm">
            ← Admin
          </Link>
          <h1 className="font-semibold">User Management</h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-950 text-zinc-500">
                <tr>
                  <th className="text-left px-4 py-3">User</th>
                  <th className="text-left px-4 py-3">Role</th>
                  <th className="text-right px-4 py-3">Balance</th>
                  <th className="text-left px-4 py-3">Joined</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {users?.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-800/40">
                    <td className="px-4 py-3">
                      <div className="font-medium">{u.username}</div>
                      <div className="text-xs text-zinc-500">{u.display_name}</div>
                    </td>
                    <td className="px-4 py-3 capitalize text-zinc-400">{u.role}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-400">
                      {formatTokens(balanceMap.get(u.id) ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      {u.is_banned ? (
                        <span className="text-red-400 text-xs">Banned</span>
                      ) : (
                        <span className="text-emerald-400 text-xs">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <AdminUserActions
                        userId={u.id}
                        username={u.username}
                        isBanned={u.is_banned}
                        currentRole={u.role}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
