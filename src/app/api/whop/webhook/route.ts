// src/app/api/whop/webhook/route.ts
// Webhook handler for Whop payment events

import { NextResponse } from "next/server";
import { supabaseServer } from "~/lib/supabaseServer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const eventType = body.type || body.event;
    const data = body.data || body;

    console.log("Webhook received:", { eventType, data });

    // Verify webhook signature (you should implement this)
    // const signature = request.headers.get('whop-signature');
    // if (!verifySignature(signature, body)) {
    //   return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    // }

    // Handle different event types
    switch (eventType) {
      case "payment.succeeded":
      case "payment.completed":
        // Payment was completed - add to escrow and update game player deposit status
        const { metadata } = data;
        if (metadata?.game_id && metadata?.player_id) {
          const gameId = metadata.game_id;
          const playerId = metadata.player_id;
          const paymentId = data.id;

          // Get game to find escrow_id
          const { data: game, error: gameError } = await supabaseServer
            .from('games')
            .select('deposit_amount')
            .eq('id', gameId)
            .single();

          if (gameError || !game) {
            console.error('Game not found for payment:', gameId);
            break;
          }

          // Update game player deposit status
          await supabaseServer
            .from("game_players")
            .update({
              has_deposited: true,
              payment_id: paymentId,
            })
            .eq("game_id", gameId)
            .eq("player_id", playerId);

          // Update game total_pot
          const { data: players } = await supabaseServer
            .from('game_players')
            .select('has_deposited')
            .eq('game_id', gameId);

          const allDeposited = players?.every(p => p.has_deposited);

          if (allDeposited) {
            // All players deposited - start the game
            const { data: gameData } = await supabaseServer
              .from('games')
              .select('duration_days')
              .eq('id', gameId)
              .single();

            if (gameData) {
              const now = new Date();
              const endsAt = new Date(now.getTime() + (gameData.duration_days * 24 * 60 * 60 * 1000));

              await supabaseServer
                .from('games')
                .update({
                  status: 'active',
                  starts_at: now.toISOString(),
                  ends_at: endsAt.toISOString(),
                  total_pot: (players?.length || 0) * game.deposit_amount,
                })
                .eq('id', gameId);
            }
          } else {
            // Update total_pot
            await supabaseServer
              .from('games')
              .update({
                total_pot: (players?.filter(p => p.has_deposited).length || 0) * game.deposit_amount,
              })
              .eq('id', gameId);
          }
        }
        break;

      case "payment.failed":
        // Payment failed - log for debugging
        console.error('Payment failed:', data);
        break;

      default:
        console.log("Unhandled webhook event:", eventType);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
