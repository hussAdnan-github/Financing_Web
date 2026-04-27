import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/* ═══════════════════════════════════════════
   WHATSAPP BUSINESS API EDGE FUNCTION
   Supports: Meta Cloud API, Twilio WhatsApp,
             Unifonic WhatsApp, Infobip
   ═══════════════════════════════════════════ */

interface WAConfig {
  provider: string;
  api_url?: string;
  api_key?: string;           // Meta: permanent token | Twilio: auth token | Unifonic: API key
  api_secret?: string;        // Twilio: account SID | Infobip: base URL
  phone_number_id?: string;   // Meta: phone number ID
  business_account_id?: string; // Meta: WABA ID
  from_number?: string;       // Twilio/Unifonic sender number
  webhook_verify_token?: string; // Meta webhook verification
}

interface WARequest {
  action:
    | "send_text"
    | "send_template"
    | "send_media"
    | "get_templates"
    | "webhook_verify"
    | "webhook_inbound"
    | "get_message_status"
    | "mark_read";
  integration_id?: string;
  client_id?: string;
  phone?: string;
  message?: string;
  template_name?: string;
  template_language?: string;
  template_params?: string[];
  media_url?: string;
  media_type?: "image" | "document" | "audio" | "video";
  media_caption?: string;
  message_id?: string;
  webhook_payload?: Record<string, unknown>;
  hub_mode?: string;
  hub_challenge?: string;
  hub_verify_token?: string;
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

    // Handle Meta webhook verification (GET request)
    if (req.method === "GET") {
      const url = new URL(req.url);
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");

      if (mode === "subscribe") {
        // Find matching integration config
        const { data: configs } = await supabase
          .from("integration_configs")
          .select("*")
          .eq("integration_type", "whatsapp")
          .eq("is_active", true);

        const matched = configs?.find(
          (c) => (c.config as WAConfig).webhook_verify_token === token
        );

        if (matched) {
          return new Response(challenge, { status: 200, headers: corsHeaders });
        }
        return new Response("Forbidden", { status: 403, headers: corsHeaders });
      }
    }

    const body: WARequest = await req.json();
    const {
      action,
      integration_id,
      client_id,
      phone,
      message,
      template_name,
      template_language,
      template_params,
      media_url,
      media_type,
      media_caption,
      message_id,
      webhook_payload,
    } = body;

    // Get integration config
    let config: WAConfig | null = null;
    let integrationRecord: { id: string; provider: string; config: WAConfig } | null = null;

    if (integration_id) {
      const { data } = await supabase
        .from("integration_configs")
        .select("*")
        .eq("id", integration_id)
        .eq("is_active", true)
        .maybeSingle();
      if (data) {
        config = data.config as WAConfig;
        config.provider = data.provider;
        integrationRecord = data;
      }
    } else {
      // Use first active WhatsApp integration
      const { data } = await supabase
        .from("integration_configs")
        .select("*")
        .eq("integration_type", "whatsapp")
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      if (data) {
        config = data.config as WAConfig;
        config.provider = data.provider;
        integrationRecord = data;
      }
    }

