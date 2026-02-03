# .eslintrc.json

```json
{
  "extends": ["next/core-web-vitals", "next/typescript"]
}

```

# .gitignore

```
# See https://help.github.com/articles/ignoring-files/ for more about ignoring files.

# dependencies
/node_modules
/.pnp
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/versions

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# env files (can opt-in for committing if needed)
.env*
!.env.example

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts

```

# components.json

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": false,
    "prefix": ""
  },
  "aliases": {
    "components": "~/components",
    "utils": "~/lib/utils",
    "ui": "~/components/ui",
    "lib": "~/lib",
    "hooks": "~/hooks"
  },
  "iconLibrary": "lucide"
}
```

# contracts/FriendsNFundsGame.sol

```sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/token/ERC20/IERC20.sol";

contract FriendsNFundsGameVault {
    enum GameStatus { Pending, Active, Completed }

    struct Game {
        address creator;
        address[] invitedPlayers;
        address[] joinedPlayers;
        uint256 stakeAmount;
        uint256 joinDeadline;
        GameStatus status;
        address winner;
        uint256 totalPool;
        address depositToken; // address(0) for ETH, otherwise ERC-20 token address
    }

    mapping(uint256 => Game) public games;
    mapping(address => uint256) public ethBalances;
    mapping(address => mapping(address => uint256)) public erc20Balances; // user => token => amount
    uint256 public nextGameId;

    event DepositETH(address indexed user, uint256 amount);
    event DepositERC20(address indexed user, address indexed token, uint256 amount);
    event GameCreated(uint256 indexed gameId, address indexed creator, uint256 stakeAmount, uint256 joinDeadline, address depositToken);
    event PlayerJoined(uint256 indexed gameId, address indexed player);
    event GameLocked(uint256 indexed gameId, uint256 totalPool);
    event WinnerSet(uint256 indexed gameId, address indexed winner);

    // General ETH deposit (for pre-funding)
    function depositETH() external payable {
        require(msg.value > 0, "No ETH sent");
        ethBalances[msg.sender] += msg.value;
        emit DepositETH(msg.sender, msg.value);
    }

    // General ERC20 deposit (for pre-funding)
    function depositERC20(address token, uint256 amount) external {
        require(amount > 0, "No tokens sent");
        require(IERC20(token).transferFrom(msg.sender, address(this), amount), "Transfer failed");
        erc20Balances[msg.sender][token] += amount;
        emit DepositERC20(msg.sender, token, amount);
    }

    // Create a new game and deposit stake (ETH or ERC-20)
    function createGame(
        address[] calldata invited,
        uint256 stakeAmount,
        uint256 joinWindowSeconds,
        address depositToken // address(0) for ETH, or ERC-20 token address
    ) external payable {
        if (depositToken == address(0)) {
            require(msg.value == stakeAmount, "Must deposit exact ETH stake");
        } else {
            require(msg.value == 0, "ETH not allowed for ERC-20 game");
            require(IERC20(depositToken).transferFrom(msg.sender, address(this), stakeAmount), "ERC-20 transfer failed");
        }
        uint256 gameId = nextGameId++;
        Game storage game = games[gameId];
        game.creator = msg.sender;
        game.invitedPlayers = invited;
        game.stakeAmount = stakeAmount;
        game.joinDeadline = block.timestamp + joinWindowSeconds;
        game.status = GameStatus.Pending;
        game.joinedPlayers.push(msg.sender);
        game.depositToken = depositToken;
        if (depositToken == address(0)) {
            game.totalPool = msg.value;
        } else {
            game.totalPool = stakeAmount;
        }
        emit GameCreated(gameId, msg.sender, stakeAmount, game.joinDeadline, depositToken);
    }

    // Join a game by depositing the stake (ETH or ERC-20)
    function joinGame(uint256 gameId) external payable {
        Game storage game = games[gameId];
        require(game.status == GameStatus.Pending, "Game not joinable");
        require(block.timestamp < game.joinDeadline, "Join window closed");
        require(game.depositToken == address(0) ? msg.value == game.stakeAmount : msg.value == 0, "Incorrect ETH value");
        // Check if invited
        bool invited = false;
        for (uint i = 0; i < game.invitedPlayers.length; i++) {
            if (game.invitedPlayers[i] == msg.sender) {
                invited = true;
                break;
            }
        }
        require(invited, "Not invited");
        // Check not already joined
        for (uint i = 0; i < game.joinedPlayers.length; i++) {
            require(game.joinedPlayers[i] != msg.sender, "Already joined");
        }
        game.joinedPlayers.push(msg.sender);
        if (game.depositToken == address(0)) {
            game.totalPool += msg.value;
        } else {
            require(IERC20(game.depositToken).transferFrom(msg.sender, address(this), game.stakeAmount), "ERC-20 transfer failed");
            game.totalPool += game.stakeAmount;
        }
        emit PlayerJoined(gameId, msg.sender);
    }

    // Lock the game after join window
    function lockGame(uint256 gameId) external {
        Game storage game = games[gameId];
        require(block.timestamp >= game.joinDeadline, "Join window not closed");
        require(game.status == GameStatus.Pending, "Already locked");
        game.status = GameStatus.Active;
        emit GameLocked(gameId, game.totalPool);
        // (Aave integration would go here)
    }

    // Set winner and allow withdrawal (admin or creator for now)
    function setWinner(uint256 gameId, address winner) external {
        Game storage game = games[gameId];
        require(game.status == GameStatus.Active, "Game not active");
        // (Add access control here)
        game.status = GameStatus.Completed;
        game.winner = winner;
        // (Payout logic would go here)
        emit WinnerSet(gameId, winner);
    }

    // Withdraw winnings (to be implemented)
    // function withdraw(...) external { ... }
}
```

# index.d.ts

```ts
/**
 * Initialize a new Farcaster mini app project
 * @returns Promise<void>
 */
export function init(): Promise<void>; 
```

# next.config.ts

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Your other config options can go here
};

export default nextConfig;
```

# package.json

```json
{
  "name": "Friends n Funds",
  "version": "0.1.0",
  "type": "module",
  "private": false,
  "access": "public",
  "exports": {
    ".": {
      "types": "./index.d.ts",
      "import": "./bin/init.js"
    }
  },
  "types": "./index.d.ts",
  "scripts": {
    "dev": "node scripts/dev.js",
    "build": "node scripts/build.js",
    "build:raw": "next build",
    "start": "next start",
    "lint": "next lint",
    "deploy:vercel": "node scripts/deploy.js",
    "deploy:raw": "vercel --prod",
    "cleanup": "node scripts/cleanup.js"
  },
  "dependencies": {
    "@farcaster/auth-client": ">=0.3.0 <1.0.0",
    "@farcaster/auth-kit": ">=0.6.0 <1.0.0",
    "@farcaster/mini-app-solana": ">=0.0.17 <1.0.0",
    "@farcaster/miniapp-node": ">=0.1.5 <1.0.0",
    "@farcaster/miniapp-sdk": ">=0.1.6 <1.0.0",
    "@farcaster/miniapp-wagmi-connector": "^1.0.0",
    "@neynar/nodejs-sdk": "^2.19.0",
    "@neynar/react": "^1.2.5",
    "@radix-ui/react-label": "^2.1.1",
    "@rainbow-me/rainbowkit": "^2.2.8",
    "@solana/wallet-adapter-react": "^0.15.38",
    "@supabase/supabase-js": "^2.50.5",
    "@tanstack/react-query": "^5.83.0",
    "@upstash/redis": "^1.34.3",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "dotenv": "^16.4.7",
    "lucide-react": "^0.469.0",
    "mipd": "^0.0.7",
    "next": "^15",
    "next-auth": "^4.24.11",
    "react": "^19",
    "react-dom": "^19",
    "tailwind-merge": "^2.6.0",
    "tailwindcss-animate": "^1.0.7",
    "viem": "^2.33.0",
    "wagmi": "^2.16.0",
    "zod": "^3.24.2"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "@vercel/sdk": "^1.9.0",
    "crypto": "^1.0.1",
    "eslint": "^8",
    "eslint-config-next": "15.0.3",
    "localtunnel": "^2.0.2",
    "pino-pretty": "^13.0.0",
    "postcss": "^8",
    "tailwindcss": "^3.4.1",
    "typescript": "^5"
  }
}

```

# postcss.config.mjs

```mjs
/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
  },
};

export default config;

```

# public/icon.png

This is a binary file of the type: Image

# public/splash.png

This is a binary file of the type: Image

# README.md

```md
<!-- generated by @neynar/create-farcaster-mini-app version 1.5.6 -->

# Farcaster Mini Apps (formerly Frames v2) Quickstart by Neynar 🪐

A Farcaster Mini Apps quickstart npx script.

This is a [NextJS](https://nextjs.org/) + TypeScript + React app.

## Guide

Check out [this Neynar docs page](https://docs.neynar.com/docs/create-farcaster-miniapp-in-60s) for a simple guide on how to create a Farcaster Mini App in less than 60 seconds!

## Getting Started

To create a new mini app project, run:
\`\`\`{bash}
npx @neynar/create-farcaster-mini-app@latest
\`\`\`

To run the project:
\`\`\`{bash}
cd <PROJECT_NAME>
npm run dev
\`\`\`

### Importing the CLI
To invoke the CLI directly in JavaScript, add the npm package to your project and use the following import statement:
\`\`\`{javascript}
import { init } from '@neynar/create-farcaster-mini-app';
\`\`\`

## Deploying to Vercel
For projects that have made minimal changes to the quickstart template, deploy to vercel by running:
\`\`\`{bash}
npm run deploy:vercel
\`\`\`

## Building for Production

To create a production build, run:
\`\`\`{bash}
npm run build
\`\`\`

The above command will generate a `.env` file based on the `.env.local` file and user input. Be sure to configure those environment variables on your hosting platform.

## Developing Script Locally

This section is only for working on the script and template. If you simply want to create a mini app and _use_ the template, this section is not for you.

### Recommended: Using `npm link` for Local Development

To iterate on the CLI and test changes in a generated app without publishing to npm:

1. In your installer/template repo (this repo), run:
   \`\`\`bash
   npm link
   \`\`\`
   This makes your local version globally available as a symlinked package.


1. Now, when you run:
   \`\`\`bash
   npx @neynar/create-farcaster-mini-app
   \`\`\`
   ...it will use your local changes (including any edits to `init.js` or other files) instead of the published npm version.

### Alternative: Running the Script Directly

You can also run the script directly for quick iteration:

\`\`\`bash
node ./bin/index.js
\`\`\`

However, this does not fully replicate the npx install flow and may not catch all issues that would occur in a real user environment.

### Environment Variables and Scripts

If you update environment variable handling, remember to replicate any changes in the `dev`, `build`, and `deploy` scripts as needed. The `build` and `deploy` scripts may need further updates and are less critical for most development workflows.


```

# scripts/build.js

```js
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import inquirer from "inquirer";
import dotenv from "dotenv";
import crypto from "crypto";

// Load environment variables in specific order
// First load .env for main config
dotenv.config({ path: ".env" });

async function loadEnvLocal() {
  try {
    if (fs.existsSync(".env.local")) {
      const { loadLocal } = await inquirer.prompt([
        {
          type: "confirm",
          name: "loadLocal",
          message:
            "Found .env.local, likely created by the install script - would you like to load its values?",
          default: false,
        },
      ]);

      if (loadLocal) {
        console.log("Loading values from .env.local...");
        const localEnv = dotenv.parse(fs.readFileSync(".env.local"));

        // Copy all values to .env
        const envContent = fs.existsSync(".env")
          ? fs.readFileSync(".env", "utf8") + "\n"
          : "";
        let newEnvContent = envContent;

        for (const [key, value] of Object.entries(localEnv)) {
          // Update process.env
          process.env[key] = value;
          // Add to .env content if not already there
          if (!envContent.includes(`${key}=`)) {
            newEnvContent += `${key}="${value}"\n`;
          }
        }

        // Write updated content to .env
        fs.writeFileSync(".env", newEnvContent);
        console.log("✅ Values from .env.local have been written to .env");
      }
    }
  } catch (error) {
    // Error reading .env.local, which is fine
    console.log("Note: No .env.local file found");
  }
}

// TODO: make sure rebuilding is supported

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");

async function validateDomain(domain) {
  // Remove http:// or https:// if present
  const cleanDomain = domain.replace(/^https?:\/\//, "");

  // Basic domain validation
  if (
    !cleanDomain.match(
      /^[a-zA-Z0-9][a-zA-Z0-9-]{1,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/
    )
  ) {
    throw new Error("Invalid domain format");
  }

  return cleanDomain;
}

async function queryNeynarApp(apiKey) {
  if (!apiKey) {
    return null;
  }
  try {
    const response = await fetch(
      `https://api.neynar.com/portal/app_by_api_key`,
      {
        headers: {
          "x-api-key": apiKey,
        },
      }
    );
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error querying Neynar app data:", error);
    return null;
  }
}

async function generateFarcasterMetadata(domain, webhookUrl) {
  const tags = process.env.NEXT_PUBLIC_MINI_APP_TAGS?.split(",");

  return {
    accountAssociation: {
      header: "",
      payload: "",
      signature: "",
    },
    frame: {
      version: "1",
      name: process.env.NEXT_PUBLIC_MINI_APP_NAME,
      iconUrl: `https://${domain}/icon.png`,
      homeUrl: `https://${domain}`,
      imageUrl: `https://${domain}/api/opengraph-image`,
      buttonTitle: process.env.NEXT_PUBLIC_MINI_APP_BUTTON_TEXT,
      splashImageUrl: `https://${domain}/splash.png`,
      splashBackgroundColor: "#f7f7f7",
      webhookUrl,
      description: process.env.NEXT_PUBLIC_MINI_APP_DESCRIPTION,
      primaryCategory: process.env.NEXT_PUBLIC_MINI_APP_PRIMARY_CATEGORY,
      tags,
    },
  };
}

