'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import {
  crashResult,
  diceResult,
  generateServerSeed,
  generateClientSeed,
  sha256,
} from '@/lib/provably-fair';

export type GameActionResult =
  | { success: true; data: any }
  | { success: false; error: string };

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');
  return { supabase, user };
}

/** Securely place a Crash bet and get the result */
export async function placeCrashBet(
  betAmount: number
): Promise<GameActionResult> {
  try {
    if (betAmount <= 0) return { success: false, error: 'Invalid bet amount' };

    const { supabase, user } = await getAuthenticatedUser();

    // Get current active seeds (simplified for demo – production would manage seed rotation properly)
    const clientSeed = generateClientSeed();
    const serverSeed = generateServerSeed();
    const serverSeedHash = sha256(serverSeed);
    const nonce = Date.now() % 1000000;

    const crashPoint = crashResult(serverSeed, clientSeed, nonce, 0.01);

    // Deduct bet using secure function
    const { error: deductError } = await supabase.rpc('adjust_balance', {
      p_user_id: user.id,
      p_amount: -betAmount,
      p_type: 'bet',
      p_description: `Crash bet`,
      p_reference_type: 'crash',
    });

    if (deductError) {
      return { success: false, error: deductError.message || 'Insufficient balance' };
    }

    // Record the round
    const { data: round, error: roundError } = await supabase
      .from('game_rounds')
      .insert({
        user_id: user.id,
        game_id: 'crash',
        bet_amount: betAmount,
        payout_amount: 0, // updated on cashout
        multiplier: crashPoint,
        result: {
          crashPoint,
          clientSeed,
          serverSeedHash,
          nonce,
          // serverSeed is NOT returned to client until revealed
        },
        client_seed: clientSeed,
        nonce,
        status: 'completed',
        is_win: null,
      })
      .select()
      .single();

    if (roundError) {
      // refund on failure
      await supabase.rpc('adjust_balance', {
        p_user_id: user.id,
        p_amount: betAmount,
        p_type: 'refund',
        p_description: 'Crash bet refund – recording failed',
      });
      return { success: false, error: 'Failed to record round' };
    }

    revalidatePath('/wallet');
    revalidatePath('/dashboard');

    return {
      success: true,
      data: {
        roundId: round.id,
        crashPoint,
        clientSeed,
        serverSeedHash,
        nonce,
        betAmount,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Server error' };
  }
}

/** Cash out a Crash round */
export async function cashOutCrash(
  roundId: string,
  cashoutMultiplier: number
): Promise<GameActionResult> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    const { data: round, error } = await supabase
      .from('game_rounds')
      .select('*')
      .eq('id', roundId)
      .eq('user_id', user.id)
      .single();

    if (error || !round) return { success: false, error: 'Round not found' };
    if (round.payout_amount > 0) return { success: false, error: 'Already cashed out' };

    const crashPoint = round.multiplier as number;
    if (cashoutMultiplier > crashPoint) {
      return { success: false, error: 'Cashout after crash' };
    }

    const payout = Number(round.bet_amount) * cashoutMultiplier;

    const { error: payoutError } = await supabase.rpc('adjust_balance', {
      p_user_id: user.id,
      p_amount: payout,
      p_type: 'win',
      p_description: `Crash cashout @ ${cashoutMultiplier.toFixed(2)}x`,
      p_reference_id: roundId,
      p_reference_type: 'crash',
    });

    if (payoutError) return { success: false, error: payoutError.message };

    await supabase
      .from('game_rounds')
      .update({
        payout_amount: payout,
        is_win: true,
        result: { ...round.result, cashoutMultiplier },
      })
      .eq('id', roundId);

    revalidatePath('/wallet');
    return { success: true, data: { payout, multiplier: cashoutMultiplier } };
  } catch (err: any) {
    return { success: false, error: err.message || 'Server error' };
  }
}

/** Secure Dice roll */
export async function placeDiceBet(
  betAmount: number,
  target: number,
  condition: 'over' | 'under'
): Promise<GameActionResult> {
  try {
    if (betAmount <= 0) return { success: false, error: 'Invalid bet' };
    if (target < 2 || target > 98) return { success: false, error: 'Invalid target' };

    const { supabase, user } = await getAuthenticatedUser();

    const clientSeed = generateClientSeed();
    const serverSeed = generateServerSeed();
    const nonce = Date.now() % 1000000;

    const roll = diceResult(serverSeed, clientSeed, nonce);
    const won = condition === 'under' ? roll < target : roll > target;

    const winChance = condition === 'under' ? target : 100 - target;
    const multiplier = 99 / winChance;
    const payout = won ? betAmount * multiplier : 0;

    // Deduct bet
    const { error: deductError } = await supabase.rpc('adjust_balance', {
      p_user_id: user.id,
      p_amount: -betAmount,
      p_type: 'bet',
      p_description: `Dice ${condition} ${target}`,
    });
    if (deductError) return { success: false, error: deductError.message };

    if (won) {
      await supabase.rpc('adjust_balance', {
        p_user_id: user.id,
        p_amount: payout,
        p_type: 'win',
        p_description: `Dice win ${roll.toFixed(2)}`,
      });
    }

    await supabase.from('game_rounds').insert({
      user_id: user.id,
      game_id: 'dice',
      bet_amount: betAmount,
      payout_amount: payout,
      multiplier: won ? multiplier : 0,
      result: { roll, target, condition, won, clientSeed, nonce },
      client_seed: clientSeed,
      nonce,
      status: 'completed',
      is_win: won,
    });

    revalidatePath('/wallet');

    return {
      success: true,
      data: { roll, won, payout, multiplier: won ? multiplier : 0 },
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Server error' };
  }
}
