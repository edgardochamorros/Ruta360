/* RUTA 360 · MODO VIAJE 360
 * Navegación conectada con OpenStreetMap/Nominatim/OSRM.
 * Requiere HTTPS, internet para calcular la ruta y permiso GPS.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let map, routeLayer, userMarker, watchId = null, routeSteps = [], routeCoords = [], nextStep = 0;
  let lastAlertAt = 0, lastPosition = null, lastRestReminder = 0, tripStartedAt = 0;
  let active = false, leafletLoading = null, rotateLoading = null, routeDurationSeconds = 0;
  let lastHeading = null, lastFollowAt = 0, lastRerouteAt = 0, routeDestination = null;
  /* RUTA360_PROXIMITY_ALERTS_V1 */
  let routeCumulative = [], roadHazards = [], lastHazardFetch = 0;
  const hazardAlerts = new Set();

  const style = document.createElement("style");
  style.textContent = `
    .trip360-panel{margin:20px 0;padding:17px;border:1px solid rgba(57,229,237,.35);border-radius:18px;background:linear-gradient(145deg,rgba(9,31,51,.98),rgba(3,13,27,.98))}
    .trip360-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.trip360-kicker{display:block;color:#65e5e9;font-size:9px;font-weight:800;letter-spacing:1.5px}.trip360-head h3{margin:5px 0;color:#f0fcff;font-size:17px}.trip360-pill{padding:7px 10px;border:1px solid rgba(57,229,237,.4);border-radius:30px;color:#72f0e5;font-size:9px;font-weight:800}
    .trip360-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:14px 0}.trip360-stat{padding:12px;border:1px solid rgba(57,229,237,.18);border-radius:11px;background:#061729}.trip360-stat small{display:block;color:#8eabba;font-size:9px}.trip360-stat strong{display:block;margin-top:4px;color:#effcff;font-size:17px}
    .trip360-map-stage{position:relative;height:66vh;min-height:420px;margin:14px 0;border:1px solid rgba(57,229,237,.34);border-radius:18px;overflow:hidden;background:#071321;box-shadow:0 12px 34px rgba(0,0,0,.32)}.trip360-map{position:absolute;inset:0;width:100%;height:100%;min-height:0;border:0;border-radius:0;background:#071321}.trip360-map:fullscreen,.trip360-map:-webkit-full-screen{width:100vw;height:100dvh;min-height:100dvh;border:0;border-radius:0;background:#061321}.trip360-map-stage .leaflet-tile-pane{filter:brightness(.82) saturate(.9)}.trip360-nav-top{position:absolute;z-index:1200;top:12px;left:12px;right:12px;display:grid;grid-template-columns:1fr auto;gap:5px 12px;align-items:center;padding:14px 16px;border:1px solid rgba(57,229,237,.35);border-radius:16px;background:rgba(3,16,30,.94);backdrop-filter:blur(14px);box-shadow:0 8px 28px rgba(0,0,0,.35);pointer-events:none}.trip360-nav-top small{grid-column:1/-1;color:#91adbf;font-size:10px;font-weight:800;letter-spacing:1px}.trip360-nav-top strong{color:#f4fdff;font-size:18px;line-height:1.25}.trip360-nav-top span{color:#65e5e9;font-size:12px;font-weight:900}.trip360-nav-bottom{position:absolute;z-index:1200;left:10px;right:10px;bottom:10px;display:grid;gap:8px;padding:10px;border:1px solid rgba(57,229,237,.28);border-radius:18px;background:rgba(3,14,27,.94);backdrop-filter:blur(14px);box-shadow:0 8px 30px rgba(0,0,0,.4)}.trip360-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:0}.trip360-stat{padding:9px;border:1px solid rgba(57,229,237,.16);border-radius:10px;background:rgba(8,31,49,.88);min-width:0}.trip360-stat small{font-size:8px}.trip360-stat strong{font-size:15px;white-space:nowrap}.trip360-actions{display:flex;gap:8px;margin:0}.trip360-actions button{flex:1;margin:0;min-height:44px;padding:10px 8px;font-size:10px}.trip360-guidance{margin:0;padding:9px 11px;border-left:3px solid #35dce5;border-radius:8px;background:rgba(27,91,111,.2);color:#e9fbff;font-size:11px;line-height:1.4}.trip360-note{color:#a9c3d2;font-size:10px;line-height:1.5}.trip360-danger{color:#ffb6a9}.trip360-panel button:disabled{opacity:.45}.trip360-user-arrow{width:30px;height:38px;filter:drop-shadow(0 0 7px rgba(33,214,223,.9));transform-origin:50% 50%}.trip360-user-arrow:before{content:"";display:block;width:30px;height:38px;background:linear-gradient(180deg,#fff 0%,#35e8f1 45%,#0a9db9 100%);clip-path:polygon(50% 0,94% 100%,50% 78%,6% 100%);border:2px solid #fff}.trip360-panel.is-navigating{margin:0;padding:0;border:0;background:transparent}.trip360-panel.is-navigating>.trip360-map-stage{position:fixed;inset:0;z-index:9999;width:100vw;height:100dvh;min-height:100dvh;margin:0;border:0;border-radius:0}.trip360-panel.is-navigating>.trip360-map-stage .trip360-map{height:100dvh}.trip360-panel.is-navigating>.trip360-head,.trip360-panel.is-navigating>.trip360-note,.trip360-panel.is-navigating>.trip360-actions,.trip360-panel.is-navigating>.trip360-grid,.trip360-panel.is-navigating>#trip360Status{display:none!important}.trip360-panel.is-navigating .trip360-nav-bottom{bottom:max(10px,env(safe-area-inset-bottom));}.trip360-panel.is-navigating #trip360Start{display:none}.trip360-panel.is-navigating #trip360Stop{display:block}.trip360-panel.is-navigating #trip360Alert{font-size:10px;color:#ffcf75}.trip360-map-stage .leaflet-control-attribution{font-size:8px;background:rgba(2,12,24,.7);color:#d5e5ee}.trip360-map-stage .leaflet-control-attribution a{color:#69e6eb}
    @media(max-width:420px){.trip360-map-stage{height:68vh;min-height:420px}.trip360-head{align-items:flex-start}.trip360-grid{gap:6px}.trip360-stat{padding:8px 6px}.trip360-stat strong{font-size:14px}.trip360-nav-top{top:8px;left:8px;right:8px;padding:12px}.trip360-nav-bottom{left:8px;right:8px;bottom:8px;padding:8px}.trip360-actions button{font-size:9px;min-height:42px}}
  `;
  document.head.appendChild(style);

  function say(message) {
    const box = $("trip360Guidance");
    if (box) box.textContent = message;
    if ("speechSynthesis" in window && message) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = "es-CL"; utterance.rate = 0.94;
      window.speechSynthesis.speak(utterance);
    }
  }
  function distance(a,b) {
    const r=6371000,rad=v=>v*Math.PI/180, dLat=rad(b[0]-a[0]),dLon=rad(b[1]-a[1]);
    const h=Math.sin(dLat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLon/2)**2;
    return 2*r*Math.asin(Math.sqrt(h));
  }
  async function loadLeaflet() {
    if (!window.L) {
      if (!leafletLoading) leafletLoading = new Promise((resolve,reject)=>{
        const css=document.createElement("link");css.rel="stylesheet";css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";document.head.appendChild(css);
        const script=document.createElement("script");script.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload=resolve;script.onerror=()=>reject(new Error("No se pudo cargar el mapa. Revisa tu conexión."));document.head.appendChild(script);
      });
      await leafletLoading;
    }
    if (!window.L.Map.prototype.setBearing) {
      if (!rotateLoading) rotateLoading = new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="https://unpkg.com/leaflet-rotate@0.6.2/dist/leaflet-rotate.js";
        script.onload=resolve;script.onerror=()=>reject(new Error("No se pudo activar la orientación del mapa."));
        document.head.appendChild(script);
      });
      await rotateLoading;
    }
  }
  async function geocode(query) {
    const url="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=cl&q="+encodeURIComponent(query+", Chile");
    const response=await fetch(url,{headers:{"Accept":"application/json"}});
    if(!response.ok) throw new Error("No se pudo buscar "+query+".");
    const rows=await response.json();
    if(!rows.length) throw new Error("No encontramos: "+query+". Prueba con ciudad o dirección más precisa.");
    return [Number(rows[0].lat),Number(rows[0].lon)];
  }
  function formatDistance(m) { return m>=1000?(m/1000).toFixed(1)+" km":Math.round(m)+" m"; }
  function setStatus(text) { const el=$("trip360Status"); if(el)el.textContent=text; }

  async function calculateRoute() {
    const origin=$("tripOrigin")?.value.trim(), destination=$("tripDestination")?.value.trim();
    if(!origin||!destination){say("Completa el origen y el destino en el formulario del viaje.");return;}
    const button=$("trip360Calculate");button.disabled=true;setStatus("Buscando origen y destino...");
    try {
      const [a,b]=await Promise.all([geocode(origin),geocode(destination)]);
      setStatus("Calculando recorrido...");
      const url="https://router.project-osrm.org/route/v1/driving/"+a[1]+","+a[0]+";"+b[1]+","+b[0]+"?overview=full&geometries=geojson&steps=true&alternatives=true";
      const response=await fetch(url);if(!response.ok)throw new Error("No se pudo calcular la ruta.");
      const data=await response.json();if(data.code!=="Ok"||!data.routes?.length)throw new Error("No hay una ruta disponible entre esos puntos.");
      const route=data.routes[0];routeDurationSeconds=route.duration||0;routeDestination=b;routeCoords=route.geometry.coordinates.map(c=>[c[1],c[0]]);buildRouteCumulative();
      roadHazards=[];lastHazardFetch=0;hazardAlerts.clear();
      routeSteps=route.legs.flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);
      nextStep=0;
      await loadLeaflet();
      if(!map){map=L.map("trip360Map",{rotate:true,bearing:0,rotateControl:false}).setView(a,7);L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",{maxZoom:20,attribution:"© OpenStreetMap © CARTO"}).addTo(map);}
      if(routeLayer)routeLayer.remove();
      routeLayer=L.polyline(routeCoords,{color:"#21d6df",weight:6,opacity:.9}).addTo(map);
      L.marker(a).addTo(map).bindPopup("Origen");L.marker(b).addTo(map).bindPopup("Destino");
      map.fitBounds(routeLayer.getBounds(),{padding:[24,24]});setTimeout(()=>map.invalidateSize(true),150);setTimeout(()=>map.invalidateSize(true),650);
      $("trip360Distance").textContent=formatDistance(route.distance);
      $("trip360Duration").textContent=Math.round(route.duration/60)+" min";
      $("trip360Guidance").textContent="Ruta calculada. Revisa el recorrido y completa la lista de seguridad antes de iniciar.";
      $("trip360NextInstruction").textContent=routeSteps[0]?.name?"Continúa por "+routeSteps[0].name:"Ruta calculada · sigue el trazado";
      $("trip360NextDistance").textContent="PREPARADO";
      const allChecks=[...document.querySelectorAll("[data-trip-check]")];$("trip360Start").disabled=!allChecks.length||!allChecks.every(x=>x.checked);setStatus("Ruta lista · datos de OpenStreetMap/OSRM · requiere internet.");
    } catch(error){setStatus(error.message||"Error al calcular la ruta.");}
    finally{button.disabled=false;}
  }
  function nearestRouteDistance(pos) {
    if(!routeCoords.length)return Infinity;
    let best=Infinity;
    for(let i=0;i<routeCoords.length;i+=Math.max(1,Math.floor(routeCoords.length/250)))best=Math.min(best,distance(pos,routeCoords[i]));
    return best;
  }
  function bearingBetween(a,b) {
    const rad=v=>v*Math.PI/180, deg=v=>v*180/Math.PI;
    const p1=rad(a[0]),p2=rad(b[0]),dl=rad(b[1]-a[1]);
    const y=Math.sin(dl)*Math.cos(p2);
    const x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);
    return (deg(Math.atan2(y,x))+360)%360;
  }
  function smoothAngle(from,to) {
    if(from===null)return to;
    const delta=((to-from+540)%360)-180;
    return (from+delta*.28+360)%360;
  }

  function buildRouteCumulative() {
    routeCumulative = [0];
    for (let i = 1; i < routeCoords.length; i++) {
      routeCumulative[i] = routeCumulative[i - 1] + distance(routeCoords[i - 1], routeCoords[i]);
    }
  }
  function nearestRouteIndex(point) {
    let bestIndex = 0, best = Infinity;
    for (let i = 0; i < routeCoords.length; i++) {
      const d = distance(point, routeCoords[i]);
      if (d < best) { best = d; bestIndex = i; }
    }
    return { index: bestIndex, distance: best };
  }
  function hazardKind(tags) {
    if (tags.amenity === "school") return { key: "school", label: "Colegio", first: 300, second: 80, phrase: "Atención, colegio próximo. Reduce la velocidad y extrema la precaución." };
    if (tags.traffic_sign === "stop" || tags.highway === "stop") return { key: "stop", label: "PARE", first: 100, second: 35, phrase: "Atención, señal PARE. Detente completamente." };
    if (tags.traffic_sign === "give_way" || tags.highway === "give_way") return { key: "give_way", label: "CEDA EL PASO", first: 100, second: 35, phrase: "Atención, CEDA EL PASO. Reduce la velocidad y cede la preferencia." };
    if (tags.traffic_calming && /hump|bump|table|yes/.test(tags.traffic_calming)) return { key: "hump", label: "LOMO DE TORO", first: 100, second: 30, phrase: "Atención, lomo de toro próximo. Reduce la velocidad." };
    if (tags.crossing || tags.highway === "crossing") return { key: "crossing", label: "PASO PEATONAL", first: 150, second: 40, phrase: "Atención, paso peatonal próximo. Vigila la presencia de peatones." };
    return null;
  }
  async function refreshRoadHazards(pos) {
    if (!routeCoords.length || Date.now() - lastHazardFetch < 25000) return;
    lastHazardFetch = Date.now();
    const lat = pos[0], lon = pos[1];
    const query = '[out:json][timeout:18];(' +
      'node(around:1400,'+lat+','+lon+')["amenity"="school"];way(around:1400,'+lat+','+lon+')["amenity"="school"];' +
      'node(around:1400,'+lat+','+lon+')["traffic_sign"~"stop|give_way"];way(around:1400,'+lat+','+lon+')["traffic_sign"~"stop|give_way"];' +
      'node(around:1400,'+lat+','+lon+')["highway"~"stop|give_way|crossing"];way(around:1400,'+lat+','+lon+')["highway"="crossing"];' +
      'node(around:1400,'+lat+','+lon+')["crossing"];way(around:1400,'+lat+','+lon+')["crossing"];' +
      'node(around:1400,'+lat+','+lon+')["traffic_calming"~"hump|bump|table|yes"];way(around:1400,'+lat+','+lon+')["traffic_calming"~"hump|bump|table|yes"];' +
      ');out center tags;';
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(query)
      });
      if (!response.ok) throw new Error("Fuente cartográfica no disponible");
      const data = await response.json();
      roadHazards = (data.elements || []).map(el => {
        const tags = el.tags || {}, kind = hazardKind(tags);
        const p = el.type === "node" ? [el.lat, el.lon] : el.center ? [el.center.lat, el.center.lon] : null;
        if (!kind || !p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
        const near = nearestRouteIndex(p);
        if (near.distance > 35) return null;
        return { id: String(el.type)+":"+el.id, point: p, routeIndex: near.index, kind };
      }).filter(Boolean);
      evaluateRoadHazards(pos);
    } catch (error) {
      const status = $("trip360Status");
      if (status) status.textContent = "Alertas viales: no se pudieron consultar los datos cartográficos en este momento.";
    }
  }
  function evaluateRoadHazards(pos) {
    if (!routeCoords.length || !routeCumulative.length) return;
    const current = nearestRouteIndex(pos);
    if (current.distance > 100) return;
    const currentMeters = routeCumulative[current.index] || 0;
    const upcoming = roadHazards.map(h => ({
      ...h, remaining: (routeCumulative[h.routeIndex] || 0) - currentMeters
    })).filter(h => h.remaining >= -15 && h.remaining <= 450).sort((a,b) => a.remaining-b.remaining);
    const box = $("trip360Alert");
    if (box) {
      const next = upcoming.find(h => h.remaining >= 0);
      box.textContent = next ? next.kind.label + " · " + formatDistance(next.remaining) : "Sin alertas cartográficas próximas registradas";
    }
    for (const h of upcoming) {
      const firstKey = h.id + ":first", secondKey = h.id + ":second";
      if (h.remaining <= h.kind.first && !hazardAlerts.has(firstKey)) {
        hazardAlerts.add(firstKey);
        say(h.kind.phrase);
      } else if (h.remaining <= h.kind.second && !hazardAlerts.has(secondKey)) {
        hazardAlerts.add(secondKey);
        say(h.kind.label + " a pocos metros. " + h.kind.phrase);
      }
    }
  }


  async function recalculateFromCurrentPosition(pos) {
    if (!routeDestination || Date.now() - lastRerouteAt < 45000) return;
    lastRerouteAt = Date.now();
    setStatus("Te has desviado de la ruta. Recalculando desde tu ubicación...");
    say("Te has desviado de la ruta. Recalculando recorrido.");
    try {
      const url = "https://router.project-osrm.org/route/v1/driving/" + pos[1] + "," + pos[0] + ";" + routeDestination[1] + "," + routeDestination[0] + "?overview=full&geometries=geojson&steps=true";
      const response = await fetch(url);
      if (!response.ok) throw new Error("No se pudo recalcular la ruta.");
      const data = await response.json();
      if (data.code !== "Ok" || !data.routes?.length) throw new Error("No hay una alternativa disponible desde esta ubicación.");
      const route = data.routes[0];
      routeDurationSeconds=route.duration||0;
      routeCoords = route.geometry.coordinates.map(c => [c[1], c[0]]);
      buildRouteCumulative();
      routeSteps = route.legs.flatMap(leg => leg.steps || []).filter(step => step.maneuver);
      nextStep = 0; roadHazards = []; lastHazardFetch = 0; hazardAlerts.clear();
      if (routeLayer) routeLayer.remove();
      routeLayer = L.polyline(routeCoords, { color: "#21d6df", weight: 6, opacity: .9 }).addTo(map);
      if (map) map.fitBounds(routeLayer.getBounds(), { padding: [24,24] });
      $("trip360Distance").textContent = formatDistance(route.distance);
      $("trip360Duration").textContent = Math.round(route.duration / 60) + " min";
      setStatus("Ruta recalculada desde tu ubicación actual.");
      say("Ruta recalculada. Continúa siguiendo las nuevas indicaciones.");
    } catch (error) {
      setStatus(error.message || "No se pudo recalcular. Detente en un lugar seguro para revisar la ruta.");
    }
  }

  function updateNavigationBanner(pos) {
    const title=$("trip360NextInstruction"),distanceBox=$("trip360NextDistance");
    if(!title||!distanceBox)return;
    const step=routeSteps[nextStep];
    if(!step||!step.maneuver?.location){title.textContent="Continúa por la ruta";distanceBox.textContent="Sigue las indicaciones";return;}
    const maneuver=step.maneuver,road=step.name?(" · "+step.name):"";
    const labels={turn:"Gira",merge:"Incorpórate",on_ramp:"Toma la entrada",off_ramp:"Toma la salida",roundabout:"En la rotonda",fork:"Mantente en la bifurcación",end_of_road:"Al final de la vía",continue:"Continúa",new_name:"Continúa"};
    const modifiers={"left":"a la izquierda","right":"a la derecha","slight left":"ligeramente a la izquierda","slight right":"ligeramente a la derecha","sharp left":"cerrado a la izquierda","sharp right":"cerrado a la derecha","straight":"derecho","uturn":"y da la vuelta"};
    const action=labels[maneuver.type]||"Prepárate";
    const direction=modifiers[maneuver.modifier]||"";
    title.textContent=(action+" "+direction+road).trim();
    distanceBox.textContent=formatDistance(distance(pos,[maneuver.location[1],maneuver.location[0]]));
  }

  function updatePosition(position) {
    const pos=[position.coords.latitude,position.coords.longitude];
    const previous=lastPosition;
    lastPosition=pos;
    const speed=position.coords.speed;
    const speedMps=Number.isFinite(speed)?speed:0;
    let heading=Number.isFinite(position.coords.heading)&&position.coords.heading!==null?position.coords.heading:null;
    if(speedMps>1.8) {
      if(heading===null&&previous&&distance(previous,pos)>4)heading=bearingBetween(previous,pos);
      if(heading!==null) {
        lastHeading=smoothAngle(lastHeading,heading);
        if(map&&typeof map.setBearing==="function")map.setBearing(-lastHeading,{animate:true,duration:.35});
      }
    }
    if(map){
      if(!userMarker)userMarker=L.marker(pos,{icon:L.divIcon({className:"trip360-user-marker",html:"<div class=\"trip360-user-arrow\"></div>",iconSize:[30,38],iconAnchor:[15,19]}),zIndexOffset:1200}).addTo(map);
      else userMarker.setLatLng(pos);
      if(active&&Date.now()-lastFollowAt>700) {
        lastFollowAt=Date.now();
        map.panTo(pos,{animate:true,duration:.45});
      }
    }
    $("trip360Speed").textContent=speed==null?"—":Math.round(speed*3.6)+" km/h";
    if(routeCoords.length){
      const progressIndex=nearestRouteIndex(pos).index;
      const totalMeters=routeCumulative[routeCumulative.length-1]||0;
      const remainingMeters=Math.max(0,totalMeters-(routeCumulative[progressIndex]||0));
      if(active){$("trip360Distance").textContent=formatDistance(remainingMeters);$("trip360Duration").textContent=Math.max(1,Math.round((remainingMeters/Math.max(1,totalMeters))*Number(routeDurationSeconds||0)/60))+" min";}
      updateNavigationBanner(pos);
      refreshRoadHazards(pos);
      evaluateRoadHazards(pos);
      const offRoute=nearestRouteDistance(pos);
      if(offRoute>250&&Date.now()-lastRerouteAt>45000){recalculateFromCurrentPosition(pos);}
      if(routeSteps.length&&nextStep<routeSteps.length){
        const step=routeSteps[nextStep], loc=step.maneuver?.location;
        if(loc&&distance(pos,[loc[1],loc[0]])<300){
          const type=step.maneuver.type,mod=step.maneuver.modifier||"",road=step.name?(" por "+step.name):"";
          const turns={left:"a la izquierda",right:"a la derecha","slight left":"ligeramente a la izquierda","slight right":"ligeramente a la derecha","sharp left":"cerrado a la izquierda","sharp right":"cerrado a la derecha","uturn":"para dar la vuelta"};
          const phrase=type==="arrive"?"Has llegado a tu destino.":type==="roundabout"?"En la rotonda, toma la salida indicada"+road+".":type==="turn"?"En 300 metros, gira "+(turns[mod]||"según indica la ruta")+road+".":type==="continue"?"En 300 metros, continúa"+road+".":"En 300 metros, prepárate para la siguiente maniobra"+road+".";
          say(phrase);nextStep++;
        }
      }
    }
    const elapsed=Date.now()-tripStartedAt;
    if(elapsed>2*60*60*1000&&Date.now()-lastRestReminder>2*60*60*1000){lastRestReminder=Date.now();say("Llevas cerca de dos horas de viaje. Cuando sea seguro, considera hacer una pausa y descansar.");}
  }
  function startTrip() {
    const checks=[...document.querySelectorAll("[data-trip-check]")];
    const done=checks.length&&checks.every(c=>c.checked);
    if(!done){say("Antes de iniciar, completa la revisión de seguridad. Marca cada punto solo después de comprobarlo.");return;}
    if(!routeCoords.length){say("Primero calcula la ruta entre origen y destino.");return;}
    if(!navigator.geolocation){say("Este dispositivo no ofrece GPS en el navegador.");return;}
    if(!window.isSecureContext){say("El GPS requiere una conexión segura HTTPS.");return;}
    const panel=$( "trip360Panel" ); if(panel)panel.classList.add("is-navigating");
    $( "trip360State" ).textContent="EN RUTA";
    watchId=navigator.geolocation.watchPosition(updatePosition,error=>{
      const msg=error.code===1?"Permiso GPS denegado. Autoriza la ubicación en el navegador.":"No se pudo obtener GPS. Comprueba la señal y el permiso.";
      setStatus(msg);
    },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
    active=true;tripStartedAt=Date.now();lastRestReminder=tripStartedAt;lastFollowAt=0;
    $("trip360Start").disabled=true;$("trip360Stop").disabled=false;
    setStatus("VIAJE ACTIVO · GPS EN SEGUIMIENTO · MAPA SIGUIENDO TU RUMBO");say("Modo Viaje 360 iniciado. El mapa seguirá tu posición y orientación. Conduce con atención y sigue la señalización vial.");
    if(map){setTimeout(()=>{map.invalidateSize(true);if(lastPosition)map.setView(lastPosition,17);},250);}
  }
  function stopTrip() {
    if(watchId!==null)navigator.geolocation.clearWatch(watchId);
    watchId=null;active=false;lastHeading=null;
    const panel=$( "trip360Panel" ); if(panel)panel.classList.remove("is-navigating");
    $("trip360State").textContent="DETENIDO";
    $("trip360Start").disabled=false;$("trip360Stop").disabled=true;
    if("speechSynthesis"in window)window.speechSynthesis.cancel();
    setStatus("Viaje detenido. El seguimiento GPS está apagado.");
  }
  let pendingSavedTrip = null;
  async function loadSavedTrip(trip) {
    if (!trip) return;
    const form=$("tripForm");
    if (!form || !$("trip360Panel")) { pendingSavedTrip=trip; return; }
    $("tripName").value=trip.route_name||"";
    $("tripOrigin").value=trip.origin||"";
    $("tripDestination").value=trip.destination||"";
    $("tripDate").value=trip.departure_date||"";
    $("tripNotes").value=trip.notes||"";
    routeCoords=[];routeSteps=[];routeCumulative=[];roadHazards=[];hazardAlerts.clear();nextStep=0;routeDurationSeconds=0;
    const navPanel=$( "trip360Panel" ); if(navPanel)navPanel.classList.remove("is-navigating");
    if(routeLayer){routeLayer.remove();routeLayer=null;}
    $("trip360Distance").textContent="—";
    $("trip360Duration").textContent="—";
    $("trip360Start").disabled=true;
    $("trip360Guidance").textContent="Viaje guardado cargado. Calcula la ruta y revisa la lista de seguridad antes de iniciar.";
    setStatus("Viaje seleccionado: "+(trip.route_name||"recorrido guardado")+". Calcula la ruta para preparar la navegación.");
    form.scrollIntoView({behavior:"smooth",block:"start"});
    const panel=$("trip360Panel");
    panel.scrollIntoView({behavior:"smooth",block:"center"});
    await calculateRoute();
  }
  window.RUTA360TripMode = { loadSavedTrip };

  function mount() {
    const form=$("tripForm");
    if(map && map.getContainer() !== $("trip360Map")) {
      map.remove();map=null;routeLayer=null;userMarker=null;
    }
    if(!form||$("trip360Panel"))return;
    const panel=document.createElement("section");panel.id="trip360Panel";panel.className="trip360-panel";
    panel.innerHTML=`
      <div class="trip360-head"><div><span class="trip360-kicker">RUTA 360 · NAVEGACIÓN ASISTIDA</span><h3>NAVEGACIÓN EN RUTA</h3></div><span class="trip360-pill">MAPA EN VIVO</span></div>
      <p class="trip360-note">Planifica tu recorrido y activa el seguimiento GPS. Usa el mapa con el vehículo detenido; las indicaciones son asistenciales y no sustituyen la señalización vial.</p>
      <div class="trip360-actions"><button id="trip360BackToSaved" class="secondary-button" type="button">← MIS VIAJES</button><button id="trip360Calculate" class="primary-button" type="button">CALCULAR RUTA</button></div>
      <div class="trip360-map-stage">
        <div id="trip360Map" class="trip360-map" role="region" aria-label="Mapa de navegación y recorrido"></div>
        <div class="trip360-nav-top"><small>PRÓXIMA INDICACIÓN</small><strong id="trip360NextInstruction">Calcula tu recorrido</strong><span id="trip360NextDistance">—</span></div>
        <div class="trip360-nav-bottom">
          <div class="trip360-grid"><div class="trip360-stat"><small>RESTANTE</small><strong id="trip360Distance">—</strong></div><div class="trip360-stat"><small>LLEGADA EST.</small><strong id="trip360Duration">—</strong></div><div class="trip360-stat"><small>VELOCIDAD</small><strong id="trip360Speed">—</strong></div><div class="trip360-stat" style="display:none"><small>ESTADO</small><strong id="trip360State">LISTO</strong></div></div>
          <div class="trip360-actions"><button id="trip360Start" class="primary-button" type="button" disabled>INICIAR VIAJE</button><button id="trip360Stop" class="sos-button" type="button" disabled>DETENER</button><button id="trip360Recenter" class="secondary-button" type="button">CENTRAR</button></div>
          <div id="trip360Guidance" class="trip360-guidance" aria-live="polite">Completa origen y destino y calcula tu recorrido.</div>
          <div class="trip360-guidance" style="border-left-color:#eab308"><strong>ALERTA VIAL</strong><div id="trip360Alert">Esperando información cartográfica.</div></div>
        </div>
      </div>
      <div class="trip360-actions"><button id="trip360Fullscreen" class="secondary-button" type="button">⛶ PANTALLA COMPLETA</button></div>
      <p id="trip360Status" class="trip360-note" role="status" aria-live="polite">Esperando que calcules una ruta.</p>
      <p class="trip360-note trip360-danger">La navegación y alertas necesitan internet y pueden perder precisión o cobertura. El GPS del navegador puede detenerse si el sistema suspende la app en segundo plano. No es un sistema de seguridad certificado ni detecta automáticamente el estado de neumáticos o combustible.</p>`;
    const submit=form.querySelector('button[type="submit"]');(submit?.parentNode||form).insertBefore(panel,submit||null);
    $("trip360BackToSaved").addEventListener("click",()=>{
      if(active) stopTrip();
      const form=$("tripForm"),screen=$("savedTripsScreen");
      if(form) form.hidden=true;
      if(screen) screen.hidden=false;
      window.scrollTo({top:0,behavior:"smooth"});
    });
    $("trip360Calculate").addEventListener("click",calculateRoute);
    $("trip360Start").addEventListener("click",startTrip);
    $("trip360Stop").addEventListener("click",stopTrip);
    $("trip360Recenter").addEventListener("click",()=>{if(map&&lastPosition){map.setView(lastPosition,16);map.invalidateSize(true);if(lastHeading!==null)map.setBearing(-lastHeading,{animate:true,duration:.35});}else say("Todavía no hay una posición GPS.");});
    $("trip360Fullscreen").addEventListener("click",async()=>{
      const mapElement=$("trip360Map");
      try{
        if(document.fullscreenElement===mapElement){await document.exitFullscreen();}
        else if(mapElement.requestFullscreen){await mapElement.requestFullscreen();}
        else if(mapElement.webkitRequestFullscreen){mapElement.webkitRequestFullscreen();}
        else{say("La pantalla completa no está disponible en este navegador.");return;}
        setTimeout(()=>{if(map)map.invalidateSize(true);},250);
      }catch(error){say("No se pudo ampliar el mapa. Prueba girar el teléfono o usar el navegador en pantalla completa.");}
    });
    document.addEventListener("fullscreenchange",()=>setTimeout(()=>{if(map)map.invalidateSize(true);},250));
    window.addEventListener("resize",()=>{if(map)setTimeout(()=>map.invalidateSize(true),200);});
    window.addEventListener("pagehide",stopTrip);
    document.querySelectorAll("[data-trip-check]").forEach(c=>c.addEventListener("change",()=>{const all=[...document.querySelectorAll("[data-trip-check]")];$("trip360Start").disabled=!all.length||!all.every(x=>x.checked)||!routeCoords.length;}));
    if(pendingSavedTrip){const saved=pendingSavedTrip;pendingSavedTrip=null;loadSavedTrip(saved);}
  }
  const observer=new MutationObserver(mount);
  document.addEventListener("DOMContentLoaded",()=>{const target=$("moduleContent")||document.body;observer.observe(target,{childList:true,subtree:true});mount();});
})();