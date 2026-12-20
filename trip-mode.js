/* RUTA 360 · MODO VIAJE 360
 * Navegación conectada con OpenStreetMap/Nominatim/OSRM.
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
    .trip360-map-wrap{position:relative}.trip360-map{height:430px;min-height:320px;border:1px solid rgba(91,145,166,.24);border-radius:14px;overflow:hidden;background:#091827}.trip360-map-tools{position:absolute;z-index:5;right:12px;bottom:12px;display:flex;gap:7px}.trip360-map-tools button{border:1px solid rgba(113,158,174,.38);border-radius:9px;padding:10px 12px;background:rgba(12,27,40,.94);color:#dce7eb;font-size:10px;font-weight:800;backdrop-filter:blur(8px)}.trip360-map:fullscreen{width:100vw;height:100dvh;min-height:100dvh;border:0;border-radius:0;background:#061321}.trip360-map:-webkit-full-screen{width:100vw;height:100vh;min-height:100vh;border:0;border-radius:0;background:#061321}.trip360-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}.trip360-actions button{margin:0;min-height:46px}.trip360-guidance{margin:12px 0;padding:14px;border-left:3px solid #6e9eae;border-radius:9px;background:rgba(47,79,94,.22);color:#dce7eb;font-size:13px;line-height:1.5}.trip360-note{color:#9aadb8;font-size:10px;line-height:1.5}.trip360-danger{color:#ffb6a9}
    .trip360-search-results{position:relative;z-index:20;margin:-2px 0 10px;border:1px solid rgba(65,199,225,.35);border-radius:11px;background:#0b1b29;box-shadow:0 10px 28px #0008;overflow:hidden}.trip360-search-results[hidden]{display:none}.trip360-search-option{display:flex;width:100%;flex-direction:column;gap:3px;padding:11px 13px;margin:0;border:0;border-bottom:1px solid rgba(130,170,190,.14);border-radius:0;background:transparent;color:#e5f2f5;text-align:left}.trip360-search-option:last-child{border-bottom:0}.trip360-search-option strong{font-size:12px}.trip360-search-option small,.trip360-search-message{color:#9fb7c2;font-size:10px}.trip360-search-message{padding:12px}.trip360-search-google{display:block;padding:11px 13px;color:#65dff4;font-size:11px;text-decoration:none;border-top:1px solid rgba(130,170,190,.14)}\n    .trip360-assistant{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:10px 0}
    .trip360-assistant button{margin:0;min-height:46px}
    .trip360-voice-status{grid-column:1/-1;margin:0;color:#9aadb8;font-size:11px;line-height:1.45}
    .trip360-assistant .is-listening{border-color:#25d9ff;box-shadow:0 0 14px rgba(37,217,255,.28);color:#8eeeff}
    @media(max-width:360px){.trip360-assistant{grid-template-columns:1fr}}.trip360-panel button:disabled{opacity:.45}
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
    function getCurrentCoordinates() {
     return new Promise((resolve,reject)=>{
       if(!navigator.geolocation){reject(new Error("Este dispositivo no ofrece GPS en el navegador."));return;}
       if(!window.isSecureContext){reject(new Error("El GPS requiere una conexión segura HTTPS."));return;}
       navigator.geolocation.getCurrentPosition(position=>resolve([position.coords.latitude,position.coords.longitude]),error=>{
         const messages={1:"Permiso GPS denegado. Autoriza la ubicación en el navegador.",2:"No se pudo obtener señal GPS. Busca un lugar despejado.",3:"El GPS agotó el tiempo de espera. Vuelve a intentarlo."};
         reject(new Error(messages[error.code]||"No se pudo obtener tu ubicación."));
       },{enableHighAccuracy:true,maximumAge:5000,timeout:18000});
     });
   }
  const selectedPlaces = new Map();
  const autocompleteTimers = new Map();

  function placeLabel(properties) {
    const p = properties || {};
    const primary = p.name || p.street || p.housenumber || "Lugar encontrado";
    const detail = [p.housenumber && p.street ? p.street : "", p.city || p.locality || p.district, p.state].filter(Boolean).join(", ");
    return { primary, detail: detail || p.country || "Chile" };
  }

  async function searchPlaces(query) {
    const params = new URLSearchParams({ q: query + ", Chile", limit: "7", lang: "es" });
    if (lastPosition) {
      params.set("lat", String(lastPosition[0]));
      params.set("lon", String(lastPosition[1]));
    }
    const response = await fetch("https://photon.komoot.io/api/?" + params.toString(), { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error("Servicio de búsqueda temporalmente no disponible.");
    const data = await response.json();
    let features = (data.features || []).filter(feature => {
      const p = feature.properties || {};
      return !p.countrycode || String(p.countrycode).toLowerCase() === "cl";
    });
    if (!features.length) {
      const fallback = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=7&countrycodes=cl&q=" + encodeURIComponent(query + ", Chile"), { headers: { "Accept": "application/json" } });
      if (fallback.ok) {
        const rows = await fallback.json();
        features = rows.map(row => ({
          geometry: { coordinates: [Number(row.lon), Number(row.lat)] },
          properties: { name: row.name || row.display_name, city: row.address?.city || row.address?.town || row.address?.municipality, state: row.address?.state, country: "Chile", countrycode: "cl" }
        }));
      }
    }
    return features.slice(0, 7);
  }

  function setupPlaceAutocomplete(input) {
    if (!input || input.dataset.placeSearchReady === "true") return;
    input.dataset.placeSearchReady = "true";
    const panel = document.createElement("div");
    panel.className = "trip360-search-results";
    panel.hidden = true;
    panel.setAttribute("role", "listbox");
    input.insertAdjacentElement("afterend", panel);
    const hide = () => { panel.hidden = true; };
    input.addEventListener("input", () => {
      selectedPlaces.delete(input.id);
      const query = input.value.trim();
      clearTimeout(autocompleteTimers.get(input.id));
      if (query.length < 3) { hide(); return; }
      panel.hidden = false;
      panel.innerHTML = '<div class="trip360-search-message">Buscando lugares y direcciones…</div>';
      autocompleteTimers.set(input.id, setTimeout(async () => {
        try {
          const features = await searchPlaces(query);
          if (input.value.trim() !== query) return;
          panel.replaceChildren();
          if (!features.length) {
            const empty = document.createElement("div");
            empty.className = "trip360-search-message";
            empty.textContent = "No encontramos coincidencias. Prueba con otra forma de escribirlo.";
            panel.appendChild(empty);
            const google = document.createElement("a");
            google.className = "trip360-search-google";
            google.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
            google.target = "_blank"; google.rel = "noopener";
            google.textContent = "Buscar este lugar en Google Maps ↗";
            panel.appendChild(google);
            return;
          }
          features.forEach(feature => {
            const coords = feature.geometry?.coordinates || [];
            const lat = Number(coords[1]), lon = Number(coords[0]);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
            const label = placeLabel(feature.properties);
            const option = document.createElement("button");
            option.type = "button";
            option.className = "trip360-search-option";
            option.setAttribute("role", "option");
            const strong = document.createElement("strong");
            strong.textContent = label.primary;
            const small = document.createElement("small");
            small.textContent = label.detail;
            option.append(strong, small);
            option.addEventListener("click", () => {
              input.value = [label.primary, label.detail].filter(Boolean).join(", ");
              selectedPlaces.set(input.id, [lat, lon]);
              hide();
            });
            panel.appendChild(option);
          });
        } catch (error) {
          panel.innerHTML = '<div class="trip360-search-message">No se pudo consultar el buscador. Revisa tu conexión e inténtalo otra vez.</div>';
        }
      }, 350));
    });
    input.addEventListener("focus", () => { if (panel.childElementCount && input.value.trim().length >= 3) panel.hidden = false; });
    document.addEventListener("click", event => { if (event.target !== input && !panel.contains(event.target)) hide(); });
  }

  async function geocode(query, inputId) {
    const selected = inputId && selectedPlaces.get(inputId);
    if (selected) return selected;
    const features = await searchPlaces(query);
    if (!features.length) {
      const googleUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query + ", Chile");
      throw new Error("No encontramos «" + query + "». Puedes buscarlo en Google Maps: " + googleUrl);
    }
    const coords = features[0].geometry?.coordinates || [];
    if (!Number.isFinite(Number(coords[0])) || !Number.isFinite(Number(coords[1]))) throw new Error("El resultado no tiene coordenadas válidas. Prueba otra búsqueda.");
    return [Number(coords[1]), Number(coords[0])];
  }
  function formatDistance(m) { return m>=1000?(m/1000).toFixed(1)+" km":Math.round(m)+" m"; }
  function setStatus(text) { const el=$("trip360Status"); if(el)el.textContent=text; }

  async function calculateRoute() {
    const origin=$("tripOrigin")?.value.trim(), destination=$("tripDestination")?.value.trim();
    const useGpsOrigin=!origin||/^mi ubicación actual$/i.test(origin);
    if(!destination){say("Indica el destino antes de calcular la ruta.");return;}
    const button=$("trip360Calculate");button.disabled=true;setStatus(useGpsOrigin?"Obteniendo tu ubicación GPS...":"Buscando origen y destino...");
    try {
      const a=useGpsOrigin?await getCurrentCoordinates():await geocode(origin,"tripOrigin");
      if(useGpsOrigin)$("tripOrigin").value="Mi ubicación actual";
      setStatus("Buscando destino...");
      const b=await geocode(destination,"tripDestination");
      setStatus("Calculando recorrido...");
      const url="https://router.project-osrm.org/route/v1/driving/"+a[1]+","+a[0]+";"+b[1]+","+b[0]+"?overview=full&geometries=geojson&steps=true&alternatives=true";
      const response=await fetch(url);if(!response.ok)throw new Error("No se pudo calcular la ruta.");
      const data=await response.json();if(data.code!=="Ok"||!data.routes?.length)throw new Error("No hay una ruta disponible entre esos puntos.");
      const route=data.routes[0];routeDestination=b;routeCoords=route.geometry.coordinates.map(c=>[c[1],c[0]]);buildRouteCumulative();
      roadHazards=[];lastHazardFetch=0;hazardAlerts.clear();
      routeSteps=route.legs.flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);
      nextStep=0;
      await ensureMap(a);
      await drawRoute(routeCoords, a, b);
      if (!routeLayer || typeof routeLayer.getBounds !== 'function') throw new Error('La ruta se calculó, pero no se pudo dibujar sobre el mapa.');
      const bounds = routeLayer.getBounds();
      if (map) map.fitBounds(bounds, {padding:[36,36]});
      else glMap.fitBounds(bounds, {padding:[36,36], duration:650});
      setTimeout(()=>map.invalidateSize(),180);setTimeout(()=>map.invalidateSize(),650);
      $("trip360Distance").textContent=formatDistance(route.distance);
      $("trip360Duration").textContent=Math.round(route.duration/60)+" min";
      $("trip360Guidance").textContent="Ruta calculada. Revisa el trazado y completa la lista de seguridad antes de iniciar.";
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
      const url = "https://router.project-osrm.org/route/v1/driving/" + pos[1] + "," + pos[0] + ";" + routeDestination[1] + "," + routeDestination[0] + "?overview=full&geometries=geojson&steps=true";
      const response = await fetch(url);
      if (!response.ok) throw new Error("No se pudo recalcular la ruta.");
      const data = await response.json();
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
  async function startTrip() {
    const button=$("trip360Start"),stop=$("trip360Stop");
    const checks=[...document.querySelectorAll("[data-trip-check]")];
    const done=checks.length&&checks.every(c=>c.checked);
    if(!done){say("Antes de iniciar, completa la revisión de seguridad. Marca cada punto solo después de comprobarlo.");return;}
    if(!routeCoords.length){say("Primero calcula la ruta entre origen y destino.");return;}
    if(!navigator.geolocation){setStatus("Este dispositivo no ofrece GPS en el navegador.");return;}
    if(!window.isSecureContext){setStatus("El GPS requiere una conexión segura HTTPS.");return;}
    if(active)return;
    button.disabled=true;setStatus("Comprobando permiso y señal GPS...");
    try {
      const initial=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:5000,timeout:18000}));
      active=true;tripStartedAt=Date.now();lastRestReminder=tripStartedAt;lastFollowAt=0;lastPosition=null;
      updatePosition(initial);
      watchId=navigator.geolocation.watchPosition(updatePosition,error=>{
        const messages={1:"Permiso GPS denegado. Autoriza la ubicación en el navegador.",2:"Se perdió la señal GPS. Busca un lugar despejado y vuelve a intentar.",3:"El GPS está tardando demasiado. Comprueba la señal."};
        setStatus(messages[error.code]||"Se interrumpió el GPS: "+(error.message||"error desconocido"));
        if(error.code===1)stopTrip();
      },{enableHighAccuracy:true,maximumAge:2000,timeout:20000});
      stop.disabled=false;button.disabled=true;
      setStatus("VIAJE ACTIVO · GPS CONFIRMADO · MAPA SIGUIENDO TU RUMBO");
      say("Modo Viaje 360 activado. GPS conectado. Sigue la ruta y respeta la señalización vial.");
      if(map)setTimeout(()=>{map.invalidateSize();if(lastPosition)map.setView(lastPosition,16);},250);
    } catch(error) {
      active=false;watchId=null;button.disabled=false;stop.disabled=true;
      const messages={1:"Permiso GPS denegado. Autoriza la ubicación para iniciar el viaje.",2:"No se pudo obtener señal GPS. Prueba en un lugar despejado.",3:"El GPS agotó el tiempo de espera. Vuelve a intentarlo."};
      setStatus(messages[error.code]||"No se pudo iniciar la navegación: "+(error.message||"error desconocido"));
      const guidance=$("trip360Guidance");if(guidance)guidance.textContent="La ruta sigue preparada. Revisa el permiso de ubicación y vuelve a iniciar.";
    }
  }
  function stopTrip() {
    if(watchId!==null)navigator.geolocation.clearWatch(watchId);
    watchId=null;active=false;lastHeading=null;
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
    routeCoords=[];routeSteps=[];routeCumulative=[];roadHazards=[];hazardAlerts.clear();nextStep=0;
    if(routeLayer){clearRoute();routeLayer=null;}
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

  function initializeHeyRuta() {
    const button=$("trip360Voice"), status=$("trip360VoiceStatus");
    if(!button||button.dataset.ready==="true")return;
    button.dataset.ready="true";
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){button.disabled=true;if(status)status.textContent="El reconocimiento de voz no está disponible en este navegador. Puedes escribir el destino normalmente.";return;}
    let recognition=null,listening=false;
    button.addEventListener("click",()=>{
      if(listening){try{recognition?.stop();}catch(error){}return;}
      try{
        recognition=new SpeechRecognition();recognition.lang="es-CL";recognition.continuous=false;recognition.interimResults=false;recognition.maxAlternatives=1;
        recognition.onstart=()=>{listening=true;button.classList.add("is-listening");button.textContent="● ESCUCHANDO...";if(status)status.textContent="Te escucho. Di: «Voy a Av. Arturo Prat 706, Iquique».";};
        recognition.onresult=async event=>{
          const transcript=(event.results?.[0]?.[0]?.transcript||"").trim();
          if(!transcript){if(status)status.textContent="No alcancé a reconocer el destino. Inténtalo otra vez.";return;}
          const destination=transcript.replace(/^(hey\s+ruta[,\s]*)/i,"").replace(/^(voy\s+a|ll[eé]vame\s+a|quiero\s+ir\s+a|navega\s+hacia|destino\s*:?)\s*/i,"").trim();
          if(!destination){if(status)status.textContent="No reconocí una dirección. Prueba decir: «Voy a...».";return;}
          $("tripDestination").value=destination;if(!$("tripOrigin").value.trim())$("tripOrigin").value="Mi ubicación actual";
          if(status)status.textContent="Destino reconocido: "+destination+". Calculando la ruta; revisa el resultado antes de iniciar.";
          await calculateRoute();
        };
        recognition.onerror=event=>{const messages={"not-allowed":"Activa el permiso del micrófono en el navegador.","no-speech":"No se detectó voz. Pulsa el micrófono e inténtalo nuevamente.",network:"El reconocimiento de voz necesita conexión a internet."};if(status)status.textContent=messages[event.error]||"No se pudo reconocer la voz. Puedes escribir el destino.";};
        recognition.onend=()=>{listening=false;button.classList.remove("is-listening");button.textContent="🎙 HABLAR CON HEY RUTA";};
        recognition.start();
      }catch(error){listening=false;button.classList.remove("is-listening");button.textContent="🎙 HABLAR CON HEY RUTA";if(status)status.textContent="No se pudo activar el micrófono. Revisa sus permisos.";}
    });
  }

  function mount() {
    const form=$("tripForm");
    if(map && map.getContainer() !== $("trip360Map")) {
      map.remove();map=null;glMap=null;routeLayer=null;userMarker=null;originMarker=null;destinationMarker=null;
    }
    if(!form||$("trip360Panel"))return;
    const panel=document.createElement("section");panel.id="trip360Panel";panel.className="trip360-panel";
    panel.innerHTML=`
      <div class="trip360-head"><div><span class="trip360-kicker">RUTA 360 · NAVEGACIÓN ASISTIDA</span><h3>MODO VIAJE 360</h3></div><span class="trip360-pill">GPS EN VIVO</span></div>
      <p class="trip360-note">Calcula una ruta conectada, revisa el mapa y activa el GPS. Las indicaciones por voz son asistenciales; no sustituyen la señalización ni la navegación certificada. Mantén el teléfono montado y no lo manipules mientras conduces.</p>
      <div class="trip360-actions"><button id="trip360BackToSaved" class="secondary-button" type="button">← MIS VIAJES GUARDADOS</button><button id="trip360Calculate" class="secondary-button" type="button">CALCULAR RUTA</button></div>
       <div class="trip360-assistant"><button id="trip360GpsOrigin" class="secondary-button" type="button">⌖ USAR MI GPS COMO ORIGEN</button><button id="trip360Voice" class="secondary-button" type="button">🎙 HABLAR CON HEY RUTA</button><p id="trip360VoiceStatus" class="trip360-voice-status" role="status" aria-live="polite">Puedes decir: «Voy a Av. Arturo Prat 706». HEY RUTA escucha mientras esta pantalla esté abierta.</p></div>
       <div class="trip360-actions"><button id="trip360Start" class="primary-button" type="button" disabled>INICIAR VIAJE</button></div>
      <div class="trip360-grid"><div class="trip360-stat"><small>DISTANCIA DE RUTA</small><strong id="trip360Distance">—</strong></div><div class="trip360-stat"><small>TIEMPO ESTIMADO</small><strong id="trip360Duration">—</strong></div><div class="trip360-stat"><small>VELOCIDAD GPS</small><strong id="trip360Speed">—</strong></div><div class="trip360-stat"><small>ESTADO</small><strong id="trip360State">LISTO</strong></div></div>
      <div class="trip360-map-wrap"><div id="trip360Map" class="trip360-map" role="region" aria-label="Mapa 3D de navegación del viaje"></div><div class="trip360-map-tools"><button id="trip360ViewToggle" type="button">VISTA 2D</button><button id="trip360FollowToggle" type="button">SEGUIR VEHÍCULO</button></div></div>
      <div id="trip360Guidance" class="trip360-guidance" aria-live="polite">Completa origen y destino y calcula tu recorrido.</div>
      <div class="trip360-guidance" style="border-left-color:#eab308" aria-live="polite"><strong>ALERTA VIAL PRÓXIMA</strong><div id="trip360Alert">Las señales y reductores aparecerán cuando haya datos cartográficos disponibles.</div></div>
      <div class="trip360-actions"><button id="trip360Stop" class="sos-button" type="button" disabled>DETENER VIAJE</button><button id="trip360Recenter" class="secondary-button" type="button">CENTRAR GPS</button></div>
      <div class="trip360-actions"><button id="trip360Fullscreen" class="secondary-button" type="button">⛶ PANTALLA COMPLETA</button></div>
      <p id="trip360Status" class="trip360-note" role="status" aria-live="polite">Esperando que calcules una ruta.</p>
      <p class="trip360-note trip360-danger">La navegación y alertas necesitan internet y pueden perder precisión o cobertura. El GPS del navegador puede detenerse si el sistema suspende la app en segundo plano. No es un sistema de seguridad certificado ni detecta automáticamente el estado de neumáticos o combustible.</p>`;
    setupPlaceAutocomplete($("tripOrigin"));\n    setupPlaceAutocomplete($("tripDestination"));\n    const submit=form.querySelector('button[type="submit"]');(submit?.parentNode||form).insertBefore(panel,submit||null);
    $("trip360BackToSaved").addEventListener("click",()=>{
      if(active) stopTrip();
      const form=$("tripForm"),screen=$("savedTripsScreen");
      if(form) form.hidden=true;
      if(screen) screen.hidden=false;
      window.scrollTo({top:0,behavior:"smooth"});
    });
    $("trip360Calculate").addEventListener("click",calculateRoute);
    $("trip360GpsOrigin").addEventListener("click",()=>{
      $("tripOrigin").value="Mi ubicación actual";
      const status=$("trip360VoiceStatus");
      if(status)status.textContent="Origen GPS seleccionado. Tu ubicación se obtendrá al calcular la ruta.";
      say("Origen GPS seleccionado. Ahora indica tu destino.");
    });
    initializeHeyRuta();
    $("trip360ViewToggle").addEventListener("click",()=>setMapMode(mapMode==="3d"?"2d":"3d"));
    $("trip360FollowToggle").addEventListener("click",()=>{followVehicle=!followVehicle;$("trip360FollowToggle").textContent=followVehicle?"SEGUIR VEHÍCULO":"SEGUIMIENTO PAUSADO";if(followVehicle&&lastPosition&&map)map.setView(lastPosition,16);});
    $("trip360Start").addEventListener("click",startTrip);
    $("trip360Stop").addEventListener("click",stopTrip);
    $("trip360Recenter").addEventListener("click",()=>{if(map&&lastPosition){map.setView(lastPosition,16);map.invalidateSize();if(lastHeading!==null&&glMap)glMap.easeTo({bearing:lastHeading,pitch:mapMode==="3d"?64:0,duration:350});}else say("Todavía no hay una posición GPS.");});
    $("trip360Fullscreen").addEventListener("click",async()=>{
      const mapElement=$("trip360Map");
      try{
        if(document.fullscreenElement===mapElement){await document.exitFullscreen();}
        else if(mapElement.requestFullscreen){await mapElement.requestFullscreen();}
        else if(mapElement.webkitRequestFullscreen){mapElement.webkitRequestFullscreen();}
        else{say("La pantalla completa no está disponible en este navegador.");return;}
        setTimeout(()=>{if(map)map.invalidateSize();},250);
      }catch(error){say("No se pudo ampliar el mapa. Prueba girar el teléfono o usar el navegador en pantalla completa.");}
    });
    document.addEventListener("fullscreenchange",()=>setTimeout(()=>{if(map)map.invalidateSize();},250));
    window.addEventListener("resize",()=>{if(map)setTimeout(()=>map.invalidateSize(true),200);});
    window.addEventListener("pagehide",stopTrip);
    document.querySelectorAll("[data-trip-check]").forEach(c=>c.addEventListener("change",()=>{const all=[...document.querySelectorAll("[data-trip-check]")];$("trip360Start").disabled=!all.length||!all.every(x=>x.checked)||!routeCoords.length;}));
    if(pendingSavedTrip){const saved=pendingSavedTrip;pendingSavedTrip=null;loadSavedTrip(saved);}
  }
  const observer=new MutationObserver(mount);
  document.addEventListener("DOMContentLoaded",()=>{const target=$("moduleContent")||document.body;observer.observe(target,{childList:true,subtree:true});mount();});
})();