// src/app/api/games/release-escrow/route.ts
// Release escrow funds to the winner

import { NextResponse } from "next/server";
import { supabaseServer } from "~/lib/supabaseServer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { gameId, winnerId } = body;

    if (!gameId || !winnerId) {
      return NextResponse.json(
        { success: false, error: 'Missing gameId or winnerId' },
        { status: 400 }
      );
    }

    // Get game from database
    const { data: game, error: gameError } = await supabaseServer
      .from('games')
      .select('id, total_pot, status')
      .eq('id', gameId)
      .single();

    if (gameError || !game) {
      return NextResponse.json(
        { success: false, error: 'Game not found' },
        { status: 404 }
      );
    }

    // Verify winner is part of the game
    const { data: winner, error: winnerError } = await supabaseServer
      .from("game_players")
      .select("id")
      .eq("game_id", gameId)
      .eq("player_id", winnerId)
      .single();

    if (winnerError || !winner) {
      return NextResponse.json(
        { success: false, error: "Winner is not part of this game" },
        { status: 400 }
      );
    }

    // Update game status to completed
    await supabaseServer
      .from('games')
      .update({
        status: 'completed',
        winner_id: winnerId,
      })
      .eq('id', gameId);

    return NextResponse.json({
      success: true,
      message: 'Winner recorded. Trigger payout in Whop dashboard.',
    });

  } catch (error) {
    console.error('Error releasing escrow:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to release escrow' },
      { status: 500 }
    );
  }
}
