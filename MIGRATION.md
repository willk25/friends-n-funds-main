# Migration from Smart Contracts to Whop

This document summarizes the changes made to migrate Friends n Funds from smart contract-based escrow to Whop's payment and escrow system.

## Summary

The application has been migrated from using Ethereum smart contracts (via Wagmi/Viem) to using Whop's API for payment processing and escrow management. This removes the need for users to connect wallets and simplifies the payment flow.

## Files Removed

### Smart Contract Files
- `contracts/FriendsNFundsGame.sol` - Solidity smart contract for game escrow
- `src/lib/evmVault.ts` - EVM vault ABI and contract address
- `src/components/DepositToVault.tsx` - Component for depositing to smart contract vault

### Dependencies Removed
- `wagmi` - Ethereum wallet connection library
- `viem` - Ethereum utilities library
- `@rainbow-me/rainbowkit` - Wallet UI components
- `@farcaster/miniapp-wagmi-connector` - Farcaster-Wagmi connector

## Files Created

### Whop Integration
- `src/lib/whop.ts` - Whop API integration functions:
  - `createPaymentIntent()` - Create payment for game deposits
  - `createEscrow()` - Create escrow for games
  - `addToEscrow()` - Add funds to existing escrow
  - `releaseEscrow()` - Release escrow to winner
  - `getEscrow()` - Get escrow status
  - `getPayment()` - Get payment status

### API Routes
- `src/app/api/whop/webhook/route.ts` - Webhook handler for Whop payment events
- `src/app/api/games/release-escrow/route.ts` - API endpoint to release escrow to winner

## Files Modified

### Components
- `src/components/GameDeposit.tsx` - Updated to use Whop payment intents instead of wallet transactions
- `src/components/ui/tabs/ActionsTab.tsx` - Removed wagmi hooks and DepositToVault component
- `src/components/ui/tabs/HomeTab.tsx` - Removed wallet connection components
- `src/components/App.tsx` - Removed Wallet tab from navigation

### Providers
- `src/app/providers.tsx` - Removed WagmiProvider wrapper

### API Routes
- `src/app/api/games/create/route.ts` - Now creates Whop escrow when creating games
- `src/app/api/games/join/route.ts` - Updated to work with Whop escrow

### Utilities
- `src/lib/gameStorageSupabase.ts` - Updated `depositFunds()` to use payment IDs instead of wallet addresses
- `src/lib/errorUtils.tsx` - Removed viem-specific error handling
- `src/lib/utils.ts` - Removed unused viem import
- `src/lib/constants.ts` - Set `USE_WALLET = false`

### Configuration
- `package.json` - Removed blockchain-related dependencies

## Key Changes

### Payment Flow

**Before (Smart Contracts):**
1. User connects wallet
2. User approves transaction
3. Transaction sent to smart contract
4. Wait for blockchain confirmation
5. Update game status

**After (Whop):**
1. User clicks deposit button
2. Payment intent created via Whop API
3. User redirected to Whop checkout
4. Payment processed by Whop
5. Webhook notifies app of payment completion
6. Game status updated

### Escrow Management

**Before:**
- Funds held in smart contract
- Winner determined by contract function call
- Funds released via contract transaction

**After:**
- Funds held in Whop escrow
- Winner determined via API call
- Funds released via Whop API

## Environment Variables

New environment variables required:

```env
WHOP_API_KEY=your_whop_api_key
WHOP_API_BASE=https://api.whop.com/api/v2
```

## Database Changes

The `games` table should include an `escrow_id` field to store the Whop escrow ID:

```sql
ALTER TABLE games ADD COLUMN escrow_id TEXT;
```

## Webhook Setup

Configure your Whop webhook to point to:
```
https://your-domain.com/api/whop/webhook
```

The webhook handles:
- `payment.completed` - Updates player deposit status
- `payment.failed` - Logs failed payments
- `escrow.released` - Updates game completion status

## Testing Checklist

- [ ] Create game with Whop escrow
- [ ] Join game
- [ ] Make deposit via Whop payment
- [ ] Verify webhook receives payment events
- [ ] Release escrow to winner
- [ ] Verify funds are released correctly

## Notes

- Wallet-related components (WalletTab, SendEth, etc.) remain in the codebase but are not used
- Farcaster authentication still uses viemConnector (this is for auth, not payments)
- The app no longer requires users to connect wallets
- All payments are processed through Whop's infrastructure
