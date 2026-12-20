/* RUTA 360 · MODO VIAJE 360
 * Navegación paso a paso delegada a Google Maps mediante Maps URLs.
 * Requiere HTTPS, internet para calcular la ruta y permiso GPS.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let map, routeLayer, userMarker, watchId = null, routeSteps = [], routeCoords = [], nextStep = 0;
  let lastAlertAt = 0, lastPosition = null, lastRestReminder = 0, tripStartedAt = 0;
  let active = false, followVehicle = true, mapLibreLoading = null, glMap = null, mapMode = "3d", originMarker = null, destinationMarker = null;
  let lastHeading = null, lastFollowAt = 0, lastRerouteAt = 0, routeDestination = null;
  /* RUTA360_PROXIMITY_ALERTS_V1 */
  let routeCumulative = [], roadHazards = [], lastHazardFetch = 0;
  const hazardAlerts = new Set();

  const style = document.createElement("style");
  style.textContent = `
    .trip360-panel{margin:20px 0;padding:17px;border:1px solid rgba(91,145,166,.22);border-radius:18px;background:linear-gradient(145deg,rgba(13,29,43,.98),rgba(8,19,31,.98))}
    .trip360-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.trip360-kicker{display:block;color:#8eafb9;font-size:9px;font-weight:800;letter-spacing:1.5px}.trip360-head h3{margin:5px 0;color:#e2ebef;font-size:17px}.trip360-pill{padding:7px 10px;border:1px solid rgba(91,145,166,.28);border-radius:30px;color:#a9c5cb;font-size:9px;font-weight:800}
    .trip360-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:14px 0}.trip360-stat{padding:12px;border:1px solid rgba(91,145,166,.16);border-radius:11px;background:#101f2c}.trip360-stat small{display:block;color:#8eabba;font-size:9px}.trip360-stat strong{display:block;margin-top:4px;color:#e5edf0;font-size:17px}
    .trip360-map-wrap{position:relative}.trip360-map{height:430px;min-height:320px;border:1px solid rgba(91,145,166,.24);border-radius:14px;overflow:hidden;background:#091827}.trip360-map-tools{position:absolute;z-index:5;right:12px;bottom:12px;display:flex;gap:7px}.trip360-map-tools button{border:1px solid rgba(113,158,174,.38);border-radius:9px;padding:10px 12px;background:rgba(12,27,40,.94);color:#dce7eb;font-size:10px;font-weight:800;backdrop-filter:blur(8px)}.trip360-map:fullscreen{width:100vw;height:100dvh;min-height:100dvh;border:0;border-radius:0;background:#061321}.trip360-map:-webkit-full-screen{width:100vw;height:100vh;min-height:100vh;border:0;border-radius:0;background:#061321}.trip360-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}.trip360-actions button{margin:0;min-height:46px}.trip360-guidance{margin:12px 0;padding:14px;border-left:3px solid #6e9eae;border-radius:9px;background:rgba(47,79,94,.22);color:#dce7eb;font-size:13px;line-height:1.5}.trip360-note{color:#9aadb8;font-size:10px;line-height:1.5}.trip360-danger{color:#ffb6a9}.trip360-panel button:disabled{opacity:.45}
    @media(max-width:420px){.trip360-map{height:360px}.trip360-head{align-items:flex-start}.trip360-grid{gap:7px}}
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
  async function loadMapLibre() {
    if (window.maplibregl) return;
    if (!mapLibreLoading) mapLibreLoading = (async () => {
      const cdns = [
        "https://unpkg.com/maplibre-gl@6.22.0/dist/maplibre-gl.mjs",
        "https://cdn.jsdelivr.net/npm/maplibre-gl@6.22.0/dist/maplibre-gl.mjs"
      ];
      if (!document.querySelector('link[data-r360-maplibre]')) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "https://unpkg.com/maplibre-gl@6.22.0/dist/maplibre-gl.css";
        css.dataset.r360Maplibre = "1";
        css.onerror = () => { css.href = "https://cdn.jsdelivr.net/npm/maplibre-gl@6.22.0/dist/maplibre-gl.css"; };
        document.head.appendChild(css);
      }
      let lastError;
      for (const url of cdns) {
        try {
          const module = await import(url);
          window.maplibregl = module;
          return;
        } catch (error) {
          lastError = error;
          console.warn("RUTA 360: no se pudo cargar MapLibre desde", url, error);
        }
      }
      throw new Error("No se pudo cargar el motor 3D del mapa desde los servidores disponibles. Comprueba la conexión e inténtalo otra vez.");
    })();
    await mapLibreLoading;
  }

  function routeBounds(coords) {
    const bounds = new maplibregl.LngLatBounds();
    coords.forEach(point => bounds.extend([point[1], point[0]]));
    return bounds;
  }

  function clearRoute() {
    if (!glMap) return;
    if (glMap.getLayer("r360-route-line")) glMap.removeLayer("r360-route-line");
    if (glMap.getSource("r360-route")) glMap.removeSource("r360-route");
    if (originMarker) originMarker.remove();
    if (destinationMarker) destinationMarker.remove();
    originMarker = destinationMarker = null;
    routeLayer = null;
  }

  function makePointMarker(label, color) {
    const el = document.createElement("div");
    el.style.cssText = "width:16px;height:16px;border-radius:50%;background:"+color+";border:3px solid #fff;box-shadow:0 2px 8px #0008;position:relative";
    el.setAttribute("aria-label", label);
    return el;
  }

  async function drawRoute(coords, origin, destination) {
    if (!glMap) throw new Error('El mapa todavía no está inicializado.');
    if (!glMap.isStyleLoaded()) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('El estilo cartográfico no terminó de cargar.')), 15000);
        const check = () => {
          if (glMap && glMap.isStyleLoaded()) { clearTimeout(timer); resolve(); }
          else if (glMap) glMap.once('idle', check);
          else { clearTimeout(timer); reject(new Error('El mapa se cerró antes de dibujar la ruta.')); }
        };
        glMap.once('idle', check);
      });
    }
    clearRoute();
    glMap.addSource("r360-route", {
      type: "geojson",
      data: { type: "Feature", properties: {}, geometry: {
        type: "LineString", coordinates: coords.map(p => [p[1], p[0]])
      }}
    });
    glMap.addLayer({
      id: "r360-route-line", type: "line", source: "r360-route",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#438da8", "line-width": 5, "line-opacity": .92,
        "line-blur": 0 }
    });
    if (origin) originMarker = new maplibregl.Marker({element:makePointMarker("Origen","#24d69a"),anchor:"center"})
      .setLngLat([origin[1],origin[0]]).setPopup(new maplibregl.Popup({offset:12}).setText("Origen")).addTo(glMap);
    if (destination) destinationMarker = new maplibregl.Marker({element:makePointMarker("Destino","#ff526f"),anchor:"center"})
      .setLngLat([destination[1],destination[0]]).setPopup(new maplibregl.Popup({offset:12}).setText("Destino")).addTo(glMap);
    routeLayer = { remove: clearRoute, getBounds: () => routeBounds(coords) };
    return routeLayer;
  }

  function add3DBuildings() {
    if (!glMap || glMap.getLayer("r360-3d-buildings")) return;
    const source = glMap.getSource("openmaptiles");
    if (!source) return;
    try {
      glMap.addLayer({
        id: "r360-3d-buildings",
        source: "openmaptiles",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 14,
        filter: ["all", ["!=", ["get","hide_3d"], true]],
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get","render_height"], 8],
            0, "#19364c", 80, "#31566c"],
          "fill-extrusion-height": ["coalesce", ["get","render_height"], 8],
          "fill-extrusion-base": ["coalesce", ["get","render_min_height"], 0],
          "fill-extrusion-opacity": .78
        }
      });
    } catch (error) { console.warn("RUTA 360: capa 3D no disponible en este estilo.", error); }
  }

  async function ensureMap(center) {
    await loadMapLibre();
    if (glMap) return;
    glMap = new maplibregl.Map({
      container: "trip360Map",
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [center[1], center[0]],
      zoom: 13,
      pitch: 64,
      bearing: 0,
      maxPitch: 85,
      antialias: true,
      attributionControl: true
    });
    glMap.addControl(new maplibregl.NavigationControl({visualizePitch:true}), "top-right");
    glMap.on("load", () => {
      add3DBuildings();
      glMap.resize();
    });
    await new Promise((resolve, reject) => {
      if (glMap.loaded()) return resolve();
      const timer = setTimeout(() => reject(new Error("El mapa está tardando demasiado en cargar.")), 20000);
      glMap.once("load", () => { clearTimeout(timer); resolve(); });
      glMap.once("error", event => {
        if (event?.error) console.warn("MapLibre:", event.error);
      });
    });
    map = {
      getContainer: () => glMap.getContainer(),
      remove: () => { glMap.remove(); glMap = null; map = null; },
      invalidateSize: () => glMap && glMap.resize(),
      setView: (point, zoom) => glMap && glMap.easeTo({center:[point[1],point[0]],zoom,duration:450}),
      panTo: (point, options={}) => glMap && glMap.easeTo({center:[point[1],point[0]],duration:options.duration ? options.duration*1000 : 450}),
      setBearing: (bearing, options={}) => glMap && glMap.easeTo({bearing:-bearing,pitch:mapMode==="3d"?64:0,duration:options.duration ? options.duration*1000 : 350}),
      fitBounds: (bounds, options={}) => glMap && glMap.fitBounds(bounds,{padding:options.padding||30,duration:650}),
      easeTo: options => glMap && glMap.easeTo(options)
    };
  }

  function setMapMode(mode) {
    mapMode = mode;
    if (!glMap) return;
    glMap.easeTo({ pitch: mode === "3d" ? 64 : 0, duration: 550 });
    const button = $("trip360ViewToggle");
    if (button) button.textContent = mode === "3d" ? "VISTA 2D" : "VISTA 3D";
  }
  async function fetchJsonWithFallback(urls, options = {}, timeoutMs = 16000) {
    let lastError = null;
    for (const url of urls) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, { ...options, signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Servidor respondió HTTP " + response.status);
        return await response.json();
      } catch (error) {
        lastError = error;
        console.warn("RUTA 360: fuente no disponible:", url, error);
      } finally { clearTimeout(timer); }
    }
    if (lastError?.name === "AbortError") throw new Error("El servicio de mapas agotó el tiempo de espera. Comprueba internet e inténtalo nuevamente.");
    if (lastError instanceof TypeError) throw new Error("No se pudo conectar con los servidores de mapas (Failed to fetch). Revisa internet o vuelve a intentarlo.");
    throw new Error(lastError?.message || "Los servidores de mapas no respondieron.");
  }

  async function geocode(query) {
    const search = query + ", Chile";
    try {
      const rows = await fetchJsonWithFallback([
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=cl&q=" + encodeURIComponent(search)
      ], { headers: { "Accept": "application/json" } }, 12000);
      if (rows?.length) return [Number(rows[0].lat), Number(rows[0].lon)];
    } catch (error) { console.warn("RUTA 360: Nominatim no respondió; se probará Photon.", error); }

    const photon = await fetchJsonWithFallback([
      "https://photon.komoot.io/api/?q=" + encodeURIComponent(search) + "&limit=8&lang=es&lat=-33.45&lon=-70.66"
    ], { headers: { "Accept": "application/geo+json, application/json" } }, 14000);
    const features = photon?.features || [];
    const match = features.find(item => /chile/i.test(item.properties?.country || ""));
    if (match?.geometry?.coordinates?.length === 2) {
      return [Number(match.geometry.coordinates[1]), Number(match.geometry.coordinates[0])];
    }
    throw new Error("No encontramos " + query + " en Chile. Prueba con ciudad, comuna o dirección más precisa.");
  }
  function formatDistance(m) { return m>=1000?(m/1000).toFixed(1)+" km":Math.round(m)+" m"; }
  function setStatus(text) { const el=$("trip360Status"); if(el)el.textContent=text; }

  function getCurrentGpsOrigin() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Este dispositivo no ofrece GPS desde el navegador."));
      navigator.geolocation.getCurrentPosition(
        position => resolve(position.coords.latitude + "," + position.coords.longitude),
        error => reject(new Error(error.code === 1 ? "Permite el acceso a la ubicación GPS para establecer tu origen." : "No se pudo obtener tu ubicación GPS. Activa la ubicación e inténtalo nuevamente.")),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
      );
    });
  }
  function googleMapsUrl(navigate, gpsOrigin) {
    const destination = $("tripDestination")?.value.trim() || "";
    if (!destination) throw new Error("Selecciona un viaje guardado e indica su destino.");
    const params = new URLSearchParams({ api: "1", origin: gpsOrigin, destination, travelmode: "driving" });
    if (navigate) params.set("dir_action", "navigate");
    return "https://www.google.com/maps/dir/?" + params.toString();
  }
  async function openGoogleMaps(navigate) {
    const button = navigate ? $("trip360Start") : $("trip360Calculate");
    if (button) button.disabled = true;
    try {
      setStatus("Obteniendo tu ubicación GPS para establecer el punto de origen...");
      const gpsOrigin = await getCurrentGpsOrigin();
      const url = googleMapsUrl(navigate, gpsOrigin);
      setStatus(navigate ? "Origen GPS confirmado. Abriendo Google Maps para iniciar la navegación." : "Origen GPS confirmado. Abriendo Google Maps para revisar el recorrido.");
      const guidance = $("trip360Guidance");
      if (guidance) guidance.textContent = "Punto de origen: tu ubicación GPS actual. Google Maps entregará el recorrido y las indicaciones disponibles.";
      const opened = window.open(url, "_blank");
      if (!opened) window.location.href = url;
      return true;
    } catch (error) {
      setStatus(error.message || "No se pudo abrir Google Maps.");
      say(error.message || "No se pudo abrir Google Maps.");
      return false;
    } finally { if (button) button.disabled = false; }
  }
  function calculateRoute() {
    if (!$("tripDestination")?.value.trim()) { say("Selecciona un viaje guardado e indica su destino."); return; }
    openGoogleMaps(false);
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
      const body = "data=" + encodeURIComponent(query);
      const data = await fetchJsonWithFallback([
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.nchc.org.tw/api/interpreter"
      ], {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "Accept": "application/json" },
        body
      }, 20000);
      roadHazards = (data.elements || []).map(el => {
        const tags = el.tags || {}, kind = hazardKind(tags);
        const p = el.type === "node" ? [el.lat, el.lon] : el.center ? [el.center.lat, el.center.lon] : null;
        if (!kind || !p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
        const near = nearestRouteIndex(p);
        if (near.distance > 35) return null;
        return { id: String(el.type)+":"+el.id, point: p, routeIndex: near.index, kind };
      }).filter(Boolean);
      // Controles comunitarios recientes: aviso preventivo, nunca instrucción para evadir fiscalización.
      try {
        const db=window.RUTA360?.supabase;
        if(db){
          const since=new Date(Date.now()-2*60*60*1000).toISOString();
          const {data:reports}=await db.from("road_reports").select("id,latitude,longitude,created_at").eq("report_type","police").gte("created_at",since).not("latitude","is",null).limit(80);
          (reports||[]).forEach(report=>{
            const p=[Number(report.latitude),Number(report.longitude)];
            if(!Number.isFinite(p[0])||!Number.isFinite(p[1]))return;
            const near=nearestRouteIndex(p);
            if(near.distance>350)return;
            roadHazards.push({id:"community-police:"+report.id,point:p,routeIndex:near.index,kind:{key:"police",label:"CONTROL POLICIAL REPORTADO",first:300,second:80,phrase:"Atención: control policial o fiscalización reportada más adelante. Reduce la velocidad, mantén tus documentos al día y sigue las instrucciones de la autoridad."}});
          });
        }
      } catch(reportError) { console.warn("RUTA 360: no se pudieron consultar controles comunitarios.",reportError); }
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
      const coordinates = pos[1] + "," + pos[0] + ";" + routeDestination[1] + "," + routeDestination[0];
      const query = "?overview=full&geometries=geojson&steps=true";
      const data = await fetchJsonWithFallback([
        "https://router.project-osrm.org/route/v1/driving/" + coordinates + query,
        "https://routing.openstreetmap.de/routed-car/route/v1/driving/" + coordinates + query
      ], {}, 22000);
      if (data.code !== "Ok" || !data.routes?.length) throw new Error("No hay una alternativa disponible desde esta ubicación.");
      const route = data.routes[0];
      routeCoords = route.geometry.coordinates.map(c => [c[1], c[0]]);
      buildRouteCumulative();
      routeSteps = route.legs.flatMap(leg => leg.steps || []).filter(step => step.maneuver);
      nextStep = 0; roadHazards = []; lastHazardFetch = 0; hazardAlerts.clear();
      if (routeLayer) routeLayer.remove();
      await drawRoute(routeCoords, pos, routeDestination);
      if (map && routeLayer) map.fitBounds(routeLayer.getBounds(), { padding: [36,36] });
      $("trip360Distance").textContent = formatDistance(route.distance);
      $("trip360Duration").textContent = Math.round(route.duration / 60) + " min";
      setStatus("Ruta recalculada desde tu ubicación actual.");
      say("Ruta recalculada. Continúa siguiendo las nuevas indicaciones.");
    } catch (error) {
      setStatus(error.message || "No se pudo recalcular. Detente en un lugar seguro para revisar la ruta.");
    }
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
        if(glMap && mapMode==="3d") glMap.easeTo({bearing:lastHeading,pitch:64,duration:350});
      }
    }
    if(glMap){
      const point=[pos[1],pos[0]];
      if(!userMarker){
        const el=document.createElement("div");
        el.style.cssText="width:22px;height:22px;border-radius:50%;background:#438da8;border:3px solid #f4f7f8;box-shadow:0 0 0 5px rgba(67,141,168,.16)";
        userMarker=new maplibregl.Marker({element:el,anchor:"center"}).setLngLat(point).addTo(glMap);
      } else userMarker.setLngLat(point);
      if(active&&followVehicle&&Date.now()-lastFollowAt>700) {
        lastFollowAt=Date.now();
        glMap.easeTo({center:point,zoom:16,pitch:mapMode==="3d"?64:0,duration:450});
      }
    }
    $("trip360Speed").textContent=speed==null?"—":Math.round(speed*3.6)+" km/h";
    if(routeCoords.length){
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
    const checks = [...document.querySelectorAll("[data-trip-check]")];
    if (!checks.length || !checks.every(c => c.checked)) { say("Antes de iniciar, completa la revisión de seguridad. Marca cada punto solo después de comprobarlo."); return; }
    openGoogleMaps(true);
  }
  function stopTrip() { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setStatus("La navegación se controla directamente desde Google Maps."); }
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
    routeCoords=[];routeSteps=[];routeCumulative=[];roadHazards=[];hazardAlerts.clear();nextStep=0;
    if(routeLayer){clearRoute();routeLayer=null;}
    $("trip360Distance").textContent="—";
    $("trip360Start").disabled=false;
    $("trip360Guidance").textContent="Viaje guardado cargado. Abre Google Maps para revisar el recorrido o inicia la navegación cuando completes la lista de seguridad.";
    setStatus("Viaje seleccionado: "+(trip.route_name||"recorrido guardado")+".");
    form.scrollIntoView({behavior:"smooth",block:"start"});
    const panel=$("trip360Panel");
    panel.scrollIntoView({behavior:"smooth",block:"center"});
    $("trip360Distance").textContent=trip.destination||"Destino guardado";
  }
  window.RUTA360TripMode = { loadSavedTrip };

  function mount() {
    const form=$("tripForm");
    if(map && map.getContainer() !== $("trip360Map")) {
      map.remove();map=null;glMap=null;routeLayer=null;userMarker=null;originMarker=null;destinationMarker=null;
    }
    if(!form||$("trip360Panel"))return;
    const savedScreen=$("savedTripsScreen");
    if(savedScreen && !$("trip360QuickForm")){
      const quick=document.createElement("section");
      quick.className="trip360-panel";
      quick.id="trip360QuickPanel";
      quick.innerHTML=`
        <div class="trip360-head"><div><span class="trip360-kicker">INICIO RÁPIDO · GPS AUTOMÁTICO</span><h3>¿A DÓNDE VAS?</h3></div><span class="trip360-pill">SIN GUARDAR VIAJE</span></div>
        <form id="trip360QuickForm">
          <label for="trip360QuickDestination">Escribe tu destino</label>
          <input id="trip360QuickDestination" maxlength="180" required placeholder="Ej. San Pedro de Atacama" autocomplete="street-address">
          <button class="primary-button" type="submit">INICIAR RECORRIDO</button>
          <p id="trip360QuickStatus" class="trip360-note" role="status" aria-live="polite">Usaremos tu ubicación GPS actual como punto de partida y abriremos Google Maps.</p>
        </form>`;
      const heading=savedScreen.querySelector("h3");
      savedScreen.insertBefore(quick,heading||savedScreen.firstChild);
      $("trip360QuickForm").addEventListener("submit",async event=>{
        event.preventDefault();
        const destination=$("trip360QuickDestination").value.trim();
        const status=$("trip360QuickStatus");
        const button=event.currentTarget.querySelector('button[type="submit"]');
        if(!destination){status.textContent="Escribe un destino para continuar.";return;}
        $("tripDestination").value=destination;
        $("tripName").value="Destino: "+destination;
        $("tripOrigin").value="Mi ubicación GPS actual";
        button.disabled=true;
        status.textContent="Obteniendo tu ubicación GPS y preparando Google Maps...";
        const ok=await openGoogleMaps(true);
        status.textContent=ok?"Destino enviado a Google Maps. ¡Buen viaje!":"No se pudo iniciar. Revisa el permiso GPS e inténtalo nuevamente.";
        button.disabled=false;
      });
    }
    const panel=document.createElement("section");panel.id="trip360Panel";panel.className="trip360-panel";
    panel.innerHTML=`
      <div class="trip360-head"><div><span class="trip360-kicker">EN RUTA · NAVEGACIÓN CON GOOGLE MAPS</span><h3>MODO VIAJE</h3></div><span class="trip360-pill">GPS DEL TELÉFONO</span></div>
      <p class="trip360-note">El mapa, el cálculo de ruta, el tráfico y las indicaciones paso a paso se abrirán en Google Maps. Permite el acceso a la ubicación para iniciar desde tu posición actual.</p>
      <div class="trip360-actions"><button id="trip360BackToSaved" class="secondary-button" type="button">← MIS VIAJES GUARDADOS</button><button id="trip360Calculate" class="primary-button" type="button">ABRIR RECORRIDO EN GOOGLE MAPS</button></div>
      <div class="trip360-grid"><div class="trip360-stat"><small>DESTINO</small><strong id="trip360Distance" style="font-size:13px">Pendiente</strong></div><div class="trip360-stat"><small>NAVEGACIÓN</small><strong style="font-size:13px">Google Maps</strong></div><div class="trip360-stat"><small>ESTADO</small><strong id="trip360State">LISTO</strong></div><div class="trip360-stat"><small>UBICACIÓN</small><strong style="font-size:13px">GPS del teléfono</strong></div></div>
      <div id="trip360Guidance" class="trip360-guidance" aria-live="polite">Selecciona un viaje guardado. Google Maps calculará el recorrido y entregará las indicaciones.</div>
      <div class="trip360-actions"><button id="trip360Start" class="primary-button" type="button">INICIAR NAVEGACIÓN EN GOOGLE MAPS</button></div>
      <p id="trip360Status" class="trip360-note" role="status" aria-live="polite">Esperando que selecciones un viaje.</p>
      <p class="trip360-note trip360-danger">Google Maps requiere internet y permiso de ubicación para la navegación en vivo. La opción para motocicletas depende de la cobertura disponible en cada país. EN RUTA no sustituye las señales de tránsito ni es un sistema de seguridad certificado.</p>`;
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



    window.addEventListener("pagehide",stopTrip);
    document.querySelectorAll("[data-trip-check]").forEach(c=>c.addEventListener("change",()=>{const all=[...document.querySelectorAll("[data-trip-check]")];$("trip360Start").disabled=!all.length||!all.every(x=>x.checked);}));
    if(pendingSavedTrip){const saved=pendingSavedTrip;pendingSavedTrip=null;loadSavedTrip(saved);}
  }
  const observer=new MutationObserver(mount);
  document.addEventListener("DOMContentLoaded",()=>{const target=$("moduleContent")||document.body;observer.observe(target,{childList:true,subtree:true});mount();});
})();