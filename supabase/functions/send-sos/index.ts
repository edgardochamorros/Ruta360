// RUTA 360 · Secure SOS delivery via Twilio SMS and Resend email.
// Configure secrets in Supabase before deploying. Never put provider secrets in frontend code.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401);

  let body: { event_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!body.event_id || !/^[0-9a-f-]{36}$/i.test(body.event_id)) return json({ error: "Invalid event_id" }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: event, error: eventError } = await admin.from("emergency_events")
    .select("id,user_id,latitude,longitude,accuracy_m,created_at")
    .eq("id", body.event_id).eq("user_id", userData.user.id).maybeSingle();
  if (eventError || !event) return json({ error: "SOS event not found" }, 404);

  const [{ data: contacts, error: contactsError }, { data: profile }] = await Promise.all([
    admin.from("emergency_contacts").select("name,relationship,phone,email,consent_confirmed")
      .eq("user_id", userData.user.id).eq("consent_confirmed", true),
    admin.from("driver_profiles").select("full_name,blood_type,medical_conditions,allergies,medications,allow_sos_sharing")
      .eq("user_id", userData.user.id).maybeSingle(),
  ]);
  if (contactsError) return json({ error: "Could not load emergency contacts" }, 500);
  if (!contacts?.length) return json({ sent: 0, failed: 0, message: "No authorized emergency contacts configured." });

  const maps = `https://maps.google.com/?q=${event.latitude},${event.longitude}`;
  const lines = [
    "🆘 ALERTA SOS · RUTA 360",
    `${profile?.full_name || "Un usuario de RUTA 360"} necesita ayuda.`,
    `Ubicación GPS: ${maps}`,
    `Precisión aproximada: ${event.accuracy_m ?? "No informada"} m`,
    `Fecha: ${new Date(event.created_at).toLocaleString("es-CL", { timeZone: "America/Santiago" })}`,
  ];
  if (profile?.allow_sos_sharing) {
    lines.push("Información médica compartida con autorización:");
    if (profile.blood_type) lines.push(`Grupo sanguíneo: ${profile.blood_type}`);
    if (profile.medical_conditions) lines.push(`Condiciones: ${profile.medical_conditions}`);
    if (profile.allergies) lines.push(`Alergias: ${profile.allergies}`);
    if (profile.medications) lines.push(`Medicamentos: ${profile.medications}`);
  }
  const message = lines.join("\n");
  const subject = "🆘 Alerta SOS · RUTA 360";
  const results: { contact: string; channel: string; status: string; detail?: string }[] = [];
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const fromNumber = Deno.env.get("TWILIO_FROM_NUMBER");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("SOS_FROM_EMAIL");

  for (const contact of contacts) {
    if (contact.phone) {
      if (!accountSid || !authToken || !fromNumber) {
        results.push({ contact: contact.name, channel: "sms", status: "failed", detail: "SMS provider not configured" });
      } else {
        try {
          const params = new URLSearchParams({ To: contact.phone, From: fromNumber, Body: message });
          const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
            method: "POST",
            headers: { Authorization: "Basic " + btoa(accountSid + ":" + authToken), "Content-Type": "application/x-www-form-urlencoded" },
            body: params,
          });
          if (!response.ok) throw new Error(`Twilio HTTP ${response.status}`);
          results.push({ contact: contact.name, channel: "sms", status: "sent" });
        } catch (error) {
          results.push({ contact: contact.name, channel: "sms", status: "failed", detail: String(error) });
        }
      }
    }
    if (contact.email) {
      if (!resendKey || !fromEmail) {
        results.push({ contact: contact.name, channel: "email", status: "failed", detail: "Email provider not configured" });
      } else {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: fromEmail, to: [contact.email], subject, text: message }),
          });
          if (!response.ok) throw new Error(`Resend HTTP ${response.status}`);
          results.push({ contact: contact.name, channel: "email", status: "sent" });
        } catch (error) {
          results.push({ contact: contact.name, channel: "email", status: "failed", detail: String(error) });
        }
      }
    }
  }

  const sent = results.filter((r) => r.status === "sent").length;
  const failed = results.filter((r) => r.status === "failed").length;
  return json({ sent, failed, results });
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
