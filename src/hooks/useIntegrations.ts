import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";

/* ═══════════════════════════════════════════
   INTEGRATIONS HOOK
   Manage CRM, Call Center, Webhook configs
   ═══════════════════════════════════════════ */

export interface WhatsAppMessage {
  id: string;
  client_id: string | null;
  phone: string;
  direction: "inbound" | "outbound";
  message_type: string;
  content: string | null;
  status: "sent" | "delivered" | "read" | "failed" | "received" | "pending";
  external_message_id: string | null;
  provider: string | null;
  template_name: string | null;
  media_url: string | null;
  error_message: string | null;
  sent_at: string;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}

export interface CalendarMeeting {
  id: string;
  client_id: string | null;
  integration_id: string | null;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  location: string | null;
  meeting_type: "meeting" | "call" | "follow_up" | "presentation" | "signing" | "other";
  status: "scheduled" | "confirmed" | "cancelled" | "completed" | "no_show";
  google_event_id: string | null;
  google_meet_link: string | null;
  google_calendar_link: string | null;
  attendees: string[];
  reminders: { method: string; minutes: number }[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface IntegrationConfig {
  id: string;
  integration_type: "crm" | "call_center" | "webhook" | "sms" | "whatsapp" | "accounting" | "google_calendar";
  name: string;
  provider: string;
  is_active: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AccountingTransaction {
  id: string;
  client_id: string | null;
  integration_id: string | null;
  transaction_type: "invoice" | "payment" | "credit_note" | "expense" | "refund";
  status: "pending" | "synced" | "failed" | "cancelled";
  provider: string;
  external_id: string | null;
  external_url: string | null;
  amount: number;
  currency: string;
  description: string | null;
  due_date: string | null;
  paid_at: string | null;
  sync_error: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CallLog {
  id: string;
  client_id: string | null;
  phone: string;
  direction: "inbound" | "outbound";
  status: "answered" | "missed" | "voicemail" | "busy" | "failed";
  duration_seconds: number | null;
  recording_url: string | null;
  notes: string | null;
  agent_id: string | null;
  call_center_provider: string | null;
  external_call_id: string | null;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  agent?: { name: string } | null;
}

export interface WebhookEvent {
  id: string;
  client_id: string;
  event_type: string;
  provider: string;
  status: "pending" | "sent" | "failed" | "retrying";
  response_status: number | null;
  created_at: string;
  sent_at: string | null;
}

const CRM_PROVIDERS = [
  { value: "salesforce", label: "Salesforce", icon: "ri-cloud-line" },
  { value: "hubspot", label: "HubSpot", icon: "ri-briefcase-line" },
  { value: "zoho", label: "Zoho CRM", icon: "ri-zcool-line" },
  { value: "webhook", label: "Webhook عام", icon: "ri-webhook-line" },
];

const CALL_CENTER_PROVIDERS = [
  { value: "twilio", label: "Twilio", icon: "ri-phone-line" },
  { value: "unifonic", label: "Unifonic (سعودي)", icon: "ri-message-3-line" },
  { value: "taqnyat", label: "Taqnyat (سعودي)", icon: "ri-message-2-line" },
  { value: "3cx", label: "3CX", icon: "ri-customer-service-line" },
  { value: "avaya", label: "Avaya", icon: "ri-headphone-line" },
  { value: "genesys", label: "Genesys Cloud", icon: "ri-cloud-line" },
  { value: "generic_sip", label: "Generic SIP/WebRTC", icon: "ri-wifi-line" },
];

export function useIntegrations() {
  const [configs, setConfigs] = useState<IntegrationConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("integration_configs")
      .select("*")
      .order("created_at", { ascending: false });

    if (err) {
      setError(err.message);
    } else {
      setConfigs(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const createConfig = useCallback(
    async (config: Omit<IntegrationConfig, "id" | "created_at" | "updated_at">) => {
      const { data, error: err } = await supabase
        .from("integration_configs")
        .insert(config)
        .select()
        .single();

      if (err) {
        setError(err.message);
        return null;
      }
      setConfigs((prev) => [data, ...prev]);
      return data as IntegrationConfig;
    },
    []
  );

  const updateConfig = useCallback(
    async (id: string, updates: Partial<IntegrationConfig>) => {
      const { data, error: err } = await supabase
        .from("integration_configs")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (err) {
        setError(err.message);
        return null;
      }
      setConfigs((prev) => prev.map((c) => (c.id === id ? (data as IntegrationConfig) : c)));
      return data as IntegrationConfig;
    },
    []
  );

  const deleteConfig = useCallback(async (id: string) => {
    const { error: err } = await supabase.from("integration_configs").delete().eq("id", id);
    if (err) {
      setError(err.message);
      return false;
    }
    setConfigs((prev) => prev.filter((c) => c.id !== id));
    return true;
  }, []);

  const toggleActive = useCallback(
    async (id: string, isActive: boolean) => {
      return updateConfig(id, { is_active: isActive });
    },
    [updateConfig]
  );

  // Get active configs by type
  const getActiveByType = useCallback(
    (type: IntegrationConfig["integration_type"]) => {
      return configs.filter((c) => c.integration_type === type && c.is_active);
    },
    [configs]
  );

  return {
    configs,
    loading,
    error,
    fetchConfigs,
    createConfig,
    updateConfig,
    deleteConfig,
    toggleActive,
    getActiveByType,
    crmProviders: CRM_PROVIDERS,
    callCenterProviders: CALL_CENTER_PROVIDERS,
  };
}

/* ─── Call Logs Hook ─── */
export function useCallLogs(clientId?: string) {
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("call_logs")
      .select("*, agent:agent_id(name)")
      .eq("client_id", clientId)
      .order("started_at", { ascending: false })
      .limit(50);

    if (!error) {
      setLogs(data ?? []);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return { logs, loading, fetchLogs };
}

/* ─── Webhook Events Hook ─── */
export function useWebhookEvents(clientId?: string) {
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEvents = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("client_webhook_events")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error) {
      setEvents(data ?? []);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return { events, loading, fetchEvents };
}

/* ─── Invoke Edge Functions ─── */
export async function sendClientToCRM(
  clientId: string,
  eventType: string,
  integrationId: string
): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("crm-webhook", {
    body: { client_id: clientId, event_type: eventType, integration_id: integrationId },
  });

  if (error) {
    return { success: false, message: error.message };
  }
  return { success: data?.success ?? false, message: data?.message ?? "Unknown" };
}

export async function initiateCall(
  integrationId: string,
  phone: string,
  clientId?: string
): Promise<{ success: boolean; call_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("call-center", {
    body: { action: "initiate_call", integration_id: integrationId, phone, client_id: clientId },
  });

  if (error) {
    return { success: false, message: error.message };
  }
  return {
    success: data?.success ?? false,
    call_id: data?.call_id,
    message: data?.message ?? "Unknown",
  };
}

export async function sendSMS(
  integrationId: string,
  phone: string,
  message: string,
  clientId?: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("call-center", {
    body: { action: "send_sms", integration_id: integrationId, phone, message, client_id: clientId },
  });

  if (error) {
    return { success: false, message: error.message };
  }
  return {
    success: data?.success ?? false,
    message_id: data?.message_id,
    message: data?.message ?? "Unknown",
  };
}

/* ─── WhatsApp Functions ─── */
export async function sendWhatsApp(
  integrationId: string,
  phone: string,
  message: string,
  clientId?: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("whatsapp-business", {
    body: { action: "send_text", integration_id: integrationId, phone, message, client_id: clientId },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    message_id: data?.message_id,
    message: data?.message ?? "Unknown",
  };
}

export async function sendWhatsAppTemplate(
  integrationId: string,
  phone: string,
  templateName: string,
  templateLanguage: string,
  templateParams: string[],
  clientId?: string
): Promise<{ success: boolean; message_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("whatsapp-business", {
    body: {
      action: "send_template",
      integration_id: integrationId,
      phone,
      template_name: templateName,
      template_language: templateLanguage,
      template_params: templateParams,
      client_id: clientId,
    },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    message_id: data?.message_id,
    message: data?.message ?? "Unknown",
  };
}

export async function getWhatsAppTemplates(
  integrationId: string
): Promise<{ success: boolean; templates?: unknown[]; message: string }> {
  const { data, error } = await supabase.functions.invoke("whatsapp-business", {
    body: { action: "get_templates", integration_id: integrationId },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    templates: data?.templates ?? [],
    message: data?.message ?? "Unknown",
  };
}

/* ─── Accounting Functions ─── */
export async function testAccountingConnection(
  integrationId: string
): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("accounting-sync", {
    body: { action: "test_connection", integration_id: integrationId },
  });
  if (error) return { success: false, message: error.message };
  return { success: data?.success ?? false, message: data?.message ?? "Unknown" };
}

export async function syncClientToAccounting(
  integrationId: string,
  clientId: string,
  params?: Record<string, unknown>
): Promise<{ success: boolean; customer_id?: string; invoice_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("accounting-sync", {
    body: { action: "sync_client", integration_id: integrationId, client_id: clientId, ...params },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    customer_id: data?.customer_id,
    invoice_id: data?.invoice_id,
    message: data?.message ?? "Unknown",
  };
}

export async function createAccountingInvoice(
  integrationId: string,
  clientId: string,
  amount: number,
  description: string,
  dueDate?: string,
  customerId?: string
): Promise<{ success: boolean; invoice_id?: string; invoice_number?: string; invoice_url?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("accounting-sync", {
    body: {
      action: "create_invoice",
      integration_id: integrationId,
      client_id: clientId,
      amount,
      description,
      due_date: dueDate,
      customer_id: customerId,
    },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    invoice_id: data?.invoice_id,
    invoice_number: data?.invoice_number,
    invoice_url: data?.invoice_url,
    message: data?.message ?? "Unknown",
  };
}

export async function createAccountingPayment(
  integrationId: string,
  clientId: string,
  amount: number,
  customerId?: string,
  invoiceId?: string
): Promise<{ success: boolean; payment_id?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("accounting-sync", {
    body: {
      action: "create_payment",
      integration_id: integrationId,
      client_id: clientId,
      amount,
      customer_id: customerId,
      invoice_id: invoiceId,
    },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    payment_id: data?.payment_id,
    message: data?.message ?? "Unknown",
  };
}

/* ─── Google Calendar Functions ─── */
export async function testGoogleCalendarConnection(
  integrationId: string
): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "test_connection", integration_id: integrationId },
  });
  if (error) return { success: false, message: error.message };
  return { success: data?.success ?? false, message: data?.message ?? "Unknown" };
}

export async function createCalendarMeeting(
  integrationId: string,
  clientId: string,
  params: {
    title: string;
    description?: string;
    start_time: string;
    end_time: string;
    location?: string;
    attendees?: string[];
    meeting_type?: string;
    add_meet_link?: boolean;
  }
): Promise<{ success: boolean; event_id?: string; meet_link?: string; calendar_link?: string; message: string }> {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "create_meeting", integration_id: integrationId, client_id: clientId, ...params },
  });
  if (error) return { success: false, message: error.message };
  return {
    success: data?.success ?? false,
    event_id: data?.event_id,
    meet_link: data?.meet_link,
    calendar_link: data?.calendar_link,
    message: data?.message ?? "Unknown",
  };
}

export async function cancelCalendarMeeting(
  integrationId: string,
  eventId: string,
  meetingDbId: string
): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "cancel_meeting", integration_id: integrationId, event_id: eventId, meeting_db_id: meetingDbId },
  });
  if (error) return { success: false, message: error.message };
  return { success: data?.success ?? false, message: data?.message ?? "Unknown" };
}