    switch (action) {
      case "send_text": {
        if (!config || !phone || !message) {
          return jsonResponse({ error: "Missing config, phone or message" }, 400);
        }
        const result = await sendTextMessage(config, phone, message);
        if (result.success && client_id) {
          await logWhatsAppMessage(supabase, {
            client_id,
            phone,
            direction: "outbound",
            message_type: "text",
            content: message,
            status: "sent",
            external_message_id: result.message_id,
            provider: config.provider,
          });
        }
        return jsonResponse(result, result.success ? 200 : 502);
      }

      case "send_template": {
        if (!config || !phone || !template_name) {
          return jsonResponse({ error: "Missing config, phone or template_name" }, 400);
        }
        const result = await sendTemplateMessage(
          config,
          phone,
          template_name,
          template_language ?? "ar",
          template_params ?? []
        );
        if (result.success && client_id) {
          await logWhatsAppMessage(supabase, {
            client_id,
            phone,
            direction: "outbound",
            message_type: "template",
            content: `[Template: ${template_name}]`,
            status: "sent",
            external_message_id: result.message_id,
            provider: config.provider,
          });
        }
        return jsonResponse(result, result.success ? 200 : 502);
      }

      case "send_media": {
        if (!config || !phone || !media_url || !media_type) {
          return jsonResponse({ error: "Missing config, phone, media_url or media_type" }, 400);
        }
        const result = await sendMediaMessage(config, phone, media_url, media_type, media_caption);
        if (result.success && client_id) {
          await logWhatsAppMessage(supabase, {
            client_id,
            phone,
            direction: "outbound",
            message_type: media_type,
            content: media_caption ?? `[${media_type}]`,
            status: "sent",
            external_message_id: result.message_id,
            provider: config.provider,
          });
        }
        return jsonResponse(result, result.success ? 200 : 502);
      }

      case "get_templates": {
        if (!config) {
          return jsonResponse({ error: "No active WhatsApp integration found" }, 400);
        }
        const result = await getTemplates(config);
        return jsonResponse(result);
      }

      case "get_message_status": {
        if (!config || !message_id) {
          return jsonResponse({ error: "Missing config or message_id" }, 400);
        }
        const result = await getMessageStatus(config, message_id);
        return jsonResponse(result);
      }

      case "mark_read": {
        if (!config || !message_id) {
          return jsonResponse({ error: "Missing config or message_id" }, 400);
        }
        const result = await markMessageRead(config, message_id);
        return jsonResponse(result);
      }

      case "webhook_inbound": {
        if (!webhook_payload) {
          return jsonResponse({ error: "Missing webhook payload" }, 400);
        }
        const result = await handleInboundWebhook(supabase, webhook_payload, config);
        return jsonResponse(result);
      }

      default:
        return jsonResponse({ error: "Unknown action" }, 400);
    }
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
});

/* ─── Send Text Message ─── */
async function sendTextMessage(
  config: WAConfig,
  phone: string,
  message: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const normalizedPhone = normalizePhone(phone);

  switch (config.provider) {
    case "meta": {
      const url = `https://graph.facebook.com/v19.0/${config.phone_number_id}/messages`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${config.api_key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: normalizedPhone,
          type: "text",
          text: { preview_url: false, body: message },
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.messages?.[0]?.id,
        message: res.ok ? "Message sent via Meta" : data.error?.message ?? "Failed",
      };
    }

    case "twilio_whatsapp": {
      const accountSid = config.api_secret;
      const authToken = config.api_key;
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const auth = btoa(`${accountSid}:${authToken}`);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: `whatsapp:${normalizedPhone}`,
          From: `whatsapp:${config.from_number}`,
          Body: message,
        }).toString(),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.sid,
        message: res.ok ? "Message sent via Twilio WhatsApp" : data.message ?? "Failed",
      };
    }

    case "unifonic_whatsapp": {
      const url = "https://api.unifonic.com/v1/whatsapp/messages";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.api_key}`,
        },
        body: JSON.stringify({
          to: normalizedPhone,
          from: config.from_number,
          type: "text",
          text: { body: message },
        }),
      });
      const data = await res.json();
      return {
        success: res.ok && data.success,
        message_id: data.messageId,
        message: data.message ?? (res.ok ? "Message sent via Unifonic" : "Failed"),
      };
    }

    case "infobip": {
      const baseUrl = config.api_secret ?? "api.infobip.com";
      const url = `https://${baseUrl}/whatsapp/1/message/text`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `App ${config.api_key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.from_number,
          to: normalizedPhone,
          content: { text: message },
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.messages?.[0]?.messageId,
        message: res.ok ? "Message sent via Infobip" : data.requestError?.serviceException?.text ?? "Failed",
      };
    }

    default:
      return { success: false, message: `Provider ${config.provider} not supported` };
  }
}

