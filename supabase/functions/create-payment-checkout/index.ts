// Mi3yar payment checkout adapter entry point.
// Provider-specific API integration must be implemented after selecting the Saudi PSP.
// This endpoint intentionally fails closed until a trusted provider adapter is configured.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  // Never accept amount, user_id, or subscription entitlement from browser input.
  // Authenticate the user, load their pending subscription request, derive amount
  // from the server-side plan row, then create a provider-hosted checkout session.
  const provider = Deno.env.get("PAYMENT_PROVIDER");
  if (!provider) {
    return Response.json(
      { error: "Payment provider is not configured. No payment has been initiated." },
      { status: 503, headers: corsHeaders },
    );
  }

  return Response.json(
    { error: `Provider adapter '${provider}' has not been implemented. No payment has been initiated.` },
    { status: 501, headers: corsHeaders },
  );
});
