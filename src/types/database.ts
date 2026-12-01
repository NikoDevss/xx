export type UserRole = 'user' | 'support' | 'admin' | 'superadmin';

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'bet'
  | 'win'
  | 'refund'
  | 'admin_adjust'
  | 'bonus'
  | 'transfer_in'
  | 'transfer_out';

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_banned: boolean;
  ban_reason: string | null;
  created_at: string;
  updated_at: string;
  last_seen_at: string | null;
}

export interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  locked_balance: number;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  balance_before: number;
  balance_after: number;
  reference_id: string | null;
  reference_type: string | null;
  description: string | null;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
}

export interface GameConfig {
  id: string;
  name: string;
  is_enabled: boolean;
  house_edge: number;
  min_bet: number;
  max_bet: number;
  max_win: number | null;
  rtp: number | null;
  config: Record<string, unknown>;
  updated_at: string;
  updated_by: string | null;
}

export interface ServerSeed {
  id: string;
  user_id: string;
  seed: string; // only available after reveal
  seed_hash: string;
  is_active: boolean;
  revealed_at: string | null;
  created_at: string;
  nonce_start: number;
}

export interface GameRound {
  id: string;
  user_id: string;
  game_id: string;
  bet_amount: number;
  payout_amount: number;
  multiplier: number | null;
  result: Record<string, unknown>;
  server_seed_id: string | null;
  client_seed: string;
  nonce: number;
  status: 'pending' | 'completed' | 'cancelled' | 'error';
  is_win: boolean | null;
  created_at: string;
}

export interface AdminAction {
  id: string;
  admin_id: string;
  action_type: string;
  target_user_id: string | null;
  target_resource: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
