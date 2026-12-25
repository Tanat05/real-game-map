import { LOCALE_MAP, type Locale } from '../i18n/translations';
import type {
  Coordinates,
  ManeuverIcon,
  PlaceResult,
  RouteData,
  RouteStep,
  TravelMode,
} from '../types/map';

const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/route';
const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

/** Decode Valhalla 6-digit precision encoded polyline (`1e6` divisor). */
export function decodePolyline6(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push([lng / 1e6, lat / 1e6]);
  }
  return coords;
}

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeBearing(from: Coordinates, to: Coordinates): number {
  const y =
    Math.sin(((to.lng - from.lng) * Math.PI) / 180) *
    Math.cos((to.lat * Math.PI) / 180);
  const x =
    Math.cos((from.lat * Math.PI) / 180) * Math.sin((to.lat * Math.PI) / 180) -
    Math.sin((from.lat * Math.PI) / 180) *
      Math.cos((to.lat * Math.PI) / 180) *
      Math.cos(((to.lng - from.lng) * Math.PI) / 180);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function computeCumulativeDistances(coords: [number, number][]): number[] {
  const cumulative: number[] = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineMeters(
      { lng: coords[i - 1][0], lat: coords[i - 1][1] },
      { lng: coords[i][0], lat: coords[i][1] },
    );
    cumulative.push(total);
  }
  return cumulative;
}

export function interpolateAlongRoute(
  coords: [number, number][],
  cumulative: number[],
  distanceMeters: number,
): { lng: number; lat: number; bearing: number } {
  if (coords.length === 0) {
    return { lng: 126.978, lat: 37.5665, bearing: 0 };
  }
  if (coords.length === 1 || distanceMeters <= 0) {
    const bearing =
      coords.length > 1
        ? computeBearing(
            { lng: coords[0][0], lat: coords[0][1] },
            { lng: coords[1][0], lat: coords[1][1] },
          )
        : 0;
    return { lng: coords[0][0], lat: coords[0][1], bearing };
  }

  const total = cumulative[cumulative.length - 1];
  const samplePoint = (dist: number): Coordinates => {
    const clamped = Math.max(0, Math.min(total, dist));
    let lo = 0;
    let hi = cumulative.length - 2;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] <= clamped && clamped <= cumulative[mid + 1]) {
        lo = mid;
        break;
      }
      if (cumulative[mid] < clamped) lo = mid + 1;
      else hi = mid - 1;
    }
    const i = Math.max(0, Math.min(coords.length - 2, lo));
    const segStart = cumulative[i];
    const segLen = Math.max(0.001, cumulative[i + 1] - segStart);
    const t = Math.max(0, Math.min(1, (clamped - segStart) / segLen));
    return {
      lng: coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t,
      lat: coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t,
    };
  };

  if (distanceMeters >= total) {
    const last = coords.length - 1;
    const prev = samplePoint(Math.max(0, total - 20));
    const end = { lng: coords[last][0], lat: coords[last][1] };
    return { lng: end.lng, lat: end.lat, bearing: computeBearing(prev, end) };
  }

  const cur = samplePoint(distanceMeters);
  // Look ahead ~22m so bearing transitions smoothly across intersections & curved segments
  const aheadDist = Math.min(total, distanceMeters + 22);
  const ahead = samplePoint(aheadDist);
  const bearing =
    haversineMeters(cur, ahead) >= 1.5
      ? computeBearing(cur, ahead)
      : computeBearing(samplePoint(Math.max(0, distanceMeters - 12)), cur);

  return {
    lng: cur.lng,
    lat: cur.lat,
    bearing,
  };
}

