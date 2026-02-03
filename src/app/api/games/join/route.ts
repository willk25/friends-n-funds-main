// src/app/api/games/join/route.ts

import { NextResponse } from "next/server";
import { joinGame as joinGameInDB } from "~/lib/gameStorageSupabase";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { inviteCode, playerFid } = body;

    // Join game in database
    const game = await joinGameInDB(inviteCode, playerFid);
    
    if (!game) {
      return NextResponse.json(
        { success: false, error: 'Game not found or already joined' },
        { status: 404 }
      );
    }

    // If game has an escrow, add the player to it
    // Note: You'll need to store escrow_id in your game record
    // For now, we'll handle this when they deposit

    return NextResponse.json({ 
      success: true, 
      game,
      message: `Joined ${game.name}! Deposit $${game.deposit_amount} to start playing.`
    });

  } catch (error) {
    console.error('Error joining game:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to join game' },
      { status: 500 }
    );
  }
}
