import express from 'express';

const router = express.Router();

// Simple in-memory cache keyed to ~11m grid (4 decimal places) for 30 minutes
const geoCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000;

function formatNominatimAddress(data) {
  if (!data) return null;
  const a = data.address || {};
  const parts = [
    a.house_number && a.road ? `${a.house_number} ${a.road}` : (a.road || a.amenity || a.building || a.office),
    a.neighbourhood || a.suburb || a.residential || a.industrial || a.commercial,
    a.city || a.town || a.village || a.county || a.state_district,
    a.state,
    a.postcode,
  ].filter(Boolean);

  // Deduplicate adjacent identical segments
  const deduped = [];
  for (const p of parts) {
    if (!deduped.some(existing => existing.toLowerCase() === String(p).toLowerCase())) {
      deduped.push(String(p));
    }
  }
  return deduped.length > 0 ? deduped.join(', ') : (data.display_name || null);
}

// GET /api/geocode/reverse?lat=...&lng=...
router.get('/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required' });
  }

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = geoCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return res.json(cached.value);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    // Prefer Google Maps Geocoding API if user configured GOOGLE_MAPS_API_KEY
    const googleKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(googleKey)}`;
      const gRes = await fetch(gUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (gRes.ok) {
        const gData = await gRes.json();
        if (gData.status === 'OK' && Array.isArray(gData.results) && gData.results.length > 0) {
          const formatted = gData.results[0].formatted_address;
          const payload = { address: formatted, shortAddress: formatted, source: 'google' };
          geoCache.set(cacheKey, { ts: Date.now(), value: payload });
          return res.json(payload);
        }
      }
    }

    // Free OpenStreetMap Nominatim reverse geocoding (zero API key required)
    const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const osmRes = await fetch(osmUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SilverStarFacilityManagement/1.0 (https://silverstarindia.net)',
        'Accept-Language': 'en',
      },
    });
    clearTimeout(timer);

    if (osmRes.ok) {
      const data = await osmRes.json();
      const shortAddr = formatNominatimAddress(data);
      const payload = {
        address: shortAddr || data.display_name || null,
        shortAddress: shortAddr,
        displayName: data.display_name || null,
        source: 'nominatim',
      };
      geoCache.set(cacheKey, { ts: Date.now(), value: payload });
      return res.json(payload);
    }
  } catch (err) {
    // Offline or external lookup timed out: degrade gracefully
  }

  return res.json({ address: null, shortAddress: null, source: 'coordinates-only' });
});

export default router;
