# TokenCasino — Play-Money Casino Demo

Fully working play-money casino (tokens only). Deployable to Cloudflare Pages.

## What is included

### Working features
- **Auth** — Register / Login (Supabase Auth)
- **10,000 free tokens** on signup
- **Wallet** — Simulate deposit & withdrawal of tokens
- **Games**
  - Crash (animated multiplier + cash-out)
  - Dice (Over/Under with adjustable chance)
  - Mines (5×5 grid, cash-out)
  - Plinko (8 / 12 / 16 rows)
- **Admin panel** — User list, total tokens, balance adjustment
- **Provably Fair** — HMAC-SHA256 (browser + server helpers)
- Full Supabase schema with RLS + secure `adjust_balance` function

### Important
This is **play-money only**. No real money, no real crypto, no payment processors.

---

## Setup (local)

1. Create a free project at https://supabase.com
2. Open **SQL Editor** → paste and run the entire `supabase/schema.sql`
3. Copy your Project URL + anon key
4. cp .env.local.example .env.local
   (edit with your keys)
5. npm install
6. npm run dev
7. Open http://localhost:3000 → Register → play

### Make yourself admin
After registering, run in Supabase SQL Editor:

```sql
update public.profiles set role = 'superadmin' where username = 'yourusername';
```

---

## Deploy to Cloudflare Pages

```bash
npm install
npm run deploy
```

Or connect the GitHub repo to Cloudflare Pages:

- Build command: `npx @cloudflare/next-on-pages`
- Output directory: `.vercel/output/static`
- Environment variables: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Project structure

```
casino-demo/
├── supabase/schema.sql          # Complete database + RLS + functions
├── src/
│   ├── app/
│   │   ├── (auth)/login + register
│   │   ├── (dashboard)/         # Lobby, Wallet, Games
│   │   ├── admin/               # Admin panel
│   │   └── page.tsx             # Landing
│   ├── components/
│   ├── lib/
│   │   ├── provably-fair.ts
│   │   ├── provably-fair-browser.ts
│   │   └── supabase/
│   └── types/
├── wrangler.toml
└── package.json
```

This is a solid working demo you can show investors.
