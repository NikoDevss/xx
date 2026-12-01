'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface Props {
  userId: string;
  username: string;
  isBanned: boolean;
  currentRole: string;
}

export function AdminUserActions({ userId, username, isBanned, currentRole }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function banUser(ban: boolean) {
    setLoading(true);
    setMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('profiles')
        .update({
          is_banned: ban,
          ban_reason: ban ? 'Banned by admin' : null,
        })
        .eq('id', userId);

      if (error) throw error;

      // Log admin action
      await supabase.from('admin_actions').insert({
        admin_id: (await supabase.auth.getUser()).data.user?.id,
        action_type: ban ? 'ban_user' : 'unban_user',
        target_user_id: userId,
        details: { username },
      });

      setMsg(ban ? 'Banned' : 'Unbanned');
      setTimeout(() => window.location.reload(), 800);
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function changeRole(role: string) {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('profiles')
        .update({ role })
        .eq('id', userId);
      if (error) throw error;

      await supabase.from('admin_actions').insert({
        admin_id: (await supabase.auth.getUser()).data.user?.id,
        action_type: 'change_role',
        target_user_id: userId,
        details: { username, newRole: role },
      });

      setMsg(`Role → ${role}`);
      setTimeout(() => window.location.reload(), 800);
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative inline-block text-left">
      <button
        onClick={() => setOpen(!open)}
        className="text-xs px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
      >
        Actions
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-48 bg-zinc-900 border border-zinc-700 rounded-xl shadow-xl z-50 py-1 text-sm">
          {isBanned ? (
            <button
              onClick={() => banUser(false)}
              disabled={loading}
              className="w-full text-left px-3 py-2 hover:bg-zinc-800 text-emerald-400"
            >
              Unban user
            </button>
          ) : (
            <button
              onClick={() => banUser(true)}
              disabled={loading}
              className="w-full text-left px-3 py-2 hover:bg-zinc-800 text-red-400"
            >
              Ban user
            </button>
          )}

          <div className="border-t border-zinc-800 my-1" />

          {['user', 'support', 'admin'].map((r) => (
            <button
              key={r}
              onClick={() => changeRole(r)}
              disabled={loading || currentRole === r}
              className="w-full text-left px-3 py-2 hover:bg-zinc-800 capitalize disabled:opacity-40"
            >
              Make {r}
            </button>
          ))}

          {msg && (
            <div className="px-3 py-2 text-xs text-zinc-400 border-t border-zinc-800">
              {msg}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
