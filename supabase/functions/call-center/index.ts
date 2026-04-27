import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/* ═══════════════════════════════════════════
   CALL CENTER INTEGRATION EDGE FUNCTION
   Supports: Twilio, Unifonic, Taqnyat, Avaya, Genesys, 3CX, Generic SIP
   ═══════════════════════════════════════════ */

interface CallCenterConfig {
  provider: string;
  api_url?: string;
  api_key?: string;
  api_secret?: string;
  account_sid?: string; // Twilio
  auth_token?: string;  // Twilio
  from_number?: string; // Outbound caller ID
  webhook_url?: string;   // For receiving callbacks
}

interface CallRequest {
  action: "initiate_call" | "send_sms" | "get_call_logs" | "get_recording" | "webhook_inbound";
  integration_id?: string;
  client_id?: string;
  phone?: string;
  message?: string;
  call_id?: string;
  webhook_payload?: Record<string, unknown>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const body: CallRequest = await req.json();
    const { action, integration_id, client_id, phone, message, call_id, webhook_payload } = body;

    // Get integration config
    let config: CallCenterConfig | null = null;
    if (integration_id) {
      const { data } = await supabase
        .from("integration_configs")
        .select("*")
        .eq("id", integration_id)
        .eq("is_active", true)
        .single();
      if (data) config = data.config as CallCenterConfig;
    }

