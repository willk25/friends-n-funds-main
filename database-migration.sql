-- Database Migration Script
-- Run this in your Supabase SQL editor to update the schema

-- ============================================
-- 1. Update games table
-- ============================================

-- Rename creator_fid to creator_id (if column exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'games' AND column_name = 'creator_fid') THEN
    ALTER TABLE games RENAME COLUMN creator_fid TO creator_id;
  END IF;
END $$;

-- Rename winner_fid to winner_id (if column exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'games' AND column_name = 'winner_fid') THEN
    ALTER TABLE games RENAME COLUMN winner_fid TO winner_id;
  END IF;
END $$;

-- Add escrow_id column if it doesn't exist
ALTER TABLE games 
  ADD COLUMN IF NOT EXISTS escrow_id TEXT;

-- Update column types to UUID if they're not already
-- Note: This assumes existing data can be converted or is already UUID format
DO $$ 
BEGIN
  -- Only alter if column exists and is not already UUID
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'games' 
             AND column_name = 'creator_id' 
             AND data_type != 'uuid') THEN
    -- You may need to handle data conversion here
    -- For new installations, this should work directly
    ALTER TABLE games ALTER COLUMN creator_id TYPE UUID USING creator_id::UUID;
  END IF;
  
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'games' 
             AND column_name = 'winner_id' 
             AND data_type != 'uuid' 
             AND winner_id IS NOT NULL) THEN
    ALTER TABLE games ALTER COLUMN winner_id TYPE UUID USING winner_id::UUID;
  END IF;
END $$;

-- ============================================
-- 2. Update game_players table
-- ============================================

-- Rename player_fid to player_id (if column exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'game_players' AND column_name = 'player_fid') THEN
    ALTER TABLE game_players RENAME COLUMN player_fid TO player_id;
  END IF;
END $$;

-- Rename wallet_address to payment_id (if column exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'game_players' AND column_name = 'wallet_address') THEN
    ALTER TABLE game_players RENAME COLUMN wallet_address TO payment_id;
  END IF;
END $$;

-- Update player_id type to UUID if needed
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'game_players' 
             AND column_name = 'player_id' 
             AND data_type != 'uuid') THEN
    ALTER TABLE game_players ALTER COLUMN player_id TYPE UUID USING player_id::UUID;
  END IF;
END $$;

-- ============================================
-- 3. Add foreign key constraints (optional but recommended)
-- ============================================

-- Add foreign key from games.creator_id to auth.users
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'games_creator_id_fkey'
  ) THEN
    ALTER TABLE games 
      ADD CONSTRAINT games_creator_id_fkey 
      FOREIGN KEY (creator_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key from games.winner_id to auth.users
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'games_winner_id_fkey'
  ) THEN
    ALTER TABLE games 
      ADD CONSTRAINT games_winner_id_fkey 
      FOREIGN KEY (winner_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add foreign key from game_players.player_id to auth.users
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'game_players_player_id_fkey'
  ) THEN
    ALTER TABLE game_players 
      ADD CONSTRAINT game_players_player_id_fkey 
      FOREIGN KEY (player_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ============================================
-- 4. Create indexes for performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_games_creator_id ON games(creator_id);
CREATE INDEX IF NOT EXISTS idx_games_winner_id ON games(winner_id);
CREATE INDEX IF NOT EXISTS idx_games_invite_code ON games(invite_code);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_game_players_game_id ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_game_players_player_id ON game_players(player_id);

-- ============================================
-- 5. Set up Row Level Security (RLS) policies
-- ============================================

-- Enable RLS on games table
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Enable RLS on game_players table
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist, then recreate them
DROP POLICY IF EXISTS "Users can view their games" ON games;
DROP POLICY IF EXISTS "Users can create games" ON games;
DROP POLICY IF EXISTS "Users can update their games" ON games;
DROP POLICY IF EXISTS "Users can view their game players" ON game_players;
DROP POLICY IF EXISTS "Users can join games" ON game_players;
DROP POLICY IF EXISTS "Users can update their player record" ON game_players;

-- Policy: Users can view games they created or are participating in
CREATE POLICY "Users can view their games" ON games
  FOR SELECT
  USING (
    auth.uid() = creator_id 
    OR EXISTS (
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

-- Policy: Users can view game_players for games they're in
CREATE POLICY "Users can view their game players" ON game_players
  FOR SELECT
  USING (
    player_id = auth.uid()
    OR EXISTS (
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
