-- Complete Database Setup Script for Friends n Funds (RLS Recursion Fixed)
-- Run this in your Supabase SQL editor to fix the infinite recursion issue
-- This uses SECURITY DEFINER helper functions to break the RLS cycle

-- ============================================
-- 1. Create games table (if it doesn't exist)
-- ============================================
CREATE TABLE IF NOT EXISTS games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  deposit_amount NUMERIC NOT NULL,
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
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
-- 4. Set default value for creator_id
-- ============================================
ALTER TABLE games
ALTER COLUMN creator_id SET DEFAULT auth.uid();

-- ============================================
-- 5. Create SECURITY DEFINER helper functions
-- ============================================
-- These functions run with row_security = off to break RLS recursion cycles

-- Helper: is the current user a player in this game?
CREATE OR REPLACE FUNCTION public.is_game_player(_game_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.game_players gp
    WHERE gp.game_id = _game_id
      AND gp.player_id = auth.uid()
  );
$$;

-- Helper: is the current user the creator of this game?
CREATE OR REPLACE FUNCTION public.is_game_creator(_game_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.games g
    WHERE g.id = _game_id
      AND g.creator_id = auth.uid()
  );
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION public.is_game_player(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_game_creator(uuid) TO authenticated;

-- ============================================
-- 6. Set up Row Level Security (RLS) - FIXED VERSION
-- ============================================

-- Enable RLS on games table
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Enable RLS on game_players table
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;

-- Drop ALL existing policies to start fresh
DROP POLICY IF EXISTS "Users can view their games" ON games;
DROP POLICY IF EXISTS "Users can view games they created" ON games;
DROP POLICY IF EXISTS "Users can view games they joined" ON games;
DROP POLICY IF EXISTS "Users can create games" ON games;
DROP POLICY IF EXISTS "Users can update their games" ON games;
DROP POLICY IF EXISTS "Users can view their game players" ON game_players;
DROP POLICY IF EXISTS "Users can view their own player records" ON game_players;
DROP POLICY IF EXISTS "Game creators can view players" ON game_players;
DROP POLICY IF EXISTS "Users or game creators can view game_players" ON game_players;
DROP POLICY IF EXISTS "Users can join games" ON game_players;
DROP POLICY IF EXISTS "Users can update their player record" ON game_players;

-- ============================================
-- GAMES TABLE POLICIES (Using helper functions - no recursion)
-- ============================================

-- Policy: Users can view games they created OR games they joined
CREATE POLICY "Users can view games they created or joined"
ON public.games
FOR SELECT
USING (
  creator_id = auth.uid()
  OR public.is_game_player(id)
);

-- Policy: Users can create games
CREATE POLICY "Users can create games" ON games
FOR INSERT
WITH CHECK (creator_id = auth.uid());

-- Policy: Users can update games they created
CREATE POLICY "Users can update their games" ON games
FOR UPDATE
USING (auth.uid() = creator_id);

-- ============================================
-- GAME_PLAYERS TABLE POLICIES (Using helper functions - no recursion)
-- ============================================

-- Policy: Users or game creators can view game_players
CREATE POLICY "Users or game creators can view game_players"
ON public.game_players
FOR SELECT
USING (
  player_id = auth.uid()
  OR public.is_game_creator(game_id)
);

-- Policy: Users can join games
CREATE POLICY "Users can join games" ON game_players
FOR INSERT
WITH CHECK (auth.uid() = player_id);

-- Policy: Users can update their own player record
CREATE POLICY "Users can update their player record" ON game_players
FOR UPDATE
USING (auth.uid() = player_id);
