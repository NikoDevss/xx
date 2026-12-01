import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatTokens } from '@/lib/utils';
import { LogoutButton } from '@/components/LogoutButton';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  const { data: wallet } = await supabase
    .from('wallets')
    .select('*')
    .eq('user_id', user.id)
    .single();

  const balance = wallet?.balance ?? 0;
  const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin';

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Top bar */}
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-black text-sm">
                T
              </div>
              <span className="font-semibold hidden sm:inline">TokenCasino</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/dashboard"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Lobby
              </Link>
              <Link
                href="/games/crash"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Crash
              </Link>
              <Link
                href="/games/dice"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Dice
              </Link>
              <Link
                href="/games/mines"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Mines
              </Link>
              <Link
                href="/games/plinko"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Plinko
              </Link>
              <Link
                href="/games/limbo"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Limbo
              </Link>
              <Link
                href="/wallet"
                className="px-3 py-1.5 text-sm rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                Wallet
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="px-3 py-1.5 text-sm rounded-lg text-amber-400 hover:text-amber-300 hover:bg-zinc-800 transition"
                >
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/wallet"
              className="flex items-center gap-2 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 hover:border-emerald-500/50 transition"
            >
              <span className="text-xs text-zinc-500">Tokens</span>
              <span className="font-mono font-semibold text-emerald-400">
                {formatTokens(balance)}
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <span className="text-sm text-zinc-400 hidden sm:inline">
                {profile?.username || 'Player'}
              </span>
              <LogoutButton />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