/* ─── Send Template Message ─── */
async function sendTemplateMessage(
  config: WAConfig,
  phone: string,
  templateName: string,
  language: string,
  params: string[]
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const normalizedPhone = normalizePhone(phone);

  switch (config.provider) {
    case "meta": {
      const url = `https://graph.facebook.com/v19.0/${config.phone_number_id}/messages`;
      const components = params.length > 0
        ? [{
            type: "body",
            parameters: params.map((p) => ({ type: "text", text: p })),
          }]
        : [];

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${config.api_key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizedPhone,
          type: "template",
          template: {
            name: templateName,
            language: { code: language },
            components,
          },
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.messages?.[0]?.id,
        message: res.ok ? "Template sent via Meta" : data.error?.message ?? "Failed",
      };
    }

    case "twilio_whatsapp": {
      const accountSid = config.api_secret;
      const authToken = config.api_key;
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const auth = btoa(`${accountSid}:${authToken}`);
      // Twilio uses content templates
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: `whatsapp:${normalizedPhone}`,
          From: `whatsapp:${config.from_number}`,
          ContentSid: templateName,
          ContentVariables: JSON.stringify(
            params.reduce((acc, val, i) => ({ ...acc, [i + 1]: val }), {})
          ),
        }).toString(),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.sid,
        message: res.ok ? "Template sent via Twilio" : data.message ?? "Failed",
      };
    }

    case "infobip": {
      const baseUrl = config.api_secret ?? "api.infobip.com";
      const url = `https://${baseUrl}/whatsapp/1/message/template`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `App ${config.api_key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.from_number,
          to: normalizedPhone,
          content: {
            templateName,
            templateData: {
              body: { placeholders: params },
            },
            language,
          },
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.messages?.[0]?.messageId,
        message: res.ok ? "Template sent via Infobip" : "Failed",
      };
    }

    default:
      return { success: false, message: `Template sending not supported for ${config.provider}` };
  }
}

/* ─── Send Media Message ─── */
async function sendMediaMessage(
  config: WAConfig,
  phone: string,
  mediaUrl: string,
  mediaType: string,
  caption?: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const normalizedPhone = normalizePhone(phone);

  switch (config.provider) {
    case "meta": {
      const url = `https://graph.facebook.com/v19.0/${config.phone_number_id}/messages`;
      const mediaObj: Record<string, string> = { link: mediaUrl };
      if (caption && (mediaType === "image" || mediaType === "document" || mediaType === "video")) {
        mediaObj.caption = caption;
      }
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${config.api_key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: normalizedPhone,
          type: mediaType,
          [mediaType]: mediaObj,
        }),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.messages?.[0]?.id,
        message: res.ok ? "Media sent via Meta" : data.error?.message ?? "Failed",
      };
    }

    case "twilio_whatsapp": {
      const accountSid = config.api_secret;
      const authToken = config.api_key;
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const auth = btoa(`${accountSid}:${authToken}`);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: `whatsapp:${normalizedPhone}`,
          From: `whatsapp:${config.from_number}`,
          Body: caption ?? "",
          MediaUrl: mediaUrl,
        }).toString(),
      });
      const data = await res.json();
      return {
        success: res.ok,
        message_id: data.sid,
        message: res.ok ? "Media sent via Twilio" : data.message ?? "Failed",
      };
    }

    default:
      return { success: false, message: `Media sending not supported for ${config.provider}` };
  }
}

/* ─── Get Templates ─── */
async function getTemplates(
  config: WAConfig
): Promise<{ success: boolean; templates?: unknown[]; message: string }> {
  switch (config.provider) {
    case "meta": {
      const url = `https://graph.facebook.com/v19.0/${config.business_account_id}/message_templates?limit=50`;
      const res = await fetch(url, {
        headers: { "Authorization": `Bearer ${config.api_key}` },
      });
      const data = await res.json();
      return {
        success: res.ok,
        templates: data.data ?? [],
        message: res.ok ? "Templates fetched" : data.error?.message ?? "Failed",
      };
    }

    case "infobip": {
      const baseUrl = config.api_secret ?? "api.infobip.com";
      const url = `https://${baseUrl}/whatsapp/1/senders/${config.from_number}/templates`;
      const res = await fetch(url, {
        headers: { "Authorization": `App ${config.api_key}` },
      });
      const data = await res.json();
      return {
        success: res.ok,
        templates: data.templates ?? [],
        message: res.ok ? "Templates fetched" : "Failed",
      };
    }

    default:
      return {
        success: true,
        templates: [],
        message: "Template listing not available for this provider",
      };
  }
}

