import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export async function getFarcasterMetadata() {
  const publicUrl = process.env.NEXT_PUBLIC_URL || "http://localhost:3000";

  return {
    accountAssociation: {
      header: process.env.FARCASTER_HEADER || "",
      payload: process.env.FARCASTER_PAYLOAD || "",
      signature: process.env.FARCASTER_SIGNATURE || "",
    },
    frame: {
      version: "next",
      name: "Friends n Funds",
      homeUrl: publicUrl,
      iconUrl: `${publicUrl}/icon.png`,
    },
  };
}
