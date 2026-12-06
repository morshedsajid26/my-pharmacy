export const parseCoordsFromAddress = (rawAddress = '') => {
  if (!rawAddress || typeof rawAddress !== 'string') return null;
  const gpsRegex = /\[?GPS:\s*([-+]?[0-9]*\.?[0-9]+)\s*,\s*([-+]?[0-9]*\.?[0-9]+)\]?/i;
  const match = rawAddress.match(gpsRegex);
  if (match) {
    const lat = parseFloat(match[1]);
    const lng = parseFloat(match[2]);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) return { lat, lng };
  }
  return null;
};

export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);

  if (
    lat1 === null || lat1 === undefined || lat1 === '' ||
    lon1 === null || lon1 === undefined || lon1 === '' ||
    lat2 === null || lat2 === undefined || lat2 === '' ||
    lon2 === null || lon2 === undefined || lon2 === '' ||
    Number.isNaN(nLat1) || Number.isNaN(nLon1) || Number.isNaN(nLat2) || Number.isNaN(nLon2)
  ) {
    return null;
  }

  const R = 6371;
  const dLat = ((nLat2 - nLat1) * Math.PI) / 180;
  const dLon = ((nLon2 - nLon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((nLat1 * Math.PI) / 180) *
      Math.cos((nLat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const calculateRoadDistanceKm = async (lat1, lon1, lat2, lon2) => {
  const straightKm = calculateDistanceKm(lat1, lon1, lat2, lon2);
  if (straightKm === null) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${Number(lon1)},${Number(lat1)};${Number(lon2)},${Number(lat2)}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) {
      const data = await res.json();
      const meters = data?.routes?.[0]?.distance;
      if (typeof meters === 'number' && !Number.isNaN(meters) && meters >= 0) {
        return meters / 1000;
      }
    }
  } catch {
    // Fallback to Haversine road-factor estimate below
  } finally {
    clearTimeout(timeout);
  }

  return Number((straightKm * 1.3).toFixed(3));
};
