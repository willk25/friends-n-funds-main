# Friends n Funds

A web application for social circle no-loss gambling where friends compete for yield.

## Overview

Friends n Funds allows users to create games where participants deposit funds that are held in escrow via Whop. The funds earn yield, and the winner takes the pot. This is a standard Next.js web application deployed on Vercel with Supabase as the backend.

## Key Features

- 🎮 Create and join games with friends
- 💰 Deposit funds via Whop payment processing
- 🔒 Escrow management through Whop API
- 📊 Track game progress and yield
- 🏆 Winner determination and payout
- 🔐 Supabase authentication

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Backend**: Supabase (PostgreSQL database, Auth)
- **Payments**: Whop API
- **Deployment**: Vercel
- **Styling**: Tailwind CSS

## Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- Whop API key
- Supabase account

### Environment Variables

Create a `.env.local` file with the following:

```env
# Whop API Configuration
# Get Company API key from: https://whop.com/dashboard/developer
WHOP_API_KEY=your_whop_company_api_key
WHOP_API_BASE=https://api.whop.com/api/v1

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# App Configuration
NEXT_PUBLIC_URL=http://localhost:3000
```

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

## Database Schema

The app uses Supabase for game storage. Key tables:

### `games`
- `id` (uuid, primary key)
- `name` (text)
- `duration_days` (integer)
- `deposit_amount` (numeric)
- `creator_id` (uuid, references auth.users)
- `status` (text: 'pending' | 'active' | 'completed')
- `created_at` (timestamp)
- `starts_at` (timestamp, nullable)
- `ends_at` (timestamp, nullable)
- `total_pot` (numeric)
- `current_yield` (numeric)
- `winner_id` (uuid, nullable, references auth.users)
- `invite_code` (text, unique)
- `escrow_id` (text, nullable)

### `game_players`
- `id` (uuid, primary key)
- `game_id` (uuid, references games)
- `player_id` (uuid, references auth.users)
- `deposit_amount` (numeric)
- `has_deposited` (boolean)
- `payment_id` (text, nullable)
- `joined_at` (timestamp)

## Whop Integration

### Payment Flow

1. **Create Payment Intent**: When a player wants to deposit, a payment intent is created via Whop API
2. **Checkout**: Player is redirected to Whop checkout page
3. **Webhook**: Payment completion triggers webhook that updates game status
4. **Escrow**: Funds are held in Whop escrow until winner is determined
5. **Release**: Winner receives funds via Whop escrow release

### API Routes

- `POST /api/games/create` - Create a new game and Whop escrow
- `POST /api/games/join` - Join an existing game
- `POST /api/games/release-escrow` - Release escrow to winner
- `POST /api/whop/webhook` - Handle Whop payment events

### Whop Functions

Located in `src/lib/whop.ts`:

- `createPaymentIntent()` - Create a payment for game deposit
- `createEscrow()` - Create escrow for a game
- `addToEscrow()` - Add funds to existing escrow
- `releaseEscrow()` - Release escrow to winner
- `getEscrow()` - Get escrow status
- `getPayment()` - Get payment status

## Deployment

### Vercel

```bash
npm run deploy:vercel
```

Make sure to configure all environment variables in your Vercel project settings.

### Webhook Configuration

Configure your Whop webhook to point to:
```
https://your-domain.com/api/whop/webhook
```

## Development Notes

- The app uses Supabase Auth for user authentication
- All payments are processed through Whop
- Escrow is managed entirely by Whop API
- Game state is stored in Supabase database

## License

MIT
