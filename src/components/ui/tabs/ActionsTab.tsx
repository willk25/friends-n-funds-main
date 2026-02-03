"use client"; 

import { supabase } from '../../../lib/supabase';
import { useCallback, useState } from "react";
import { Button } from "../Button";
import { createGame, Game, joinGame } from '../../../lib/gameStorageSupabase';
import type { User } from "@supabase/supabase-js";

interface ActionsTabProps {
  user?: User | null;
}

export function ActionsTab({ user }: ActionsTabProps) {
  // --- State for Friends n Funds ---
  const [showCreateGame, setShowCreateGame] = useState(false);
  const [showJoinGame, setShowJoinGame] = useState(false);
  const [gameFormData, setGameFormData] = useState({
    name: '',
    duration: '7',
    depositAmount: '100',
    inviteCode: ''
  });

  // --- NEW State for All Games (Dev) ---
  const [allGames, setAllGames] = useState<Game[]>([]);

  const handleJoinGame = async () => {
    if (!user) {
      alert('Please sign in to join a game');
      return;
    }

    try {
      const game = await joinGame(
        gameFormData.inviteCode,
        user.id
      );
      
      if (game) {
        alert(`Joined ${game.name}! Deposit $${game.deposit_amount} to start playing.`);
        setShowJoinGame(false);
        setGameFormData({ ...gameFormData, inviteCode: '' });
        window.location.reload();
      } else {
        alert('Invalid game code or already joined');
      }
    } catch (error) {
      alert('Failed to join game');
    }
  };

  const handleCreateGame = async () => {
    if (!user) {
      alert('Please sign in to create a game');
      return;
    }

    try {
      const game = await createGame(
        gameFormData.name,
        parseInt(gameFormData.duration),
        gameFormData.depositAmount,
        user.id
      );
      
      if (game) {
        alert(`Game created! Invite code: ${game.invite_code}`);
        setShowCreateGame(false);
        setGameFormData({ ...gameFormData, name: '' });
        window.location.reload();
      } else {
        alert('Failed to create game. Check the browser console for details.');
        console.error('Game creation returned null. Check Supabase logs and RLS policies.');
      }
    } catch (error: any) {
      console.error('Error in handleCreateGame:', error);
      alert(`Failed to create game: ${error?.message || 'Unknown error'}. Check console for details.`);
    }
  };

  async function fetchAllGames() {
    const { data: games, error } = await supabase
      .from('games')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setAllGames(games || []);
  }

  // --- Render ---
  return (
    <div className="space-y-3 px-6 w-full max-w-md mx-auto">
      {/* Friends n Funds Game Actions Section */}
      <div className="pb-6 mb-6">
        <p className="text-lg font-medium mb-4">I'd like to...</p>
        <div className="border-2 border-gray-300 dark:border-gray-600 rounded-lg p-4 space-y-3">
          <button 
            onClick={() => setShowCreateGame(true)} 
            className="w-full bg-purple-600 hover:bg-purple-700 text-white p-3 rounded-lg font-medium transition-colors"
          >
            Create New Game
          </button>
          
          <button 
            onClick={() => setShowJoinGame(true)} 
            className="w-full bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-lg font-medium transition-colors"
          >
            Join Game
          </button>
        </div>
      </div>

      {/* Create Game Modal */}
      {showCreateGame && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">Create New Game</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Game Name</label>
                <input
                  type="text"
                  value={gameFormData.name}
                  onChange={(e) => setGameFormData({...gameFormData, name: e.target.value})}
                  placeholder="Weekend Warriors"
                  className="w-full p-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Duration</label>
                <select 
                  value={gameFormData.duration}
                  onChange={(e) => setGameFormData({...gameFormData, duration: e.target.value})}
                  className="w-full p-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                >
                  <option value="3">3 days</option>
                  <option value="7">7 days</option>
                  <option value="14">14 days</option>
                  <option value="30">30 days</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Deposit Amount (USD)</label>
                <input
                  type="number"
                  value={gameFormData.depositAmount}
                  onChange={(e) => setGameFormData({...gameFormData, depositAmount: e.target.value})}
                  placeholder="100"
                  className="w-full p-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => setShowCreateGame(false)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleCreateGame}
                disabled={!gameFormData.name}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Create Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Game Modal */}
      {showJoinGame && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">Join Game</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Game Code</label>
                <input
                  type="text"
                  value={gameFormData.inviteCode}
                  onChange={(e) => setGameFormData({...gameFormData, inviteCode: e.target.value})}
                  placeholder="Enter invite code..."
                  className="w-full p-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => setShowJoinGame(false)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleJoinGame}
                disabled={!gameFormData.inviteCode}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Join Game
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
