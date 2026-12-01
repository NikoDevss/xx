import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

const GAMES = [
  {
    id: 'crash',
    name: 'Crash',
    description: 'Watch the multiplier rise. Cash out before it crashes.',
    href: '/games/crash',
    gradient: 'from-emerald-600/80 to-emerald-950',
  },
  {
    id: 'dice',
    name: 'Dice',
    description: 'Set your target and roll over or under.',
    href: '/games/dice',
    gradient: 'from-blue-600/80 to-blue-950',
  },
  {
    id: 'mines',
    name: 'Mines',
    description: 'Reveal tiles, avoid mines, cash out anytime.',
    href: '/games/mines',
    gradient: 'from-rose-600/80 to-rose-950',
  },
  {
    id: 'plinko',
    name: 'Plinko',
    description: 'Drop the ball and hit high multipliers.',
    href: '/games/plinko',
    gradient: 'from-violet-600/80 to-violet-950',
  },
  {
    id: 'limbo',
    name: 'Limbo',
    description: 'Pick a target multiplier and hope it lands higher.',
    href: '/games/limbo',
    gradient: 'from-amber-600/80 to-amber-950',
  },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('username, display_name')
    .eq('id', user!.id)
    .single();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold">
          Welcome back, {profile?.display_name || profile?.username || 'Player'}
        </h1>
        <p className="text-zinc-400 mt-1">
          Play with tokens. Everything is simulated — no real money.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {GAMES.map((game) => (
          <Link
            key={game.id}
            href={game.href}
            className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${game.gradient} p-6 min-h-[160px] flex flex-col justify-end border border-white/5 hover:border-white/20 transition-all hover:scale-[1.02]`}
          >
            <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition" />
            <div className="relative">
              <h2 className="text-xl font-bold mb-1">{game.name}</h2>
              <p className="text-sm text-white/80 leading-snug">{game.description}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-10 p-5 rounded-2xl bg-zinc-900 border border-zinc-800">
        <h3 className="font-semibold mb-2">How it works</h3>
        <ul className="text-sm text-zinc-400 space-y-1.5">
          <li>• You start with 10,000 free tokens.</li>
          <li>• All bets and wins are settled in tokens only.</li>
          <li>• Use the Wallet page to simulate deposits or request withdrawals (tokens).</li>
          <li>• Every game result uses a provably fair algorithm.</li>
          <li>• Admin tools are available for users with admin role.</li>
        </ul>
      </div>
    </div>
  );
}