async function main() {
  try {
    console.log("\n📝 Checking environment variables...");
    console.log("Loading values from .env...");

    // Load .env.local if user wants to
    await loadEnvLocal();

    // Get domain from user
    const { domain } = await inquirer.prompt([
      {
        type: "input",
        name: "domain",
        message:
          "Enter the domain where your mini app will be deployed (e.g., example.com):",
        validate: async (input) => {
          try {
            await validateDomain(input);
            return true;
          } catch (error) {
            return error.message;
          }
        },
      },
    ]);

    // Get frame name from user
    const { frameName } = await inquirer.prompt([
      {
        type: "input",
        name: "frameName",
        message: "Enter the name for your mini app (e.g., My Cool Mini App):",
        default: process.env.NEXT_PUBLIC_MINI_APP_NAME,
        validate: (input) => {
          if (input.trim() === "") {
            return "Mini app name cannot be empty";
          }
          return true;
        },
      },
    ]);

    // Get button text from user
    const { buttonText } = await inquirer.prompt([
      {
        type: "input",
        name: "buttonText",
        message: "Enter the text for your mini app button:",
        default:
          process.env.NEXT_PUBLIC_MINI_APP_BUTTON_TEXT || "Launch Mini App",
        validate: (input) => {
          if (input.trim() === "") {
            return "Button text cannot be empty";
          }
          return true;
        },
      },
    ]);

    // Get Neynar configuration
    let neynarApiKey = process.env.NEYNAR_API_KEY;
    let neynarClientId = process.env.NEYNAR_CLIENT_ID;
    let useNeynar = true;

    while (useNeynar) {
      if (!neynarApiKey) {
        const { neynarApiKey: inputNeynarApiKey } = await inquirer.prompt([
          {
            type: "password",
            name: "neynarApiKey",
            message:
              "Enter your Neynar API key (optional - leave blank to skip):",
            default: null,
          },
        ]);
        neynarApiKey = inputNeynarApiKey;
      } else {
        console.log("Using existing Neynar API key from .env");
      }

      if (!neynarApiKey) {
        useNeynar = false;
        break;
      }

      // Try to get client ID from API
      if (!neynarClientId) {
        const appInfo = await queryNeynarApp(neynarApiKey);
        if (appInfo) {
          neynarClientId = appInfo.app_uuid;
          console.log("✅ Fetched Neynar app client ID");
          break;
        }
      }

      // We have a client ID (either from .env or fetched from API), so we can break out of the loop
      if (neynarClientId) {
        break;
      }

      // If we get here, the API key was invalid
      console.log(
        "\n⚠️  Could not find Neynar app information. The API key may be incorrect."
      );
      const { retry } = await inquirer.prompt([
        {
          type: "confirm",
          name: "retry",
          message: "Would you like to try a different API key?",
          default: true,
        },
      ]);

      // Reset for retry
      neynarApiKey = null;
      neynarClientId = null;

      if (!retry) {
        useNeynar = false;
        break;
      }
    }

    // Generate manifest
    console.log("\n🔨 Generating mini app manifest...");

    // Determine webhook URL based on environment variables
    const webhookUrl =
      neynarApiKey && neynarClientId
        ? `https://api.neynar.com/f/app/${neynarClientId}/event`
        : `https://${domain}/api/webhook`;

    const metadata = await generateFarcasterMetadata(domain, webhookUrl);
    console.log("\n✅ Mini app manifest generated");

    // Read existing .env file or create new one
    const envPath = path.join(projectRoot, ".env");
    let envContent = fs.existsSync(envPath)
      ? fs.readFileSync(envPath, "utf8")
      : "";

    // Add or update environment variables
    const newEnvVars = [
      // Base URL
      `NEXT_PUBLIC_URL=https://${domain}`,

      // Mini app metadata
      `NEXT_PUBLIC_MINI_APP_NAME="${frameName}"`,
      `NEXT_PUBLIC_MINI_APP_DESCRIPTION="${
        process.env.NEXT_PUBLIC_MINI_APP_DESCRIPTION || ""
      }"`,
      `NEXT_PUBLIC_MINI_APP_PRIMARY_CATEGORY="${
        process.env.NEXT_PUBLIC_MINI_APP_PRIMARY_CATEGORY || ""
      }"`,
      `NEXT_PUBLIC_MINI_APP_TAGS="${
        process.env.NEXT_PUBLIC_MINI_APP_TAGS || ""
      }"`,
      `NEXT_PUBLIC_MINI_APP_BUTTON_TEXT="${buttonText}"`,

      // Analytics
      `NEXT_PUBLIC_ANALYTICS_ENABLED="${
        process.env.NEXT_PUBLIC_ANALYTICS_ENABLED || "false"
      }"`,

      // Neynar configuration (if it exists in current env)
      ...(process.env.NEYNAR_API_KEY
        ? [`NEYNAR_API_KEY="${process.env.NEYNAR_API_KEY}"`]
        : []),
      ...(neynarClientId ? [`NEYNAR_CLIENT_ID="${neynarClientId}"`] : []),

      // FID (if it exists in current env)
      ...(process.env.FID ? [`FID="${process.env.FID}"`] : []),
      `NEXT_PUBLIC_USE_WALLET="${
        process.env.NEXT_PUBLIC_USE_WALLET || "false"
      }"`,

      // NextAuth configuration
      `NEXTAUTH_SECRET="${
        process.env.NEXTAUTH_SECRET || crypto.randomBytes(32).toString("hex")
      }"`,
      `NEXTAUTH_URL="https://${domain}"`,

      // Mini app manifest with signature
      `MINI_APP_METADATA=${JSON.stringify(metadata)}`,
    ];

    // Filter out empty values and join with newlines
    const validEnvVars = newEnvVars.filter((line) => {
      const [, value] = line.split("=");
      return value && value !== '""';
    });

    // Update or append each environment variable
    validEnvVars.forEach((varLine) => {
      const [key] = varLine.split("=");
      if (envContent.includes(`${key}=`)) {
        envContent = envContent.replace(new RegExp(`${key}=.*`), varLine);
      } else {
        envContent += `\n${varLine}`;
      }
    });

    // Write updated .env file
    fs.writeFileSync(envPath, envContent);

    console.log("\n✅ Environment variables updated");

    // Run next build
    console.log("\nBuilding Next.js application...");
    const nextBin = path.normalize(
      path.join(projectRoot, "node_modules", ".bin", "next")
    );
    execSync(`"${nextBin}" build`, {
      cwd: projectRoot,
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    console.log(
      "\n✨ Build complete! Your mini app is ready for deployment. 🪐"
    );
    console.log(
      "📝 Make sure to configure the environment variables from .env in your hosting provider"
    );
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    process.exit(1);
  }
}

main();

```

# scripts/cleanup.js

```js
#!/usr/bin/env node

import { execSync } from 'child_process';

// Parse arguments
const args = process.argv.slice(2);
let port = 3000; // default port

// Look for --port=XXXX, --port XXXX, -p=XXXX, or -p XXXX
args.forEach((arg, index) => {
  if (arg.startsWith('--port=')) {
    port = arg.split('=')[1];
  } else if (arg === '--port' && args[index + 1]) {
    port = args[index + 1];
  } else if (arg.startsWith('-p=')) {
    port = arg.split('=')[1];
  } else if (arg === '-p' && args[index + 1]) {
    port = args[index + 1];
  }
});

try {
  console.log(`Checking for processes on port ${port}...`);
  
  // Find processes using the port
  const pids = execSync(`lsof -ti :${port}`, { encoding: 'utf8' }).trim();
  
  if (pids) {
    console.log(`Found processes: ${pids.replace(/\n/g, ', ')}`);
    
    // Kill the processes
    execSync(`kill -9 ${pids.replace(/\n/g, ' ')}`);
    console.log(`✓ Processes on port ${port} have been terminated`);
  } else {
    console.log(`No processes found on port ${port}`);
  }
} catch (error) {
  if (error.status === 1) {
    // lsof returns status 1 when no processes found
    console.log(`No processes found on port ${port}`);
  } else {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}
```

# scripts/deploy.js

```js
import { execSync, spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import inquirer from "inquirer";
import dotenv from "dotenv";
import crypto from "crypto";
import { Vercel } from "@vercel/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");

// Load environment variables in specific order
dotenv.config({ path: ".env" });

async function generateFarcasterMetadata(domain, webhookUrl) {
  const trimmedDomain = domain.trim();
  const tags = process.env.NEXT_PUBLIC_MINI_APP_TAGS?.split(",");

  return {
    frame: {
      version: "1",
      name: process.env.NEXT_PUBLIC_MINI_APP_NAME,
      iconUrl: `https://${trimmedDomain}/icon.png`,
      homeUrl: `https://${trimmedDomain}`,
      imageUrl: `https://${trimmedDomain}/api/opengraph-image`,
      buttonTitle: process.env.NEXT_PUBLIC_MINI_APP_BUTTON_TEXT,
      splashImageUrl: `https://${trimmedDomain}/splash.png`,
      splashBackgroundColor: "#f7f7f7",
      webhookUrl: webhookUrl?.trim(),
      description: process.env.NEXT_PUBLIC_MINI_APP_DESCRIPTION,
      primaryCategory: process.env.NEXT_PUBLIC_MINI_APP_PRIMARY_CATEGORY,
      tags,
    },
  };
}

async function loadEnvLocal() {
  try {
    if (fs.existsSync(".env.local")) {
      const { loadLocal } = await inquirer.prompt([
        {
          type: "confirm",
          name: "loadLocal",
          message:
            "Found .env.local - would you like to load its values in addition to .env values?",
          default: true,
        },
      ]);

      if (loadLocal) {
        console.log("Loading values from .env.local...");
        const localEnv = dotenv.parse(fs.readFileSync(".env.local"));

        const allowedVars = [
          "NEXT_PUBLIC_MINI_APP_NAME",
          "NEXT_PUBLIC_MINI_APP_DESCRIPTION",
          "NEXT_PUBLIC_MINI_APP_PRIMARY_CATEGORY",
          "NEXT_PUBLIC_MINI_APP_TAGS",
          "NEXT_PUBLIC_MINI_APP_BUTTON_TEXT",
          "NEXT_PUBLIC_ANALYTICS_ENABLED",
          "NEYNAR_API_KEY",
          "NEYNAR_CLIENT_ID",
        ];

        const envContent = fs.existsSync(".env")
          ? fs.readFileSync(".env", "utf8") + "\n"
          : "";
        let newEnvContent = envContent;

        for (const [key, value] of Object.entries(localEnv)) {
          if (allowedVars.includes(key)) {
            process.env[key] = value;
            if (!envContent.includes(`${key}=`)) {
              newEnvContent += `${key}="${value}"\n`;
            }
          }
        }

        fs.writeFileSync(".env", newEnvContent);
        console.log("✅ Values from .env.local have been written to .env");
      }
    }
  } catch (error) {
    console.log("Note: No .env.local file found");
  }
}

async function checkRequiredEnvVars() {
  console.log("\n📝 Checking environment variables...");
  console.log("Loading values from .env...");

  await loadEnvLocal();

  const requiredVars = [
    {
      name: "NEXT_PUBLIC_MINI_APP_NAME",
      message: "Enter the name for your frame (e.g., My Cool Mini App):",
      default: process.env.NEXT_PUBLIC_MINI_APP_NAME,
      validate: (input) =>
        input.trim() !== "" || "Mini app name cannot be empty",
    },
    {
      name: "NEXT_PUBLIC_MINI_APP_BUTTON_TEXT",
      message: "Enter the text for your frame button:",
      default:
        process.env.NEXT_PUBLIC_MINI_APP_BUTTON_TEXT ?? "Launch Mini App",
      validate: (input) => input.trim() !== "" || "Button text cannot be empty",
    },
  ];

  const missingVars = requiredVars.filter(
    (varConfig) => !process.env[varConfig.name]
  );

  if (missingVars.length > 0) {
    console.log("\n⚠️  Some required information is missing. Let's set it up:");
    for (const varConfig of missingVars) {
      const { value } = await inquirer.prompt([
        {
          type: "input",
          name: "value",
          message: varConfig.message,
          default: varConfig.default,
          validate: varConfig.validate,
        },
      ]);

      process.env[varConfig.name] = value;

      const envContent = fs.existsSync(".env")
        ? fs.readFileSync(".env", "utf8")
        : "";

      if (!envContent.includes(`${varConfig.name}=`)) {
        const newLine = envContent ? "\n" : "";
        fs.appendFileSync(
          ".env",
          `${newLine}${varConfig.name}="${value.trim()}"`
        );
      }
    }
  }
}

async function getGitRemote() {
  try {
    const remoteUrl = execSync("git remote get-url origin", {
      cwd: projectRoot,
      encoding: "utf8",
    }).trim();
    return remoteUrl;
  } catch (error) {
    return null;
  }
}

async function checkVercelCLI() {
  try {
    execSync("vercel --version", {
      stdio: "ignore",
      shell: process.platform === "win32",
    });
    return true;
  } catch (error) {
    return false;
  }
}

async function installVercelCLI() {
  console.log("Installing Vercel CLI...");
  execSync("npm install -g vercel", {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

async function getVercelToken() {
  try {
    // Try to get token from Vercel CLI config
    const configPath = path.join(os.homedir(), ".vercel", "auth.json");
    if (fs.existsSync(configPath)) {
      const authConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
      return authConfig.token;
    }
  } catch (error) {
    console.warn("Could not read Vercel token from config file");
  }

  // Try environment variable
  if (process.env.VERCEL_TOKEN) {
    return process.env.VERCEL_TOKEN;
  }

  // Try to extract from vercel whoami
  try {
    const whoamiOutput = execSync("vercel whoami", {
      encoding: "utf8",
      stdio: "pipe",
    });

    // If we can get whoami, we're logged in, but we need the actual token
    // The token isn't directly exposed, so we'll need to use CLI for some operations
    console.log("✅ Verified Vercel CLI authentication");
    return null; // We'll fall back to CLI operations
  } catch (error) {
    throw new Error(
      "Not logged in to Vercel CLI. Please run this script again to login."
    );
  }
}

async function loginToVercel() {
  console.log("\n🔑 Vercel Login");
  console.log("You can either:");
  console.log("1. Log in to an existing Vercel account");
  console.log("2. Create a new Vercel account during login\n");
  console.log("If creating a new account:");
  console.log('1. Click "Continue with GitHub"');
  console.log("2. Authorize GitHub access");
  console.log("3. Complete the Vercel account setup in your browser");
  console.log("4. Return here once your Vercel account is created\n");
  console.log(
    "\nNote: you may need to cancel this script with ctrl+c and run it again if creating a new vercel account"
  );

  const child = spawn("vercel", ["login"], {
    stdio: "inherit",
  });

  await new Promise((resolve, reject) => {
    child.on("close", (code) => {
      resolve();
    });
  });

  console.log("\n📱 Waiting for login to complete...");
  console.log(
    "If you're creating a new account, please complete the Vercel account setup in your browser first."
  );

  for (let i = 0; i < 150; i++) {
    try {
      execSync("vercel whoami", { stdio: "ignore" });
      console.log("✅ Successfully logged in to Vercel!");
      return true;
    } catch (error) {
      if (error.message.includes("Account not found")) {
        console.log("ℹ️  Waiting for Vercel account setup to complete...");
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  console.error("\n❌ Login timed out. Please ensure you have:");
  console.error("1. Completed the Vercel account setup in your browser");
  console.error("2. Authorized the GitHub integration");
  console.error("Then try running this script again.");
  return false;
}

async function setVercelEnvVarSDK(vercelClient, projectId, key, value) {
  try {
    let processedValue;
    if (typeof value === "object") {
      processedValue = JSON.stringify(value);
    } else {
      processedValue = value.toString();
    }

    // Get existing environment variables
    const existingVars = await vercelClient.projects.getEnvironmentVariables({
      idOrName: projectId,
    });

    const existingVar = existingVars.envs?.find(
      (env) => env.key === key && env.target?.includes("production")
    );

    if (existingVar) {
      // Update existing variable
      await vercelClient.projects.editEnvironmentVariable({
        idOrName: projectId,
        id: existingVar.id,
        requestBody: {
          value: processedValue,
          target: ["production"],
        },
      });
      console.log(`✅ Updated environment variable: ${key}`);
    } else {
      // Create new variable
      await vercelClient.projects.createEnvironmentVariable({
        idOrName: projectId,
        requestBody: {
          key: key,
          value: processedValue,
          type: "encrypted",
          target: ["production"],
        },
      });
      console.log(`✅ Created environment variable: ${key}`);
    }

    return true;
  } catch (error) {
    console.warn(
      `⚠️  Warning: Failed to set environment variable ${key}:`,
      error.message
    );
    return false;
  }
}

async function setVercelEnvVarCLI(key, value, projectRoot) {
  try {
    // Remove existing env var
    try {
      execSync(`vercel env rm ${key} production -y`, {
        cwd: projectRoot,
        stdio: "ignore",
        env: process.env,
      });
    } catch (error) {
      // Ignore errors from removal
    }

    let processedValue;
    if (typeof value === "object") {
      processedValue = JSON.stringify(value);
    } else {
      processedValue = value.toString();
    }

    // Create temporary file
    const tempFilePath = path.join(projectRoot, `${key}_temp.txt`);
    fs.writeFileSync(tempFilePath, processedValue, "utf8");

    // Use appropriate command based on platform
    let command;
    if (process.platform === "win32") {
      command = `type "${tempFilePath}" | vercel env add ${key} production`;
    } else {
      command = `cat "${tempFilePath}" | vercel env add ${key} production`;
    }

    execSync(command, {
      cwd: projectRoot,
      stdio: "pipe", // Changed from 'inherit' to avoid interactive prompts
      shell: true,
      env: process.env,
    });

    fs.unlinkSync(tempFilePath);
    console.log(`✅ Set environment variable: ${key}`);
    return true;
  } catch (error) {
    const tempFilePath = path.join(projectRoot, `${key}_temp.txt`);
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }
    console.warn(
      `⚠️  Warning: Failed to set environment variable ${key}:`,
      error.message
    );
    return false;
  }
}

async function setEnvironmentVariables(
  vercelClient,
  projectId,
  envVars,
  projectRoot
) {
  console.log("\n📝 Setting up environment variables...");

  const results = [];

  for (const [key, value] of Object.entries(envVars)) {
    if (!value) continue;

    let success = false;

    // Try SDK approach first if we have a Vercel client
    if (vercelClient && projectId) {
      success = await setVercelEnvVarSDK(vercelClient, projectId, key, value);
    }

    // Fallback to CLI approach
    if (!success) {
      success = await setVercelEnvVarCLI(key, value, projectRoot);
    }

    results.push({ key, success });
  }

  // Report results
  const failed = results.filter((r) => !r.success);
  if (failed.length > 0) {
    console.warn(`\n⚠️  Failed to set ${failed.length} environment variables:`);
    failed.forEach((r) => console.warn(`   - ${r.key}`));
    console.warn(
      "\nYou may need to set these manually in the Vercel dashboard."
    );
  }

  return results;
}

async function waitForDeployment(vercelClient, projectId, maxWaitTime = 300000) { // 5 minutes
  console.log('\n⏳ Waiting for deployment to complete...');
  const startTime = Date.now();
  
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const deployments = await vercelClient.deployments.list({
        projectId: projectId,
        limit: 1
      });
      
      if (deployments.deployments?.[0]) {
        const deployment = deployments.deployments[0];
        console.log(`📊 Deployment status: ${deployment.state}`);
        
        if (deployment.state === 'READY') {
          console.log('✅ Deployment completed successfully!');
          return deployment;
        } else if (deployment.state === 'ERROR') {
          throw new Error(`Deployment failed with state: ${deployment.state}`);
        } else if (deployment.state === 'CANCELED') {
          throw new Error('Deployment was canceled');
        }
        
        // Still building, wait and check again
        await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      } else {
        console.log('⏳ No deployment found yet, waiting...');
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    } catch (error) {
      console.warn('⚠️  Could not check deployment status:', error.message);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
  
  throw new Error('Deployment timed out after 5 minutes');
}

async function deployToVercel(useGitHub = false) {
  try {
    console.log("\n🚀 Deploying to Vercel...");

    // Ensure vercel.json exists
    const vercelConfigPath = path.join(projectRoot, "vercel.json");
    if (!fs.existsSync(vercelConfigPath)) {
      console.log("📝 Creating vercel.json configuration...");
      fs.writeFileSync(
        vercelConfigPath,
        JSON.stringify(
          {
            buildCommand: "next build",
            framework: "nextjs",
          },
          null,
          2
        )
      );
    }

    // Set up Vercel project
    console.log('\n📦 Setting up Vercel project...');
    console.log('An initial deployment is required to get an assigned domain that can be used in the mini app manifest\n');
    console.log('\n⚠️ Note: choosing a longer, more unique project name will help avoid conflicts with other existing domains\n');
    
    // Use spawn instead of execSync for better error handling
    const { spawn } = await import('child_process');
    const vercelSetup = spawn('vercel', [], { 
      cwd: projectRoot,
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    await new Promise((resolve, reject) => {
      vercelSetup.on('close', (code) => {
        if (code === 0 || code === null) {
          console.log('✅ Vercel project setup completed');
          resolve();
        } else {
          console.log('⚠️  Vercel setup command completed (this is normal)');
          resolve(); // Don't reject, as this is often expected
        }
      });
      
      vercelSetup.on('error', (error) => {
        console.log('⚠️  Vercel setup command completed (this is normal)');
        resolve(); // Don't reject, as this is often expected
      });
    });

    // Wait a moment for project files to be written
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Load project info
    let projectId;
    try {
      const projectJson = JSON.parse(fs.readFileSync('.vercel/project.json', 'utf8'));
      projectId = projectJson.projectId;
    } catch (error) {
      throw new Error('Failed to load project info. Please ensure the Vercel project was created successfully.');
    }

    // Get Vercel token and initialize SDK client
    let vercelClient = null;
    try {
      const token = await getVercelToken();
      if (token) {
        vercelClient = new Vercel({
          bearerToken: token,
        });
        console.log("✅ Initialized Vercel SDK client");
      }
    } catch (error) {
      console.warn(
        "⚠️  Could not initialize Vercel SDK, falling back to CLI operations"
      );
    }

    // Get project details
    console.log("\n🔍 Getting project details...");
    let domain;
    let projectName;

    if (vercelClient) {
      try {
        const project = await vercelClient.projects.get({
          idOrName: projectId,
        });
        projectName = project.name;
        domain = `${projectName}.vercel.app`;
        console.log("🌐 Using project name for domain:", domain);
      } catch (error) {
        console.warn(
          "⚠️  Could not get project details via SDK, using CLI fallback"
        );
      }
    }

    // Fallback to CLI method if SDK failed
    if (!domain) {
      try {
        const inspectOutput = execSync(`vercel project inspect ${projectId} 2>&1`, {
          cwd: projectRoot,
          encoding: 'utf8'
        });

        const nameMatch = inspectOutput.match(/Name\s+([^\n]+)/);
        if (nameMatch) {
          projectName = nameMatch[1].trim();
          domain = `${projectName}.vercel.app`;
          console.log("🌐 Using project name for domain:", domain);
        } else {
          const altMatch = inspectOutput.match(/Found Project [^/]+\/([^\n]+)/);
          if (altMatch) {
            projectName = altMatch[1].trim();
            domain = `${projectName}.vercel.app`;
            console.log('🌐 Using project name for domain:', domain);
          } else {
            console.warn('⚠️  Could not determine project name from inspection, using fallback');
            // Use a fallback domain based on project ID
            domain = `project-${projectId.slice(-8)}.vercel.app`;
            console.log('🌐 Using fallback domain:', domain);
          }
        }
      } catch (error) {
        console.warn('⚠️  Could not inspect project, using fallback domain');
        // Use a fallback domain based on project ID
        domain = `project-${projectId.slice(-8)}.vercel.app`;
        console.log('🌐 Using fallback domain:', domain);
      }
    }

    // Generate mini app metadata
    console.log("\n🔨 Generating mini app metadata...");

    const webhookUrl =
      process.env.NEYNAR_API_KEY && process.env.NEYNAR_CLIENT_ID
        ? `https://api.neynar.com/f/app/${process.env.NEYNAR_CLIENT_ID}/event`
        : `https://${domain}/api/webhook`;

    const miniAppMetadata = await generateFarcasterMetadata(domain, webhookUrl);
    console.log("✅ Mini app metadata generated");

    // Prepare environment variables
    const nextAuthSecret =
      process.env.NEXTAUTH_SECRET || crypto.randomBytes(32).toString("hex");
    const vercelEnv = {
      NEXTAUTH_SECRET: nextAuthSecret,
      AUTH_SECRET: nextAuthSecret,
      NEXTAUTH_URL: `https://${domain}`,
      NEXT_PUBLIC_URL: `https://${domain}`,

      ...(process.env.NEYNAR_API_KEY && {
        NEYNAR_API_KEY: process.env.NEYNAR_API_KEY,
      }),
      ...(process.env.NEYNAR_CLIENT_ID && {
        NEYNAR_CLIENT_ID: process.env.NEYNAR_CLIENT_ID,
      }),
      ...(miniAppMetadata && { MINI_APP_METADATA: miniAppMetadata }),

      ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) =>
          key.startsWith("NEXT_PUBLIC_")
        )
      ),
    };

    // Set environment variables
    await setEnvironmentVariables(
      vercelClient,
      projectId,
      vercelEnv,
      projectRoot
    );

    // Deploy the project
    if (useGitHub) {
      console.log("\nSetting up GitHub integration...");
      execSync("vercel link", {
        cwd: projectRoot,
        stdio: "inherit",
        env: process.env,
      });
      console.log("\n📦 Deploying with GitHub integration...");
    } else {
      console.log("\n📦 Deploying local code directly...");
    }

    // Use spawn for better control over the deployment process
    const vercelDeploy = spawn('vercel', ['deploy', '--prod'], { 
      cwd: projectRoot,
      stdio: "inherit",
      env: process.env,
    });

    await new Promise((resolve, reject) => {
      vercelDeploy.on('close', (code) => {
        if (code === 0) {
          console.log('✅ Vercel deployment command completed');
          resolve();
        } else {
          console.error(`❌ Vercel deployment failed with code: ${code}`);
          reject(new Error(`Vercel deployment failed with exit code: ${code}`));
        }
      });
      
      vercelDeploy.on('error', (error) => {
        console.error('❌ Vercel deployment error:', error.message);
        reject(error);
      });
    });

    // Wait for deployment to actually complete
    let deployment;
    if (vercelClient) {
      try {
        deployment = await waitForDeployment(vercelClient, projectId);
      } catch (error) {
        console.warn('⚠️  Could not verify deployment completion:', error.message);
        console.log('ℹ️  Proceeding with domain verification...');
      }
    }

    // Verify actual domain after deployment
    console.log("\n🔍 Verifying deployment domain...");

    let actualDomain = domain;
    if (vercelClient && deployment) {
      try {
        actualDomain = deployment.url || domain;
        console.log('🌐 Verified actual domain:', actualDomain);
      } catch (error) {
        console.warn(
          "⚠️  Could not verify domain via SDK, using assumed domain"
        );
      }
    }

    // Update environment variables if domain changed
    if (actualDomain !== domain) {
      console.log("🔄 Updating environment variables with correct domain...");

      const webhookUrl =
        process.env.NEYNAR_API_KEY && process.env.NEYNAR_CLIENT_ID
          ? `https://api.neynar.com/f/app/${process.env.NEYNAR_CLIENT_ID}/event`
          : `https://${actualDomain}/api/webhook`;

      const updatedEnv = {
        NEXTAUTH_URL: `https://${actualDomain}`,
        NEXT_PUBLIC_URL: `https://${actualDomain}`,
      };

      if (miniAppMetadata) {
        const updatedMetadata = await generateFarcasterMetadata(actualDomain, fid, await validateSeedPhrase(process.env.SEED_PHRASE), process.env.SEED_PHRASE, webhookUrl);
        updatedEnv.MINI_APP_METADATA = updatedMetadata;
      }

      await setEnvironmentVariables(vercelClient, projectId, updatedEnv, projectRoot);

      console.log('\n📦 Redeploying with correct domain...');
      const vercelRedeploy = spawn('vercel', ['deploy', '--prod'], { 
        cwd: projectRoot,
        stdio: "inherit",
        env: process.env,
      });

      await new Promise((resolve, reject) => {
        vercelRedeploy.on('close', (code) => {
          if (code === 0) {
            console.log('✅ Redeployment completed');
            resolve();
          } else {
            console.error(`❌ Redeployment failed with code: ${code}`);
            reject(new Error(`Redeployment failed with exit code: ${code}`));
          }
        });
        
        vercelRedeploy.on('error', (error) => {
          console.error('❌ Redeployment error:', error.message);
          reject(error);
        });
      });
      
      domain = actualDomain;
    }

    console.log("\n✨ Deployment complete! Your mini app is now live at:");
    console.log(`🌐 https://${domain}`);
    console.log(
      "\n📝 You can manage your project at https://vercel.com/dashboard"
    );
  } catch (error) {
    console.error("\n❌ Deployment failed:", error.message);
    process.exit(1);
  }
}

async function main() {
  try {
    console.log("🚀 Vercel Mini App Deployment (SDK Edition)");
    console.log(
      "This script will deploy your mini app to Vercel using the Vercel SDK."
    );
    console.log("\nThe script will:");
    console.log("1. Check for required environment variables");
    console.log("2. Set up a Vercel project (new or existing)");
    console.log("3. Configure environment variables in Vercel using SDK");
    console.log("4. Deploy and build your mini app\n");

    // Check if @vercel/sdk is installed
    try {
      await import("@vercel/sdk");
    } catch (error) {
      console.log("📦 Installing @vercel/sdk...");
      execSync("npm install @vercel/sdk", {
        cwd: projectRoot,
        stdio: "inherit",
      });
      console.log("✅ @vercel/sdk installed successfully");
    }

    await checkRequiredEnvVars();

    const remoteUrl = await getGitRemote();
    let useGitHub = false;

    if (remoteUrl) {
      console.log("\n📦 Found GitHub repository:", remoteUrl);
      const { useGitHubDeploy } = await inquirer.prompt([
        {
          type: "confirm",
          name: "useGitHubDeploy",
          message: "Would you like to deploy from the GitHub repository?",
          default: true,
        },
      ]);
      useGitHub = useGitHubDeploy;
    } else {
      console.log("\n⚠️  No GitHub repository found.");
      const { action } = await inquirer.prompt([
        {
          type: "list",
          name: "action",
          message: "What would you like to do?",
          choices: [
            { name: "Deploy local code directly", value: "deploy" },
            { name: "Set up GitHub repository first", value: "setup" },
          ],
          default: "deploy",
        },
      ]);

      if (action === "setup") {
        console.log("\n👋 Please set up your GitHub repository first:");
        console.log("1. Create a new repository on GitHub");
        console.log("2. Run these commands:");
        console.log("   git remote add origin <your-repo-url>");
        console.log("   git push -u origin main");
        console.log("\nThen run this script again to deploy.");
        process.exit(0);
      }
    }

    if (!(await checkVercelCLI())) {
      console.log("Vercel CLI not found. Installing...");
      await installVercelCLI();
    }

    if (!(await loginToVercel())) {
      console.error("\n❌ Failed to log in to Vercel. Please try again.");
      process.exit(1);
    }

    await deployToVercel(useGitHub);
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    process.exit(1);
  }
}

main();

```

# scripts/dev.js

```js
import localtunnel from 'localtunnel';
import { spawn } from 'child_process';
import { createServer } from 'net';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config({ path: '.env.local' });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(path.normalize(path.join(__dirname, '..')));

let tunnel;
let nextDev;
let isCleaningUp = false;

// Parse command line arguments for port
const args = process.argv.slice(2);
let port = 3000; // default port

// Look for --port=XXXX, --port XXXX, -p=XXXX, or -p XXXX
args.forEach((arg, index) => {
  if (arg.startsWith('--port=')) {
    port = parseInt(arg.split('=')[1]);
  } else if (arg === '--port' && args[index + 1]) {
    port = parseInt(args[index + 1]);
  } else if (arg.startsWith('-p=')) {
    port = parseInt(arg.split('=')[1]);
  } else if (arg === '-p' && args[index + 1]) {
    port = parseInt(args[index + 1]);
  }
});

async function checkPort(port) {
  return new Promise((resolve) => {
    const server = createServer();
    
    server.once('error', () => {
      resolve(true); // Port is in use
    });
    
    server.once('listening', () => {
      server.close();
      resolve(false); // Port is free
    });
    
    server.listen(port);
  });
}

async function killProcessOnPort(port) {
  try {
    if (process.platform === 'win32') {
      // Windows: Use netstat to find the process
      const netstat = spawn('netstat', ['-ano', '|', 'findstr', `:${port}`]);
      netstat.stdout.on('data', (data) => {
        const match = data.toString().match(/\s+(\d+)$/);
        if (match) {
          const pid = match[1];
          spawn('taskkill', ['/F', '/PID', pid]);
        }
      });
      await new Promise((resolve) => netstat.on('close', resolve));
    } else {
      // Unix-like systems: Use lsof
      const lsof = spawn('lsof', ['-ti', `:${port}`]);
      lsof.stdout.on('data', (data) => {
        data.toString().split('\n').forEach(pid => {
          if (pid) {
            try {
              process.kill(parseInt(pid), 'SIGKILL');
            } catch (e) {
              if (e.code !== 'ESRCH') throw e;
            }
          }
        });
      });
      await new Promise((resolve) => lsof.on('close', resolve));
    }
  } catch (e) {
    // Ignore errors if no process found
  }
}

async function startDev() {
  // Check if the specified port is already in use
  const isPortInUse = await checkPort(port);
  if (isPortInUse) {
    console.error(`Port ${port} is already in use. To find and kill the process using this port:\n\n` +
      (process.platform === 'win32' 
        ? `1. Run: netstat -ano | findstr :${port}\n` +
          '2. Note the PID (Process ID) from the output\n' +
          '3. Run: taskkill /PID <PID> /F\n'
        : `On macOS/Linux, run:\nnpm run cleanup\n`) +
      '\nThen try running this command again.');
    process.exit(1);
  }

  const useTunnel = process.env.USE_TUNNEL === 'true';
  let miniAppUrl;

  if (useTunnel) {
    // Start localtunnel and get URL
    tunnel = await localtunnel({ port: port });
    let ip;
    try {
      ip = await fetch('https://ipv4.icanhazip.com').then(res => res.text()).then(ip => ip.trim());
    } catch (error) {
      console.error('Error getting IP address:', error);
    }

    miniAppUrl = tunnel.url;
    console.log(`
🌐 Local tunnel URL: ${tunnel.url}

💻 To test on desktop:
   1. Open the localtunnel URL in your browser: ${tunnel.url}
   2. Enter your IP address in the password field${ip ? `: ${ip}` : ''} (note that this IP may be incorrect if you are using a VPN)
   3. Click "Click to Submit" -- your mini app should now load in the browser
   4. Navigate to the Warpcast Mini App Developer Tools: https://warpcast.com/~/developers
   5. Enter your mini app URL: ${tunnel.url}
   6. Click "Preview" to launch your mini app within Warpcast (note that it may take ~10 seconds to load)


❗️ You will not be able to load your mini app in Warpcast until    ❗️
❗️ you submit your IP address in the localtunnel password field ❗️


📱 To test in Warpcast mobile app:
   1. Open Warpcast on your phone
   2. Go to Settings > Developer > Mini Apps
   4. Enter this URL: ${tunnel.url}
   5. Click "Preview" (note that it may take ~10 seconds to load)
`);
  } else {
    miniAppUrl = `http://localhost:${port}`;
    console.log(`
💻 To test your mini app:
   1. Open the Warpcast Mini App Developer Tools: https://warpcast.com/~/developers
   2. Scroll down to the "Preview Mini App" tool
   3. Enter this URL: ${miniAppUrl}
   4. Click "Preview" to test your mini app (note that it may take ~5 seconds to load the first time)
`);
  }
  
  // Start next dev with appropriate configuration
  const nextBin = path.normalize(path.join(projectRoot, 'node_modules', '.bin', 'next'));

  nextDev = spawn(nextBin, ['dev', '-p', port.toString()], {
    stdio: 'inherit',
    env: { ...process.env, NEXT_PUBLIC_URL: miniAppUrl, NEXTAUTH_URL: miniAppUrl },
    cwd: projectRoot,
    shell: process.platform === 'win32' // Add shell option for Windows
  });

  // Handle cleanup
  const cleanup = async () => {
    if (isCleaningUp) return;
    isCleaningUp = true;

    console.log('\n\nShutting down...');

    try {
      if (nextDev) {
        try {
          // Kill the main process first
          nextDev.kill('SIGKILL');
          // Then kill any remaining child processes in the group
          if (nextDev?.pid) {
            try {
              process.kill(-nextDev.pid);
            } catch (e) {
              // Ignore ESRCH errors when killing process group
              if (e.code !== 'ESRCH') throw e;
            }
          }
          console.log('🛑 Next.js dev server stopped');
        } catch (e) {
          // Ignore errors when killing nextDev
          console.log('Note: Next.js process already terminated');
        }
      }
      
      if (tunnel) {
        try {
          await tunnel.close();
          console.log('🌐 Tunnel closed');
        } catch (e) {
          console.log('Note: Tunnel already closed');
        }
      }

      // Force kill any remaining processes on the specified port
      await killProcessOnPort(port);
    } catch (error) {
      console.error('Error during cleanup:', error);
    } finally {
      process.exit(0);
    }
  };

  // Handle process termination
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', cleanup);
  if (tunnel) {
    tunnel.on('close', cleanup);
  }
}

startDev().catch(console.error); 
```

# src/app/.well-known/farcaster.json/route.ts

```ts
import { NextResponse } from 'next/server';
import { getFarcasterMetadata } from '../../../lib/utils';

export async function GET() {
  try {
    const config = await getFarcasterMetadata();
    return NextResponse.json(config);
  } catch (error) {
    console.error('Error generating metadata:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

```

# src/app/api/auth/[...nextauth]/route.ts

```ts
import NextAuth from "next-auth"
import { authOptions } from "~/auth"

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }

```

# src/app/api/best-friends/route.ts

```ts
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const apiKey = process.env.NEYNAR_API_KEY;
  const { searchParams } = new URL(request.url);
  const fid = searchParams.get('fid');
  
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Neynar API key is not configured. Please add NEYNAR_API_KEY to your environment variables.' },
      { status: 500 }
    );
  }

  if (!fid) {
    return NextResponse.json(
      { error: 'FID parameter is required' },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `https://api.neynar.com/v2/farcaster/user/best_friends?fid=${fid}&limit=3`,
      {
        headers: {
          "x-api-key": apiKey,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Neynar API error: ${response.statusText}`);
    }

    const { users } = await response.json() as { users: { user: { fid: number; username: string } }[] };

    return NextResponse.json({ bestFriends: users });
  } catch (error) {
    console.error('Failed to fetch best friends:', error);
    return NextResponse.json(
      { error: 'Failed to fetch best friends. Please check your Neynar API key and try again.' },
      { status: 500 }
    );
  }
} 
```

# src/app/api/games/create/route.ts

```ts
// src/app/api/games/create/route.ts

// src/app/api/games/create/route.ts

import { NextResponse } from 'next/server';

// For now, we'll store games in memory
// Later, you can replace this with a real database (Supabase, Postgres, etc.)
const games: any[] = [];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, duration, depositAmount, creatorFid } = body;

    // Create new game
    const game = {
      id: Math.random().toString(36).substring(7), // Simple ID generation
      name,
      duration, // in days
      depositAmount,
      creatorFid,
      players: [{
        fid: creatorFid,
        depositAmount,
        hasDeposited: false // Will be true when they actually deposit
      }],
      status: 'pending', // pending | active | completed
      createdAt: new Date().toISOString(),
      startsAt: null, // Will be set when all players have joined
      endsAt: null, // Will be calculated from startsAt + duration
      totalPot: 0,
      currentYield: 0,
      winner: null
    };

    games.push(game);

    return NextResponse.json({ 
      success: true, 
      game,
      inviteCode: game.id // Players can join with this code
    });

  } catch (error) {
    console.error('Error creating game:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create game' },
      { status: 500 }
    );
  }
}

// Get all games (for testing)
export async function GET() {
  return NextResponse.json({ games });
}
```

# src/app/api/games/join/route.ts

```ts
// src/app/api/games/join/route.ts

import { NextResponse } from 'next/server';

// This should be imported from a shared location in a real app
declare const games: any[];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { inviteCode, playerFid } = body;

    // Find the game
    const game = games.find(g => g.id === inviteCode);
    
    if (!game) {
      return NextResponse.json(
        { success: false, error: 'Game not found' },
        { status: 404 }
      );
    }

    if (game.status !== 'pending') {
      return NextResponse.json(
        { success: false, error: 'Game has already started' },
        { status: 400 }
      );
    }

    // Check if player already joined
    const existingPlayer = game.players.find((p: any) => p.fid === playerFid);
    if (existingPlayer) {
      return NextResponse.json(
        { success: false, error: 'You already joined this game' },
        { status: 400 }
      );
    }

    // Add player to game
    game.players.push({
      fid: playerFid,
      depositAmount: game.depositAmount,
      hasDeposited: false
    });

    return NextResponse.json({ 
      success: true, 
      game,
      message: `Joined ${game.name}! Deposit ${game.depositAmount} to start playing.`
    });

  } catch (error) {
    console.error('Error joining game:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to join game' },
      { status: 500 }
    );
  }
}
```

# src/app/api/opengraph-image/route.tsx

```tsx
import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getNeynarUser } from "~/lib/neynar";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fid = searchParams.get('fid');

  const user = fid ? await getNeynarUser(Number(fid)) : null;

  return new ImageResponse(
    (
      <div tw="flex h-full w-full flex-col justify-center items-center relative bg-primary">
        {user?.pfp_url && (
          <div tw="flex w-96 h-96 rounded-full overflow-hidden mb-8 border-8 border-white">
            <img src={user.pfp_url} alt="Profile" tw="w-full h-full object-cover" />
          </div>
        )}
        <h1 tw="text-8xl text-white">{user?.display_name ? `Hello from ${user.display_name ?? user.username}!` : 'Hello!'}</h1>
        <p tw="text-5xl mt-4 text-white opacity-80">Powered by Neynar 🪐</p>
      </div>
    ),
    {
      width: 1200,
      height: 800,
    }
  );
}
```

# src/app/api/send-notification/route.ts

```ts
import { notificationDetailsSchema } from "@farcaster/miniapp-sdk";
import { NextRequest } from "next/server";
import { z } from "zod";
import { setUserNotificationDetails } from "~/lib/kv";
import { sendMiniAppNotification } from "~/lib/notifs";
import { sendNeynarMiniAppNotification } from "~/lib/neynar";

const requestSchema = z.object({
  fid: z.number(),
  notificationDetails: notificationDetailsSchema,
});

export async function POST(request: NextRequest) {
  // If Neynar is enabled, we don't need to store notification details
  // as they will be managed by Neynar's system
  const neynarEnabled = process.env.NEYNAR_API_KEY && process.env.NEYNAR_CLIENT_ID;

  const requestJson = await request.json();
  const requestBody = requestSchema.safeParse(requestJson);

  if (requestBody.success === false) {
    return Response.json(
      { success: false, errors: requestBody.error.errors },
      { status: 400 }
    );
  }

  // Only store notification details if not using Neynar
  if (!neynarEnabled) {
    await setUserNotificationDetails(
      Number(requestBody.data.fid),
      requestBody.data.notificationDetails
    );
  }

  // Use appropriate notification function based on Neynar status
  const sendNotification = neynarEnabled ? sendNeynarMiniAppNotification : sendMiniAppNotification;
  const sendResult = await sendNotification({
    fid: Number(requestBody.data.fid),
    title: "Test notification",
    body: "Sent at " + new Date().toISOString(),
  });

  if (sendResult.state === "error") {
    return Response.json(
      { success: false, error: sendResult.error },
      { status: 500 }
    );
  } else if (sendResult.state === "rate_limit") {
    return Response.json(
      { success: false, error: "Rate limited" },
      { status: 429 }
    );
  }

  return Response.json({ success: true });
}

```

# src/app/api/users/route.ts

```ts
import { NeynarAPIClient } from '@neynar/nodejs-sdk';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const apiKey = process.env.NEYNAR_API_KEY;
  const { searchParams } = new URL(request.url);
  const fids = searchParams.get('fids');
  
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Neynar API key is not configured. Please add NEYNAR_API_KEY to your environment variables.' },
      { status: 500 }
    );
  }

  if (!fids) {
    return NextResponse.json(
      { error: 'FIDs parameter is required' },
      { status: 400 }
    );
  }

  try {
    const neynar = new NeynarAPIClient({ apiKey });
    const fidsArray = fids.split(',').map(fid => parseInt(fid.trim()));
    
    const { users } = await neynar.fetchBulkUsers({
      fids: fidsArray,
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error('Failed to fetch users:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users. Please check your Neynar API key and try again.' },
      { status: 500 }
    );
  }
}

```

# src/app/api/webhook/route.ts

```ts
import {
  ParseWebhookEvent,
  parseWebhookEvent,
  verifyAppKeyWithNeynar,
} from "@farcaster/miniapp-node";
import { NextRequest } from "next/server";
import { APP_NAME } from "~/lib/constants";
import {
  deleteUserNotificationDetails,
  setUserNotificationDetails,
} from "~/lib/kv";
import { sendMiniAppNotification } from "~/lib/notifs";

export async function POST(request: NextRequest) {
  // If Neynar is enabled, we don't need to handle webhooks here
  // as they will be handled by Neynar's webhook endpoint
  const neynarEnabled = process.env.NEYNAR_API_KEY && process.env.NEYNAR_CLIENT_ID;
  if (neynarEnabled) {
    return Response.json({ success: true });
  }

  const requestJson = await request.json();

  let data;
  try {
    data = await parseWebhookEvent(requestJson, verifyAppKeyWithNeynar);
  } catch (e: unknown) {
    const error = e as ParseWebhookEvent.ErrorType;

    switch (error.name) {
      case "VerifyJsonFarcasterSignature.InvalidDataError":
      case "VerifyJsonFarcasterSignature.InvalidEventDataError":
        // The request data is invalid
        return Response.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      case "VerifyJsonFarcasterSignature.InvalidAppKeyError":
        // The app key is invalid
        return Response.json(
          { success: false, error: error.message },
          { status: 401 }
        );
      case "VerifyJsonFarcasterSignature.VerifyAppKeyError":
        // Internal error verifying the app key (caller may want to try again)
        return Response.json(
          { success: false, error: error.message },
          { status: 500 }
        );
    }
  }

  const fid = data.fid;
  const event = data.event;

  // Only handle notifications if Neynar is not enabled
  // When Neynar is enabled, notifications are handled through their webhook
  switch (event.event) {
    case "frame_added":
      if (event.notificationDetails) {
        await setUserNotificationDetails(fid, event.notificationDetails);
        await sendMiniAppNotification({
          fid,
          title: `Welcome to ${APP_NAME}`,
          body: "Mini app is now added to your client",
        });
      } else {
        await deleteUserNotificationDetails(fid);
      }
      break;

    case "frame_removed":
      await deleteUserNotificationDetails(fid);
      break;

    case "notifications_enabled":
      await setUserNotificationDetails(fid, event.notificationDetails);
      await sendMiniAppNotification({
        fid,
        title: `Welcome to ${APP_NAME}`,
        body: "Notifications are now enabled",
      });
      break;

    case "notifications_disabled":
      await deleteUserNotificationDetails(fid);
      break;
  }

  return Response.json({ success: true });
}

```

# src/app/app.tsx

```tsx
"use client";

import dynamic from "next/dynamic";
import { APP_NAME } from "~/lib/constants";

// note: dynamic import is required for components that use the Frame SDK
const AppComponent = dynamic(() => import("~/components/App"), {
  ssr: false,
});

export default function App(
  { title }: { title?: string } = { title: APP_NAME }
) {
  return <AppComponent title={title} />;
}

```

# src/app/favicon.ico

This is a binary file of the type: Binary

# src/app/globals.css

```css
/**
 * DESIGN SYSTEM - DO NOT EDIT UNLESS NECESSARY
 * 
 * This file contains the centralized design system for the mini app.
 * These component classes establish the visual consistency across all components.
 * 
 * ⚠️  AI SHOULD NOT NORMALLY EDIT THIS FILE ⚠️
 * 
 * Instead of modifying these classes, AI should:
 * 1. Use existing component classes (e.g., .btn, .card, .input)
 * 2. Use Tailwind utilities for one-off styling
 * 3. Create new React components rather than new CSS classes
 * 4. Only edit this file for specific bug fixes or accessibility improvements
 * 
 * When AI needs to style something:
 * ✅ Good: <button className="btn btn-primary">Click me</button>
 * ✅ Good: <div className="bg-primary text-white px-4 py-2 rounded">Custom</div>
 * ❌ Bad: Adding new CSS classes here for component-specific styling
 * 
 * This design system is intentionally minimal to prevent bloat and maintain consistency.
 */

@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}

body {
  color: var(--foreground);
  background: var(--background);
  font-family: 'Inter', Helvetica, Arial, sans-serif;
}

* {
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE and Edge */
}

*::-webkit-scrollbar {
  display: none;
}

@layer base {
  :root {
    --radius: 0.5rem;
  }
}

@layer components {
  /* Global container styles for consistent layout */
  .container {
    @apply mx-auto max-w-md px-4;
  }
  
  .container-wide {
    @apply mx-auto max-w-lg px-4;
  }
  
  .container-narrow {
    @apply mx-auto max-w-sm px-4;
  }

  /* Global card styles */
  .card {
    @apply bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm;
  }
  
  .card-primary {
    @apply bg-primary/10 border-primary/20;
  }

  /* Global button styles */
  .btn {
    @apply inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none;
  }
  
  .btn-primary {
    @apply bg-primary text-white hover:bg-primary-dark focus:ring-primary;
  }
  
  .btn-secondary {
    @apply bg-secondary text-gray-900 hover:bg-gray-200 focus:ring-gray-500 dark:bg-secondary-dark dark:text-gray-100 dark:hover:bg-gray-600;
  }
  
  .btn-outline {
    @apply border border-gray-300 bg-transparent hover:bg-gray-50 focus:ring-gray-500 dark:border-gray-600 dark:hover:bg-gray-800;
  }

  /* Global input styles */
  .input {
    @apply block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-400;
  }

  /* Global loading spinner */
  .spinner {
    @apply animate-spin rounded-full border-2 border-gray-300 border-t-primary;
  }
  
  .spinner-primary {
    @apply animate-spin rounded-full border-2 border-white border-t-transparent;
  }

  /* Global focus styles */
  .focus-ring {
    @apply focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2;
  }
}

```

# src/app/layout.tsx

```tsx
import type { Metadata } from "next";

import { getSession } from "~/auth"
import "~/app/globals.css";
import { Providers } from "~/app/providers";
import { APP_NAME, APP_DESCRIPTION } from "~/lib/constants";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {  
  const session = await getSession()

  return (
    <html lang="en">
      <body>
        <Providers session={session}>{children}</Providers>
      </body>
    </html>
  );
}

```

# src/app/page.tsx

```tsx
import { Metadata } from "next";
import App from "./app";
import { APP_NAME, APP_DESCRIPTION, APP_OG_IMAGE_URL } from "~/lib/constants";
import { getMiniAppEmbedMetadata } from "~/lib/utils";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: APP_NAME,
    openGraph: {
      title: APP_NAME,
      description: APP_DESCRIPTION,
      images: [APP_OG_IMAGE_URL],
    },
    other: {
      "fc:frame": JSON.stringify(getMiniAppEmbedMetadata()),
    },
  };
}

export default function Home() {
  return (<App />);
}

```

# src/app/providers.tsx

```tsx
"use client";

import dynamic from "next/dynamic";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { MiniAppProvider } from "@neynar/react";
import { SafeFarcasterSolanaProvider } from "~/components/providers/SafeFarcasterSolanaProvider";
import { ANALYTICS_ENABLED } from "~/lib/constants";

const WagmiProvider = dynamic(
  () => import("~/components/providers/WagmiProvider"),
  {
    ssr: false,
  }
);

export function Providers({ session, children }: { session: Session | null, children: React.ReactNode }) {
  const solanaEndpoint = process.env.SOLANA_RPC_ENDPOINT || "https://solana-rpc.publicnode.com";
  return (
    <SessionProvider session={session}>
      <WagmiProvider>
        <MiniAppProvider analyticsEnabled={ANALYTICS_ENABLED} backButtonEnabled={true}>
          <SafeFarcasterSolanaProvider endpoint={solanaEndpoint}>
            {children}
          </SafeFarcasterSolanaProvider>
        </MiniAppProvider>
      </WagmiProvider>
    </SessionProvider>
  );
}

```

# src/app/share/[fid]/page.tsx

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_URL, APP_NAME, APP_DESCRIPTION } from "~/lib/constants";
import { getMiniAppEmbedMetadata } from "~/lib/utils";
export const revalidate = 300;

// This is an example of how to generate a dynamically generated share page based on fid:
// Sharing this route e.g. exmaple.com/share/123 will generate a share page for fid 123,
// with the image dynamically generated by the opengraph-image API route.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ fid: string }>;
}): Promise<Metadata> {
  const { fid } = await params;
  const imageUrl = `${APP_URL}/api/opengraph-image?fid=${fid}`;

  return {
    title: `${APP_NAME} - Share`,
    openGraph: {
      title: APP_NAME,
      description: APP_DESCRIPTION,
      images: [imageUrl],
    },
    other: {
      "fc:frame": JSON.stringify(getMiniAppEmbedMetadata(imageUrl)),
    },
  };
}

export default function SharePage() {
  // redirect to home page
  redirect("/");
}

```

# src/auth.ts

```ts
import { AuthOptions, getServerSession } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials";
import { createAppClient, viemConnector } from "@farcaster/auth-client";

declare module "next-auth" {
  interface Session {
    user: {
      fid: number;
    };
  }
}

function getDomainFromUrl(urlString: string | undefined): string {
  if (!urlString) {
    console.warn('NEXTAUTH_URL is not set, using localhost:3000 as fallback');
    return 'localhost:3000';
  }
  try {
    const url = new URL(urlString);
    return url.hostname;
  } catch (error) {
    console.error('Invalid NEXTAUTH_URL:', urlString, error);
    console.warn('Using localhost:3000 as fallback');
    return 'localhost:3000';
  }
}

export const authOptions: AuthOptions = {
    // Configure one or more authentication providers
  providers: [
    CredentialsProvider({
      name: "Sign in with Farcaster",
      credentials: {
        message: {
          label: "Message",
          type: "text",
          placeholder: "0x0",
        },
        signature: {
          label: "Signature",
          type: "text",
          placeholder: "0x0",
        },
        // In a production app with a server, these should be fetched from
        // your Farcaster data indexer rather than have them accepted as part
        // of credentials.
        // question: should these natively use the Neynar API?
        name: {
          label: "Name",
          type: "text",
          placeholder: "0x0",
        },
        pfp: {
          label: "Pfp",
          type: "text",
          placeholder: "0x0",
        },
      },
      async authorize(credentials, req) {
        const csrfToken = req?.body?.csrfToken;
        if (!csrfToken) {
          console.error('CSRF token is missing from request');
          return null;
        }

        const appClient = createAppClient({
          ethereum: viemConnector(),
        });

        const domain = getDomainFromUrl(process.env.NEXTAUTH_URL);

        const verifyResponse = await appClient.verifySignInMessage({
          message: credentials?.message as string,
          signature: credentials?.signature as `0x${string}`,
          domain,
          nonce: csrfToken,
        });
        const { success, fid } = verifyResponse;

        if (!success) {
          return null;
        }

        return {
          id: fid.toString(),
        };
      },
    }),
  ],
  callbacks: {
    session: async ({ session, token }) => {
      if (session?.user) {
        session.user.fid = parseInt(token.sub ?? '');
      }
      return session;
    },
  },
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "none",
        path: "/",
        secure: true
      }
    },
    callbackUrl: {
      name: `next-auth.callback-url`,
      options: {
        sameSite: "none",
        path: "/",
        secure: true
      }
    },
    csrfToken: {
      name: `next-auth.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: "none",
        path: "/",
        secure: true
      }
    }
  }
}

export const getSession = async () => {
  try {
    return await getServerSession(authOptions);
  } catch (error) {
    console.error('Error getting server session:', error);
    return null;
  }
}

```

# src/components/App.tsx

```tsx
"use client";

import { useEffect } from "react";
import { useMiniApp } from "@neynar/react";
import { Header } from "~/components/ui/Header";
import { Footer } from "~/components/ui/Footer";
import { HomeTab, ActionsTab, ContextTab, WalletTab } from "~/components/ui/tabs";
import { USE_WALLET } from "~/lib/constants";
import { useNeynarUser } from "../hooks/useNeynarUser";

// --- Types ---
export enum Tab {
  Home = "home",
  Actions = "actions",
  Context = "context",
  Wallet = "wallet",
}

export interface AppProps {
  title?: string;
}

/**
 * App component serves as the main container for the mini app interface.
 * 
 * This component orchestrates the overall mini app experience by:
 * - Managing tab navigation and state
 * - Handling Farcaster mini app initialization
 * - Coordinating wallet and context state
 * - Providing error handling and loading states
 * - Rendering the appropriate tab content based on user selection
 * 
 * The component integrates with the Neynar SDK for Farcaster functionality
 * and Wagmi for wallet management. It provides a complete mini app
 * experience with multiple tabs for different functionality areas.
 * 
 * Features:
 * - Tab-based navigation (Home, Actions, Context, Wallet)
 * - Farcaster mini app integration
 * - Wallet connection management
 * - Error handling and display
 * - Loading states for async operations
 * 
 * @param props - Component props
 * @param props.title - Optional title for the mini app (defaults to "Neynar Starter Kit")
 * 
 * @example
 * \`\`\`tsx
 * <App title="My Mini App" />
 * \`\`\`
 */
export default function App(
  { title }: AppProps = { title: "Neynar Starter Kit" }
) {
  // --- Hooks ---
  const {
    isSDKLoaded,
    context,
    setInitialTab,
    setActiveTab,
    currentTab,
  } = useMiniApp();

  // --- Neynar user hook ---
  const { user: neynarUser } = useNeynarUser(context || undefined);

  // --- Effects ---
  /**
   * Sets the initial tab to "home" when the SDK is loaded.
   * 
   * This effect ensures that users start on the home tab when they first
   * load the mini app. It only runs when the SDK is fully loaded to
   * prevent errors during initialization.
   */
  useEffect(() => {
    if (isSDKLoaded) {
      setInitialTab(Tab.Home);
    }
  }, [isSDKLoaded, setInitialTab]);

  // --- Early Returns ---
  if (!isSDKLoaded) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="spinner h-8 w-8 mx-auto mb-4"></div>
          <p>Loading SDK...</p>
        </div>
      </div>
    );
  }

  // --- Render ---
  return (
    <div
      style={{
        paddingTop: context?.client.safeAreaInsets?.top ?? 0,
        paddingBottom: context?.client.safeAreaInsets?.bottom ?? 0,
        paddingLeft: context?.client.safeAreaInsets?.left ?? 0,
        paddingRight: context?.client.safeAreaInsets?.right ?? 0,
      }}
    >
      {/* Header should be full width */}
      <Header neynarUser={neynarUser} />

      {/* Main content and footer should be centered */}
      <div className="container py-2 pb-20">
        {/* Main title */}
        <h1 className="text-2xl font-bold text-center mb-4">{title}</h1>

        {/* Tab content rendering */}
        {currentTab === Tab.Home && <HomeTab />}
        {currentTab === Tab.Actions && <ActionsTab />}
        {currentTab === Tab.Context && <ContextTab />}
        {currentTab === Tab.Wallet && <WalletTab />}

        {/* Footer with navigation */}
        <Footer activeTab={currentTab as Tab} setActiveTab={setActiveTab} showWallet={USE_WALLET} />
      </div>
    </div>
  );
}


```

# src/components/DepositToVault.tsx

```tsx
import { useState } from "react";
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { VAULT_ADDRESS, VAULT_ABI } from "../lib/evmVault";

// Example ERC-20 testnet addresses (replace with real ones for Sepolia)
const TOKENS = [
  { symbol: "ETH", address: "0x0000000000000000000000000000000000000000" },
  { symbol: "USDC", address: "0x07865c6e87b9f70255377e024ace6630c1eaa37f" }, // Sepolia USDC
  { symbol: "USDT", address: "0x516de3a7a567d81737e3a46ec4ff9cfd1fcb0136" }, // Sepolia USDT
];

export function DepositToVault() {
  const { address, isConnected } = useAccount();
  const [amount, setAmount] = useState("");
  const [token, setToken] = useState(TOKENS[0].address);
  const [txHash, setTxHash] = useState<string | null>(null);

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash ?? undefined });

  const handleDeposit = async () => {
    if (!amount) return;
    if (token === TOKENS[0].address) {
      // ETH deposit
      writeContract(
        {
          address: VAULT_ADDRESS,
          abi: VAULT_ABI,
          functionName: "depositETH",
          value: BigInt(Number(amount) * 1e18),
        },
        {
          onSuccess: (hash) => setTxHash(hash),
        }
      );
    } else {
      // ERC-20 deposit
      writeContract(
        {
          address: VAULT_ADDRESS,
          abi: VAULT_ABI,
          functionName: "depositERC20",
          args: [token, BigInt(Number(amount) * 1e6)], // USDC/USDT usually 6 decimals
        },
        {
          onSuccess: (hash) => setTxHash(hash),
        }
      );
    }
  };

  return (
    <div className="p-4 border rounded mb-4">
      <h3 className="font-semibold mb-2">Deposit to Vault</h3>
      <div className="mb-2">
        <select value={token} onChange={e => setToken(e.target.value)} className="border p-2 rounded mr-2">
          {TOKENS.map(t => (
            <option key={t.address} value={t.address}>{t.symbol}</option>
          ))}
        </select>
        <input
          type="number"
          placeholder={`Amount in ${TOKENS.find(t => t.address === token)?.symbol}`}
          value={amount}
          onChange={e => setAmount(e.target.value)}
          className="border p-2 rounded mr-2"
        />
        <button
          onClick={handleDeposit}
          disabled={!isConnected || isPending}
          className="bg-blue-600 text-white px-4 py-2 rounded"
        >
          {isPending ? "Depositing..." : "Deposit"}
        </button>
      </div>
      {txHash && (
        <div className="mt-2 text-xs">
          {isSuccess ? (
            <span className="text-green-600">Deposit successful!</span>
          ) : (
            <span>Transaction sent: {txHash.slice(0, 10)}...</span>
          )}
        </div>
      )}
    </div>
  );
} 
```

# src/components/GameDeposit.tsx

```tsx
// src/components/GameDeposit.tsx
"use client";

import { useState } from 'react';
import { useAccount, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther } from 'viem';
import { depositFunds } from '~/lib/gameStorageSupabase';
import { Button } from './ui/Button';

interface GameDepositProps {
  gameId: string;
  depositAmount: string; // in ETH/USDC
  playerFid: number;
  onSuccess?: () => void;
}

export function GameDeposit({ gameId, depositAmount, playerFid, onSuccess }: GameDepositProps) {
  const { address, isConnected } = useAccount();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  
  const { 
    sendTransaction,
    isPending: isSending,
    error: sendError
  } = useSendTransaction();

  const { 
    isLoading: isConfirming, 
    isSuccess 
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const handleDeposit = async () => {
    if (!address || !isConnected) return;
    
    try {
      // For demo, we'll send ETH to a dummy address
      // In production, this would be your smart contract
      const GAME_CONTRACT = '0x0000000000000000000000000000000000000001'; // Replace with real contract
      
      // Send transaction
      sendTransaction(
        {
          to: GAME_CONTRACT as `0x${string}`,
          value: parseEther(depositAmount),
        },
        {
          onSuccess: (hash) => {
            setTxHash(hash);
            // Save to database
            depositFunds(gameId, playerFid, address, hash).then(() => {
              onSuccess?.();
            });
          },
        }
      );
    } catch (error) {
      console.error('Deposit error:', error);
    }
  };

  if (!isConnected) {
    return (
      <div className="text-center">
        <p className="text-sm text-gray-600 mb-2">Connect wallet to deposit</p>
        <Button 
          onClick={() => window.location.href = '/?tab=wallet'}
          className="text-sm"
        >
          Go to Wallet Tab
        </Button>
      </div>
    );
  }

  const buttonText = () => {
    if (isSending) return 'Confirm in wallet...';
    if (isConfirming) return 'Depositing...';
    if (isSuccess) return 'Deposit complete! ✅';
    return `Deposit ${depositAmount} ETH`;
  };

  return (
    <div className="space-y-3">
      <div className="text-sm text-gray-600">
        <p>Wallet: {address?.slice(0, 6)}...{address?.slice(-4)}</p>
        <p>Amount: {depositAmount} ETH</p>
      </div>
      
      <Button
        onClick={handleDeposit}
        disabled={isSending || isConfirming || isSuccess}
        isLoading={isSending || isConfirming}
        className="w-full bg-green-600 hover:bg-green-700"
      >
        {buttonText()}
      </Button>
      
      {sendError && (
        <p className="text-red-500 text-sm">
          Error: {sendError.message}
        </p>
      )}
      
      {txHash && (
        <p className="text-xs text-gray-600">
          Tx: {txHash.slice(0, 10)}...
        </p>
      )}
    </div>
  );
}
```

# src/components/providers/SafeFarcasterSolanaProvider.tsx

```tsx
import React, { createContext, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { sdk } from '@farcaster/miniapp-sdk';

const FarcasterSolanaProvider = dynamic(
  () => import('@farcaster/mini-app-solana').then(mod => mod.FarcasterSolanaProvider),
  { ssr: false }
);

type SafeFarcasterSolanaProviderProps = {
  endpoint: string;
  children: React.ReactNode;
};

const SolanaProviderContext = createContext<{ hasSolanaProvider: boolean }>({ hasSolanaProvider: false });

export function SafeFarcasterSolanaProvider({ endpoint, children }: SafeFarcasterSolanaProviderProps) {
  const isClient = typeof window !== "undefined";
  const [hasSolanaProvider, setHasSolanaProvider] = useState<boolean>(false);
  const [checked, setChecked] = useState<boolean>(false);

  useEffect(() => {
    if (!isClient) return;
    let cancelled = false;
    (async () => {
      try {
        const provider = await sdk.wallet.getSolanaProvider();
        if (!cancelled) {
          setHasSolanaProvider(!!provider);
        }
      } catch {
        if (!cancelled) {
          setHasSolanaProvider(false);
        }
      } finally {
        if (!cancelled) {
          setChecked(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isClient]);

  useEffect(() => {
    let errorShown = false;
    const origError = console.error;
    console.error = (...args) => {
      if (
        typeof args[0] === "string" &&
        args[0].includes("WalletConnectionError: could not get Solana provider")
      ) {
        if (!errorShown) {
          origError(...args);
          errorShown = true;
        }
        return;
      }
      origError(...args);
    };
    return () => {
      console.error = origError;
    };
  }, []);

  if (!isClient || !checked) {
    return null;
  }

  return (
    <SolanaProviderContext.Provider value={{ hasSolanaProvider }}>
      {hasSolanaProvider ? (
        <FarcasterSolanaProvider endpoint={endpoint}>
          {children}
        </FarcasterSolanaProvider>
      ) : (
        <>{children}</>
      )}
    </SolanaProviderContext.Provider>
  );
}

export function useHasSolanaProvider() {
  return React.useContext(SolanaProviderContext).hasSolanaProvider;
}

```

# src/components/providers/WagmiProvider.tsx

```tsx
import { createConfig, http, WagmiProvider } from "wagmi";
import { sepolia, baseSepolia } from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { farcasterFrame } from "@farcaster/miniapp-wagmi-connector";
import { coinbaseWallet, metaMask, injected } from 'wagmi/connectors';
import { APP_NAME, APP_ICON_URL, APP_URL } from "~/lib/constants";
import { useEffect, useState } from "react";
import { useConnect, useAccount, useChainId } from "wagmi";
import React from "react";
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';

// Custom hook for Coinbase Wallet detection and auto-connection
function useCoinbaseWalletAutoConnect() {
  const [isCoinbaseWallet, setIsCoinbaseWallet] = useState(false);
  const { connect, connectors } = useConnect();
  const { isConnected } = useAccount();

  useEffect(() => {
    // Check if we're running in Coinbase Wallet
    const checkCoinbaseWallet = () => {
      const isInCoinbaseWallet = window.ethereum?.isCoinbaseWallet || 
        window.ethereum?.isCoinbaseWalletExtension ||
        window.ethereum?.isCoinbaseWalletBrowser;
      setIsCoinbaseWallet(!!isInCoinbaseWallet);
    };
    
    checkCoinbaseWallet();
    window.addEventListener('ethereum#initialized', checkCoinbaseWallet);
    
    return () => {
      window.removeEventListener('ethereum#initialized', checkCoinbaseWallet);
    };
  }, []);

  useEffect(() => {
    // Auto-connect if in Coinbase Wallet and not already connected
    if (isCoinbaseWallet && !isConnected) {
      connect({ connector: connectors[1] }); // Coinbase Wallet connector
    }
  }, [isCoinbaseWallet, isConnected, connect, connectors]);

  return isCoinbaseWallet;
}

export const config = createConfig({
  chains: [sepolia, baseSepolia],
  transports: {
    [sepolia.id]: http(),
    [baseSepolia.id]: http(),
  },
  connectors: [
    farcasterFrame(),
    injected({ shimDisconnect: true }), // For Phantom, MetaMask, etc.
    coinbaseWallet({
      appName: APP_NAME,
      appLogoUrl: APP_ICON_URL,
      preference: 'all',
    }),
    metaMask({
      dappMetadata: {
        name: APP_NAME,
        url: APP_URL,
      },
    }),
  ],
});

const queryClient = new QueryClient();

// Wrapper component that provides Coinbase Wallet auto-connection
function CoinbaseWalletAutoConnect({ children }: { children: React.ReactNode }) {
  useCoinbaseWalletAutoConnect();
  return <>{children}</>;
}

function TestnetWarning({ children }: { children: React.ReactNode }) {
  const chainId = useChainId();
  const supported = chainId === sepolia.id || chainId === baseSepolia.id;
  if (!supported) {
    return <div style={{ color: 'red', padding: 16, fontWeight: 'bold' }}>Please switch your wallet to Sepolia or Base Sepolia testnet to use this app.</div>;
  }
  return <>{children}</>;
}

export default function Provider({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <CoinbaseWalletAutoConnect>
            <TestnetWarning>
              {children}
            </TestnetWarning>
          </CoinbaseWalletAutoConnect>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

```

# src/components/ui/Button.tsx

```tsx
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({ 
  children, 
  className = "", 
  isLoading = false, 
  variant = 'primary',
  size = 'md',
  ...props 
}: ButtonProps) {
  const baseClasses = "btn";
  
  const variantClasses = {
    primary: "btn-primary",
    secondary: "btn-secondary", 
    outline: "btn-outline"
  };
  
  const sizeClasses = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base"
  };

  const fullWidthClasses = "w-full max-w-xs mx-auto block";
  
  const combinedClasses = [
    baseClasses,
    variantClasses[variant],
    sizeClasses[size],
    fullWidthClasses,
    className
  ].join(' ');

  return (
    <button
      className={combinedClasses}
      {...props}
    >
      {isLoading ? (
        <div className="flex items-center justify-center">
          <div className="spinner-primary h-5 w-5" />
        </div>
      ) : (
        children
      )}
    </button>
  );
}

```

# src/components/ui/Footer.tsx

```tsx
import React from "react";
import { Tab } from "~/components/App";

interface FooterProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  showWallet?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ activeTab, setActiveTab, showWallet = false }) => (
  <div className="fixed bottom-0 left-0 right-0 mx-4 mb-4 bg-gray-100 dark:bg-gray-800 border-[3px] border-double border-primary px-2 py-2 rounded-lg z-50">
    <div className="flex justify-around items-center h-14">
      <button
        onClick={() => setActiveTab(Tab.Home)}
        className={`flex flex-col items-center justify-center w-full h-full ${
          activeTab === Tab.Home ? 'text-primary dark:text-primary-light' : 'text-gray-500 dark:text-gray-400'
        }`}
      >
        <span className="text-xl">🏠</span>
        <span className="text-xs mt-1">Home</span>
      </button>
      <button
        onClick={() => setActiveTab(Tab.Actions)}
        className={`flex flex-col items-center justify-center w-full h-full ${
          activeTab === Tab.Actions ? 'text-primary dark:text-primary-light' : 'text-gray-500 dark:text-gray-400'
        }`}
      >
        <span className="text-xl">⚡</span>
        <span className="text-xs mt-1">Actions</span>
      </button>
      <button
        onClick={() => setActiveTab(Tab.Context)}
        className={`flex flex-col items-center justify-center w-full h-full ${
          activeTab === Tab.Context ? 'text-primary dark:text-primary-light' : 'text-gray-500 dark:text-gray-400'
        }`}
      >
        <span className="text-xl">📋</span>
        <span className="text-xs mt-1">Context</span>
      </button>
      {showWallet && (
        <button
          onClick={() => setActiveTab(Tab.Wallet)}
          className={`flex flex-col items-center justify-center w-full h-full ${
            activeTab === Tab.Wallet ? 'text-primary dark:text-primary-light' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <span className="text-xl">👛</span>
          <span className="text-xs mt-1">Wallet</span>
        </button>
      )}
    </div>
  </div>
);

```

# src/components/ui/Header.tsx

```tsx
"use client";

import { useState } from "react";
import { APP_NAME } from "~/lib/constants";
import sdk from "@farcaster/miniapp-sdk";
import { useMiniApp } from "@neynar/react";

type HeaderProps = {
  neynarUser?: {
    fid: number;
    score: number;
  } | null;
};

export function Header({ neynarUser }: HeaderProps) {
  const { context } = useMiniApp();
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  return (
    <div className="relative">
      <div 
        className="mt-4 mb-4 mx-4 px-2 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-between border-[3px] border-double border-primary"
      >
        <div className="text-lg font-light">
          Welcome to {APP_NAME}!
        </div>
        {context?.user && (
          <div 
            className="cursor-pointer"
            onClick={() => {
              setIsUserDropdownOpen(!isUserDropdownOpen);
            }}
          >
            {context.user.pfpUrl && (
              <img 
                src={context.user.pfpUrl} 
                alt="Profile" 
                className="w-10 h-10 rounded-full border-2 border-primary"
              />
            )}
          </div>
        )}
      </div>
      {context?.user && (
        <>      
          {isUserDropdownOpen && (
            <div className="absolute top-full right-0 z-50 w-fit mt-1 mx-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="p-3 space-y-2">
                <div className="text-right">
                  <h3 
                    className="font-bold text-sm hover:underline cursor-pointer inline-block"
                    onClick={() => sdk.actions.viewProfile({ fid: context.user.fid })}
                  >
                    {context.user.displayName || context.user.username}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    @{context.user.username}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    FID: {context.user.fid}
                  </p>
                  {neynarUser && (
                    <>
                      <p className="text-xs text-gray-500 dark:text-gray-500">
                        Neynar Score: {neynarUser.score}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

```

# src/components/ui/input.tsx

```tsx
import * as React from "react"

import { cn } from "~/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-base ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-neutral-950 placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:border-neutral-800 dark:bg-neutral-950 dark:ring-offset-neutral-950 dark:file:text-neutral-50 dark:placeholder:text-neutral-400 dark:focus-visible:ring-neutral-300",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }

```

# src/components/ui/label.tsx

```tsx
"use client"

import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "~/lib/utils"

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
)

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> &
    VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(labelVariants(), className)}
    {...props}
  />
))
Label.displayName = LabelPrimitive.Root.displayName

export { Label }

```

# src/components/ui/Share.tsx

```tsx
'use client';

import { useCallback, useState, useEffect } from 'react';
import { Button } from './Button';
import { useMiniApp } from '@neynar/react';
import { type ComposeCast } from "@farcaster/miniapp-sdk";

interface EmbedConfig {
  path?: string;
  url?: string;
  imageUrl?: () => Promise<string>;
}

interface CastConfig extends Omit<ComposeCast.Options, 'embeds'> {
  bestFriends?: boolean;
  embeds?: (string | EmbedConfig)[];
}

interface ShareButtonProps {
  buttonText: string;
  cast: CastConfig;
  className?: string;
  isLoading?: boolean;
}

export function ShareButton({ buttonText, cast, className = '', isLoading = false }: ShareButtonProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [bestFriends, setBestFriends] = useState<{ fid: number; username: string; }[] | null>(null);
  const [isLoadingBestFriends, setIsLoadingBestFriends] = useState(false);
  const { context, actions } = useMiniApp();

  // Fetch best friends if needed
  useEffect(() => {
    if (cast.bestFriends && context?.user?.fid) {
      setIsLoadingBestFriends(true);
      fetch(`/api/best-friends?fid=${context.user.fid}`)
        .then(res => res.json())
        .then(data => setBestFriends(data.bestFriends))
        .catch(err => console.error('Failed to fetch best friends:', err))
        .finally(() => setIsLoadingBestFriends(false));
    }
  }, [cast.bestFriends, context?.user?.fid]);

  const handleShare = useCallback(async () => {
    try {
      setIsProcessing(true);

      let finalText = cast.text || '';

      // Process best friends if enabled and data is loaded
      if (cast.bestFriends) {
        if (bestFriends) {
          // Replace @N with usernames, or remove if no matching friend
          finalText = finalText.replace(/@\d+/g, (match) => {
            const friendIndex = parseInt(match.slice(1)) - 1;
            const friend = bestFriends[friendIndex];
            if (friend) {
              return `@${friend.username}`;
            }
            return ''; // Remove @N if no matching friend
          });
        } else {
          // If bestFriends is not loaded but bestFriends is enabled, remove @N patterns
          finalText = finalText.replace(/@\d+/g, '');
        }
      }

      // Process embeds
      const processedEmbeds = await Promise.all(
        (cast.embeds || []).map(async (embed) => {
          if (typeof embed === 'string') {
            return embed;
          }
          if (embed.path) {
            const baseUrl = process.env.NEXT_PUBLIC_URL || window.location.origin;
            const url = new URL(`${baseUrl}${embed.path}`);

            // Add UTM parameters
            url.searchParams.set('utm_source', `share-cast-${context?.user?.fid || 'unknown'}`);

            // If custom image generator is provided, use it
            if (embed.imageUrl) {
              const imageUrl = await embed.imageUrl();
              url.searchParams.set('share_image_url', imageUrl);
            }

            return url.toString();
          }
          return embed.url || '';
        })
      );

      // Open cast composer with all supported intents
      await actions.composeCast({
        text: finalText,
        embeds: processedEmbeds as [string] | [string, string] | undefined,
        parent: cast.parent,
        channelKey: cast.channelKey,
        close: cast.close,
      });
    } catch (error) {
      console.error('Failed to share:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [cast, bestFriends, context?.user?.fid, actions]);

  return (
    <Button
      onClick={handleShare}
      className={className}
      isLoading={isLoading || isProcessing}
      disabled={isLoadingBestFriends}
    >
      {buttonText}
    </Button>
  );
}

```

# src/components/ui/tabs/ActionsTab.tsx

```tsx
"use client"; 

import { supabase } from '../../../lib/supabase';
import { useCallback, useState } from "react";
import { useMiniApp } from "@neynar/react";
import { ShareButton } from "../Share";
import { Button } from "../Button";
import { SignIn } from "../wallet/SignIn";
import { type Haptics } from "@farcaster/miniapp-sdk";
import { createGame, Game, joinGame } from '../../../lib/gameStorageSupabase';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { VAULT_ADDRESS, VAULT_ABI } from "../../../lib/evmVault";
import { DepositToVault } from "../../DepositToVault";

export function ActionsTab() {
  // --- Original Hooks ---
  const {
    actions,
    added,
    notificationDetails,
    haptics,
    context,
  } = useMiniApp();
  
  // --- Original State ---
  const [notificationState, setNotificationState] = useState({
    sendStatus: "",
    shareUrlCopied: false,
  });
  const [selectedHapticIntensity, setSelectedHapticIntensity] = useState<Haptics.ImpactOccurredType>('medium');

  // --- NEW State for Friends n Funds ---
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

  // --- Original Handlers ---
  const sendFarcasterNotification = useCallback(async () => {
    setNotificationState((prev) => ({ ...prev, sendStatus: "" }));
    if (!notificationDetails || !context) {
      return;
    }
    try {
      const response = await fetch("/api/send-notification", {
        method: "POST",
        mode: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fid: context.user.fid,
          notificationDetails,
        }),
      });
      if (response.status === 200) {
        setNotificationState((prev) => ({ ...prev, sendStatus: "Success" }));
        return;
      } else if (response.status === 429) {
        setNotificationState((prev) => ({ ...prev, sendStatus: "Rate limited" }));
        return;
      }
      const responseText = await response.text();
      setNotificationState((prev) => ({ ...prev, sendStatus: `Error: ${responseText}` }));
    } catch (error) {
      setNotificationState((prev) => ({ ...prev, sendStatus: `Error: ${error}` }));
    }
  }, [context, notificationDetails]);

  const copyUserShareUrl = useCallback(async () => {
    if (context?.user?.fid) {
      const userShareUrl = `${process.env.NEXT_PUBLIC_URL}/share/${context.user.fid}`;
      await navigator.clipboard.writeText(userShareUrl);
      setNotificationState((prev) => ({ ...prev, shareUrlCopied: true }));
      setTimeout(() => setNotificationState((prev) => ({ ...prev, shareUrlCopied: false })), 2000);
    }
  }, [context?.user?.fid]);

  const triggerHapticFeedback = useCallback(async () => {
    try {
      await haptics.impactOccurred(selectedHapticIntensity);
    } catch (error) {
      console.error('Haptic feedback failed:', error);
    }
  }, [haptics, selectedHapticIntensity]);

  // // --- NEW Game Handlers with Local Storage ---
  // const handleCreateGame = async () => {
  //   try {
  //     const game = await createGame(
  //       gameFormData.name,
  //       parseInt(gameFormData.duration),
  //       gameFormData.depositAmount,
  //       context?.user?.fid || 0
  //     );
      
  //     if (game) {
  //       alert(`Game created! Invite code: ${game.invite_code}`);
  //       setShowCreateGame(false);
  //       setGameFormData({ ...gameFormData, name: '' });
  //       window.location.href = '/';
  //     } else {
  //       alert('Failed to create game');
  //     }
  //   } catch (error) {
  //     alert('Failed to create game');
  //   }
  // };

  async function getUserGames(userFid: number): Promise<Game[]> {
    try {
      console.log("Fetching games for FID:", userFid);
      
      // Get ALL games for now since FIDs are 0
      const { data: games, error } = await supabase
        .from('games')
        .select('*')
        .order('created_at', { ascending: false });
        
      if (error) {
        console.error("Error fetching games:", error);
        return [];
      }
      
      // Return all games for testing
      return games || [];
    } catch (error) {
      console.error('Error in getUserGames:', error);
      return [];
    }
  }

  const handleJoinGame = async () => {
    try {
      const game = await joinGame(
        gameFormData.inviteCode,
        context?.user?.fid || 0
      );
      
      if (game) {
        alert(`Joined ${game.name}! Deposit ${game.deposit_amount} to start playing.`);
        setShowJoinGame(false);
        setGameFormData({ ...gameFormData, inviteCode: '' });
        window.location.href = '/';
      } else {
        alert('Invalid game code or already joined');
      }
    } catch (error) {
      alert('Failed to join game');
    }
  };

  const handleCreateGame = async () => {
    try {
      const game = await createGame(
        gameFormData.name,
        parseInt(gameFormData.duration),
        gameFormData.depositAmount,
        context?.user?.fid || 0
      );
      
      if (game) {
        alert(`Game created! Invite code: ${game.invite_code}`);
        setShowCreateGame(false);
        setGameFormData({ ...gameFormData, name: '' });
        window.location.href = '/';
      } else {
        alert('Failed to create game');
      }
    } catch (error) {
      alert('Failed to create game');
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
      {/* DEV: Show All Games Button and List */}
      <button onClick={fetchAllGames} className="mb-2 p-2 bg-gray-300 rounded">
        Show All Games (Dev)
      </button>
      {allGames.length > 0 && (
        <ul className="mb-4">
          {allGames.map(game => (
            <li key={game.id} className="mb-2 p-2 border rounded">
              <div><strong>{game.name}</strong> ({game.status})</div>
              <div>Deposit: {game.deposit_amount} USDC</div>
              <div>Invite Code: {game.invite_code}</div>
            </li>
          ))}
        </ul>
      )}
      {/* Friends n Funds Game Actions Section */}
      <div className="border-b pb-6 mb-6">
        <h3 className="text-lg font-semibold mb-3">🎮 Game Actions</h3>
        <div className="space-y-3">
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
          
          <button 
            onClick={() => window.location.href = '/'} 
            className="w-full bg-green-600 hover:bg-green-700 text-white p-3 rounded-lg font-medium transition-colors"
          >
            View My Active Games
          </button>
          
          <button 
            onClick={() => alert('Coming soon!')} 
            className="w-full bg-yellow-600 hover:bg-yellow-700 text-white p-3 rounded-lg font-medium transition-colors"
          >
            Claim Winnings
          </button>
        </div>
      </div>

      {/* Add a header for the original actions */}
      <h3 className="text-lg font-semibold mb-3">🚀 Mini App Features</h3>

      {/* Share functionality */}
      <ShareButton 
        buttonText="Share Mini App"
        cast={{
          text: "Join me on Friends n Funds - compete for yield with friends! 💰🎮",
          bestFriends: true,
          embeds: [`${process.env.NEXT_PUBLIC_URL}/share/${context?.user?.fid || ''}`]
        }}
        className="w-full"
      />

      {/* Authentication */}
      <SignIn />

      {/* Mini app actions */}
      <Button onClick={() => actions.openUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")} className="w-full">Open Link</Button>

      <Button onClick={actions.addMiniApp} disabled={added} className="w-full">
        Add Mini App to Client
      </Button>

      {/* Notification functionality */}
      {notificationState.sendStatus && (
        <div className="text-sm w-full">
          Send notification result: {notificationState.sendStatus}
        </div>
      )}
      <Button onClick={sendFarcasterNotification} disabled={!notificationDetails} className="w-full">
        Send notification
      </Button>

      {/* Share URL copying */}
      <Button 
        onClick={copyUserShareUrl}
        disabled={!context?.user?.fid}
        className="w-full"
      >
        {notificationState.shareUrlCopied ? "Copied!" : "Copy share URL"}
      </Button>

      {/* Haptic feedback controls */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Haptic Intensity
        </label>
        <select
          value={selectedHapticIntensity}
          onChange={(e) => setSelectedHapticIntensity(e.target.value as Haptics.ImpactOccurredType)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value={'light'}>Light</option>
          <option value={'medium'}>Medium</option>
          <option value={'heavy'}>Heavy</option>
          <option value={'soft'}>Soft</option>
          <option value={'rigid'}>Rigid</option>
        </select>
        <Button 
          onClick={triggerHapticFeedback}
          className="w-full"
        >
          Trigger Haptic Feedback
        </Button>

        // Add this button in your ActionsTab return statement, maybe after the game buttons:
<button 
  onClick={async () => {
    console.log("Testing Supabase connection...");
    
    // Test 1: Check if we can connect
    const { data: test1, error: error1 } = await supabase
      .from('games')
      .select('count');
    console.log("Connection test:", { test1, error1 });
    
    // Test 2: Try to insert a game directly
    const { data: test2, error: error2 } = await supabase
      .from('games')
      .insert({
        name: "Test Game",
        duration_days: 7,
        deposit_amount: 100,
        creator_fid: 123
      })
      .select();
    console.log("Insert test:", { test2, error2 });
  }}
  className="w-full bg-gray-600 hover:bg-gray-700 text-white p-3 rounded-lg font-medium transition-colors"
>
  Debug Supabase Connection
</button>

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
                <label className="block text-sm font-medium mb-2">Deposit Amount (USDC)</label>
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
      <DepositToVault />
    </div>
  );
}
```

# src/components/ui/tabs/ContextTab.tsx

```tsx
"use client";

import { useMiniApp } from "@neynar/react";

/**
 * ContextTab component displays the current mini app context in JSON format.
 * 
 * This component provides a developer-friendly view of the Farcaster mini app context,
 * including user information, client details, and other contextual data. It's useful
 * for debugging and understanding what data is available to the mini app.
 * 
 * The context includes:
 * - User information (FID, username, display name, profile picture)
 * - Client information (safe area insets, platform details)
 * - Mini app configuration and state
 * 
 * @example
 * \`\`\`tsx
 * <ContextTab />
 * \`\`\`
 */
export function ContextTab() {
  const { context } = useMiniApp();
  
  return (
    <div className="mx-6">
      <h2 className="text-lg font-semibold mb-2">Context</h2>
      <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg">
        <pre className="font-mono text-xs whitespace-pre-wrap break-words w-full">
          {JSON.stringify(context, null, 2)}
        </pre>
      </div>
    </div>
  );
} 
```

# src/components/ui/tabs/HomeTab.tsx

```tsx
"use client";

import { useState, useEffect } from "react";
import { useMiniApp } from "@neynar/react";
import { GameDeposit } from '~/components/GameDeposit';
import { supabase } from "~/lib/supabase";
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { DepositToVault } from "../../DepositToVault";

export function HomeTab() {
  const { context } = useMiniApp();
  const [games, setGames] = useState<any[]>([]);

  useEffect(() => {
    const loadGames = async () => {
      try {
        // Fetch games with their players
        const { data: allGames, error } = await supabase
          .from('games')
          .select('*, game_players(*)')
          .order('created_at', { ascending: false });
        if (error) {
          console.error("Error loading games:", error);
          return;
        }
        setGames(allGames || []);
      } catch (error) {
        console.error("Error:", error);
      }
    };
    loadGames();
  }, []);

  // Calculate totals
  const totalDeposited = games.reduce((sum, game) => {
    const playerDeposit = parseFloat(game.deposit_amount) || 0;
    return sum + playerDeposit;
  }, 0);

  const potentialWinnings = games.reduce((sum, game) => {
    return sum + (game.current_yield || 0);
  }, 0);

  return (
    <div className="flex flex-col gap-6 p-4">
      <DepositToVault />
      {/* Wallet Connect Button */}
      <div className="mb-4">
        <ConnectButton />
      </div>
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Your Active Games</h2>
        <p className="text-gray-600">Compete for yield with friends!</p>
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
        <h3 className="font-semibold text-lg">Active Games</h3>
        {games.map((game) => (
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
            {/* Add deposit section for pending games */}
            {game.status === 'pending' && (
              <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                <p className="text-sm font-medium mb-2">Ready to start? Deposit to play!</p>
                <GameDeposit
                  gameId={game.id}
                  depositAmount={game.deposit_amount?.toString() || '0'}
                  playerFid={context?.user?.fid || 0}
                  onSuccess={async () => {
                    // Refresh games
                    const { data: allGames, error } = await supabase
                      .from('games')
                      .select('*, game_players(*)')
                      .order('created_at', { ascending: false });
                    setGames(allGames || []);
                  }}
                />
              </div>
            )}
          </div>
        ))}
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

```

# src/components/ui/tabs/index.ts

```ts
export { HomeTab } from './HomeTab';
export { ActionsTab } from './ActionsTab';
export { ContextTab } from './ContextTab';
export { WalletTab } from './WalletTab'; 
```

# src/components/ui/tabs/WalletTab.tsx

```tsx
"use client";

import { useCallback, useMemo, useState, useEffect } from "react";
import { useAccount, useSendTransaction, useSignTypedData, useWaitForTransactionReceipt, useDisconnect, useConnect, useSwitchChain, useChainId, type Connector } from "wagmi";
import { useWallet as useSolanaWallet } from '@solana/wallet-adapter-react';
import { base, degen, mainnet, optimism, unichain } from "wagmi/chains";
import { Button } from "../Button";
import { truncateAddress } from "../../../lib/truncateAddress";
import { renderError } from "../../../lib/errorUtils";
import { SignEvmMessage } from "../wallet/SignEvmMessage";
import { SendEth } from "../wallet/SendEth";
import { SignSolanaMessage } from "../wallet/SignSolanaMessage";
import { SendSolana } from "../wallet/SendSolana";
import { USE_WALLET, APP_NAME } from "../../../lib/constants";
import { useMiniApp } from "@neynar/react";

/**
 * WalletTab component manages wallet-related UI for both EVM and Solana chains.
 * 
 * This component provides a comprehensive wallet interface that supports:
 * - EVM wallet connections (Farcaster Frame, Coinbase Wallet, MetaMask)
 * - Solana wallet integration
 * - Message signing for both chains
 * - Transaction sending for both chains
 * - Chain switching for EVM chains
 * - Auto-connection in Farcaster clients
 * 
 * The component automatically detects when running in a Farcaster client
 * and attempts to auto-connect using the Farcaster Frame connector.
 * 
 * @example
 * \`\`\`tsx
 * <WalletTab />
 * \`\`\`
 */

interface WalletStatusProps {
  address?: string;
  chainId?: number;
}

/**
 * Displays the current wallet address and chain ID.
 */
function WalletStatus({ address, chainId }: WalletStatusProps) {
  return (
    <>
      {address && (
        <div className="text-xs w-full">
          Address: <pre className="inline w-full">{truncateAddress(address)}</pre>
        </div>
      )}
      {chainId && (
        <div className="text-xs w-full">
          Chain ID: <pre className="inline w-full">{chainId}</pre>
        </div>
      )}
    </>
  );
}

interface ConnectionControlsProps {
  isConnected: boolean;
  context: {
    user?: { fid?: number };
    client?: unknown;
  } | null;
  connect: (args: { connector: Connector }) => void;
  connectors: readonly Connector[];
  disconnect: () => void;
}

/**
 * Renders wallet connection controls based on connection state and context.
 */
function ConnectionControls({
  isConnected,
  context,
  connect,
  connectors,
  disconnect,
}: ConnectionControlsProps) {
  if (isConnected) {
    return (
      <Button onClick={() => disconnect()} className="w-full">
        Disconnect
      </Button>
    );
  }
  if (context) {
    return (
      <div className="space-y-2 w-full">
        <Button onClick={() => connect({ connector: connectors[0] })} className="w-full">
          Connect (Auto)
        </Button>
        <Button
          onClick={() => {
            console.log("Manual Farcaster connection attempt");
            console.log("Connectors:", connectors.map((c, i) => `${i}: ${c.name}`));
            connect({ connector: connectors[0] });
          }}
          className="w-full"
        >
          Connect Farcaster (Manual)
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3 w-full">
      <Button onClick={() => connect({ connector: connectors[1] })} className="w-full">
        Connect Coinbase Wallet
      </Button>
      <Button onClick={() => connect({ connector: connectors[2] })} className="w-full">
        Connect MetaMask
      </Button>
    </div>
  );
}

export function WalletTab() {
  // --- State ---
  const [evmContractTransactionHash, setEvmContractTransactionHash] = useState<string | null>(null);
  
  // --- Hooks ---
  const { context } = useMiniApp();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const solanaWallet = useSolanaWallet();
  const { publicKey: solanaPublicKey } = solanaWallet;

  // --- Wagmi Hooks ---
  const {
    sendTransaction,
    error: evmTransactionError,
    isError: isEvmTransactionError,
    isPending: isEvmTransactionPending,
  } = useSendTransaction();

  const { isLoading: isEvmTransactionConfirming, isSuccess: isEvmTransactionConfirmed } =
    useWaitForTransactionReceipt({
      hash: evmContractTransactionHash as `0x${string}`,
    });

  const {
    signTypedData,
    error: evmSignTypedDataError,
    isError: isEvmSignTypedDataError,
    isPending: isEvmSignTypedDataPending,
  } = useSignTypedData();

  const { disconnect } = useDisconnect();
  const { connect, connectors } = useConnect();

  const {
    switchChain,
    error: chainSwitchError,
    isError: isChainSwitchError,
    isPending: isChainSwitchPending,
  } = useSwitchChain();

  // --- Effects ---
  /**
   * Auto-connect when Farcaster context is available.
   * 
   * This effect detects when the app is running in a Farcaster client
   * and automatically attempts to connect using the Farcaster Frame connector.
   * It includes comprehensive logging for debugging connection issues.
   */
  useEffect(() => {
    // Check if we're in a Farcaster client environment
    const isInFarcasterClient = typeof window !== 'undefined' && 
      (window.location.href.includes('warpcast.com') || 
       window.location.href.includes('farcaster') ||
       window.ethereum?.isFarcaster ||
       context?.client);
    
    if (context?.user?.fid && !isConnected && connectors.length > 0 && isInFarcasterClient) {
      console.log("Attempting auto-connection with Farcaster context...");
      console.log("- User FID:", context.user.fid);
      console.log("- Available connectors:", connectors.map((c, i) => `${i}: ${c.name}`));
      console.log("- Using connector:", connectors[0].name);
      console.log("- In Farcaster client:", isInFarcasterClient);
      
      // Use the first connector (farcasterFrame) for auto-connection
      try {
        connect({ connector: connectors[0] });
      } catch (error) {
        console.error("Auto-connection failed:", error);
      }
    } else {
      console.log("Auto-connection conditions not met:");
      console.log("- Has context:", !!context?.user?.fid);
      console.log("- Is connected:", isConnected);
      console.log("- Has connectors:", connectors.length > 0);
      console.log("- In Farcaster client:", isInFarcasterClient);
    }
  }, [context?.user?.fid, isConnected, connectors, connect, context?.client]);

  // --- Computed Values ---
  /**
   * Determines the next chain to switch to based on the current chain.
   * Cycles through: Base → Optimism → Degen → Mainnet → Unichain → Base
   */
  const nextChain = useMemo(() => {
    if (chainId === base.id) {
      return optimism;
    } else if (chainId === optimism.id) {
      return degen;
    } else if (chainId === degen.id) {
      return mainnet;
    } else if (chainId === mainnet.id) {
      return unichain;
    } else {
      return base;
    }
  }, [chainId]);

  // --- Handlers ---
  /**
   * Handles switching to the next chain in the rotation.
   * Uses the switchChain function from wagmi to change the active chain.
   */
  const handleSwitchChain = useCallback(() => {
    switchChain({ chainId: nextChain.id });
  }, [switchChain, nextChain.id]);

  /**
   * Sends a transaction to call the yoink() function on the Yoink contract.
   * 
   * This function sends a transaction to a specific contract address with
   * the encoded function call data for the yoink() function.
   */
  const sendEvmContractTransaction = useCallback(() => {
    sendTransaction(
      {
        // call yoink() on Yoink contract
        to: "0x4bBFD120d9f352A0BEd7a014bd67913a2007a878",
        data: "0x9846cd9efc000023c0",
      },
      {
        onSuccess: (hash) => {
          setEvmContractTransactionHash(hash);
        },
      }
    );
  }, [sendTransaction]);

  /**
   * Signs typed data using EIP-712 standard.
   * 
   * This function creates a typed data structure with the app name, version,
   * and chain ID, then requests the user to sign it.
   */
  const signTyped = useCallback(() => {
    signTypedData({
      domain: {
        name: APP_NAME,
        version: "1",
        chainId,
      },
      types: {
        Message: [{ name: "content", type: "string" }],
      },
      message: {
        content: `Hello from ${APP_NAME}!`,
      },
      primaryType: "Message",
    });
  }, [chainId, signTypedData]);

  // --- Early Return ---
  if (!USE_WALLET) {
    return null;
  }

  // --- Render ---
  return (
    <div className="space-y-3 px-6 w-full max-w-md mx-auto">
      {/* Wallet Information Display */}
      <WalletStatus address={address} chainId={chainId} />

      {/* Connection Controls */}
      <ConnectionControls
        isConnected={isConnected}
        context={context}
        connect={connect}
        connectors={connectors}
        disconnect={disconnect}
      />

      {/* EVM Wallet Components */}
      <SignEvmMessage />

      {isConnected && (
        <>
          <SendEth />
          <Button
            onClick={sendEvmContractTransaction}
            disabled={!isConnected || isEvmTransactionPending}
            isLoading={isEvmTransactionPending}
            className="w-full"
          >
            Send Transaction (contract)
          </Button>
          {isEvmTransactionError && renderError(evmTransactionError)}
          {evmContractTransactionHash && (
            <div className="text-xs w-full">
              <div>Hash: {truncateAddress(evmContractTransactionHash)}</div>
              <div>
                Status:{" "}
                {isEvmTransactionConfirming
                  ? "Confirming..."
                  : isEvmTransactionConfirmed
                  ? "Confirmed!"
                  : "Pending"}
              </div>
            </div>
          )}
          <Button
            onClick={signTyped}
            disabled={!isConnected || isEvmSignTypedDataPending}
            isLoading={isEvmSignTypedDataPending}
            className="w-full"
          >
            Sign Typed Data
          </Button>
          {isEvmSignTypedDataError && renderError(evmSignTypedDataError)}
          <Button
            onClick={handleSwitchChain}
            disabled={isChainSwitchPending}
            isLoading={isChainSwitchPending}
            className="w-full"
          >
            Switch to {nextChain.name}
          </Button>
          {isChainSwitchError && renderError(chainSwitchError)}
        </>
      )}

      {/* Solana Wallet Components */}
      {solanaPublicKey && (
        <>
          <SignSolanaMessage signMessage={solanaWallet.signMessage} />
          <SendSolana />
        </>
      )}
    </div>
  );
} 
```

# src/components/ui/wallet/index.ts

```ts
export { SignIn } from './SignIn';
export { SignEvmMessage } from './SignEvmMessage';
export { SendEth } from './SendEth';
export { SignSolanaMessage } from './SignSolanaMessage';
export { SendSolana } from './SendSolana'; 
```

# src/components/ui/wallet/SendEth.tsx

```tsx
"use client";

import { useCallback, useMemo } from "react";
import { useAccount, useSendTransaction, useWaitForTransactionReceipt } from "wagmi";
import { base } from "wagmi/chains";
import { Button } from "../Button";
import { truncateAddress } from "../../../lib/truncateAddress";
import { renderError } from "../../../lib/errorUtils";

/**
 * SendEth component handles sending ETH transactions to protocol guild addresses.
 * 
 * This component provides a simple interface for users to send small amounts
 * of ETH to protocol guild addresses. It automatically selects the appropriate
 * recipient address based on the current chain and displays transaction status.
 * 
 * Features:
 * - Chain-specific recipient addresses
 * - Transaction status tracking
 * - Error handling and display
 * - Transaction hash display
 * 
 * @example
 * \`\`\`tsx
 * <SendEth />
 * \`\`\`
 */
export function SendEth() {
  // --- Hooks ---
  const { isConnected, chainId } = useAccount();
  const {
    sendTransaction,
    data: ethTransactionHash,
    error: ethTransactionError,
    isError: isEthTransactionError,
    isPending: isEthTransactionPending,
  } = useSendTransaction();

  const { isLoading: isEthTransactionConfirming, isSuccess: isEthTransactionConfirmed } =
    useWaitForTransactionReceipt({
      hash: ethTransactionHash,
    });

  // --- Computed Values ---
  /**
   * Determines the recipient address based on the current chain.
   * 
   * Uses different protocol guild addresses for different chains:
   * - Base: 0x32e3C7fD24e175701A35c224f2238d18439C7dBC
   * - Other chains: 0xB3d8d7887693a9852734b4D25e9C0Bb35Ba8a830
   * 
   * @returns string - The recipient address for the current chain
   */
  const protocolGuildRecipientAddress = useMemo(() => {
    // Protocol guild address
    return chainId === base.id
      ? "0x32e3C7fD24e175701A35c224f2238d18439C7dBC"
      : "0xB3d8d7887693a9852734b4D25e9C0Bb35Ba8a830";
  }, [chainId]);

  // --- Handlers ---
  /**
   * Handles sending the ETH transaction.
   * 
   * This function sends a small amount of ETH (1 wei) to the protocol guild
   * address for the current chain. The transaction is sent using the wagmi
   * sendTransaction hook.
   */
  const sendEthTransaction = useCallback(() => {
    sendTransaction({
      to: protocolGuildRecipientAddress,
      value: 1n,
    });
  }, [protocolGuildRecipientAddress, sendTransaction]);

  // --- Render ---
  return (
    <>
      <Button
        onClick={sendEthTransaction}
        disabled={!isConnected || isEthTransactionPending}
        isLoading={isEthTransactionPending}
      >
        Send Transaction (eth)
      </Button>
      {isEthTransactionError && renderError(ethTransactionError)}
      {ethTransactionHash && (
        <div className="mt-2 text-xs">
          <div>Hash: {truncateAddress(ethTransactionHash)}</div>
          <div>
            Status:{" "}
            {isEthTransactionConfirming
              ? "Confirming..."
              : isEthTransactionConfirmed
              ? "Confirmed!"
              : "Pending"}
          </div>
        </div>
      )}
    </>
  );
} 
```

# src/components/ui/wallet/SendSolana.tsx

```tsx
"use client";

import { useCallback, useState } from "react";
import { useConnection as useSolanaConnection, useWallet as useSolanaWallet } from '@solana/wallet-adapter-react';
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { Button } from "../Button";
import { truncateAddress } from "../../../lib/truncateAddress";
import { renderError } from "../../../lib/errorUtils";

/**
 * SendSolana component handles sending SOL transactions on Solana.
 * 
 * This component provides a simple interface for users to send SOL transactions
 * using their connected Solana wallet. It includes transaction status tracking
 * and error handling.
 * 
 * Features:
 * - SOL transaction sending
 * - Transaction status tracking
 * - Error handling and display
 * - Loading state management
 * 
 * Note: This component is a placeholder implementation. In a real application,
 * you would integrate with a Solana wallet adapter and transaction library
 * like @solana/web3.js to handle actual transactions.
 * 
 * @example
 * \`\`\`tsx
 * <SendSolana />
 * \`\`\`
 */
export function SendSolana() {
  const [solanaTransactionState, setSolanaTransactionState] = useState<
    | { status: 'none' }
    | { status: 'pending' }
    | { status: 'error'; error: Error }
    | { status: 'success'; signature: string }
  >({ status: 'none' });

  const { connection: solanaConnection } = useSolanaConnection();
  const { sendTransaction, publicKey } = useSolanaWallet();

  // This should be replaced but including it from the original demo
  // https://github.com/farcasterxyz/frames-v2-demo/blob/main/src/components/Demo.tsx#L718
  const ashoatsPhantomSolanaWallet = 'Ao3gLNZAsbrmnusWVqQCPMrcqNi6jdYgu8T6NCoXXQu1';

  /**
   * Handles sending the Solana transaction
   */
  const sendSolanaTransaction = useCallback(async () => {
    setSolanaTransactionState({ status: 'pending' });
    try {
      if (!publicKey) {
        throw new Error('no Solana publicKey');
      }

      const { blockhash } = await solanaConnection.getLatestBlockhash();
      if (!blockhash) {
        throw new Error('failed to fetch latest Solana blockhash');
      }

      const fromPubkeyStr = publicKey.toBase58();
      const toPubkeyStr = ashoatsPhantomSolanaWallet;
      const transaction = new Transaction();
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(fromPubkeyStr),
          toPubkey: new PublicKey(toPubkeyStr),
          lamports: 0n,
        }),
      );
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = new PublicKey(fromPubkeyStr);

      const simulation = await solanaConnection.simulateTransaction(transaction);
      if (simulation.value.err) {
        // Gather logs and error details for debugging
        const logs = simulation.value.logs?.join('\n') ?? 'No logs';
        const errDetail = JSON.stringify(simulation.value.err);
        throw new Error(`Simulation failed: ${errDetail}\nLogs:\n${logs}`);
      }
      const signature = await sendTransaction(transaction, solanaConnection);
      setSolanaTransactionState({ status: 'success', signature });
    } catch (e) {
      if (e instanceof Error) {
        setSolanaTransactionState({ status: 'error', error: e });
      } else {
        setSolanaTransactionState({ status: 'none' });
      }
    }
  }, [sendTransaction, publicKey, solanaConnection]);

  return (
    <>
      <Button
        onClick={sendSolanaTransaction}
        disabled={solanaTransactionState.status === 'pending'}
        isLoading={solanaTransactionState.status === 'pending'}
        className="mb-4"
      >
        Send Transaction (sol)
      </Button>
      {solanaTransactionState.status === 'error' && renderError(solanaTransactionState.error)}
      {solanaTransactionState.status === 'success' && (
        <div className="mt-2 text-xs">
          <div>Hash: {truncateAddress(solanaTransactionState.signature)}</div>
        </div>
      )}
    </>
  );
} 
```

# src/components/ui/wallet/SignEvmMessage.tsx

```tsx
"use client";

import { useCallback } from "react";
import { useAccount, useConnect, useSignMessage } from "wagmi";
import { base } from "wagmi/chains";
import { Button } from "../Button";
import { config } from "../../providers/WagmiProvider";
import { APP_NAME } from "../../../lib/constants";
import { renderError } from "../../../lib/errorUtils";

/**
 * SignEvmMessage component handles signing messages on EVM-compatible chains.
 * 
 * This component provides a simple interface for users to sign messages using
 * their connected EVM wallet. It automatically handles wallet connection if
 * the user is not already connected, and displays the signature result.
 * 
 * Features:
 * - Automatic wallet connection if needed
 * - Message signing with app name
 * - Error handling and display
 * - Signature result display
 * 
 * @example
 * \`\`\`tsx
 * <SignEvmMessage />
 * \`\`\`
 */
export function SignEvmMessage() {
  // --- Hooks ---
  const { isConnected } = useAccount();
  const { connectAsync } = useConnect();
  const {
    signMessage,
    data: evmMessageSignature,
    error: evmSignMessageError,
    isError: isEvmSignMessageError,
    isPending: isEvmSignMessagePending,
  } = useSignMessage();

  // --- Handlers ---
  /**
   * Handles the message signing process.
   * 
   * This function first ensures the user is connected to an EVM wallet,
   * then requests them to sign a message containing the app name.
   * If the user is not connected, it automatically connects using the
   * Farcaster Frame connector.
   * 
   * @returns Promise<void>
   */
  const signEvmMessage = useCallback(async () => {
    if (!isConnected) {
      await connectAsync({
        chainId: base.id,
        connector: config.connectors[0],
      });
    }

    signMessage({ message: `Hello from ${APP_NAME}!` });
  }, [connectAsync, isConnected, signMessage]);

  // --- Render ---
  return (
    <>
      <Button
        onClick={signEvmMessage}
        disabled={isEvmSignMessagePending}
        isLoading={isEvmSignMessagePending}
      >
        Sign Message
      </Button>
      {isEvmSignMessageError && renderError(evmSignMessageError)}
      {evmMessageSignature && (
        <div className="mt-2 text-xs">
          <div>Signature: {evmMessageSignature}</div>
        </div>
      )}
    </>
  );
} 
```

# src/components/ui/wallet/SignIn.tsx

```tsx
"use client";

import { useCallback, useState } from "react";
import { signIn, signOut, getCsrfToken } from "next-auth/react";
import sdk, { SignIn as SignInCore } from "@farcaster/miniapp-sdk";
import { useSession } from "next-auth/react";
import { Button } from "../Button";

/**
 * SignIn component handles Farcaster authentication using Sign-In with Farcaster (SIWF).
 * 
 * This component provides a complete authentication flow for Farcaster users:
 * - Generates nonces for secure authentication
 * - Handles the SIWF flow using the Farcaster SDK
 * - Manages NextAuth session state
 * - Provides sign-out functionality
 * - Displays authentication status and results
 * 
 * The component integrates with both the Farcaster Frame SDK and NextAuth
 * to provide seamless authentication within mini apps.
 * 
 * @example
 * \`\`\`tsx
 * <SignIn />
 * \`\`\`
 */

interface AuthState {
  signingIn: boolean;
  signingOut: boolean;
}

export function SignIn() {
  // --- State ---
  const [authState, setAuthState] = useState<AuthState>({
    signingIn: false,
    signingOut: false,
  });
  const [signInResult, setSignInResult] = useState<SignInCore.SignInResult>();
  const [signInFailure, setSignInFailure] = useState<string>();

  // --- Hooks ---
  const { data: session, status } = useSession();

  // --- Handlers ---
  /**
   * Generates a nonce for the sign-in process.
   * 
   * This function retrieves a CSRF token from NextAuth to use as a nonce
   * for the SIWF authentication flow. The nonce ensures the authentication
   * request is fresh and prevents replay attacks.
   * 
   * @returns Promise<string> - The generated nonce token
   * @throws Error if unable to generate nonce
   */
  const getNonce = useCallback(async () => {
    const nonce = await getCsrfToken();
    if (!nonce) throw new Error("Unable to generate nonce");
    return nonce;
  }, []);

  /**
   * Handles the sign-in process using Farcaster SDK.
   * 
   * This function orchestrates the complete SIWF flow:
   * 1. Generates a nonce for security
   * 2. Calls the Farcaster SDK to initiate sign-in
   * 3. Submits the result to NextAuth for session management
   * 4. Handles various error conditions including user rejection
   * 
   * @returns Promise<void>
   */
  const handleSignIn = useCallback(async () => {
    try {
      setAuthState((prev) => ({ ...prev, signingIn: true }));
      setSignInFailure(undefined);
      const nonce = await getNonce();
      const result = await sdk.actions.signIn({ nonce });
      setSignInResult(result);
      await signIn("credentials", {
        message: result.message,
        signature: result.signature,
        redirect: false,
      });
    } catch (e) {
      if (e instanceof SignInCore.RejectedByUser) {
        setSignInFailure("Rejected by user");
        return;
      }
      setSignInFailure("Unknown error");
    } finally {
      setAuthState((prev) => ({ ...prev, signingIn: false }));
    }
  }, [getNonce]);

  /**
   * Handles the sign-out process.
   * 
   * This function clears the NextAuth session and resets the local
   * sign-in result state to complete the sign-out flow.
   * 
   * @returns Promise<void>
   */
  const handleSignOut = useCallback(async () => {
    try {
      setAuthState((prev) => ({ ...prev, signingOut: true }));
      await signOut({ redirect: false });
      setSignInResult(undefined);
    } finally {
      setAuthState((prev) => ({ ...prev, signingOut: false }));
    }
  }, []);

  // --- Render ---
  return (
    <>
      {/* Authentication Buttons */}
      {status !== "authenticated" && (
        <Button onClick={handleSignIn} disabled={authState.signingIn}>
          Sign In with Farcaster
        </Button>
      )}
      {status === "authenticated" && (
        <Button onClick={handleSignOut} disabled={authState.signingOut}>
          Sign out
        </Button>
      )}

      {/* Session Information */}
      {session && (
        <div className="my-2 p-2 text-xs overflow-x-scroll bg-gray-100 dark:bg-gray-900 rounded-lg font-mono">
          <div className="font-semibold text-gray-500 dark:text-gray-300 mb-1">Session</div>
          <div className="whitespace-pre text-gray-700 dark:text-gray-200">
            {JSON.stringify(session, null, 2)}
          </div>
        </div>
      )}

      {/* Error Display */}
      {signInFailure && !authState.signingIn && (
        <div className="my-2 p-2 text-xs overflow-x-scroll bg-gray-100 dark:bg-gray-900 rounded-lg font-mono">
          <div className="font-semibold text-gray-500 dark:text-gray-300 mb-1">SIWF Result</div>
          <div className="whitespace-pre text-gray-700 dark:text-gray-200">{signInFailure}</div>
        </div>
      )}

      {/* Success Result Display */}
      {signInResult && !authState.signingIn && (
        <div className="my-2 p-2 text-xs overflow-x-scroll bg-gray-100 dark:bg-gray-900 rounded-lg font-mono">
          <div className="font-semibold text-gray-500 dark:text-gray-300 mb-1">SIWF Result</div>
          <div className="whitespace-pre text-gray-700 dark:text-gray-200">
            {JSON.stringify(signInResult, null, 2)}
          </div>
        </div>
      )}
    </>
  );
} 
```

# src/components/ui/wallet/SignSolanaMessage.tsx

```tsx
"use client";

import { useCallback, useState } from "react";
import { Button } from "../Button";
import { renderError } from "../../../lib/errorUtils";

interface SignSolanaMessageProps {
  signMessage?: (message: Uint8Array) => Promise<Uint8Array>;
}

/**
 * SignSolanaMessage component handles signing messages on Solana.
 * 
 * This component provides a simple interface for users to sign messages using
 * their connected Solana wallet. It accepts a signMessage function as a prop
 * and handles the complete signing flow including error handling.
 * 
 * Features:
 * - Message signing with Solana wallet
 * - Error handling and display
 * - Signature result display (base64 encoded)
 * - Loading state management
 * 
 * @param props - Component props
 * @param props.signMessage - Function to sign messages with Solana wallet
 * 
 * @example
 * \`\`\`tsx
 * <SignSolanaMessage signMessage={solanaWallet.signMessage} />
 * \`\`\`
 */
export function SignSolanaMessage({ signMessage }: SignSolanaMessageProps) {
  // --- State ---
  const [signature, setSignature] = useState<string | undefined>();
  const [signError, setSignError] = useState<Error | undefined>();
  const [signPending, setSignPending] = useState(false);

  // --- Handlers ---
  /**
   * Handles the Solana message signing process.
   * 
   * This function encodes a message as UTF-8 bytes, signs it using the provided
   * signMessage function, and displays the base64-encoded signature result.
   * It includes comprehensive error handling and loading state management.
   * 
   * @returns Promise<void>
   */
  const handleSignMessage = useCallback(async () => {
    setSignPending(true);
    try {
      if (!signMessage) {
        throw new Error('no Solana signMessage');
      }
      const input = new TextEncoder().encode("Hello from Solana!");
      const signatureBytes = await signMessage(input);
      const signature = btoa(String.fromCharCode(...signatureBytes));
      setSignature(signature);
      setSignError(undefined);
    } catch (e) {
      if (e instanceof Error) {
        setSignError(e);
      }
    } finally {
      setSignPending(false);
    }
  }, [signMessage]);

  // --- Render ---
  return (
    <>
      <Button
        onClick={handleSignMessage}
        disabled={signPending}
        isLoading={signPending}
        className="mb-4"
      >
        Sign Message
      </Button>
      {signError && renderError(signError)}
      {signature && (
        <div className="mt-2 text-xs">
          <div>Signature: {signature}</div>
        </div>
      )}
    </>
  );
} 
```

# src/hooks/useNeynarUser.ts

```ts
import { useEffect, useState } from "react";

export interface NeynarUser {
  fid: number;
  score: number;
}

export function useNeynarUser(context?: { user?: { fid?: number } }) {
  const [user, setUser] = useState<NeynarUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!context?.user?.fid) {
      setUser(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    fetch(`/api/users?fids=${context.user.fid}`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (data.users?.[0]) {
          setUser(data.users[0]);
        } else {
          setUser(null);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [context?.user?.fid]);

  return { user, loading, error };
} 
```

# src/lib/constants.ts

```ts
/**
 * Application constants and configuration values.
 * 
 * This file contains all the configuration constants used throughout the mini app.
 * These values are either sourced from environment variables or hardcoded and provide
 * configuration for the app's appearance, behavior, and integration settings.
 * 
 * NOTE: This file is automatically updated by the init script.
 * Manual changes may be overwritten during project initialization.
 */

// --- App Configuration ---
/**
 * The base URL of the application.
 * Used for generating absolute URLs for assets and API endpoints.
 */
export const APP_URL = process.env.NEXT_PUBLIC_URL!;

/**
 * The name of the mini app as displayed to users.
 * Used in titles, headers, and app store listings.
 */
export const APP_NAME = 'Friends n Funds';

/**
 * A brief description of the mini app's functionality.
 * Used in app store listings and metadata.
 */
export const APP_DESCRIPTION = 'Social circle no-loss gambling';

/**
 * The primary category for the mini app.
 * Used for app store categorization and discovery.
 */
export const APP_PRIMARY_CATEGORY = 'social';

/**
 * Tags associated with the mini app.
 * Used for search and discovery in app stores.
 */
export const APP_TAGS = ['social', 'games', 'gambling', 'DeFi'];

// --- Asset URLs ---
/**
 * URL for the app's icon image.
 * Used in app store listings and UI elements.
 */
export const APP_ICON_URL = `${APP_URL}/icon.png`;

/**
 * URL for the app's Open Graph image.
 * Used for social media sharing and previews.
 */
export const APP_OG_IMAGE_URL = `${APP_URL}/api/opengraph-image`;

/**
 * URL for the app's splash screen image.
 * Displayed during app loading.
 */
export const APP_SPLASH_URL = `${APP_URL}/splash.png`;

/**
 * Background color for the splash screen.
 * Used as fallback when splash image is loading.
 */
export const APP_SPLASH_BACKGROUND_COLOR = "#f7f7f7";

// --- UI Configuration ---
/**
 * Text displayed on the main action button.
 * Used for the primary call-to-action in the mini app.
 */
export const APP_BUTTON_TEXT = 'Open FnF';

// --- Integration Configuration ---
/**
 * Webhook URL for receiving events from Neynar.
 * 
 * If Neynar API key and client ID are configured, uses the official
 * Neynar webhook endpoint. Otherwise, falls back to a local webhook
 * endpoint for development and testing.
 */
export const APP_WEBHOOK_URL = process.env.NEYNAR_API_KEY && process.env.NEYNAR_CLIENT_ID 
    ? `https://api.neynar.com/f/app/${process.env.NEYNAR_CLIENT_ID}/event`
    : `${APP_URL}/api/webhook`;

/**
 * Flag to enable/disable wallet functionality.
 * 
 * When true, wallet-related components and features are rendered.
 * When false, wallet functionality is completely hidden from the UI.
 * Useful for mini apps that don't require wallet integration.
 */
export const USE_WALLET = true;

/**
 * Flag to enable/disable analytics tracking.
 * 
 * When true, usage analytics are collected and sent to Neynar.
 * When false, analytics collection is disabled.
 * Useful for privacy-conscious users or development environments.
 */
export const ANALYTICS_ENABLED = true;

```

# src/lib/errorUtils.tsx

```tsx
import { type ReactElement } from "react";
import { BaseError, UserRejectedRequestError } from "viem";

/**
 * Renders an error object in a user-friendly format.
 * 
 * This utility function takes an error object and renders it as a React element
 * with consistent styling. It handles different types of errors including:
 * - Error objects with message properties
 * - Objects with error properties
 * - String errors
 * - Unknown error types
 * - User rejection errors (special handling for wallet rejections)
 * 
 * The rendered error is displayed in a gray container with monospace font
 * for better readability of technical error details. User rejections are
 * displayed with a simpler, more user-friendly message.
 * 
 * @param error - The error object to render
 * @returns ReactElement - A styled error display component, or null if no error
 * 
 * @example
 * \`\`\`tsx
 * {isError && renderError(error)}
 * \`\`\`
 */
export function renderError(error: unknown): ReactElement | null {
  // Handle null/undefined errors
  if (!error) return null;
  
  // Special handling for user rejections in wallet operations
  if (error instanceof BaseError) {
    const isUserRejection = error.walk(
      (e) => e instanceof UserRejectedRequestError
    );

    if (isUserRejection) {
      return (
        <div className="mt-2 p-2 text-xs bg-gray-100 dark:bg-gray-800 rounded-lg">
          <div className="font-semibold text-red-500 mb-1">User Rejection</div>
          <div>Transaction was rejected by user.</div>
        </div>
      );
    }
  }
  
  // Extract error message from different error types
  let errorMessage: string;
  
  if (error instanceof Error) {
    errorMessage = error.message;
  } else if (typeof error === 'object' && error !== null && 'error' in error) {
    errorMessage = String(error.error);
  } else if (typeof error === 'string') {
    errorMessage = error;
  } else {
    errorMessage = 'Unknown error occurred';
  }

  return (
    <div className="mt-2 p-2 text-xs overflow-x-scroll bg-gray-100 dark:bg-gray-800 rounded-lg font-mono">
      <div className="font-semibold text-red-500 mb-1">Error</div>
      <div className="whitespace-pre-wrap break-words">{errorMessage}</div>
    </div>
  );
} 
```

# src/lib/evmVault.ts

```ts
export const VAULT_ADDRESS = "0xdb3297c61c3b15b66668eefd0c85e9a1788bfb547816f39e5b24a18663e1cdb3";

export const VAULT_ABI = [
  // General ETH deposit
  {
    "inputs": [],
    "name": "depositETH",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  // General ERC20 deposit
  {
    "inputs": [
      { "internalType": "address", "name": "token", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "depositERC20",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  // Create game
  {
    "inputs": [
      { "internalType": "address[]", "name": "invited", "type": "address[]" },
      { "internalType": "uint256", "name": "stakeAmount", "type": "uint256" },
      { "internalType": "uint256", "name": "joinWindowSeconds", "type": "uint256" },
      { "internalType": "address", "name": "depositToken", "type": "address" }
    ],
    "name": "createGame",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  // Join game
  {
    "inputs": [
      { "internalType": "uint256", "name": "gameId", "type": "uint256" }
    ],
    "name": "joinGame",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  // Lock game
  {
    "inputs": [
      { "internalType": "uint256", "name": "gameId", "type": "uint256" }
    ],
    "name": "lockGame",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  // Set winner
  {
    "inputs": [
      { "internalType": "uint256", "name": "gameId", "type": "uint256" },
      { "internalType": "address", "name": "winner", "type": "address" }
    ],
    "name": "setWinner",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
]; 
```

# src/lib/gamesStorage.ts

```ts
// src/lib/gamesStorage.ts
// Simple local storage solution for games

// export interface Game {
//   id: string;
//   name: string;
//   duration: number;
//   depositAmount: string;
//   creatorFid: number;
//   players: Array<{
//     fid: number;
//     depositAmount: string;
//     hasDeposited: boolean;
//   }>;
//   status: 'pending' | 'active' | 'completed';
//   createdAt: string;
//   startsAt: string | null;
//   endsAt: string | null;
//   totalPot: number;
//   currentYield: number;
//   winner: number | null;
// }

// // Get all games from local storage
// export function getGames(): Game[] {
//   if (typeof window === 'undefined') return [];
//   const gamesJson = localStorage.getItem('friendsNFundsGames');
//   return gamesJson ? JSON.parse(gamesJson) : [];
// }

// // Save games to local storage
// export function saveGames(games: Game[]): void {
//   if (typeof window === 'undefined') return;
//   localStorage.setItem('friendsNFundsGames', JSON.stringify(games));
// }

// // Create a new game
// export function createGame(
//   name: string,
//   duration: number,
//   depositAmount: string,
//   creatorFid: number
// ): Game {
//   const game: Game = {
//     id: Math.random().toString(36).substring(7),
//     name,
//     duration,
//     depositAmount,
//     creatorFid,
//     players: [{
//       fid: creatorFid,
//       depositAmount,
//       hasDeposited: false
//     }],
//     status: 'pending',
//     createdAt: new Date().toISOString(),
//     startsAt: null,
//     endsAt: null,
//     totalPot: 0,
//     currentYield: Math.random() * 20, // Mock yield for demo
//     winner: null
//   };

//   const games = getGames();
//   games.push(game);
//   saveGames(games);
  
//   return game;
// }

// // Join a game
// export function joinGame(gameId: string, playerFid: number): Game | null {
//   const games = getGames();
//   const game = games.find(g => g.id === gameId);
  
//   if (!game || game.status !== 'pending') {
//     return null;
//   }
  
//   // Check if player already joined
//   if (game.players.find(p => p.fid === playerFid)) {
//     return null;
//   }
  
//   game.players.push({
//     fid: playerFid,
//     depositAmount: game.depositAmount,
//     hasDeposited: false
//   });
  
//   saveGames(games);
//   return game;
// }

// // Get games for a specific user
// export function getUserGames(userFid: number): Game[] {
//   const games = getGames();
//   return games.filter(game => 
//     game.players.some(player => player.fid === userFid)
//   );
// }
```

# src/lib/gameStorageSupabase.ts

```ts
// src/lib/gameStorageSupabase.ts
import { supabase } from './supabase'

export interface Game {
  id: string;
  name: string;
  duration_days: number;
  deposit_amount: number;
  creator_fid: number;
  status: 'pending' | 'active' | 'completed';
  created_at: string;
  starts_at: string | null;
  ends_at: string | null;
  total_pot: number;
  current_yield: number;
  winner_fid: number | null;
  invite_code: string;
  players?: GamePlayer[];
}

export interface GamePlayer {
  id: string;
  game_id: string;
  player_fid: number;
  deposit_amount: number;
  has_deposited: boolean;
  wallet_address: string | null;
  joined_at: string;
}

// Create a new game
export async function createGame(
  name: string,
  duration: number,
  depositAmount: string,
  creatorFid: number
): Promise<Game | null> {
  try {
    // Create the game
    const { data: game, error: gameError } = await supabase
      .from('games')
      .insert({
        name,
        duration_days: duration,
        deposit_amount: parseFloat(depositAmount),
        creator_fid: creatorFid
      })
      .select()
      .single()

    if (gameError) throw gameError

    // Add creator as first player
    const { error: playerError } = await supabase
      .from('game_players')
      .insert({
        game_id: game.id,
        player_fid: creatorFid,
        deposit_amount: parseFloat(depositAmount)
      })

    if (playerError) throw playerError

    return game
  } catch (error) {
    console.error('Error creating game:', error)
    return null
  }
}

// Join a game
export async function joinGame(inviteCode: string, playerFid: number): Promise<Game | null> {
  try {
    // Find game by invite code
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('*')
      .eq('invite_code', inviteCode)
      .eq('status', 'pending')
      .single()

    if (gameError || !game) return null

    // Check if already joined
    const { data: existingPlayer } = await supabase
      .from('game_players')
      .select('id')
      .eq('game_id', game.id)
      .eq('player_fid', playerFid)
      .single()

    if (existingPlayer) return null

    // Add player
    const { error: joinError } = await supabase
      .from('game_players')
      .insert({
        game_id: game.id,
        player_fid: playerFid,
        deposit_amount: game.deposit_amount
      })

    if (joinError) throw joinError

    return game
  } catch (error) {
    console.error('Error joining game:', error)
    return null
  }
}

// Get games for a user
export async function getUserGames(userFid: number): Promise<Game[]> {
  try {
    const { data, error } = await supabase
      .from('games')
      .select(`
        *,
        game_players!inner(*)
      `)
      .eq('game_players.player_fid', userFid)
      .order('created_at', { ascending: false })

    if (error) throw error
    
    return data || []
  } catch (error) {
    console.error('Error fetching games:', error)
    return []
  }
}

// Deposit funds (with wallet)
export async function depositFunds(
  gameId: string, 
  playerFid: number, 
  walletAddress: string,
  txHash: string
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('game_players')
      .update({ 
        has_deposited: true,
        wallet_address: walletAddress 
      })
      .eq('game_id', gameId)
      .eq('player_fid', playerFid)

    if (error) throw error

    // Check if all players deposited to start game
    const { data: players } = await supabase
      .from('game_players')
      .select('has_deposited')
      .eq('game_id', gameId)

    const allDeposited = players?.every(p => p.has_deposited)

    if (allDeposited) {
      // Start the game
      const { data: game } = await supabase
        .from('games')
        .select('duration_days')
        .eq('id', gameId)
        .single()

        if (!game) throw new Error('Game not found')

      const now = new Date()
      const endsAt = new Date(now.getTime() + (game.duration_days * 24 * 60 * 60 * 1000))

      await supabase
        .from('games')
        .update({
          status: 'active',
          starts_at: now.toISOString(),
          ends_at: endsAt.toISOString()
        })
        .eq('id', gameId)
    }

    return true
  } catch (error) {
    console.error('Error depositing funds:', error)
    return false
  }
}
```

# src/lib/kv.ts

```ts
import { FrameNotificationDetails } from "@farcaster/miniapp-sdk";
import { Redis } from "@upstash/redis";
import { APP_NAME } from "./constants";

// In-memory fallback storage
const localStore = new Map<string, FrameNotificationDetails>();

// Use Redis if KV env vars are present, otherwise use in-memory
const useRedis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN;
const redis = useRedis ? new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
}) : null;

function getUserNotificationDetailsKey(fid: number): string {
  return `${APP_NAME}:user:${fid}`;
}

export async function getUserNotificationDetails(
  fid: number
): Promise<FrameNotificationDetails | null> {
  const key = getUserNotificationDetailsKey(fid);
  if (redis) {
    return await redis.get<FrameNotificationDetails>(key);
  }
  return localStore.get(key) || null;
}

export async function setUserNotificationDetails(
  fid: number,
  notificationDetails: FrameNotificationDetails
): Promise<void> {
  const key = getUserNotificationDetailsKey(fid);
  if (redis) {
    await redis.set(key, notificationDetails);
  } else {
    localStore.set(key, notificationDetails);
  }
}

export async function deleteUserNotificationDetails(
  fid: number
): Promise<void> {
  const key = getUserNotificationDetailsKey(fid);
  if (redis) {
    await redis.del(key);
  } else {
    localStore.delete(key);
  }
}

```

# src/lib/neynar.ts

```ts
import { NeynarAPIClient, Configuration, WebhookUserCreated } from '@neynar/nodejs-sdk';
import { APP_URL } from './constants';

let neynarClient: NeynarAPIClient | null = null;

// Example usage:
// const client = getNeynarClient();
// const user = await client.lookupUserByFid(fid); 
export function getNeynarClient() {
  if (!neynarClient) {
    const apiKey = process.env.NEYNAR_API_KEY;
    if (!apiKey) {
      throw new Error('NEYNAR_API_KEY not configured');
    }
    const config = new Configuration({ apiKey });
    neynarClient = new NeynarAPIClient(config);
  }
  return neynarClient;
}

type User = WebhookUserCreated['data'];

export async function getNeynarUser(fid: number): Promise<User | null> {
  try {
    const client = getNeynarClient();
    const usersResponse = await client.fetchBulkUsers({ fids: [fid] });
    return usersResponse.users[0];
  } catch (error) {
    console.error('Error getting Neynar user:', error);
    return null;
  }
}

type SendMiniAppNotificationResult =
  | {
      state: "error";
      error: unknown;
    }
  | { state: "no_token" }
  | { state: "rate_limit" }
  | { state: "success" };

export async function sendNeynarMiniAppNotification({
  fid,
  title,
  body,
}: {
  fid: number;
  title: string;
  body: string;
}): Promise<SendMiniAppNotificationResult> {
  try {
    const client = getNeynarClient();
    const targetFids = [fid];
    const notification = {
      title,
      body,
      target_url: APP_URL,
    };

    const result = await client.publishFrameNotifications({ 
      targetFids, 
      notification 
    });

    if (result.notification_deliveries.length > 0) {
      return { state: "success" };
    } else if (result.notification_deliveries.length === 0) {
      return { state: "no_token" };
    } else {
      return { state: "error", error: result || "Unknown error" };
    }
  } catch (error) {
    return { state: "error", error };
  }
} 
```

# src/lib/notifs.ts

```ts
import {
  SendNotificationRequest,
  sendNotificationResponseSchema,
} from "@farcaster/miniapp-sdk";
import { getUserNotificationDetails } from "~/lib/kv";
import { APP_URL } from "./constants";

type SendMiniAppNotificationResult =
  | {
      state: "error";
      error: unknown;
    }
  | { state: "no_token" }
  | { state: "rate_limit" }
  | { state: "success" };

export async function sendMiniAppNotification({
  fid,
  title,
  body,
}: {
  fid: number;
  title: string;
  body: string;
}): Promise<SendMiniAppNotificationResult> {
  const notificationDetails = await getUserNotificationDetails(fid);
  if (!notificationDetails) {
    return { state: "no_token" };
  }

  const response = await fetch(notificationDetails.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      notificationId: crypto.randomUUID(),
      title,
      body,
      targetUrl: APP_URL,
      tokens: [notificationDetails.token],
    } satisfies SendNotificationRequest),
  });

  const responseJson = await response.json();

  if (response.status === 200) {
    const responseBody = sendNotificationResponseSchema.safeParse(responseJson);
    if (responseBody.success === false) {
      // Malformed response
      return { state: "error", error: responseBody.error.errors };
    }

    if (responseBody.data.result.rateLimitedTokens.length) {
      // Rate limited
      return { state: "rate_limit" };
    }

    return { state: "success" };
  } else {
    // Error response
    return { state: "error", error: responseJson };
  }
}

```

# src/lib/supabase.ts

```ts
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'

// Get these from your Supabase project settings
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

# src/lib/truncateAddress.ts

```ts
export const truncateAddress = (address: string) => {
  if (!address) return "";
  return `${address.slice(0, 14)}...${address.slice(-12)}`;
};

```

# src/lib/utils.ts

```ts
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { mnemonicToAccount } from "viem/accounts";
import {
  APP_BUTTON_TEXT,
  APP_DESCRIPTION,
  APP_ICON_URL,
  APP_NAME,
  APP_OG_IMAGE_URL,
  APP_PRIMARY_CATEGORY,
  APP_SPLASH_BACKGROUND_COLOR,
  APP_TAGS,
  APP_URL,
  APP_WEBHOOK_URL,
} from "./constants";
import { APP_SPLASH_URL } from "./constants";

interface MiniAppMetadata {
  version: string;
  name: string;
  iconUrl: string;
  homeUrl: string;
  imageUrl?: string;
  buttonTitle?: string;
  splashImageUrl?: string;
  splashBackgroundColor?: string;
  webhookUrl?: string;
  description?: string;
  primaryCategory?: string;
  tags?: string[];
}

interface MiniAppManifest {
  accountAssociation?: {
    header: string;
    payload: string;
    signature: string;
  };
  frame: MiniAppMetadata;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getMiniAppEmbedMetadata(ogImageUrl?: string) {
  return {
    version: "next",
    imageUrl: ogImageUrl ?? APP_OG_IMAGE_URL,
    button: {
      title: APP_BUTTON_TEXT,
      action: {
        type: "launch_frame",
        name: APP_NAME,
        url: APP_URL,
        splashImageUrl: APP_SPLASH_URL,
        iconUrl: APP_ICON_URL,
        splashBackgroundColor: APP_SPLASH_BACKGROUND_COLOR,
        description: APP_DESCRIPTION,
        primaryCategory: APP_PRIMARY_CATEGORY,
        tags: APP_TAGS,
      },
    },
  };
}

export async function getFarcasterMetadata(): Promise<MiniAppManifest> {
  // First check for MINI_APP_METADATA in .env and use that if it exists
  if (process.env.MINI_APP_METADATA) {
    try {
      const metadata = JSON.parse(process.env.MINI_APP_METADATA);
      console.log("Using pre-signed mini app metadata from environment");
      return metadata;
    } catch (error) {
      console.warn(
        "Failed to parse MINI_APP_METADATA from environment:",
        error
      );
    }
  }

  if (!APP_URL) {
    throw new Error("NEXT_PUBLIC_URL not configured");
  }

  // Get the domain from the URL (without https:// prefix)
  const domain = new URL(APP_URL).hostname;
  console.log("Using domain for manifest:", domain);

  return {
    accountAssociation: {
      header: "",
      payload: "",
      signature: "",
    },
    frame: {
      version: "1",
      name: APP_NAME ?? "Neynar Starter Kit",
      iconUrl: APP_ICON_URL,
      homeUrl: APP_URL,
      imageUrl: APP_OG_IMAGE_URL,
      buttonTitle: APP_BUTTON_TEXT ?? "Launch Mini App",
      splashImageUrl: APP_SPLASH_URL,
      splashBackgroundColor: APP_SPLASH_BACKGROUND_COLOR,
      webhookUrl: APP_WEBHOOK_URL,
      description: APP_DESCRIPTION,
      primaryCategory: APP_PRIMARY_CATEGORY,
      tags: APP_TAGS,
    },
  };
}

```

# tailwind.config.ts

```ts
import type { Config } from "tailwindcss";

/**
 * Tailwind CSS Configuration
 * 
 * This configuration centralizes all theme colors for the mini app.
 * To change the app's color scheme, simply update the 'primary' color value below.
 * 
 * Example theme changes:
 * - Blue theme: primary: "#3182CE"
 * - Green theme: primary: "#059669" 
 * - Red theme: primary: "#DC2626"
 * - Orange theme: primary: "#EA580C"
 */
export default {
    darkMode: "media",
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		colors: {
  			// Main theme color - change this to update the entire app's color scheme
  			primary: "#8b5cf6", // Main brand color
  			"primary-light": "#a78bfa", // For hover states
  			"primary-dark": "#7c3aed", // For active states
  			
  			// Secondary colors for backgrounds and text
  			secondary: "#f8fafc", // Light backgrounds
  			"secondary-dark": "#334155", // Dark backgrounds
  			
  			// Legacy CSS variables for backward compatibility
  			background: 'var(--background)',
  			foreground: 'var(--foreground)'
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		// Custom spacing for consistent layout
  		spacing: {
  			'18': '4.5rem',
  			'88': '22rem',
  		},
  		// Custom container sizes
  		maxWidth: {
  			'xs': '20rem',
  			'sm': '24rem',
  			'md': '28rem',
  			'lg': '32rem',
  			'xl': '36rem',
  			'2xl': '42rem',
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;

```

# tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "~/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}

```

# vercel.json

```json
{
  "buildCommand": "next build",
  "framework": "nextjs"
} 
```

