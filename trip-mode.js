/* RUTA 360 · MODO VIAJE 360
 * Navegación conectada con OpenStreetMap/Nominatim/OSRM.
 * Requiere HTTPS, internet para calcular la ruta y permiso GPS.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let map, routeLayer, userMarker, map3d = null, map3dLoading = null, map3dMarker = null, map3dActive = false, watchId = null, routeSteps = [], routeCoords = [], nextStep = 0;
  let lastAlertAt = 0, lastPosition = null, lastRestReminder = 0, tripStartedAt = 0;
  let active = false, voiceEnabled = true, leafletLoading = null, rotateLoading = null;
  let lastHeading = null, lastFollowAt = 0, lastRerouteAt = 0, routeDestination = null;
  /* RUTA360_PROXIMITY_ALERTS_V1 */
  let routeCumulative = [], roadHazards = [], lastHazardFetch = 0;
  const hazardAlerts = new Set();

  const style = document.createElement("style");
  style.textContent = `
    .trip360-panel{margin:20px 0;padding:17px;border:1px solid rgba(57,229,237,.35);border-radius:18px;background:linear-gradient(145deg,rgba(9,31,51,.98),rgba(3,13,27,.98))}
    .trip360-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.trip360-kicker{display:block;color:#65e5e9;font-size:9px;font-weight:800;letter-spacing:1.5px}.trip360-head h3{margin:5px 0;color:#f0fcff;font-size:17px}.trip360-pill{padding:7px 10px;border:1px solid rgba(57,229,237,.4);border-radius:30px;color:#72f0e5;font-size:9px;font-weight:800}
    .trip360-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:14px 0}.trip360-stat{padding:12px;border:1px solid rgba(57,229,237,.18);border-radius:11px;background:#061729}.trip360-stat small{display:block;color:#8eabba;font-size:9px}.trip360-stat strong{display:block;margin-top:4px;color:#effcff;font-size:17px}
    .trip360-map{height:330px;min-height:280px;border:1px solid rgba(57,229,237,.3);border-radius:14px;overflow:hidden;background:#091827}.trip360-map:fullscreen{width:100vw;height:100dvh;min-height:100dvh;border:0;border-radius:0;background:#061321}.trip360-map:-webkit-full-screen{width:100vw;height:100vh;min-height:100vh;border:0;border-radius:0;background:#061321}.trip360-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}.trip360-actions button{margin:0;min-height:46px}.trip360-guidance{margin:12px 0;padding:14px;border-left:3px solid #35dce5;border-radius:9px;background:rgba(27,91,111,.2);color:#e9fbff;font-size:13px;line-height:1.5}.trip360-note{color:#a9c3d2;font-size:10px;line-height:1.5}.trip360-danger{color:#ffb6a9}.trip360-panel button:disabled{opacity:.45}
    @media(max-width:420px){.trip360-map{height:290px}.trip360-head{align-items:flex-start}.trip360-grid{gap:7px}}
    .trip360-nav-banner{display:grid;gap:5px;margin:12px 0;padding:13px 15px;border:1px solid rgba(105,145,160,.28);border-left:4px solid #278fa0;border-radius:12px;background:#0b1b28;color:#edf5f7}.trip360-nav-banner small{font-size:9px;letter-spacing:1px;color:#9bb2bc;font-weight:800}.trip360-nav-banner strong{font-size:16px;line-height:1.35;color:#f5fbfc}.trip360-nav-banner span{font-size:11px;color:#b2c3ca}.trip360-map,.trip360-map3d{height:clamp(340px,58vh,620px);min-height:340px;border:1px solid rgba(105,145,160,.28);border-radius:14px;overflow:hidden;background:#091827}.trip360-map3d[hidden]{display:none!important}.trip360-stat{border-color:rgba(105,145,160,.18)}.trip360-guidance{border-left-color:#278fa0;background:#0c202b}.trip360-actions .trip360-quiet{background:#142633;border-color:#35505e;color:#dce8ec}
  `;
  document.head.appendChild(style);

  function say(message) {
    const box = $("trip360Guidance");
    if (box) box.textContent = message;
    if (voiceEnabled && "speechSynthesis" in window && message) {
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

  async function loadMapLibre(){
    if(window.maplibregl)return;
    if(!map3dLoading)map3dLoading=new Promise((resolve,reject)=>{
      if(!document.querySelector('link[data-ruta360-maplibre]')){
        const css=document.createElement("link");css.rel="stylesheet";css.href="https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.css";css.dataset.ruta360Maplibre="1";document.head.appendChild(css);
      }
      const script=document.createElement("script");script.src="https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js";
      script.onload=resolve;script.onerror=()=>reject(new Error("No se pudo cargar el motor de mapa 3D. Comprueba tu conexión."));document.head.appendChild(script);
    });
    await map3dLoading;
  }
  async function enable3DView(){
    const status=$("trip360Status"),button=$("trip3603D");
    try{
      if(button)button.disabled=true;
      if(status)status.textContent="Cargando motor cartográfico 3D...";
      await loadMapLibre();
      const host=$("trip360Map3D");
      const twoD=$("trip360Map");
      if(!host||!twoD)throw new Error("No se encontró el contenedor del mapa.");
      host.hidden=false;twoD.hidden=true;
      if(!map3d){
        map3d=new maplibregl.Map({
          container:host,
          style:"https://tiles.openfreemap.org/styles/liberty",
          center:lastPosition?[lastPosition[1],lastPosition[0]]:routeCoords.length?[routeCoords[0][1],routeCoords[0][0]]:[-70.15,-20.22],
          zoom:15,pitch:62,bearing:lastHeading===null?0:-lastHeading,
          attributionControl:true,antialias:true
        });
        map3d.addControl(new maplibregl.NavigationControl({visualizePitch:true}),"top-right");
        map3d.on("load",()=>{
          const layers=map3d.getStyle().layers||[];
          const labelLayer=layers.find(layer=>layer.type==="symbol"&&layer.layout&&layer.layout["text-field"]);
          const before=labelLayer?labelLayer.id:undefined;
          map3d.addLayer({id:"ruta360-route-casing",type:"line",source:{type:"geojson",data:{type:"Feature",geometry:{type:"LineString",coordinates:[]}}},layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#061b2c","line-width":10,"line-opacity":.9}},before);
          map3d.addLayer({id:"ruta360-route",type:"line",source:{type:"geojson",data:{type:"Feature",geometry:{type:"LineString",coordinates:[]}}},layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#17cce4","line-width":6,"line-opacity":.98}},before);
          const building=layers.find(layer=>layer["source-layer"]==="building"&&layer.type==="fill");
          if(building){
            map3d.addLayer({id:"ruta360-3d-buildings",source:building.source,"source-layer":"building",type:"fill-extrusion",minzoom:14,filter:["!=" ,["get","hide_3d"],true],paint:{"fill-extrusion-color":["coalesce",["get","render_color"],"#7895a8"],"fill-extrusion-height":["interpolate",["linear"],["zoom"],14,0,16,["coalesce",["get","render_height"],8]],"fill-extrusion-base":["coalesce",["get","render_min_height"],0],"fill-extrusion-opacity":.78}},"ruta360-route-casing");
          }
          draw3DRoute();
        });
        map3d.on("error",event=>{if(event?.error&&status)status.textContent="Mapa 3D: "+(event.error.message||"servicio cartográfico temporalmente no disponible");});
      }
      map3dActive=true;
      if(map)map.invalidateSize(true);
      requestAnimationFrame(()=>map3d.resize());
      draw3DRoute();
      if(lastPosition)update3DPosition(lastPosition,lastHeading);
      if(button)button.textContent="VISTA 2D";
      if(status)status.textContent="Vista 3D activa · edificios y relieve según disponibilidad cartográfica.";
    }catch(error){map3dActive=false;const host=$("trip360Map3D"),twoD=$("trip360Map");if(host)host.hidden=true;if(twoD)twoD.hidden=false;if(button)button.textContent="VISTA 3D";if(status)status.textContent=(error.message||"No se pudo activar la vista 3D.")+" Se mantiene el mapa 2D como respaldo.";}
    finally{if(button)button.disabled=false;}
  }
  function disable3DView(){
    map3dActive=false;
    const host=$("trip360Map3D");if(host)host.hidden=true;
    const twoD=$("trip360Map");if(twoD)twoD.hidden=false;
    if(map)setTimeout(()=>map.invalidateSize(true),80);
    if(map3d)setTimeout(()=>map3d.resize(),80);
    const button=$("trip3603D");if(button)button.textContent="VISTA 3D";
    setStatus("Vista 2D activa.");
  }
  function draw3DRoute(){
    if(!map3d||!map3d.isStyleLoaded())return;
    const coordinates=routeCoords.map(point=>[point[1],point[0]]);
    const data={type:"Feature",properties:{},geometry:{type:"LineString",coordinates:coordinates.length?coordinates:[[0,0],[0,0]]}};
    for(const id of ["ruta360-route-casing","ruta360-route"]){const source=map3d.getSource(id);if(source)source.setData(data);}
    if(coordinates.length>1&&!lastPosition)map3d.fitBounds(coordinates.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(coordinates[0],coordinates[0])),{padding:55,duration:700});
  }
  function update3DPosition(pos,heading){
    if(!map3d||!map3d.isStyleLoaded())return;
    const lngLat=[pos[1],pos[0]];
    if(!map3dMarker){
      const el=document.createElement("div");el.className="ruta360-position-marker";
      el.style.cssText="width:30px;height:30px;border-radius:50%;background:#0a9fca;border:3px solid white;box-shadow:0 0 0 7px #16cbe455,0 2px 12px #0009;position:relative";
      el.innerHTML='<span style="position:absolute;left:7px;top:-11px;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:13px solid #fff"></span>';
      map3dMarker=new maplibregl.Marker({element:el,rotationAlignment:"map",pitchAlignment:"map"}).setLngLat(lngLat).addTo(map3d);
    }else map3dMarker.setLngLat(lngLat);
    if(heading!==null&&heading!==undefined)map3dMarker.setRotation(heading);
    if(map3dActive&&active)map3d.easeTo({center:lngLat,zoom:Math.max(map3d.getZoom(),16),pitch:65,bearing:heading===null?map3d.getBearing():-heading,duration:550});
  }
  function toggle3DView(){if(map3dActive)disable3DView();else enable3DView();}

  function getFreshGPSPosition() {
    return new Promise((resolve,reject)=>{
      if(!navigator.geolocation){reject(new Error("Este dispositivo no ofrece GPS en el navegador."));return;}
      if(!window.isSecureContext){reject(new Error("El GPS requiere una conexión segura HTTPS."));return;}
      navigator.geolocation.getCurrentPosition(
        position=>resolve([position.coords.latitude,position.coords.longitude]),
        error=>reject(new Error(error.code===1?"Permiso GPS denegado. Autoriza la ubicación en Chrome.":"No se pudo obtener tu ubicación GPS. Activa la ubicación e inténtalo nuevamente.")),
        {enableHighAccuracy:true,maximumAge:0,timeout:20000}
      );
    });
  }
  async function calculateRoute() {
    const destination=$("tripDestination")?.value.trim();
    if(!destination){say("Ingresa el destino al que deseas viajar.");return;}
    const button=$("trip360Calculate");button.disabled=true;setStatus("Obteniendo tu ubicación GPS actual...");
    try {
      const a=await getFreshGPSPosition();
      lastPosition=a;
      const originField=$("tripOrigin");
      if(originField){originField.value="Mi ubicación actual";originField.readOnly=true;originField.placeholder="Se detecta automáticamente por GPS";}
      setStatus("Buscando destino...");
      const b=destination.toLowerCase()==="mi ubicación actual"?a:await geocode(destination);
      if(distance(a,b)<20)throw new Error("Tu destino coincide con tu ubicación actual. Ingresa otro destino para calcular el recorrido.");
      setStatus("Calculando recorrido...");
      const url="https://router.project-osrm.org/route/v1/driving/"+a[1]+","+a[0]+";"+b[1]+","+b[0]+"?overview=full&geometries=geojson&steps=true&alternatives=true";
      const response=await fetch(url);if(!response.ok)throw new Error("No se pudo calcular la ruta.");
      const data=await response.json();if(data.code!=="Ok"||!data.routes?.length)throw new Error("No hay una ruta disponible entre esos puntos.");
      const route=data.routes[0];routeDestination=b;routeCoords=route.geometry.coordinates.map(c=>[c[1],c[0]]);buildRouteCumulative();
      roadHazards=[];lastHazardFetch=0;hazardAlerts.clear();
      routeSteps=route.legs.flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);
      nextStep=0;
      await loadLeaflet();
      if(!map){map=L.map("trip360Map",{rotate:true,bearing:0,rotateControl:false}).setView(a,7);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map);}
      if(routeLayer)routeLayer.remove();
      routeLayer=L.polyline(routeCoords,{color:"#21d6df",weight:6,opacity:.9}).addTo(map);
      L.marker(a).addTo(map).bindPopup("Origen");L.marker(b).addTo(map).bindPopup("Destino");
      map.fitBounds(routeLayer.getBounds(),{padding:[24,24]});setTimeout(()=>map.invalidateSize(true),150);setTimeout(()=>map.invalidateSize(true),650);draw3DRoute();
      await enable3DView();
      $("trip360Distance").textContent=formatDistance(route.distance);
      $("trip360Duration").textContent=Math.round(route.duration/60)+" min";
      $("trip360Guidance").textContent="Ruta calculada. Revisa el trazado y completa la lista de seguridad antes de iniciar.";
      const allChecks=[...document.querySelectorAll("[data-trip-check]")];$("trip360Start").disabled=!allChecks.length||!allChecks.every(x=>x.checked); setStatus(map3dActive?"Ruta lista · mapa 3D activo · GPS actual como origen · requiere internet.":"Ruta lista · mapa 2D de respaldo · no se pudo activar la vista 3D.");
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
      routeCoords = route.geometry.coordinates.map(c => [c[1], c[0]]);
      buildRouteCumulative();
      routeSteps = route.legs.flatMap(leg => leg.steps || []).filter(step => step.maneuver);
      nextStep = 0; roadHazards = []; lastHazardFetch = 0; hazardAlerts.clear();
      if (routeLayer) routeLayer.remove();
      routeLayer = L.polyline(routeCoords, { color: "#21d6df", weight: 6, opacity: .9 }).addTo(map);
      draw3DRoute();
      if (map) map.fitBounds(routeLayer.getBounds(), { padding: [24,24] });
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
        if(map&&typeof map.setBearing==="function")map.setBearing(-lastHeading,{animate:true,duration:.35});
      }
    }
    if(map3d)update3DPosition(pos,lastHeading);
    if(map){
      if(!userMarker)userMarker=L.circleMarker(pos,{radius:8,color:"#fff",weight:2,fillColor:"#21d6df",fillOpacity:1}).addTo(map);
      else userMarker.setLatLng(pos);
      if(active&&Date.now()-lastFollowAt>700) {
        lastFollowAt=Date.now();
        map.panTo(pos,{animate:true,duration:.45});
      }
    }
    $("trip360Speed").textContent=speed==null?"—":Math.round(speed*3.6)+" km/h";
    if(routeCoords.length){
      const progress=nearestRouteIndex(pos);
      const remaining=Math.max(0,(routeCumulative[routeCumulative.length-1]||0)-(routeCumulative[progress.index]||0));
      const kmh=speed==null?0:Math.max(0,speed*3.6);
      const eta=kmh>3?Math.ceil((remaining/1000)/kmh*60):null;
      const next=routeSteps[nextStep];
      const nextName=next?.name||"la ruta";
      const maneuver=next?.maneuver||{};
      const mods={"left":"a la izquierda","right":"a la derecha","slight left":"ligeramente a la izquierda","slight right":"ligeramente a la derecha","sharp left":"cerrado a la izquierda","sharp right":"cerrado a la derecha","uturn":"para dar la vuelta"};
      const action=maneuver.type==="arrive"?"Llegando a tu destino":maneuver.type==="roundabout"?"En la rotonda, sigue la salida indicada":maneuver.type==="turn"?"Gira "+(mods[maneuver.modifier]||"según la ruta"):maneuver.type==="depart"?"Comienza por "+nextName:"Continúa por "+nextName;
      const nav=$("trip360NextInstruction"),detail=$("trip360NextDetail");
      if(nav)nav.textContent=action;
      if(detail)detail.textContent="Restan "+formatDistance(remaining)+(eta!==null?" · ETA aproximada "+eta+" min":" · Calculando tiempo estimado");
      const distanceEl=$("trip360Distance");if(distanceEl)distanceEl.textContent=formatDistance(remaining);
      const durationEl=$("trip360Duration");if(durationEl&&eta!==null)durationEl.textContent=eta+" min";
    }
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
    const checks=[...document.querySelectorAll("[data-trip-check]")];
    const done=checks.length&&checks.every(c=>c.checked);
    if(!done){say("Antes de iniciar, completa la revisión de seguridad. Marca cada punto solo después de comprobarlo.");return;}
    if(!routeCoords.length){say("Primero calcula la ruta entre origen y destino.");return;}
    if(!navigator.geolocation){say("Este dispositivo no ofrece GPS en el navegador.");return;}
    if(!window.isSecureContext){say("El GPS requiere una conexión segura HTTPS.");return;}
    watchId=navigator.geolocation.watchPosition(updatePosition,error=>{
      const msg=error.code===1?"Permiso GPS denegado. Autoriza la ubicación en el navegador.":"No se pudo obtener GPS. Comprueba la señal y el permiso.";
      setStatus(msg);
    },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
    active=true;tripStartedAt=Date.now();lastRestReminder=tripStartedAt;lastFollowAt=0;
    $("trip360Start").disabled=true;$("trip360Stop").disabled=false;
    setStatus("VIAJE ACTIVO · GPS EN SEGUIMIENTO · MAPA SIGUIENDO TU RUMBO");say("Modo Viaje 360 iniciado. El mapa seguirá tu posición y orientación. Conduce con atención y sigue la señalización vial.");
    if(map){setTimeout(()=>{map.invalidateSize(true);if(lastPosition)map.setView(lastPosition,16);},250);}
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
    $("tripOrigin").value="Mi ubicación actual";
    $("tripOrigin").readOnly=true;
    $("tripOrigin").placeholder="Se detecta automáticamente por GPS";
    $("tripDestination").value=trip.destination||"";
    $("tripDate").value=trip.departure_date||"";
    $("tripNotes").value=trip.notes||"";
    routeCoords=[];routeSteps=[];routeCumulative=[];roadHazards=[];hazardAlerts.clear();nextStep=0;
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
      <div class="trip360-head"><div><span class="trip360-kicker">RUTA 360 · NAVEGACIÓN ASISTIDA</span><h3>MODO VIAJE 360</h3></div><span class="trip360-pill">GPS EN VIVO</span></div>
      <p class="trip360-note">Calcula una ruta conectada, revisa el mapa y activa el GPS. Las indicaciones por voz son asistenciales; no sustituyen la señalización ni la navegación certificada. Mantén el teléfono montado y no lo manipules mientras conduces.</p>
      <div class="trip360-actions"><button id="trip360BackToSaved" class="secondary-button" type="button">← MIS VIAJES GUARDADOS</button><button id="trip360Calculate" class="secondary-button" type="button">CALCULAR RUTA</button></div><div class="trip360-actions"><button id="trip360Start" class="primary-button" type="button" disabled>INICIAR NAVEGACIÓN</button><button id="trip360Voice" class="secondary-button trip360-quiet" type="button">🔊 VOZ ACTIVADA</button></div>
      <div class="trip360-grid"><div class="trip360-stat"><small>DISTANCIA DE RUTA</small><strong id="trip360Distance">—</strong></div><div class="trip360-stat"><small>TIEMPO ESTIMADO</small><strong id="trip360Duration">—</strong></div><div class="trip360-stat"><small>VELOCIDAD GPS</small><strong id="trip360Speed">—</strong></div><div class="trip360-stat"><small>ESTADO</small><strong id="trip360State">LISTO</strong></div></div>
      <div class="trip360-nav-banner" aria-live="polite"><small>PRÓXIMA INDICACIÓN</small><strong id="trip360NextInstruction">Calcula una ruta para ver las indicaciones.</strong><span id="trip360NextDetail">La navegación permanece dentro de RUTA 360.</span></div><div class="trip360-actions"><button id="trip3603D" class="secondary-button trip360-view-toggle" type="button">VISTA 3D</button><span class="trip360-note">Perspectiva 3D · edificios según cartografía disponible</span></div><div id="trip360Map" class="trip360-map" role="region" aria-label="Mapa 2D de navegación de RUTA 360"></div><div id="trip360Map3D" class="trip360-map3d" role="region" aria-label="Mapa 3D de navegación de RUTA 360" hidden></div>
      <div id="trip360Guidance" class="trip360-guidance" aria-live="polite">Completa origen y destino y calcula tu recorrido.</div>
      <div class="trip360-guidance" style="border-left-color:#eab308" aria-live="polite"><strong>ALERTA VIAL PRÓXIMA</strong><div id="trip360Alert">Las señales y reductores aparecerán cuando haya datos cartográficos disponibles.</div></div>
      <div class="trip360-actions"><button id="trip360Stop" class="sos-button" type="button" disabled>DETENER VIAJE</button><button id="trip360Recenter" class="secondary-button" type="button">CENTRAR GPS</button></div>
      <div class="trip360-actions"><button id="trip360Fullscreen" class="secondary-button" type="button">⛶ PANTALLA COMPLETA</button></div>
      <p id="trip360Status" class="trip360-note" role="status" aria-live="polite">Esperando que calcules una ruta.</p>
      <p class="trip360-note trip360-danger">La navegación y alertas necesitan internet y pueden perder precisión o cobertura. El GPS del navegador puede detenerse si el sistema suspende la app en segundo plano. No es un sistema de seguridad certificado ni detecta automáticamente el estado de neumáticos o combustible.</p>`;
    const originField=$("tripOrigin");
    if(originField){originField.value="Mi ubicación actual";originField.readOnly=true;originField.placeholder="Se detecta automáticamente por GPS";originField.setAttribute("aria-label","Origen: ubicación GPS actual");}
    const destinationField=$("tripDestination");
    if(destinationField)destinationField.placeholder="Ingresa dirección, ciudad o lugar de destino";
    const submit=form.querySelector('button[type="submit"]');(submit?.parentNode||form).insertBefore(panel,submit||null);
    $("trip360BackToSaved").addEventListener("click",()=>{
      if(active) stopTrip();
      const form=$("tripForm"),screen=$("savedTripsScreen");
      if(form) form.hidden=true;
      if(screen) screen.hidden=false;
      window.scrollTo({top:0,behavior:"smooth"});
    });
    $("trip360Calculate").addEventListener("click",calculateRoute);
    $("trip3603D").addEventListener("click",toggle3DView);
    $("trip360Start").addEventListener("click",startTrip);
    $("trip360Voice").addEventListener("click",()=>{
      voiceEnabled=!voiceEnabled;
      $("trip360Voice").textContent=voiceEnabled?"🔊 VOZ ACTIVADA":"🔇 VOZ DESACTIVADA";
      if(!voiceEnabled&&"speechSynthesis"in window)window.speechSynthesis.cancel();
      else say("Indicaciones por voz activadas.");
    });
    $("trip360Stop").addEventListener("click",stopTrip);
    $("trip360Recenter").addEventListener("click",()=>{if(lastPosition){if(map3dActive&&map3d)map3d.easeTo({center:[lastPosition[1],lastPosition[0]],zoom:16,pitch:65,bearing:lastHeading===null?map3d.getBearing():-lastHeading});else if(map){map.setView(lastPosition,16);map.invalidateSize(true);if(lastHeading!==null)map.setBearing(-lastHeading,{animate:true,duration:.35});}}else say("Todavía no hay una posición GPS.");});
    $("trip360Fullscreen").addEventListener("click",async()=>{
      const mapElement=map3dActive?$("trip360Map3D"):$("trip360Map");
      try{
        if(document.fullscreenElement===mapElement){await document.exitFullscreen();}
        else if(mapElement.requestFullscreen){await mapElement.requestFullscreen();}
        else if(mapElement.webkitRequestFullscreen){mapElement.webkitRequestFullscreen();}
        else{say("La pantalla completa no está disponible en este navegador.");return;}
        setTimeout(()=>{if(map)map.invalidateSize(true);if(map3d)map3d.resize();},250);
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