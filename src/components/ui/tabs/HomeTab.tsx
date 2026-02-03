"use client";

import { useState, useEffect, useCallback } from "react";
import { GameDeposit } from '~/components/GameDeposit';
import { supabase } from "~/lib/supabase";
import type { User } from "@supabase/supabase-js";

interface HomeTabProps {
  user?: User | null;
}

export function HomeTab({ user }: HomeTabProps) {
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadGames = useCallback(async () => {
      if (!user) {
        console.log("HomeTab: No user, skipping game load");
        return;
      }
      
      setLoading(true);
      try {
        console.log("HomeTab: Loading games for user:", user.id);
        
        // RLS policies automatically filter games based on:
        // - creator_id = auth.uid() OR
        // - user is a player (via is_game_player function)
        // So we can just query without explicit filters
        
        // Try with game_players join first
        let { data: userGames, error } = await supabase
          .from('games')
          .select('*, game_players(*)')
          .order('created_at', { ascending: false });
        
        // If that fails or returns empty, try without the join
        if (error || !userGames || userGames.length === 0) {
          console.log("HomeTab: Query with join failed or empty, trying without join. Error:", error);
          const { data: gamesOnly, error: gamesError } = await supabase
            .from('games')
            .select('*')
            .order('created_at', { ascending: false });
          
          if (gamesError) {
            console.error("Error loading games (without join):", gamesError);
            console.error("Error details:", {
              code: gamesError.code,
              message: gamesError.message,
              details: gamesError.details,
              hint: gamesError.hint
            });
            return;
          }
          
          // If we got games, fetch game_players separately
          if (gamesOnly && gamesOnly.length > 0) {
            console.log("HomeTab: Found", gamesOnly.length, "games, fetching players separately");
            const gameIds = gamesOnly.map(g => g.id);
            const { data: players, error: playersError } = await supabase
              .from('game_players')
              .select('*')
              .in('game_id', gameIds);
            
            if (!playersError && players) {
              // Attach players to games
              userGames = gamesOnly.map(game => ({
                ...game,
                game_players: players.filter(p => p.game_id === game.id)
              }));
            } else {
              userGames = gamesOnly.map(game => ({ ...game, game_players: [] }));
            }
          } else {
            userGames = gamesOnly || [];
          }
        }
        
        if (error && !userGames) {
          console.error("Error loading games:", error);
          console.error("Error details:", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint
          });
          return;
        }
        
        console.log("HomeTab: Loaded games:", userGames?.length || 0, userGames);
        setGames(userGames || []);
      } catch (error) {
        console.error("Error loading games (catch):", error);
      } finally {
        setLoading(false);
      }
    }, [user]);

  useEffect(() => {
    if (user) {
      loadGames();
    }
  }, [user, loadGames]);

  // Also refresh when the page becomes visible (e.g., after reload)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && user) {
        console.log("HomeTab: Page became visible, refreshing games");
        loadGames();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, loadGames]);

  // Calculate totals
  const totalDeposited = games.reduce((sum, game) => {
    const playerDeposit = parseFloat(game.deposit_amount) || 0;
    return sum + playerDeposit;
  }, 0);

  const potentialWinnings = games.reduce((sum, game) => {
    return sum + (game.current_yield || 0);
  }, 0);

  // AUTH DISABLED: No auth check needed

  return (
    <div className="flex flex-col gap-6 p-4">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Your Active Games</h2>
        <p className="text-gray-600">Compete for yield with friends!</p>
      </div>

      {/* How it works */}
      <div className="border border-blue-200 bg-blue-50 rounded-lg p-4 text-sm text-blue-900">
        <p className="font-medium mb-1">How it works (intended flow)</p>
        <p>Groups form and everyone deposits the same amount via Whop.</p>
        <p>The pooled funds are invested to earn yield while the game is active.</p>
        <p>When the group settles on a winner, the earned interest is paid out to that winner.</p>
        <p>The goal is no-loss for participants: principal is returned, and the winner gets the interest.</p>
        <p>Whop requires KYC before users can cash out winnings.</p>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
          <p className="text-sm text-gray-600 dark:text-gray-400">Total Deposited</p>
          <p className="text-xl font-bold">${totalDeposited}</p>
        </div>
        <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
          <p className="text-sm text-gray-600 dark:text-gray-400">Potential Winnings</p>
          <p className="text-xl font-bold">${potentialWinnings.toFixed(2)}</p>
        </div>
      </div>

      {/* Games List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-lg">Active Games</h3>
          <button
            onClick={() => loadGames()}
            disabled={loading}
            className="text-sm text-purple-600 hover:text-purple-700 disabled:opacity-50"
            title="Refresh games"
          >
            {loading ? '⏳' : '🔄'}
          </button>
        </div>
        {games.map((game) => {
          const player = user ? game.game_players?.find((p: any) => p.player_id === user.id) : null;
          const depositStatus = player?.has_deposited
            ? "Deposit received"
            : "Awaiting your deposit";
          const groupStatus =
            game.status === "pending"
              ? "Waiting for all deposits"
              : game.status === "active"
                ? "Funds investing"
                : "Game completed";
          const payoutStatus =
            game.status !== "completed"
              ? "Payout pending — winner not selected"
              : game.winner_id
                ? (game.winner_id === user?.id
                    ? "You won — complete Whop KYC to withdraw"
                    : "Winner selected — payout in Whop")
                : "Winner pending";
          return (
            <div key={game.id} className="border rounded-lg p-4 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold">{game.name}</h4>
                  <p className="text-sm text-gray-600">
                    {game.game_players?.length || 0} players • {game.duration_days} days • Code: {game.invite_code}
                  </p>
                </div>
                <span className="bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200 text-xs px-2 py-1 rounded">
                  {game.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-600">Deposit: </span>
                  <span className="font-medium">${game.deposit_amount}</span>
                </div>
                <div>
                  <span className="text-gray-600">Current Yield: </span>
                  <span className="font-medium text-green-600">${game.current_yield?.toFixed(2) || '0.00'}</span>
                </div>
              </div>
              <div className="mt-2 border border-gray-200 rounded-lg p-3 text-sm">
                <p className="font-medium mb-2">Payment & Payout Status</p>
                <p>
                  <span className="text-gray-600">Deposit:</span>{" "}
                  <span className="font-medium">{depositStatus}</span>
                </p>
                <p>
                  <span className="text-gray-600">Pool:</span>{" "}
                  <span className="font-medium">{groupStatus}</span>
                </p>
                <p>
                  <span className="text-gray-600">Payout:</span>{" "}
                  <span className="font-medium">{payoutStatus}</span>
                </p>
                {game.ends_at && game.status === "active" && (
                  <p className="text-gray-600 mt-1">
                    Expected end: {new Date(game.ends_at).toLocaleDateString()}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  Whop requires KYC before users can cash out winnings.
                </p>
              </div>
              <div className="flex gap-2 mt-2">
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(game.invite_code);
                    alert(`Copied invite code: ${game.invite_code}`);
                  }}
                  className="text-sm bg-purple-600 text-white px-3 py-1 rounded hover:bg-purple-700"
                >
                  Copy Invite Code
                </button>
                <button className="text-sm border border-gray-300 px-3 py-1 rounded hover:bg-gray-50">
                  View Players ({game.game_players?.length || 0})
                </button>
              </div>
              {game.status === 'pending' && !player?.has_deposited && (
                <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <p className="text-sm font-medium mb-2">Ready to start? Deposit to play!</p>
                  <GameDeposit
                    gameId={game.id}
                    depositAmount={game.deposit_amount?.toString() || '0'}
                    playerId={user?.id || ''}
                    onSuccess={async () => {
                      // Refresh games - RLS will automatically filter
                      if (user) {
                        const { data: userGames, error } = await supabase
                          .from('games')
                          .select('*, game_players(*)')
                          .order('created_at', { ascending: false });
                        if (!error) {
                          setGames(userGames || []);
                        } else {
                          console.error("Error refreshing games:", error);
                        }
                      }
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {/* Empty State */}
      {games.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-600 mb-4">No active games yet!</p>
          <p className="text-sm text-gray-500 mb-4">Go to Actions tab to create your first game</p>
        </div>
      )}
    </div>
  );
}
