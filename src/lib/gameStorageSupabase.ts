// src/lib/gameStorageSupabase.ts
import { supabase } from "./supabase";

export interface Game {
  id: string;
  name: string;
  duration_days: number;
  deposit_amount: number;
  creator_id: string; // Changed from creator_fid to creator_id (Supabase user ID)
  status: 'pending' | 'active' | 'completed';
  created_at: string;
  starts_at: string | null;
  ends_at: string | null;
  total_pot: number;
  current_yield: number;
  winner_id: string | null; // Changed from winner_fid to winner_id
  invite_code: string;
  escrow_id?: string;
  players?: GamePlayer[];
}

export interface GamePlayer {
  id: string;
  game_id: string;
  player_id: string; // Changed from player_fid to player_id (Supabase user ID)
  deposit_amount: number;
  has_deposited: boolean;
  payment_id: string | null; // Changed from wallet_address to payment_id
  joined_at: string;
}

// Generate a unique invite code
function generateInviteCode(): string {
  // Generate a 6-character alphanumeric code
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removed confusing chars like 0, O, I, 1
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Create a new game
export async function createGame(
  name: string,
  duration: number,
  depositAmount: string,
  creatorId: string
): Promise<Game | null> {
  console.log('Creating game with params:', { name, duration, depositAmount, creatorId });
  
  try {
    // First, verify we have a valid session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) {
      console.error('No active session:', sessionError);
      throw new Error('No active session. Please sign in again.');
    }
    
    // Get the current authenticated user for validation
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('Failed to get user:', userError);
      throw new Error('Failed to get authenticated user');
    }
    
    console.log('Session verified, user ID:', session.user.id);
    console.log('Auth user ID:', user.id);
    console.log('Payload creator_id:', creatorId);
    
    // Ensure creator_id matches the authenticated user (use DB default if mismatch)
    const finalCreatorId = creatorId === user.id ? creatorId : user.id;
    if (creatorId !== user.id) {
      console.warn('⚠️ creator_id mismatch! Using authenticated user ID instead.');
    }

    // Generate a unique invite code
    // Note: We skip checking for uniqueness here because RLS policies
    // might prevent us from seeing games created by other users.
    // The database UNIQUE constraint on invite_code will catch duplicates.
    let inviteCode = generateInviteCode();
    console.log('Generated invite code:', inviteCode);

    // Create the game
    // Note: creator_id is now set by the database default (auth.uid())
    // We don't need to pass it explicitly, but we'll keep it for explicit validation
    console.log('Attempting to insert game...');
    const { data: game, error: gameError } = await supabase
      .from('games')
      .insert({
        name,
        duration_days: duration,
        deposit_amount: parseFloat(depositAmount),
        creator_id: finalCreatorId, // Use validated creator_id (DB has default as backup)
        invite_code: inviteCode,
        status: 'pending',
        total_pot: 0,
        current_yield: 0
      })
      .select()
      .maybeSingle()

    if (gameError) {
      console.error('❌ Error creating game in database:', gameError);
      console.error('Error code:', gameError.code);
      console.error('Error message:', gameError.message);
      console.error('Error details:', gameError.details);
      console.error('Error hint:', gameError.hint);
      throw gameError;
    }

    if (!game) {
      console.error('❌ Game was not returned after creation');
      console.error('This usually means RLS blocked the SELECT after INSERT');
      console.error('Auth user ID:', session.user.id);
      console.error('Payload creator_id:', creatorId);
      throw new Error('Game was not returned after creation. Check RLS policies and ensure creator_id matches auth.uid()');
    }

    console.log('✅ Game created successfully:', game.id);

    // Add creator as first player
    console.log('Adding creator as first player...');
    const { error: playerError } = await supabase
      .from('game_players')
      .insert({
        game_id: game.id,
        player_id: creatorId,
        deposit_amount: parseFloat(depositAmount),
        has_deposited: false
      })

    if (playerError) {
      console.error('❌ Error adding creator as player:', playerError);
      console.error('Player error code:', playerError.code);
      console.error('Player error message:', playerError.message);
      // Try to clean up the game if player creation fails
      await supabase.from('games').delete().eq('id', game.id);
      throw playerError;
    }

    console.log('✅ Creator added as player successfully');
    
    return game
  } catch (error: any) {
    console.error('❌ Error creating game (catch block):', error);
    console.error('Error type:', typeof error);
    console.error('Error details:', {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
      name: error?.name,
      stack: error?.stack
    });
    return null
  }
}

// Join a game
export async function joinGame(inviteCode: string, playerId: string): Promise<Game | null> {
  try {
    // Find game by invite code
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('*')
      .eq('invite_code', inviteCode)
      .eq('status', 'pending')
      .single()

    if (gameError || !game) return null

    // Check if already joined
    const { data: existingPlayer } = await supabase
      .from('game_players')
      .select('id')
      .eq('game_id', game.id)
      .eq('player_id', playerId)
      .single()

    if (existingPlayer) return null

    // Add player
    const { error: joinError } = await supabase
      .from('game_players')
      .insert({
        game_id: game.id,
        player_id: playerId,
        deposit_amount: game.deposit_amount
      })

    if (joinError) throw joinError

    return game
  } catch (error) {
    console.error('Error joining game:', error)
    return null
  }
}

// Get games for a user
export async function getUserGames(userId: string): Promise<Game[]> {
  try {
    const { data, error } = await supabase
      .from('games')
      .select(`
        *,
        game_players!inner(*)
      `)
      .eq('game_players.player_id', userId)
      .order('created_at', { ascending: false })

    if (error) throw error
    
    return data || []
  } catch (error) {
    console.error('Error fetching games:', error)
    return []
  }
}

// Deposit funds (via Whop payment)
export async function depositFunds(
  gameId: string, 
  playerId: string, 
  paymentId: string,
  whopPaymentId: string
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('game_players')
      .update({ 
        has_deposited: true,
        payment_id: paymentId
      })
      .eq('game_id', gameId)
      .eq('player_id', playerId)

    if (error) throw error

    // Check if all players deposited to start game
    const { data: players } = await supabase
      .from('game_players')
      .select('has_deposited')
      .eq('game_id', gameId)

    const allDeposited = players?.every(p => p.has_deposited)

    if (allDeposited) {
      // Start the game
      const { data: game } = await supabase
        .from('games')
        .select('duration_days')
        .eq('id', gameId)
        .single()

        if (!game) throw new Error('Game not found')

      const now = new Date()
      const endsAt = new Date(now.getTime() + (game.duration_days * 24 * 60 * 60 * 1000))

      await supabase
        .from('games')
        .update({
          status: 'active',
          starts_at: now.toISOString(),
          ends_at: endsAt.toISOString()
        })
        .eq('id', gameId)
    }

    return true
  } catch (error) {
    console.error('Error depositing funds:', error)
    return false
  }
}
