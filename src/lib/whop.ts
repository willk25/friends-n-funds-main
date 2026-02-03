// Whop API integration for checkout configurations
// Docs:
// - https://docs.whop.com/developer/guides/accept-payments
// - https://docs.whop.com/api-reference/checkout-configurations/create-checkout-configuration

const WHOP_API_BASE = process.env.WHOP_API_BASE || "https://api.whop.com/api/v1";
const WHOP_API_KEY = process.env.WHOP_API_KEY;
const WHOP_COMPANY_ID = process.env.WHOP_COMPANY_ID;

export interface WhopCheckoutConfiguration {
  id: string;
  company_id: string;
  purchase_url: string;
  currency: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Create a checkout configuration for a one-time game deposit.
 * Returns a purchase_url that can be opened by the user.
 */
export async function createCheckoutConfiguration(
  amount: number,
  currency: string,
  metadata: Record<string, unknown>,
  redirectUrl?: string
): Promise<WhopCheckoutConfiguration | null> {
  if (!WHOP_API_KEY) {
    console.error("WHOP_API_KEY is not set");
    return null;
  }
  if (!WHOP_COMPANY_ID) {
    console.error("WHOP_COMPANY_ID is not set");
    return null;
  }

  try {
    const response = await fetch(`${WHOP_API_BASE}/checkout_configurations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${WHOP_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        company_id: WHOP_COMPANY_ID,
        plan: {
          initial_price: amount,
          plan_type: "one_time",
          ...(currency ? { currency: currency.toLowerCase() } : {}),
        },
        metadata,
        ...(redirectUrl ? { redirect_url: redirectUrl } : {}),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("Whop API error:", error);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error creating checkout configuration:", error);
    return null;
  }
}
