// Mi3yar provider webhook endpoint scaffold.
// SECURITY: Do not call confirm_subscription_payment until the provider adapter
// verifies the exact raw request body/signature using the provider's official docs.
// The selected provider's webhook format and signing algorithm must be implemented
// in this adapter. This generic endpoint intentionally fails closed.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const provider = Deno.env.get("PAYMENT_PROVIDER");
  if (!provider) {
    return Response.json({ error: "Payment provider is not configured" }, { status: 503 });
  }

  // Read raw body only inside the provider-specific signature verification.
  // Never trust browser redirects, client-supplied status, amount, user ID,
  // or a JSON field claiming that payment succeeded.
  //
  // Required adapter sequence:
  // 1. Verify signature against raw body with provider webhook secret.
  // 2. Validate event type and unique provider event ID.
  // 3. Resolve transaction using trusted provider reference / metadata.
  // 4. Fetch/verify transaction details with provider if required.
  // 5. Call public.confirm_subscription_payment(...) using service-role client.
  //
  // No provider adapter has been selected, so this endpoint must not process
  // or activate subscriptions yet.
  return Response.json(
    { error: `Webhook adapter '${provider}' is not implemented; event not processed` },
    { status: 501 },
  );
});
