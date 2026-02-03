-- Complete Database Setup Script for Friends n Funds
-- Run this in your Supabase SQL editor to set up the database from scratch

-- ============================================
-- 1. Create games table (if it doesn't exist)
-- ============================================
CREATE TABLE IF NOT EXISTS games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  deposit_amount NUMERIC NOT NULL,
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  starts_at TIMESTAMP WITH TIME ZONE,
  ends_at TIMESTAMP WITH TIME ZONE,
  total_pot NUMERIC DEFAULT 0,
  current_yield NUMERIC DEFAULT 0,
  winner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  invite_code TEXT UNIQUE NOT NULL,
  escrow_id TEXT
);

-- ============================================
-- 2. Create game_players table (if it doesn't exist)
-- ============================================
CREATE TABLE IF NOT EXISTS game_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deposit_amount NUMERIC NOT NULL,
  has_deposited BOOLEAN DEFAULT FALSE,
  payment_id TEXT,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(game_id, player_id)
);

-- ============================================
-- 3. Create indexes for performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_games_creator_id ON games(creator_id);
CREATE INDEX IF NOT EXISTS idx_games_winner_id ON games(winner_id);
CREATE INDEX IF NOT EXISTS idx_games_invite_code ON games(invite_code);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_game_players_game_id ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_game_players_player_id ON game_players(player_id);

-- ============================================
-- 4. Set up Row Level Security (RLS)
-- ============================================

-- Enable RLS on games table
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Enable RLS on game_players table
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their games" ON games;
DROP POLICY IF EXISTS "Users can view games they created" ON games;
DROP POLICY IF EXISTS "Users can view games they joined" ON games;
DROP POLICY IF EXISTS "Users can create games" ON games;
DROP POLICY IF EXISTS "Users can update their games" ON games;
DROP POLICY IF EXISTS "Users can view their game players" ON game_players;
DROP POLICY IF EXISTS "Users can view their own player records" ON game_players;
DROP POLICY IF EXISTS "Game creators can view players" ON game_players;
DROP POLICY IF EXISTS "Users can join games" ON game_players;
DROP POLICY IF EXISTS "Users can update their player record" ON game_players;

-- Policy: Users can view games they created
-- Note: We check participation separately to avoid recursion
CREATE POLICY "Users can view games they created" ON games
  FOR SELECT
  USING (auth.uid() = creator_id);

-- Policy: Users can view games they're participating in
-- This is separate to avoid circular dependency with game_players policy
CREATE POLICY "Users can view games they joined" ON games
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM game_players 
      WHERE game_players.game_id = games.id 
      AND game_players.player_id = auth.uid()
    )
  );

-- Policy: Users can create games
CREATE POLICY "Users can create games" ON games
  FOR INSERT
  WITH CHECK (auth.uid() = creator_id);

-- Policy: Users can update games they created
CREATE POLICY "Users can update their games" ON games
  FOR UPDATE
  USING (auth.uid() = creator_id);

-- Policy: Users can view their own player records
CREATE POLICY "Users can view their own player records" ON game_players
  FOR SELECT
  USING (player_id = auth.uid());

-- Policy: Users can view players in games they created
-- This avoids recursion by only checking the games table directly
CREATE POLICY "Game creators can view players" ON game_players
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM games 
      WHERE games.id = game_players.game_id 
      AND games.creator_id = auth.uid()
    )
  );

-- Policy: Users can join games
CREATE POLICY "Users can join games" ON game_players
  FOR INSERT
  WITH CHECK (auth.uid() = player_id);

-- Policy: Users can update their own player record
CREATE POLICY "Users can update their player record" ON game_players
  FOR UPDATE
  USING (auth.uid() = player_id);
