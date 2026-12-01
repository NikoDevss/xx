import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-black">
              T
            </div>
            <span className="font-semibold text-lg tracking-tight">TokenCasino</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
              PLAY MONEY
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm text-zinc-400 hover:text-white transition"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="text-sm px-4 py-2 rounded-lg bg-emerald-500 text-black font-medium hover:bg-emerald-400 transition"
            >
              Get Free Tokens
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-sm text-zinc-400 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Demo environment • Tokens only • No real money
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight mb-6">
            A complete casino
            <br />
            <span className="text-emerald-400">built for play money</span>
          </h1>
          <p className="text-xl text-zinc-400 max-w-2xl mx-auto mb-10">
            Full admin panel, provably fair games, token deposits & withdrawals,
            Crash, Dice, Mines, Plinko and more — all running on Supabase.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/register"
              className="px-8 py-3.5 rounded-xl bg-emerald-500 text-black font-semibold text-lg hover:bg-emerald-400 transition"
            >
              Start with 10,000 free tokens
            </Link>
            <Link
              href="/login"
              className="px-8 py-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-medium hover:bg-zinc-800 transition"
            >
              Already have an account
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-semibold mb-8 text-center">Popular Games</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: 'Crash', desc: 'Cash out before it crashes', color: 'from-emerald-600 to-emerald-900' },
              { name: 'Dice', desc: 'Over / Under with custom odds', color: 'from-blue-600 to-blue-900' },
              { name: 'Mines', desc: 'Avoid the mines, cash out anytime', color: 'from-rose-600 to-rose-900' },
              { name: 'Plinko', desc: 'Drop the ball, hit big multipliers', color: 'from-violet-600 to-violet-900' },
            ].map((game) => (
              <div
                key={game.name}
                className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${game.color} p-6 aspect-[4/3] flex flex-col justify-end`}
              >
                <div className="absolute inset-0 bg-black/20" />
                <div className="relative">
                  <h3 className="text-xl font-bold">{game.name}</h3>
                  <p className="text-sm text-white/80">{game.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-zinc-800 bg-zinc-900/50">
          <div className="max-w-7xl mx-auto px-4 py-16 grid md:grid-cols-3 gap-8">
            <div>
              <h3 className="font-semibold text-lg mb-2">Provably Fair</h3>
              <p className="text-zinc-400 text-sm">
                Every result can be verified with server seed, client seed and nonce using HMAC-SHA256.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-lg mb-2">Full Admin Panel</h3>
              <p className="text-zinc-400 text-sm">
                User management, balance adjustments, game config, transaction logs, promo codes and audit trail.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-lg mb-2">Token Economy</h3>
              <p className="text-zinc-400 text-sm">
                Simulated deposits & withdrawals, free token grants, bonuses — zero real money ever moves.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-800 py-8 text-center text-sm text-zinc-500">
        TokenCasino Demo • For demonstration & educational purposes only • No real money gambling
      </footer>
    </div>
  );
}
