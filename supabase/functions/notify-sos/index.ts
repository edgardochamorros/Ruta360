import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY"), vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
    const vapidSubject = Deno.env.get("VAPID_SUBJECT");
    if (!url || !anon || !serviceKey || !vapidPublic || !vapidPrivate || !vapidSubject)
      throw new Error("Faltan secretos de configuración para notificaciones push.");
    const authHeader = req.headers.get("Authorization") || "", token = authHeader.replace(/^Bearer\\s+/i, "");
    if (!token) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user) return new Response(JSON.stringify({ error: "Sesión no válida" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });
    const { event_id } = await req.json();
    if (!event_id) return new Response(JSON.stringify({ error: "Falta event_id" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    const admin = createClient(url, serviceKey);
    const { data: event, error: eventError } = await admin.from("emergency_events")
      .select("id,user_id,latitude,longitude,accuracy_m,created_at")
      .eq("id", event_id).eq("user_id", userData.user.id).single();
    if (eventError || !event) return new Response(JSON.stringify({ error: "Evento SOS no encontrado o no pertenece a tu cuenta" }), { status: 404, headers: { ...cors, "Content-Type": "application/json" } });
    const { data: targets, error: targetError } = await admin.rpc("get_sos_push_targets", { p_owner_id: userData.user.id });
    if (targetError) throw targetError;
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
    const payload = JSON.stringify({
      title: "🆘 RUTA 360 · EMERGENCIA SOS",
      body: "Tu contacto necesita ayuda. Toca para abrir RUTA 360 y consultar la alerta.",
      tag: "ruta360-sos-" + event.id,
      url: new URL("/?sosFicha=1", url).href
    });
    let sent = 0, failed = 0;
    for (const target of (targets || [])) {
      try {
        await webpush.sendNotification({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, payload, { TTL: 300, urgency: "high" });
        sent++;
      } catch (error) {
        failed++;
        if (error?.statusCode === 404 || error?.statusCode === 410)
          await admin.from("sos_push_subscriptions").delete().eq("endpoint", target.endpoint);
      }
    }
    return new Response(JSON.stringify({ ok: true, sent, failed }), { status: 200, headers: { ...cors, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error?.message || "Error interno" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