export function findNearestDistanceAlongRoute(
  coords: [number, number][],
  cumulative: number[],
  point: Coordinates,
): { distanceMeters: number; crossTrackMeters: number; bearing: number } {
  if (coords.length === 0) {
    return { distanceMeters: 0, crossTrackMeters: Infinity, bearing: 0 };
  }
  if (coords.length === 1) {
    return {
      distanceMeters: 0,
      crossTrackMeters: haversineMeters(point, { lng: coords[0][0], lat: coords[0][1] }),
      bearing: 0,
    };
  }

  const latScale = 111320;
  const lngScale = 111320 * Math.cos((point.lat * Math.PI) / 180);

  let bestDist = Infinity;
  let bestAlong = 0;
  let bestBearing = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const a = { lng: coords[i][0], lat: coords[i][1] };
    const b = { lng: coords[i + 1][0], lat: coords[i + 1][1] };

    const ax = (a.lng - point.lng) * lngScale;
    const ay = (a.lat - point.lat) * latScale;
    const bx = (b.lng - point.lng) * lngScale;
    const by = (b.lat - point.lat) * latScale;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0.0001 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;

    const px = ax + dx * t;
    const py = ay + dy * t;
    const dist = Math.hypot(px, py);

    if (dist < bestDist) {
      bestDist = dist;
      const segStart = cumulative[i] ?? 0;
      const segEnd = cumulative[i + 1] ?? segStart;
      bestAlong = segStart + (segEnd - segStart) * t;
      bestBearing = computeBearing(a, b);
    }
  }

  return {
    distanceMeters: bestAlong,
    crossTrackMeters: bestDist,
    bearing: bestBearing,
  };
}

function mapValhallaManeuver(type: number): ManeuverIcon {
  switch (type) {
    case 1:
    case 2:
    case 3:
      return 'depart';
    case 4:
    case 5:
    case 6:
      return 'arrive';
    case 7:
    case 8:
    case 25:
      return 'straight';
    case 9:
      return 'slight-right';
    case 10:
      return 'right';
    case 11:
      return 'sharp-right';
    case 12:
    case 13:
      return 'uturn';
    case 14:
      return 'sharp-left';
    case 15:
      return 'left';
    case 16:
      return 'slight-left';
    case 18:
    case 20:
    case 23:
      return 'ramp-right';
    case 19:
    case 21:
    case 24:
      return 'ramp-left';
    case 26:
    case 27:
      return 'roundabout';
    default:
      return 'straight';
  }
}

function mapOsrmManeuver(type: string, modifier?: string): ManeuverIcon {
  if (type === 'depart') return 'depart';
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary') return 'roundabout';
  if (type === 'off ramp' || type === 'on ramp') {
    return modifier?.includes('left') ? 'ramp-left' : 'ramp-right';
  }
  switch (modifier) {
    case 'left':
      return 'left';
    case 'right':
      return 'right';
    case 'slight left':
      return 'slight-left';
    case 'slight right':
      return 'slight-right';
    case 'sharp left':
      return 'sharp-left';
    case 'sharp right':
      return 'sharp-right';
    case 'uturn':
      return 'uturn';
    default:
      return 'straight';
  }
}