export async function updateMeetingStatus(
  integrationId: string,
  meetingDbId: string,
  status: string
): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "update_meeting_status", integration_id: integrationId, meeting_db_id: meetingDbId, status },
  });
  if (error) return { success: false, message: error.message };
  return { success: data?.success ?? false, message: data?.message ?? "Unknown" };
}

/* ─── Calendar Meetings Hook ─── */
export function useCalendarMeetings(clientId?: string) {
  const [meetings, setMeetings] = useState<CalendarMeeting[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMeetings = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("calendar_meetings")
      .select("*")
      .eq("client_id", clientId)
      .order("start_time", { ascending: false })
      .limit(50);

    if (!error) setMeetings(data ?? []);
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  return { meetings, loading, fetchMeetings, setMeetings };
}

/* ─── Accounting Transactions Hook ─── */
export function useAccountingTransactions(clientId?: string) {
  const [transactions, setTransactions] = useState<AccountingTransaction[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("accounting_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (clientId) {
      query = query.eq("client_id", clientId);
    }

    const { data, error } = await query;
    if (!error) setTransactions(data ?? []);
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  return { transactions, loading, fetchTransactions };
}

/* ─── WhatsApp Messages Hook ─── */
export function useWhatsAppMessages(clientId?: string) {
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMessages = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .select("*")
      .eq("client_id", clientId)
      .order("sent_at", { ascending: false })
      .limit(100);

    if (!error) {
      setMessages(data ?? []);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Realtime subscription
  useEffect(() => {
    if (!clientId) return;
    const channel = supabase
      .channel(`whatsapp_messages_${clientId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "whatsapp_messages",
          filter: `client_id=eq.${clientId}`,
        },
        (payload) => {
          setMessages((prev) => [payload.new as WhatsAppMessage, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientId]);

  return { messages, loading, fetchMessages };
}