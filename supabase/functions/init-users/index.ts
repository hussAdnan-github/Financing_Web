import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SeedUser {
  email: string;
  password: string;
  name: string;
  role: string;
  initials: string;
  phone: string;
}

const users: SeedUser[] = [
  { email: "hadi@company.sa",        password: "123456", name: "هادي خبراني",       role: "manager",    initials: "هخ", phone: "0501112233" },
  { email: "majed@company.sa",       password: "123456", name: "ماجد العمري",        role: "supervisor", initials: "مع", phone: "0502223344" },
  { email: "salma@company.sa",       password: "123456", name: "سلمى القحطاني",      role: "auditor",    initials: "سق", phone: "0503334455" },
  { email: "abdulrahman@company.sa", password: "123456", name: "عبدالرحمن باجبير",   role: "employee",   initials: "عب", phone: "0504445566" },
  { email: "obaid@company.sa",       password: "123456", name: "عبيد مسلم",          role: "employee",   initials: "عم", phone: "0505556677" },
  { email: "hamad@company.sa",       password: "123456", name: "حمد الكاف",          role: "developer",  initials: "حك", phone: "0506667788" },
  { email: "noura@company.sa",       password: "123456", name: "نورة الدوسري",       role: "employee",   initials: "ند", phone: "0507778899" },
  { email: "fahad@company.sa",       password: "123456", name: "فهد العتيبي",        role: "employee",   initials: "فع", phone: "0508889900" },
  { email: "reem@company.sa",        password: "123456", name: "ريم الشمري",         role: "employee",   initials: "رش", phone: "0509990011" },
  { email: "sami@company.sa",        password: "123456", name: "سامي الزهراني",      role: "supervisor", initials: "سز", phone: "0511112222" },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceKey) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const results: { email: string; status: string; error?: string }[] = [];

    for (const user of users) {
      try {
        // Try to create user
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
          user_metadata: { name: user.name },
        });

        let userId: string | null = null;

        if (createErr) {
          if (createErr.message?.toLowerCase().includes("already") || createErr.message?.toLowerCase().includes("registered")) {
            // User exists — find their ID
            const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
            const existing = listData?.users?.find((u) => u.email === user.email);
            if (existing) {
              userId = existing.id;
              // Update password to ensure it's correct
              await admin.auth.admin.updateUserById(existing.id, {
                password: user.password,
                email_confirm: true,
              });
            } else {
              results.push({ email: user.email, status: "exists_not_found", error: createErr.message });
              continue;
            }
          } else {
            results.push({ email: user.email, status: "auth_error", error: createErr.message });
            continue;
          }
        } else {
          userId = created?.user?.id ?? null;
        }

        if (!userId) {
          results.push({ email: user.email, status: "no_user_id" });
          continue;
        }

        // Upsert profile
        const { error: profileErr } = await admin.from("profiles").upsert(
          {
            id: userId,
            name: user.name,
            email: user.email,
            role: user.role,
            initials: user.initials,
            status: "active",
            joined_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

        results.push({
          email: user.email,
          status: profileErr ? `profile_error: ${profileErr.message}` : (createErr ? "updated" : "created"),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ email: user.email, status: "exception", error: msg });
      }
    }

    const successCount = results.filter((r) => r.status === "created" || r.status === "updated").length;

    return new Response(
      JSON.stringify({ success: true, total: users.length, successCount, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ success: false, error: msg }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
