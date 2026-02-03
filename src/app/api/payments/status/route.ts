// src/app/api/payments/status/route.ts
// Check a user's deposit status for a game (via Supabase, not Whop)

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "~/lib/supabaseServerAuth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { gameId } = body;

    if (!gameId) {
      return NextResponse.json(
        { success: false, error: "Missing gameId" },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please sign in" },
        { status: 401 }
      );
    }

    const { data: player, error: playerError } = await supabase
      .from("game_players")
      .select("has_deposited, payment_id")
      .eq("game_id", gameId)
      .eq("player_id", user.id)
      .single();

    if (playerError || !player) {
      return NextResponse.json(
        { success: false, error: "Player not found for this game" },
        { status: 404 }
      );
    }

    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("status")
      .eq("id", gameId)
      .single();

    if (gameError || !game) {
      return NextResponse.json(
        { success: false, error: "Game not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      hasDeposited: player.has_deposited,
      paymentId: player.payment_id,
      gameStatus: game.status,
    });
  } catch (error) {
    console.error("Payment status error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to check payment status" },
      { status: 500 }
    );
  }
}
