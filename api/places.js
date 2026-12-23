// RUTA 360 · Google Places API (New)
// Configure GOOGLE_PLACES_API_KEY as a Vercel Secret. Never expose it in browser code.
const CATEGORY_QUERIES = new Set([
  "Carabineros de Chile, Bomberos, hospitales, urgencias, estaciones de servicio, talleres mecánicos, farmacias y áreas de descanso",
  "estaciones de servicio y combustible",
  "talleres mecánicos, talleres de motocicletas y vulcanización",
  "hospitales, clínicas y centros de urgencia",
  "farmacias",
  "áreas de descanso, estacionamientos públicos y paradores",
  "Carabineros de Chile, comisarías, Bomberos y servicios de urgencia"
]);

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "La integración de Google Places está preparada, pero falta configurar GOOGLE_PLACES_API_KEY como secreto en Vercel." });
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const query = String(body.query || "").trim().slice(0, 120);
  if (!query) return res.status(400).json({ error: "Escribe qué lugar necesitas buscar." });
  const lat = body.latitude == null ? null : Number(body.latitude);
  const lng = body.longitude == null ? null : Number(body.longitude);
  const hasLocation = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (!CATEGORY_QUERIES.has(query) && !hasLocation && query.length < 3) return res.status(400).json({ error: 'Indica una búsqueda más específica.' });
  const requestBody = { textQuery: query, languageCode: 'es', regionCode: 'CL', maxResultCount: 10 };
  if (hasLocation) requestBody.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 5000 } };
  try {
    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName' },
      body: JSON.stringify(requestBody)
    });
    const data = await response.json();
    if (!response.ok) {
      console.error('Google Places API error', response.status, data?.error?.status || '');
      return res.status(response.status === 429 ? 429 : 502).json({ error: response.status === 429 ? 'Google Places alcanzó el límite de consultas. Inténtalo más tarde.' : 'Google Places no pudo completar la búsqueda. Revisa la configuración de la API.' });
    }
    const places = (data.places || []).filter(place => place.id && place.location && Number.isFinite(place.location.latitude) && Number.isFinite(place.location.longitude)).slice(0, 10);
    return res.status(200).json({ places });
  } catch (error) {
    console.error('RUTA 360 Places proxy error', error);
    return res.status(502).json({ error: 'No se pudo conectar con Google Places. Inténtalo nuevamente.' });
  }
}