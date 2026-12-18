import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-cron-secret","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return new Response("Method not allowed",{status:405,headers:cors});
  try {
    const expected=Deno.env.get("MAINTENANCE_CRON_SECRET");
    if(!expected || req.headers.get("x-cron-secret")!==expected)
      return new Response(JSON.stringify({error:"No autorizado"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
    const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const vapidPublic=Deno.env.get("VAPID_PUBLIC_KEY"),vapidPrivate=Deno.env.get("VAPID_PRIVATE_KEY"),vapidSubject=Deno.env.get("VAPID_SUBJECT");
    if(!url||!serviceKey||!vapidPublic||!vapidPrivate||!vapidSubject) throw new Error("Faltan secretos de configuración.");
    const admin=createClient(url,serviceKey);
    const today=new Date().toISOString().slice(0,10);
    const plus15=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
    const {data:records,error}=await admin.from("maintenance_records")
      .select("id,user_id,vehicle_id,service_date,next_due_date,reminder_15_sent_at,reminder_due_sent_at,reminder_overdue_sent_at,vehicles(brand,model)")
      .eq("service_type","Cambio de aceite").not("next_due_date","is",null)
      .or(`and(next_due_date.eq.${plus15},reminder_15_sent_at.is.null),and(next_due_date.eq.${today},reminder_due_sent_at.is.null),and(next_due_date.lt.${today},reminder_overdue_sent_at.is.null)`);
    if(error) throw error;
    const {data:subscriptions, error:subError}=await admin.from("sos_push_subscriptions").select("user_id,endpoint,p256dh,auth");
    if(subError) throw subError;
    webpush.setVapidDetails(vapidSubject,vapidPublic,vapidPrivate);
    let sent=0,failed=0,skipped=0;
    for(const record of (records||[])){
      const due=record.next_due_date;
      const stage=due===plus15?"15":due===today?"due":"overdue";
      const title=stage==="15"?"🛢️ Cambio de aceite en 15 días":stage==="due"?"🛢️ Hoy corresponde cambio de aceite":"⚠️ Cambio de aceite atrasado";
      const body=stage==="15"?`Tu vehículo ${record.vehicles?.brand||""} ${record.vehicles?.model||""} tiene programado el cambio de aceite para el ${due}.`:stage==="due"?`Hoy es la fecha límite del cambio de aceite de tu vehículo (${due}).`:`El cambio de aceite de tu vehículo está atrasado desde el ${due}. Programa el servicio.`;
      const targets=(subscriptions||[]).filter(s=>s.user_id===record.user_id);
      if(!targets.length){skipped++;continue;}
      let recordSent=0;
      for(const target of targets){
        try {
          await webpush.sendNotification({endpoint:target.endpoint,keys:{p256dh:target.p256dh,auth:target.auth}},
            JSON.stringify({category:"maintenance",title,body,tag:`ruta360-oil-${record.id}-${stage}`,url:"/"}),{TTL:86400,urgency:"normal"});
          sent++;recordSent++;
        } catch(err) {
          failed++;
          if(err?.statusCode===404||err?.statusCode===410)
            await admin.from("sos_push_subscriptions").delete().eq("endpoint",target.endpoint);
        }
      }
      if(recordSent>0){
        const field=stage==="15"?"reminder_15_sent_at":stage==="due"?"reminder_due_sent_at":"reminder_overdue_sent_at";
        const {error:updateError}=await admin.from("maintenance_records").update({[field]:new Date().toISOString()}).eq("id",record.id);
        if(updateError) throw updateError;
      }
    }
    return new Response(JSON.stringify({ok:true,records:records?.length||0,sent,failed,skipped}),{headers:{...cors,"Content-Type":"application/json"}});
  } catch(error) {
    return new Response(JSON.stringify({error:error?.message||"Error interno"}),{status:500,headers:{...cors,"Content-Type":"application/json"}});
  }
});