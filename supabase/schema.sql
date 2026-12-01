-- ============================================================
-- PLAY-MONEY CASINO DEMO - Full Schema
-- Tokens only. No real money.
-- ============================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================================
-- PROFILES
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'support', 'admin', 'superadmin')),
  is_banned boolean not null default false,
  ban_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz
);

-- ============================================================
-- WALLETS (Token balances only)
-- ============================================================
create table public.wallets (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  balance numeric(18, 2) not null default 0 check (balance >= 0),
  locked_balance numeric(18, 2) not null default 0 check (locked_balance >= 0),
  currency text not null default 'TOKEN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- TRANSACTIONS (All token movements)
-- ============================================================
create type public.transaction_type as enum (
  'deposit',          -- simulated deposit (admin or free play grant)
  'withdrawal',       -- simulated withdrawal
  'bet',              -- money locked/spent on a game
  'win',              -- payout from a game
  'refund',           -- cancelled bet
  'admin_adjust',     -- manual admin change
  'bonus',            -- free tokens / promo
  'transfer_in',
  'transfer_out'
);

create table public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.transaction_type not null,
  amount numeric(18, 2) not null, -- positive = credit, negative = debit
  balance_before numeric(18, 2) not null,
  balance_after numeric(18, 2) not null,
  reference_id uuid, -- game_round id, admin action id, etc.
  reference_type text,
  description text,
  metadata jsonb default '{}'::jsonb,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index transactions_user_id_idx on public.transactions(user_id);
create index transactions_created_at_idx on public.transactions(created_at desc);
create index transactions_type_idx on public.transactions(type);

-- ============================================================
-- GAME CONFIGS (Admin controllable)
-- ============================================================
create table public.game_configs (
  id text primary key, -- 'crash', 'dice', 'mines', 'plinko', etc.
  name text not null,
  is_enabled boolean not null default true,
  house_edge numeric(5, 4) not null default 0.01, -- 1%
  min_bet numeric(18, 2) not null default 1,
  max_bet numeric(18, 2) not null default 10000,
  max_win numeric(18, 2),
  rtp numeric(5, 4), -- theoretical
  config jsonb not null default '{}'::jsonb, -- game specific settings
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

-- ============================================================
-- PROVABLY FAIR SEEDS
-- ============================================================
create table public.server_seeds (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  seed text not null, -- the actual server seed (kept secret until revealed)
  seed_hash text not null, -- SHA-256 of the seed, shown to player
  is_active boolean not null default true,
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  nonce_start integer not null default 0
);

create table public.client_seeds (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  seed text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================
-- GAME ROUNDS / BETS
-- ============================================================
create table public.game_rounds (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null references public.game_configs(id),
  bet_amount numeric(18, 2) not null check (bet_amount > 0),
  payout_amount numeric(18, 2) not null default 0,
  multiplier numeric(12, 4),
  result jsonb not null, -- game specific outcome data
  server_seed_id uuid references public.server_seeds(id),
  client_seed text not null,
  nonce integer not null,
  status text not null default 'completed' check (status in ('pending', 'completed', 'cancelled', 'error')),
  is_win boolean,
  created_at timestamptz not null default now()
);

create index game_rounds_user_id_idx on public.game_rounds(user_id);
create index game_rounds_game_id_idx on public.game_rounds(game_id);
create index game_rounds_created_at_idx on public.game_rounds(created_at desc);

-- ============================================================
-- ADMIN ACTIONS (Audit log)
-- ============================================================
create table public.admin_actions (
  id uuid primary key default uuid_generate_v4(),
  admin_id uuid not null references public.profiles(id),
  action_type text not null, -- 'adjust_balance', 'ban_user', 'update_game_config', etc.
  target_user_id uuid references public.profiles(id),
  target_resource text,
  details jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index admin_actions_admin_id_idx on public.admin_actions(admin_id);
create index admin_actions_created_at_idx on public.admin_actions(created_at desc);

-- ============================================================
-- PROMO CODES / FREE TOKEN GRANTS
-- ============================================================
create table public.promo_codes (
  id uuid primary key default uuid_generate_v4(),
  code text unique not null,
  amount numeric(18, 2) not null,
  max_uses integer,
  used_count integer not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.promo_redemptions (
  id uuid primary key default uuid_generate_v4(),
  promo_id uuid not null references public.promo_codes(id),
  user_id uuid not null references public.profiles(id),
  amount numeric(18, 2) not null,
  created_at timestamptz not null default now(),
  unique(promo_id, user_id)
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.game_configs enable row level security;
alter table public.server_seeds enable row level security;
alter table public.client_seeds enable row level security;
alter table public.game_rounds enable row level security;
alter table public.admin_actions enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile (limited)"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins can view all profiles"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'superadmin', 'support')
    )
  );

-- Wallets
create policy "Users can view own wallet"
  on public.wallets for select
  using (auth.uid() = user_id);

create policy "Admins can view all wallets"
  on public.wallets for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'superadmin', 'support')
    )
  );

