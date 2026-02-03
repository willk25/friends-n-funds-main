// src/app/api/payments/create-intent/route.ts
// Create a Whop payment intent for game deposits

import { NextResponse } from 'next/server';
import { createCheckoutConfiguration } from "~/lib/whop";
import { createSupabaseServerClient } from "~/lib/supabaseServerAuth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { gameId, playerId, amount } = body;

    if (!gameId || !playerId || !amount) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: gameId, playerId, or amount' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();

    // Verify user is authenticated via Supabase SSR cookies
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please sign in" },
        { status: 401 }
      );
    }

    // Verify the playerId matches the authenticated user
    if (user.id !== playerId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Player ID mismatch" },
        { status: 403 }
      );
    }

    // Verify the game exists and user is a player
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('id, deposit_amount')
      .eq('id', gameId)
      .single();

    if (gameError || !game) {
      return NextResponse.json(
        { success: false, error: 'Game not found' },
        { status: 404 }
      );
    }

    // Verify amount matches game deposit amount
    if (Math.abs(parseFloat(amount) - game.deposit_amount) > 0.01) {
      return NextResponse.json(
        { success: false, error: 'Amount does not match game deposit amount' },
        { status: 400 }
      );
    }

    // Verify the player is part of the game
    const { data: player, error: playerError } = await supabase
      .from("game_players")
      .select("id")
      .eq("game_id", gameId)
      .eq("player_id", playerId)
      .single();

    if (playerError || !player) {
      return NextResponse.json(
        { success: false, error: "Player is not part of this game" },
        { status: 403 }
      );
    }

    const redirectUrlBase = process.env.NEXT_PUBLIC_URL || "http://localhost:3000";
    const redirectUrl = `${redirectUrlBase}/games/${gameId}?payment=success`;

    // Create checkout configuration via Whop
    const checkoutConfig = await createCheckoutConfiguration(
      parseFloat(amount),
      "usd",
      {
        game_id: gameId,
        player_id: playerId,
        type: "game_deposit",
      },
      redirectUrl
    );

    if (!checkoutConfig) {
      return NextResponse.json(
        { success: false, error: 'Failed to create payment checkout' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      paymentIntent: {
        id: checkoutConfig.id,
        checkout_url: checkoutConfig.purchase_url,
      },
    });

  } catch (error) {
    console.error('Error creating payment intent:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
