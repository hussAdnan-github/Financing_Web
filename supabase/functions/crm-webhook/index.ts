import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CRMConfig {
  provider: string;
  api_url: string;
  api_key: string;
  api_secret?: string;
  field_mapping?: Record<string, string>;
}

interface ClientPayload {
  id: string;
  full_name: string;
  phone: string;
  whatsapp?: string;
  city: string;
  employer_type: string;
  employer_name: string;
  service_type: string;
  salary_transfer: boolean;
  salary_bank?: string;
  salary_amount?: number;
  stage: string;
  source?: string;
  notes?: string;
  created_at: string;
}

/* ═══════════════════════════════════════════
   CRM WEBHOOK EDGE FUNCTION
   Supports: Generic Webhook, Salesforce, HubSpot, Zoho
   ═══════════════════════════════════════════ */

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { client_id, event_type, integration_id } = await req.json();

    if (!client_id || !event_type) {
      return new Response(
        JSON.stringify({ error: "client_id and event_type are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get integration config
    const { data: config, error: configError } = await supabase
      .from("integration_configs")
      .select("*")
      .eq("id", integration_id)
      .eq("is_active", true)
      .single();

    if (configError || !config) {
      return new Response(
        JSON.stringify({ error: "Integration not found or inactive" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const crmConfig: CRMConfig = config.config;

    // Get client data
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("*")
      .eq("id", client_id)
      .single();

    if (clientError || !client) {
      return new Response(
        JSON.stringify({ error: "Client not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build payload based on provider
    const payload = buildPayload(client, crmConfig.provider, crmConfig.field_mapping);

    // Send to CRM
    const response = await sendToCRM(crmConfig, payload, event_type);

    // Log the webhook event
    await supabase.from("client_webhook_events").insert({
      client_id,
      event_type,
      provider: crmConfig.provider,
      payload,
      response_status: response.status,
      response_body: response.body,
      status: response.ok ? "sent" : "failed",
      sent_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({
        success: response.ok,
        provider: crmConfig.provider,
        status: response.status,
        message: response.ok ? "Data sent successfully" : "Failed to send data",
      }),
      { status: response.ok ? 200 : 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function buildPayload(
  client: Record<string, unknown>,
  provider: string,
  fieldMapping?: Record<string, string>
): Record<string, unknown> {
  const basePayload: ClientPayload = {
    id: client.id as string,
    full_name: client.full_name as string,
    phone: client.phone as string,
    whatsapp: (client.whatsapp as string) || undefined,
    city: client.city as string,
    employer_type: client.employer_type as string,
    employer_name: client.employer_name as string,
    service_type: client.service_type as string,
    salary_transfer: (client.salary_transfer as boolean) || false,
    salary_bank: (client.salary_bank as string) || undefined,
    salary_amount: (client.salary_amount as number) || undefined,
    stage: client.stage as string,
    source: (client.source as string) || undefined,
    notes: (client.notes as string) || undefined,
    created_at: client.created_at as string,
  };

  // Apply field mapping if provided
  if (fieldMapping) {
    const mapped: Record<string, unknown> = {};
    for (const [ourField, theirField] of Object.entries(fieldMapping)) {
      if (basePayload[ourField as keyof ClientPayload] !== undefined) {
        mapped[theirField] = basePayload[ourField as keyof ClientPayload];
      }
    }
    return mapped;
  }

  // Provider-specific formatting
  switch (provider.toLowerCase()) {
    case "salesforce":
      return {
        Name: basePayload.full_name,
        Phone: basePayload.phone,
        City__c: basePayload.city,
        Employer_Type__c: basePayload.employer_type,
        Employer_Name__c: basePayload.employer_name,
        Service_Type__c: basePayload.service_type,
        Stage__c: basePayload.stage,
        Source__c: basePayload.source,
        External_ID__c: basePayload.id,
      };
    case "hubspot":
      return {
        properties: [
          { property: "firstname", value: basePayload.full_name.split(" ")[0] || "" },
          { property: "lastname", value: basePayload.full_name.split(" ").slice(1).join(" ") || "" },
          { property: "phone", value: basePayload.phone },
          { property: "city", value: basePayload.city },
          { property: "company", value: basePayload.employer_name },
          { property: "service_type", value: basePayload.service_type },
          { property: "dealstage", value: basePayload.stage },
          { property: "hs_lead_status", value: "NEW" },
        ],
      };
    case "zoho":
      return {
        data: [{
          Last_Name: basePayload.full_name,
          Phone: basePayload.phone,
          City: basePayload.city,
          Company: basePayload.employer_name,
          Lead_Source: basePayload.source,
          Description: `Service: ${basePayload.service_type}, Stage: ${basePayload.stage}`,
        }],
      };
    default:
      return basePayload;
  }
}

async function sendToCRM(
  config: CRMConfig,
  payload: Record<string, unknown>,
  eventType: string
): Promise<{ ok: boolean; status: number; body: string }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // Add auth headers based on provider
  switch (config.provider.toLowerCase()) {
    case "salesforce":
      headers["Authorization"] = `Bearer ${config.api_key}`;
      break;
    case "hubspot":
      headers["Authorization"] = `Bearer ${config.api_key}`;
      break;
    case "zoho":
      headers["Authorization"] = `Zoho-oauthtoken ${config.api_key}`;
      break;
    default:
      if (config.api_key) {
        headers["X-API-Key"] = config.api_key;
      }
      if (config.api_secret) {
        headers["X-API-Secret"] = config.api_secret;
      }
  }

  const url = new URL(config.api_url);
  // Add event type as query param for generic webhooks
  if (config.provider === "webhook") {
    url.searchParams.set("event", eventType);
  }

  const res = await fetch(url.toString(), {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const body = await res.text();

  return {
    ok: res.ok,
    status: res.status,
    body: body.slice(0, 2000), // Limit response size
  };
}
