import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const body = await req.json();
    const { action, integration_id, client_id, ...params } = body;

    // Get integration config
    let config: Record<string, string> = {};
    if (integration_id) {
      const { data: intData } = await supabase
        .from("integration_configs")
        .select("config, provider, is_active")
        .eq("id", integration_id)
        .maybeSingle();

      if (!intData?.is_active) {
        return new Response(
          JSON.stringify({ success: false, message: "التكامل غير مفعّل" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
        );
      }
      config = intData.config as Record<string, string>;
    }

    const accessToken = config.api_key || config.access_token;
    const calendarId = config.calendar_id || "primary";

    // ─── Actions ───────────────────────────────────────────────────────────────

    // Test connection
    if (action === "test_connection") {
      if (!accessToken) {
        return new Response(
          JSON.stringify({ success: false, message: "Access Token مطلوب" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );

      if (res.ok) {
        const data = await res.json();
        return new Response(
          JSON.stringify({ success: true, message: `✅ متصل بـ Google Calendar: ${data.summary}` }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        const err = await res.json();
        return new Response(
          JSON.stringify({ success: false, message: `فشل الاتصال: ${err.error?.message ?? res.statusText}` }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Create meeting / event
    if (action === "create_meeting") {
      const {
        title,
        description,
        start_time,
        end_time,
        location,
        attendees = [],
        add_meet_link = true,
        meeting_type = "meeting",
        reminders = [{ method: "email", minutes: 30 }, { method: "popup", minutes: 10 }],
      } = params;

      if (!accessToken) {
        return new Response(
          JSON.stringify({ success: false, message: "Access Token مطلوب" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const eventBody: Record<string, unknown> = {
        summary: title,
        description,
        location,
        start: { dateTime: start_time, timeZone: "Asia/Riyadh" },
        end: { dateTime: end_time, timeZone: "Asia/Riyadh" },
        attendees: attendees.map((email: string) => ({ email })),
        reminders: {
          useDefault: false,
          overrides: reminders,
        },
      };

      if (add_meet_link) {
        eventBody.conferenceData = {
          createRequest: {
            requestId: `meet-${Date.now()}`,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        };
      }

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1&sendUpdates=all`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(eventBody),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        return new Response(
          JSON.stringify({ success: false, message: `فشل إنشاء الاجتماع: ${err.error?.message ?? res.statusText}` }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const event = await res.json();
      const meetLink = event.conferenceData?.entryPoints?.find((e: Record<string, string>) => e.entryPointType === "video")?.uri;

      // Save to DB
      if (client_id) {
        await supabase.from("calendar_meetings").insert({
          client_id,
          integration_id,
          title,
          description,
          start_time,
          end_time,
          location,
          meeting_type,
          status: "scheduled",
          google_event_id: event.id,
          google_meet_link: meetLink ?? null,
          google_calendar_link: event.htmlLink,
          attendees,
          reminders,
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          event_id: event.id,
          meet_link: meetLink,
          calendar_link: event.htmlLink,
          message: "✅ تم إنشاء الاجتماع بنجاح",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update meeting
    if (action === "update_meeting") {
      const { event_id, title, description, start_time, end_time, location, meeting_db_id } = params;

      if (!accessToken || !event_id) {
        return new Response(
          JSON.stringify({ success: false, message: "Access Token و Event ID مطلوبان" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const eventBody: Record<string, unknown> = {};
      if (title) eventBody.summary = title;
      if (description) eventBody.description = description;
      if (location) eventBody.location = location;
      if (start_time) eventBody.start = { dateTime: start_time, timeZone: "Asia/Riyadh" };
      if (end_time) eventBody.end = { dateTime: end_time, timeZone: "Asia/Riyadh" };

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${event_id}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(eventBody),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        return new Response(
          JSON.stringify({ success: false, message: `فشل التحديث: ${err.error?.message ?? res.statusText}` }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (meeting_db_id) {
        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (title) updates.title = title;
        if (description) updates.description = description;
        if (location) updates.location = location;
        if (start_time) updates.start_time = start_time;
        if (end_time) updates.end_time = end_time;
        await supabase.from("calendar_meetings").update(updates).eq("id", meeting_db_id);
      }

      return new Response(
        JSON.stringify({ success: true, message: "✅ تم تحديث الاجتماع بنجاح" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Cancel / delete meeting
    if (action === "cancel_meeting") {
      const { event_id, meeting_db_id } = params;

      if (!accessToken || !event_id) {
        return new Response(
          JSON.stringify({ success: false, message: "Access Token و Event ID مطلوبان" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${event_id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (meeting_db_id) {
        await supabase.from("calendar_meetings").update({ status: "cancelled" }).eq("id", meeting_db_id);
      }

      return new Response(
        JSON.stringify({ success: res.ok || res.status === 410, message: res.ok ? "✅ تم إلغاء الاجتماع" : "تم تحديث الحالة محلياً" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // List upcoming events
    if (action === "list_events") {
      const { time_min, time_max, max_results = 20 } = params;

      if (!accessToken) {
        return new Response(
          JSON.stringify({ success: false, message: "Access Token مطلوب" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const now = time_min ?? new Date().toISOString();
      const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`);
      url.searchParams.set("timeMin", now);
      if (time_max) url.searchParams.set("timeMax", time_max);
      url.searchParams.set("maxResults", String(max_results));
      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) {
        const err = await res.json();
        return new Response(
          JSON.stringify({ success: false, message: `فشل جلب الأحداث: ${err.error?.message ?? res.statusText}` }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const data = await res.json();
      return new Response(
        JSON.stringify({ success: true, events: data.items ?? [], message: `تم جلب ${data.items?.length ?? 0} حدث` }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get client meetings from DB
    if (action === "get_client_meetings") {
      const { data, error } = await supabase
        .from("calendar_meetings")
        .select("*")
        .eq("client_id", client_id)
        .order("start_time", { ascending: false })
        .limit(50);

      if (error) {
        return new Response(
          JSON.stringify({ success: false, message: error.message }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, meetings: data ?? [] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update meeting status
    if (action === "update_meeting_status") {
      const { meeting_db_id, status } = params;
      const { error } = await supabase
        .from("calendar_meetings")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", meeting_db_id);

      return new Response(
        JSON.stringify({ success: !error, message: error ? error.message : "✅ تم تحديث الحالة" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, message: `إجراء غير معروف: ${action}` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: (err as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
