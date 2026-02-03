// src/app/api/games/create/route.ts

import { NextResponse } from "next/server";
import { createGame as createGameInDB } from "~/lib/gameStorageSupabase";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, duration, depositAmount, creatorId } = body;

    // Create game in database
    const game = await createGameInDB(
      name,
      parseInt(duration),
      depositAmount,
      creatorId
    );

    if (!game) {
      return NextResponse.json(
        { success: false, error: 'Failed to create game in database' },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      game: {
        ...game,
      },
      inviteCode: game.invite_code
    });

  } catch (error) {
    console.error('Error creating game:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create game' },
      { status: 500 }
    );
  }
}