    switch (action) {
      case "initiate_call": {
        if (!config || !phone) {
          return new Response(
            JSON.stringify({ error: "Missing config or phone" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const result = await initiateCall(config, phone, client_id);
        return new Response(JSON.stringify(result), {
          status: result.success ? 200 : 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "send_sms": {
        if (!config || !phone || !message) {
          return new Response(
            JSON.stringify({ error: "Missing config, phone or message" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const result = await sendSMS(config, phone, message, client_id);
        return new Response(JSON.stringify(result), {
          status: result.success ? 200 : 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "get_call_logs": {
        const { data: logs, error } = await supabase
          .from("call_logs")
          .select("*, agent:agent_id(name)")
          .eq("client_id", client_id)
          .order("started_at", { ascending: false })
          .limit(50);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true, logs }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "get_recording": {
        if (!config || !call_id) {
          return new Response(
            JSON.stringify({ error: "Missing config or call_id" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const result = await getRecording(config, call_id);
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "webhook_inbound": {
        // Handle incoming webhook from call center provider
        if (!webhook_payload) {
          return new Response(
            JSON.stringify({ error: "Missing webhook payload" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const result = await handleInboundWebhook(supabase, webhook_payload, config);
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(
          JSON.stringify({ error: "Unknown action" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

/* ─── Initiate Call ─── */
async function initiateCall(
  config: CallCenterConfig,
  phone: string,
  clientId?: string
): Promise<{ success: boolean; call_id?: string; message: string }> {
  const normalizedPhone = phone.startsWith("+") ? phone : `+966${phone.replace(/^0/, "")}`;

  switch (config.provider.toLowerCase()) {
    case "twilio": {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${config.account_sid}/Calls.json`;
      const auth = btoa(`${config.account_sid}:${config.auth_token}`);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: normalizedPhone,
          From: config.from_number ?? "",
          Url: config.webhook_url ?? "",
        }).toString(),
      });
      const data = await res.json();
      return {
        success: res.ok,
        call_id: data.sid,
        message: res.ok ? "Call initiated" : data.message || "Failed",
      };
    }

    case "unifonic": {
      const url = "https://api.unifonic.com/v1/calls/make";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.api_key}`,
        },
        body: JSON.stringify({
          to: normalizedPhone,
          from: config.from_number,
          callback_url: config.webhook_url,
        }),
      });
      const data = await res.json();
      return {
        success: res.ok && data.success,
        call_id: data.callId,
        message: data.message || (res.ok ? "Call initiated" : "Failed"),
      };
    }

    case "taqnyat": {
      const url = "https://api.taqnyat.sa/v1/voice/call";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.api_key}`,
        },
        body: JSON.stringify({
          to: normalizedPhone,
          from: config.from_number,
          callback: config.webhook_url,
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        call_id: data.call_id,
        message: data.message || (res.ok ? "Call initiated" : "Failed"),
      };
    }

    case "3cx":
    case "avaya":
    case "genesys":
    case "generic_sip": {
      // For SIP-based systems, return the dial URL/URI
      // The frontend or a local integration would handle the actual call
      return {
        success: true,
        call_id: `sip-${Date.now()}`,
        message: `Dial URI: sip:${normalizedPhone}@${config.api_url}`,
      };
    }

    default:
      return { success: false, message: `Provider ${config.provider} not supported for calls` };
  }
}

/* ─── Send SMS ─── */
async function sendSMS(
  config: CallCenterConfig,
  phone: string,
  message: string,
  clientId?: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const normalizedPhone = phone.startsWith("+") ? phone : `+966${phone.replace(/^0/, "")}`;

  switch (config.provider.toLowerCase()) {
    case "twilio": {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${config.account_sid}/Messages.json`;
      const auth = btoa(`${config.account_sid}:${config.auth_token}`);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: normalizedPhone,
          From: config.from_number ?? "",
          Body: message,
        }).toString(),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.sid,
        message: res.ok ? "SMS sent" : data.message || "Failed",
      };
    }

    case "unifonic": {
      const url = "https://api.unifonic.com/v1/messages/send";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.api_key}`,
        },
        body: JSON.stringify({
          to: normalizedPhone,
          body: message,
          sender: config.from_number,
        }),
      });
      const data = await res.json();
      return {
        success: res.ok && data.success,
        message_id: data.messageId,
        message: data.message || (res.ok ? "SMS sent" : "Failed"),
      };
    }

    case "taqnyat": {
      const url = "https://api.taqnyat.sa/v1/messages";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.api_key}`,
        },
        body: JSON.stringify({
          to: [normalizedPhone],
          body: message,
          sender: config.from_number,
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.message_id,
        message: data.message || (res.ok ? "SMS sent" : "Failed"),
      };
    }

    default:
      return { success: false, message: `Provider ${config.provider} not supported for SMS` };
  }
}

/* ─── Get Recording ─── */
async function getRecording(
  config: CallCenterConfig,
  callId: string
): Promise<{ success: boolean; recording_url?: string; message: string }> {
  switch (config.provider.toLowerCase()) {
    case "twilio": {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${config.account_sid}/Calls/${callId}/Recordings.json`;
      const auth = btoa(`${config.account_sid}:${config.auth_token}`);
      const res = await fetch(url, {
        headers: { "Authorization": `Basic ${auth}` },
      });
      const data = await res.json();
      if (data.recordings && data.recordings.length > 0) {
        return {
          success: true,
          recording_url: data.recordings[0].media_url,
          message: "Recording found",
        };
      }
      return { success: false, message: "No recordings found" };
    }

    default:
      return { success: false, message: "Recording retrieval not implemented for this provider" };
  }
}

/* ─── Handle Inbound Webhook ─── */
async function handleInboundWebhook(
  supabase: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  config: CallCenterConfig | null
): Promise<{ success: boolean; message: string }> {
  // Normalize webhook payload based on provider
  let normalized: {
    phone: string;
    direction: string;
    status: string;
    duration?: number;
    recording_url?: string;
    external_call_id?: string;
    started_at?: string;
  };

  const provider = config?.provider?.toLowerCase() ?? "unknown";

  switch (provider) {
    case "twilio": {
      normalized = {
        phone: (payload.From as string) ?? "",
        direction: (payload.Direction as string)?.includes("inbound") ? "inbound" : "outbound",
        status: mapTwilioStatus(payload.CallStatus as string),
        duration: payload.CallDuration ? parseInt(payload.CallDuration as string) : undefined,
        recording_url: payload.RecordingUrl as string,
        external_call_id: payload.CallSid as string,
        started_at: new Date().toISOString(),
      };
      break;
    }

    case "unifonic": {
      normalized = {
        phone: (payload.caller as string) ?? (payload.to as string) ?? "",
        direction: (payload.direction as string) ?? "inbound",
        status: mapGenericStatus(payload.status as string),
        duration: payload.duration ? parseInt(payload.duration as string) : undefined,
        recording_url: payload.recordingUrl as string,
        external_call_id: payload.callId as string,
        started_at: new Date().toISOString(),
      };
      break;
    }

    default: {
      normalized = {
        phone: (payload.phone as string) ?? (payload.from as string) ?? (payload.caller as string) ?? "",
        direction: (payload.direction as string) ?? "inbound",
        status: mapGenericStatus(payload.status as string),
        duration: payload.duration ? parseInt(payload.duration as string) : undefined,
        recording_url: payload.recording_url as string,
        external_call_id: payload.call_id as string,
        started_at: new Date().toISOString(),
      };
    }
  }

  // Try to find client by phone
  const { data: clients } = await supabase
    .from("clients")
    .select("id")
    .or(`phone.eq.${normalized.phone},whatsapp.eq.${normalized.phone}`)
    .limit(1);

  const clientId = clients && clients.length > 0 ? clients[0].id : null;

  // Insert call log
  const { error } = await supabase.from("call_logs").insert({
    client_id: clientId,
    phone: normalized.phone,
    direction: normalized.direction,
    status: normalized.status,
    duration_seconds: normalized.duration,
    recording_url: normalized.recording_url,
    call_center_provider: provider,
    external_call_id: normalized.external_call_id,
    started_at: normalized.started_at,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  return { success: true, message: "Call log recorded" };
}

/* ─── Status Mappers ─── */
function mapTwilioStatus(status: string): string {
  const map: Record<string, string> = {
    "completed": "answered",
    "busy": "busy",
    "failed": "failed",
    "no-answer": "missed",
    "canceled": "missed",
    "ringing": "answered",
    "in-progress": "answered",
  };
  return map[status] ?? "answered";
}

function mapGenericStatus(status: string): string {
  const map: Record<string, string> = {
    "answered": "answered",
    "completed": "answered",
    "missed": "missed",
    "no-answer": "missed",
    "busy": "busy",
    "failed": "failed",
    "voicemail": "voicemail",
  };
  return map[status?.toLowerCase()] ?? "answered";
}