function translateOsrmManeuver(
  type: string,
  modifier: string | undefined,
  name: string | undefined,
  locale: Locale,
): string {
  if (locale === 'en') {
    const road = name ? ` onto ${name}` : '';
    if (type === 'depart') return `Depart${name ? ` on ${name}` : ''}`;
    if (type === 'arrive') return 'Arrive at destination';
    if (type === 'roundabout' || type === 'rotary') return `Take roundabout${road}`;
    if (modifier === 'uturn') return 'Make a U-turn';
    if (modifier === 'sharp left') return `Sharp left${road}`;
    if (modifier === 'left') return `Turn left${road}`;
    if (modifier === 'slight left') return `Keep left${road}`;
    if (modifier === 'sharp right') return `Sharp right${road}`;
    if (modifier === 'right') return `Turn right${road}`;
    if (modifier === 'slight right') return `Keep right${road}`;
    return name ? `Continue on ${name}` : 'Continue straight';
  }
  if (locale === 'ja') {
    const road = name ? `${name}へ` : '';
    if (type === 'depart') return `${name ? `${name}で` : ''}出発`;
    if (type === 'arrive') return '目的地に到着しました';
    if (type === 'roundabout' || type === 'rotary') return `ロータリーから${road}進む`;
    if (modifier === 'uturn') return 'Uターンしてください';
    if (modifier === 'sharp left') return `大きく左折して${road}進む`;
    if (modifier === 'left') return `左折して${road}進む`;
    if (modifier === 'slight left') return `左方向へ${road}進む`;
    if (modifier === 'sharp right') return `大きく右折して${road}進む`;
    if (modifier === 'right') return `右折して${road}進む`;
    if (modifier === 'slight right') return `右方向へ${road}進む`;
    return road ? `${road}直進` : 'そのまま直進';
  }
  if (locale === 'zh') {
    const road = name ? `进入${name}` : '';
    if (type === 'depart') return `${name ? `沿${name}` : ''}出发`;
    if (type === 'arrive') return '已到达目的地';
    if (type === 'roundabout' || type === 'rotary') return `驶出环岛${road}`;
    if (modifier === 'uturn') return '请掉头';
    if (modifier === 'sharp left') return `向左急转${road}`;
    if (modifier === 'left') return `左转${road}`;
    if (modifier === 'slight left') return `靠左行驶${road}`;
    if (modifier === 'sharp right') return `向右急转${road}`;
    if (modifier === 'right') return `右转${road}`;
    if (modifier === 'slight right') return `靠右行驶${road}`;
    return name ? `沿${name}直行` : '继续直行';
  }

  const road = name ? `${name}(으)로 ` : '';
  if (type === 'depart') return `${road}출발합니다`;
  if (type === 'arrive') return '목적지에 도착했습니다';
  if (type === 'roundabout' || type === 'rotary') return `회전교차로에서 ${road}진출`;
  if (modifier === 'uturn') return '유턴하세요';
  if (modifier === 'sharp left') return `크게 좌회전하여 ${road}이동`;
  if (modifier === 'left') return `좌회전하여 ${road}이동`;
  if (modifier === 'slight left') return `왼쪽 방향으로 ${road}이동`;
  if (modifier === 'sharp right') return `크게 우회전하여 ${road}이동`;
  if (modifier === 'right') return `우회전하여 ${road}이동`;
  if (modifier === 'slight right') return `오른쪽 방향으로 ${road}이동`;
  return road ? `${road}직진` : '계속 직진';
}

