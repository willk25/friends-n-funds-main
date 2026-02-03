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
          "Enter the domain where your app will be deployed (e.g., example.com):",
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

    // Read existing .env file or create new one
    const envPath = path.join(projectRoot, ".env");
    let envContent = fs.existsSync(envPath)
      ? fs.readFileSync(envPath, "utf8")
      : "";

    // Add or update environment variables
    const newEnvVars = [
      // Base URL
      `NEXT_PUBLIC_URL=https://${domain}`,

      // NextAuth configuration
      `NEXTAUTH_SECRET="${
        process.env.NEXTAUTH_SECRET || crypto.randomBytes(32).toString("hex")
      }"`,
      `NEXTAUTH_URL="https://${domain}"`,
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
      "\n✨ Build complete! Your app is ready for deployment."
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