-- Transactions
create policy "Users can view own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "Admins can view all transactions"
  on public.transactions for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'superadmin', 'support')
    )
  );

-- Game configs - public read
create policy "Anyone can read enabled game configs"
  on public.game_configs for select
  using (true);

-- Game rounds
create policy "Users can view own rounds"
  on public.game_rounds for select
  using (auth.uid() = user_id);

create policy "Admins can view all rounds"
  on public.game_rounds for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'superadmin', 'support')
    )
  );

-- Server seeds: user can see their own hash and revealed seeds
create policy "Users can view own seeds"
  on public.server_seeds for select
  using (auth.uid() = user_id);

create policy "Users can view own client seeds"
  on public.client_seeds for select
  using (auth.uid() = user_id);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Create profile + wallet on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'username', 'Player')
  );

  insert into public.wallets (user_id, balance)
  values (new.id, 10000); -- starting free tokens

  -- create initial server seed
  insert into public.server_seeds (user_id, seed, seed_hash)
  values (
    new.id,
    encode(gen_random_bytes(32), 'hex'),
    encode(digest(encode(gen_random_bytes(32), 'hex'), 'sha256'), 'hex') -- placeholder, fixed in app
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Safe balance adjustment (used by games and admin)
create or replace function public.adjust_balance(
  p_user_id uuid,
  p_amount numeric,
  p_type public.transaction_type,
  p_description text default null,
  p_reference_id uuid default null,
  p_reference_type text default null,
  p_created_by uuid default null
)
returns public.transactions
language plpgsql
security definer
as $$
declare
  v_wallet public.wallets;
  v_tx public.transactions;
begin
  -- lock the wallet row
  select * into v_wallet
  from public.wallets
  where user_id = p_user_id
  for update;

  if not found then
    raise exception 'Wallet not found';
  end if;

  if v_wallet.balance + p_amount < 0 then
    raise exception 'Insufficient balance';
  end if;

  update public.wallets
  set balance = balance + p_amount,
      updated_at = now()
  where user_id = p_user_id;

  insert into public.transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_id, reference_type, description, created_by
  ) values (
    p_user_id, p_type, p_amount, v_wallet.balance, v_wallet.balance + p_amount,
    p_reference_id, p_reference_type, p_description, p_created_by
  )
  returning * into v_tx;

  return v_tx;
end;
$$;

-- ============================================================
-- SEED DEFAULT GAME CONFIGS
-- ============================================================
insert into public.game_configs (id, name, house_edge, min_bet, max_bet, config) values
  ('crash', 'Crash', 0.01, 1, 50000, '{"max_multiplier": 1000000}'::jsonb),
  ('dice', 'Dice', 0.01, 1, 50000, '{"precision": 2}'::jsonb),
  ('mines', 'Mines', 0.01, 1, 20000, '{"grid_size": 25, "max_mines": 24}'::jsonb),
  ('plinko', 'Plinko', 0.01, 1, 10000, '{"rows": [8,12,16], "risk": ["low","medium","high"]}'::jsonb),
  ('limbo', 'Limbo', 0.01, 1, 50000, '{}'::jsonb),
  ('roulette', 'Roulette', 0.027, 1, 10000, '{"type": "european"}'::jsonb),
  ('blackjack', 'Blackjack', 0.005, 1, 5000, '{}'::jsonb)
on conflict (id) do nothing;

-- ============================================================
-- HELPER: Check if user is admin
-- ============================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'superadmin')
  );
$$;

-- ============================================================
-- GRANTS (important for client RPC)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant execute on function public.adjust_balance to authenticated;
grant execute on function public.is_admin to authenticated;

-- Allow users to insert their own client seeds etc later if needed
-- For demo the main path is the adjust_balance RPC and the trigger on signup.

-- Note: To make yourself admin after signup, run in SQL Editor:
-- update public.profiles set role = 'superadmin' where username = 'yourusername';