async function fetchValhallaRoute(
  origin: PlaceResult,
  destination: PlaceResult,
  mode: TravelMode,
  locale: Locale,
): Promise<RouteData> {
  const costing =
    mode === 'walking' ? 'pedestrian' : mode === 'cycling' ? 'bicycle' : 'auto';
  const valhallaLang = LOCALE_MAP[locale].valhalla;

  const body = {
    locations: [
      { lat: origin.coords.lat, lon: origin.coords.lng },
      { lat: destination.coords.lat, lon: destination.coords.lng },
    ],
    costing,
    directions_options: {
      language: valhallaLang,
      units: 'kilometers',
    },
  };

  const res = await fetch(VALHALLA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Valhalla HTTP ${res.status}`);
  }

  const data = await res.json();
  const leg = data?.trip?.legs?.[0];
  if (!leg || !leg.shape) {
    throw new Error('Valhalla route data is empty.');
  }

  const geometry = decodePolyline6(leg.shape);
  const cumulative = computeCumulativeDistances(geometry);
  const totalGeoDist = cumulative[cumulative.length - 1] || 1;
  const totalMeters =
    typeof data?.trip?.summary?.length === 'number'
      ? data.trip.summary.length * 1000
      : totalGeoDist;
  const totalDuration =
    typeof data?.trip?.summary?.time === 'number'
      ? data.trip.summary.time
      : totalMeters / (mode === 'walking' ? 1.3 : mode === 'cycling' ? 4.2 : 10);

  const fallbackInstr =
    locale === 'en'
      ? 'Continue along the route'
      : locale === 'ja'
        ? 'そのまま進んでください'
        : locale === 'zh'
          ? '继续前行'
          : '계속 진행하세요';

  const cleanRoadText = (raw: string): string =>
    raw
      .replace(/\/\d+(?:[A-Za-z-]*\d*)*/g, '')
      .replace(/\s+\(\d+\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,])/g, '$1')
      .trim();

  const rawManeuvers = Array.isArray(leg.maneuvers) ? leg.maneuvers : [];
  const steps: RouteStep[] = rawManeuvers.map((m: any, idx: number) => {
    const startIdx = Math.max(0, Math.min(geometry.length - 1, m.begin_shape_index ?? 0));
    const endIdx = Math.max(startIdx, Math.min(geometry.length - 1, m.end_shape_index ?? startIdx));
    const startDist = cumulative[startIdx] ?? 0;
    const endDist = cumulative[endIdx] ?? startDist;
    const distMeters =
      typeof m.length === 'number' ? m.length * 1000 : Math.max(0, endDist - startDist);
    const rawStreet = Array.isArray(m.street_names) ? m.street_names[0] : undefined;
    const street = rawStreet ? cleanRoadText(String(rawStreet)) || undefined : undefined;
    const [lng, lat] = geometry[startIdx];

    return {
      index: idx,
      instruction: cleanRoadText(m.instruction || fallbackInstr),
      streetName: street,
      distanceMeters: distMeters,
      durationSeconds: typeof m.time === 'number' ? m.time : 0,
      maneuver: mapValhallaManeuver(m.type),
      location: { lng, lat },
      startDistanceMeters: startDist,
      endDistanceMeters: endDist,
      shapeIndex: startIdx,
    };
  });

  return {
    origin,
    destination,
    mode,
    provider: 'valhalla',
    distanceMeters: Math.max(totalMeters, totalGeoDist),
    durationSeconds: totalDuration,
    geometry,
    cumulativeDistances: cumulative,
    steps,
  };
}

async function fetchOsrmRoute(
  origin: PlaceResult,
  destination: PlaceResult,
  mode: TravelMode,
  locale: Locale,
): Promise<RouteData> {
  const profile =
    mode === 'walking' ? 'foot' : mode === 'cycling' ? 'cycling' : 'driving';
  const url = `${OSRM_BASE}/${profile}/${origin.coords.lng},${origin.coords.lat};${destination.coords.lng},${destination.coords.lat}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`OSRM HTTP ${res.status}`);
  }
  const data = await res.json();
  const route = data?.routes?.[0];
  if (!route?.geometry?.coordinates?.length) {
    throw new Error('OSRM route not found.');
  }

  const geometry: [number, number][] = route.geometry.coordinates;
  const cumulative = computeCumulativeDistances(geometry);
  const rawSteps = route.legs?.[0]?.steps ?? [];
  let runningDist = 0;

  const steps: RouteStep[] = rawSteps.map((s: any, idx: number) => {
    const dist = typeof s.distance === 'number' ? s.distance : 0;
    const startDist = runningDist;
    runningDist += dist;
    const loc = s.maneuver?.location ?? geometry[0];
    return {
      index: idx,
      instruction: translateOsrmManeuver(
        s.maneuver?.type ?? 'continue',
        s.maneuver?.modifier,
        s.name,
        locale,
      ),
      streetName: s.name || undefined,
      distanceMeters: dist,
      durationSeconds: typeof s.duration === 'number' ? s.duration : 0,
      maneuver: mapOsrmManeuver(s.maneuver?.type ?? 'continue', s.maneuver?.modifier),
      location: { lng: loc[0], lat: loc[1] },
      startDistanceMeters: startDist,
      endDistanceMeters: runningDist,
      shapeIndex: 0,
    };
  });

  return {
    origin,
    destination,
    mode,
    provider: 'osrm',
    distanceMeters: route.distance ?? cumulative[cumulative.length - 1],
    durationSeconds: route.duration ?? 0,
    geometry,
    cumulativeDistances: cumulative,
    steps,
  };
}

export async function fetchRoute(
  origin: PlaceResult,
  destination: PlaceResult,
  mode: TravelMode,
  locale: Locale = 'ko',
): Promise<RouteData> {
  try {
    return await fetchValhallaRoute(origin, destination, mode, locale);
  } catch (valhallaErr) {
    console.warn('Valhalla failed, falling back to OSRM:', valhallaErr);
    return await fetchOsrmRoute(origin, destination, mode, locale);
  }
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0m';
  if (meters < 1000) {
    return `${Math.round(meters / 10) * 10 || Math.round(meters)}m`;
  }
  const km = meters / 1000;
  return km >= 100 ? `${Math.round(km)}km` : `${km.toFixed(1)}km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1분 미만';
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 1) return '1분 미만';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function formatEta(remainingSeconds: number): string {
  const eta = new Date(Date.now() + Math.max(0, remainingSeconds) * 1000);
  const hours = String(eta.getHours()).padStart(2, '0');
  const mins = String(eta.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}
