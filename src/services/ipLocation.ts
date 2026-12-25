import type { Coordinates } from '../types/map';

export interface IpLocationResult {
  coords: Coordinates;
  city?: string;
  country?: string;
}

const IP_CACHE_KEY = 'craftnavi_ip_location_v1';

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

function isValidCoords(lng: number, lat: number): boolean {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lat >= -85 &&
    lat <= 85 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Resolves the user's approximate initial region via free, keyless, HTTPS CORS
 * IP geolocation providers (with sessionStorage caching so reloads are instant).
 */
export async function fetchIpLocation(): Promise<IpLocationResult | null> {
  try {
    const cached = window.sessionStorage.getItem(IP_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as IpLocationResult;
      if (parsed?.coords && isValidCoords(parsed.coords.lng, parsed.coords.lat)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }

  const providers: Array<() => Promise<IpLocationResult | null>> = [
    async () => {
      const res = await fetchWithTimeout('https://ipapi.co/json/');
      if (!res.ok) return null;
      const d = await res.json();
      const lat = Number(d?.latitude);
      const lng = Number(d?.longitude);
      if (!isValidCoords(lng, lat)) return null;
      return { coords: { lng, lat }, city: d?.city, country: d?.country_name };
    },
    async () => {
      const res = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json');
      if (!res.ok) return null;
      const d = await res.json();
      const lat = Number(d?.latitude);
      const lng = Number(d?.longitude);
      if (!isValidCoords(lng, lat)) return null;
      return { coords: { lng, lat }, city: d?.city, country: d?.country };
    },
    async () => {
      const res = await fetchWithTimeout('https://ipwho.is/');
      if (!res.ok) return null;
      const d = await res.json();
      if (d?.success === false) return null;
      const lat = Number(d?.latitude);
      const lng = Number(d?.longitude);
      if (!isValidCoords(lng, lat)) return null;
      return { coords: { lng, lat }, city: d?.city, country: d?.country };
    },
  ];

  for (const run of providers) {
    try {
      const result = await run();
      if (result) {
        try {
          window.sessionStorage.setItem(IP_CACHE_KEY, JSON.stringify(result));
        } catch {
          // Ignore quota errors
        }
        return result;
      }
    } catch {
      // Try next provider
    }
  }
  return null;
}