/* ─── Get Message Status ─── */
async function getMessageStatus(
  config: WAConfig,
  messageId: string
): Promise<{ success: boolean; status?: string; message: string }> {
  switch (config.provider) {
    case "twilio_whatsapp": {
      const accountSid = config.api_secret;
      const authToken = config.api_key;
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages/${messageId}.json`;
      const auth = btoa(`${accountSid}:${authToken}`);
      const res = await fetch(url, {
        headers: { "Authorization": `Basic ${auth}` },
      });
      const data = await res.json();
      return {
        success: res.ok,
        status: data.status,
        message: res.ok ? data.status : data.message ?? "Failed",
      };
    }

    default:
      return { success: false, message: "Status check not supported for this provider" };
  }
}

/* ─── Mark Message as Read ─── */
async function markMessageRead(
  config: WAConfig,
  messageId: string
): Promise<{ success: boolean; message: string }> {
  if (config.provider !== "meta") {
    return { success: false, message: "Mark read only supported for Meta" };
  }

  const url = `https://graph.facebook.com/v19.0/${config.phone_number_id}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${config.api_key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      status: "read",
      message_id: messageId,
    }),
  });
  const data = await res.json();
  return {
    success: res.ok && data.success,
    message: res.ok ? "Marked as read" : data.error?.message ?? "Failed",
  };
}

/* ─── Handle Inbound Webhook ─── */
async function handleInboundWebhook(
  supabase: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  config: WAConfig | null
): Promise<{ success: boolean; message: string }> {
  const provider = config?.provider ?? "meta";

  try {
    if (provider === "meta") {
      // Meta Cloud API webhook format
      const entry = (payload.entry as unknown[])?.[0] as Record<string, unknown>;
      const changes = (entry?.changes as unknown[])?.[0] as Record<string, unknown>;
      const value = changes?.value as Record<string, unknown>;
      const messages = value?.messages as unknown[];

      if (!messages || messages.length === 0) {
        return { success: true, message: "No messages in webhook" };
      }

      for (const msg of messages) {
        const m = msg as Record<string, unknown>;
        const phone = m.from as string;
        const msgId = m.id as string;
        const msgType = m.type as string;
        let content = "";

        if (msgType === "text") {
          content = (m.text as Record<string, string>)?.body ?? "";
        } else if (msgType === "image" || msgType === "document" || msgType === "audio" || msgType === "video") {
          content = `[${msgType}]`;
        } else if (msgType === "interactive") {
          const interactive = m.interactive as Record<string, unknown>;
          content = JSON.stringify(interactive);
        }

        // Find client by phone
        const { data: clients } = await supabase
          .from("clients")
          .select("id")
          .or(`phone.eq.${phone},whatsapp.eq.${phone}`)
          .limit(1);

        const clientId = clients?.[0]?.id ?? null;

        await logWhatsAppMessage(supabase, {
          client_id: clientId,
          phone,
          direction: "inbound",
          message_type: msgType,
          content,
          status: "received",
          external_message_id: msgId,
          provider,
        });
      }

      return { success: true, message: "Webhook processed" };
    }

    // Generic inbound
    const phone = (payload.from as string) ?? (payload.phone as string) ?? "";
    const content = (payload.text as string) ?? (payload.body as string) ?? "";
    const msgId = (payload.messageId as string) ?? (payload.id as string) ?? "";

    const { data: clients } = await supabase
      .from("clients")
      .select("id")
      .or(`phone.eq.${phone},whatsapp.eq.${phone}`)
      .limit(1);

    const clientId = clients?.[0]?.id ?? null;

    await logWhatsAppMessage(supabase, {
      client_id: clientId,
      phone,
      direction: "inbound",
      message_type: "text",
      content,
      status: "received",
      external_message_id: msgId,
      provider,
    });

    return { success: true, message: "Inbound message logged" };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/* ─── Log WhatsApp Message ─── */
async function logWhatsAppMessage(
  supabase: ReturnType<typeof createClient>,
  data: {
    client_id: string | null;
    phone: string;
    direction: "inbound" | "outbound";
    message_type: string;
    content: string;
    status: string;
    external_message_id?: string;
    provider: string;
  }
) {
  await supabase.from("whatsapp_messages").insert({
    client_id: data.client_id,
    phone: data.phone,
    direction: data.direction,
    message_type: data.message_type,
    content: data.content,
    status: data.status,
    external_message_id: data.external_message_id,
    provider: data.provider,
    sent_at: new Date().toISOString(),
  });
}

/* ─── Helpers ─── */
function normalizePhone(phone: string): string {
  if (phone.startsWith("+")) return phone;
  if (phone.startsWith("00")) return `+${phone.slice(2)}`;
  if (phone.startsWith("05") || phone.startsWith("5")) {
    const digits = phone.replace(/^0/, "");
    return `+966${digits}`;
  }
  return `+${phone}`;
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
