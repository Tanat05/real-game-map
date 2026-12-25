import type { Coordinates } from '../types/map';

export type WeatherKind = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';
export type DayPhase = 'day' | 'golden' | 'twilight' | 'night';

export interface CelestialPosition {
  altitudeDeg: number;
  azimuthDeg: number; // 0 = North, 90 = East, 180 = South, 270 = West
}

export interface LiveWeatherData {
  kind: WeatherKind;
  weatherCode: number;
  cloudCover: number; // 0..100
  temperatureC: number;
  precipitationMm: number;
  isDay: boolean;
  utcOffsetSeconds: number;
  fetchedAt: number;
}

export interface EnvironmentState {
  phase: DayPhase;
  activeBody: 'sun' | 'moon';
  sun: CelestialPosition;
  moon: CelestialPosition & { phase: number; illumination: number };
  weather: LiveWeatherData;
  localTimeText: string;
  // MapLibre GL light params
  lightColor: string;
  lightIntensity: number;
  lightPosition: [number, number, number]; // [radial, azimuth, polar]
  // 2D shadow offset & opacity
  shadowOffset: [number, number];
  shadowOpacity: number;
  // Subtle ambient screen tint rgba(...)
  ambientTint: string;
  // Optional fog/sky tint
  hazeOpacity: number;
  hazeColor: string;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normalizeDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

function toJulianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * Accurate NOAA-style solar altitude & azimuth (clockwise from North)
 * for any (lat, lng, Date) worldwide.
 */
export function computeSunPosition(lat: number, lng: number, date: Date): CelestialPosition {
  const jd = toJulianDay(date);
  const n = jd - 2451545.0;

  // Mean longitude & mean anomaly (degrees)
  const L = normalizeDeg(280.46 + 0.9856474 * n);
  const g = normalizeDeg(357.528 + 0.9856003 * n) * DEG2RAD;

  // Ecliptic longitude
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG2RAD;
  // Obliquity of the ecliptic
  const eps = (23.439 - 0.0000004 * n) * DEG2RAD;

  // Declination & right ascension
  const sinDec = Math.sin(eps) * Math.sin(lambda);
  const dec = Math.asin(sinDec);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));

  // Greenwich mean sidereal time (radians)
  const gmst = normalizeDeg(280.46061837 + 360.98564736629 * n) * DEG2RAD;
  const lst = gmst + lng * DEG2RAD;
  const ha = lst - ra; // Hour angle

  const latRad = lat * DEG2RAD;
  const sinAlt = Math.sin(latRad) * Math.sin(dec) + Math.cos(latRad) * Math.cos(dec) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  // Azimuth measured clockwise from North (0 = N, 90 = E, 180 = S, 270 = W)
  const y = -Math.sin(ha);
  const x = Math.tan(dec) * Math.cos(latRad) - Math.sin(latRad) * Math.cos(ha);
  const az = normalizeDeg(Math.atan2(y, x) * RAD2DEG);

  return {
    altitudeDeg: alt * RAD2DEG,
    azimuthDeg: az,
  };
}

/**
 * Computes approximate moon phase (0=new, 0.5=full) and sky position
 * using the lunar synodic cycle and elongation relative to the sun.
 */
export function computeMoonState(
  lat: number,
  lng: number,
  date: Date,
): CelestialPosition & { phase: number; illumination: number } {
  const jd = toJulianDay(date);
  const synodicMonth = 29.53058867;
  // Known new moon: 2000-01-06 18:14 UTC (JD 2451550.1)
  const daysSinceNew = ((jd - 2451550.1) % synodicMonth + synodicMonth) % synodicMonth;
  const phase = daysSinceNew / synodicMonth; // 0..1
  const illumination = (1 - Math.cos(phase * Math.PI * 2)) * 0.5;

  // Approximate lunar position by shifting solar hour angle by lunar elongation (~phase * 24h)
  const shiftedMs = date.getTime() - phase * 86400000;
  const base = computeSunPosition(lat, lng, new Date(shiftedMs));
  return {
    altitudeDeg: base.altitudeDeg,
    azimuthDeg: base.azimuthDeg,
    phase,
    illumination,
  };
}

export function mapWmoCodeToWeather(code: number): WeatherKind {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  return 'clear';
}

const weatherCache = new Map<string, LiveWeatherData>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export function makeDefaultWeather(isDay: boolean): LiveWeatherData {
  return {
    kind: 'clear',
    weatherCode: 0,
    cloudCover: 12,
    temperatureC: 16,
    precipitationMm: 0,
    isDay,
    utcOffsetSeconds: -new Date().getTimezoneOffset() * 60,
    fetchedAt: 0,
  };
}

export async function fetchLiveWeather(
  coords: Coordinates,
  signal?: AbortSignal,
): Promise<LiveWeatherData | null> {
  const lat = Math.round(coords.lat * 10) / 10;
  const lng = Math.round(coords.lng * 10) / 10;
  const key = `${lat},${lng}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=weather_code,cloud_cover,temperature_2m,precipitation,is_day&timezone=auto`;

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = await res.json();
    const c = data?.current;
    if (!c) return null;
    const code = Number(c.weather_code ?? 0);
    const parsed: LiveWeatherData = {
      kind: mapWmoCodeToWeather(code),
      weatherCode: code,
      cloudCover: Math.max(0, Math.min(100, Number(c.cloud_cover ?? 0))),
      temperatureC: Math.round(Number(c.temperature_2m ?? 15)),
      precipitationMm: Math.max(0, Number(c.precipitation ?? 0)),
      isDay: Number(c.is_day ?? 1) === 1,
      utcOffsetSeconds: Number(data.utc_offset_seconds ?? -new Date().getTimezoneOffset() * 60),
      fetchedAt: Date.now(),
    };
    weatherCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function formatTimeWithOffset(date: Date, utcOffsetSeconds: number): string {
  const shifted = new Date(date.getTime() + utcOffsetSeconds * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function blendHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string) => {
    const c = h.replace('#', '');
    const n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp(r1, r2, k));
  const g = Math.round(lerp(g1, g2, k));
  const b = Math.round(lerp(b1, b2, k));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function computeEnvironmentState(
  coords: Coordinates,
  date: Date,
  weatherInput: LiveWeatherData | null,
  overrideMode: 'auto' | 'day' | 'night' = 'auto',
): EnvironmentState {
  const realSun = computeSunPosition(coords.lat, coords.lng, date);
  const realMoon = computeMoonState(coords.lat, coords.lng, date);
  const sun: CelestialPosition =
    overrideMode === 'day'
      ? { altitudeDeg: 52, azimuthDeg: 145 }
      : overrideMode === 'night'
        ? { altitudeDeg: -35, azimuthDeg: 20 }
        : realSun;
  const moon =
    overrideMode === 'night'
      ? { altitudeDeg: 46, azimuthDeg: 220, phase: realMoon.phase, illumination: Math.max(0.75, realMoon.illumination) }
      : realMoon;
  const weather =
    overrideMode === 'auto'
      ? weatherInput ?? makeDefaultWeather(sun.altitudeDeg > -2)
      : { ...(weatherInput ?? makeDefaultWeather(overrideMode === 'day')), kind: 'clear' as WeatherKind, cloudCover: 8, isDay: overrideMode === 'day' };

  let phase: DayPhase = 'day';
  if (overrideMode === 'day') phase = 'day';
  else if (overrideMode === 'night') phase = 'night';
  else if (sun.altitudeDeg >= 12) phase = 'day';
  else if (sun.altitudeDeg >= -1) phase = 'golden';
  else if (sun.altitudeDeg >= -8) phase = 'twilight';
  else phase = 'night';

  const activeBody: 'sun' | 'moon' =
    overrideMode === 'day' ? 'sun' : overrideMode === 'night' ? 'moon' : sun.altitudeDeg > -3 ? 'sun' : 'moon';
  const activePos = activeBody === 'sun' ? sun : moon;

  // MapLibre polar angle: 0° = directly overhead, 90° = horizon
  const clampedAlt = Math.max(8, Math.min(78, Math.abs(activePos.altitudeDeg) < 8 ? 14 : activePos.altitudeDeg));
  const polar = 90 - clampedAlt;
  const lightPosition: [number, number, number] = [1.35, activePos.azimuthDeg, polar];

  // Base light color & intensity by phase
  let lightColor = '#fff7e0';
  let lightIntensity = 0.48;
  let ambientTint = 'rgba(0, 0, 0, 0)';
  let hazeOpacity = 0;
  let hazeColor = '#cfe4f7';

  if (phase === 'day') {
    const k = Math.min(1, (sun.altitudeDeg - 12) / 38);
    lightColor = blendHex('#ffe3a8', '#fffaf0', k);
    lightIntensity = lerp(0.46, 0.56, k);
    ambientTint = 'rgba(255, 248, 224, 0.02)';
  } else if (phase === 'golden') {
    const k = Math.max(0, Math.min(1, (sun.altitudeDeg + 1) / 13));
    lightColor = blendHex('#ff9248', '#ffe0a3', k);
    lightIntensity = lerp(0.48, 0.54, k);
    ambientTint = `rgba(255, 138, 66, ${(0.18 - k * 0.1).toFixed(3)})`;
    hazeOpacity = 0.08;
    hazeColor = '#ffb47a';
  } else if (phase === 'twilight') {
    const k = Math.max(0, Math.min(1, (sun.altitudeDeg + 8) / 7));
    lightColor = blendHex('#6c8cff', '#d98f9e', k);
    lightIntensity = lerp(0.32, 0.44, k);
    ambientTint = `rgba(24, 34, 78, ${(0.34 - k * 0.14).toFixed(3)})`;
    hazeOpacity = 0.12;
    hazeColor = '#2b386b';
  } else {
    // Night — lit gently by real moon position & illumination
    const moonBoost = 0.18 + moon.illumination * 0.22;
    lightColor = '#9ab8ff';
    lightIntensity = moonBoost;
    ambientTint = 'rgba(10, 18, 46, 0.40)';
    hazeOpacity = 0.10;
    hazeColor = '#101b3d';
  }

  // Modulate lighting & atmosphere by real-time weather
  const cloudFactor = Math.min(1, weather.cloudCover / 100);
  if (weather.kind === 'cloudy') {
    lightColor = blendHex(lightColor, '#c8d2de', 0.35 * cloudFactor);
    lightIntensity *= lerp(1.0, 0.72, cloudFactor);
    ambientTint = phase === 'night' ? 'rgba(10, 16, 36, 0.46)' : `rgba(110, 126, 146, ${(0.12 * cloudFactor).toFixed(3)})`;
    hazeOpacity = Math.max(hazeOpacity, 0.08 * cloudFactor);
    hazeColor = phase === 'night' ? '#172033' : '#b8c4d1';
  } else if (weather.kind === 'fog') {
    lightColor = blendHex(lightColor, '#d6dde6', 0.55);
    lightIntensity *= 0.55;
    hazeOpacity = Math.max(hazeOpacity, 0.24);
    hazeColor = phase === 'night' ? '#1f2937' : '#d8e0e8';
  } else if (weather.kind === 'rain') {
    lightColor = blendHex(lightColor, '#9eb5cc', 0.5);
    lightIntensity *= 0.62;
    ambientTint = phase === 'night' ? 'rgba(8, 18, 40, 0.50)' : 'rgba(54, 78, 112, 0.18)';
    hazeOpacity = Math.max(hazeOpacity, 0.14);
    hazeColor = phase === 'night' ? '#0f1c33' : '#7b8fa6';
  } else if (weather.kind === 'storm') {
    lightColor = blendHex(lightColor, '#72859e', 0.65);
    lightIntensity *= 0.48;
    ambientTint = phase === 'night' ? 'rgba(6, 10, 26, 0.58)' : 'rgba(28, 38, 58, 0.30)';
    hazeOpacity = Math.max(hazeOpacity, 0.20);
    hazeColor = '#283246';
  } else if (weather.kind === 'snow') {
    lightColor = blendHex(lightColor, '#e6f0ff', 0.48);
    lightIntensity *= 0.78;
    ambientTint = phase === 'night' ? 'rgba(18, 28, 56, 0.36)' : 'rgba(218, 232, 250, 0.16)';
    hazeOpacity = Math.max(hazeOpacity, 0.16);
    hazeColor = phase === 'night' ? '#2c3d5e' : '#e2ebf5';
  }

  // 2D shadow cast opposite the sun/moon azimuth
  const oppRad = ((activePos.azimuthDeg + 180) % 360) * DEG2RAD;
  const shadowLen = Math.max(1.6, Math.min(7.5, 4.2 / Math.tan(Math.max(22, clampedAlt) * DEG2RAD)));
  const shadowOffset: [number, number] = [
    Math.round(Math.sin(oppRad) * shadowLen * 10) / 10,
    Math.round(-Math.cos(oppRad) * shadowLen * 10) / 10,
  ];
  const shadowOpacity =
    weather.kind === 'storm' || weather.kind === 'fog'
      ? 0.08
      : weather.kind === 'cloudy' || weather.kind === 'rain'
        ? 0.12
        : phase === 'night'
          ? 0.12
          : phase === 'golden'
            ? 0.24
            : 0.20;

  return {
    phase,
    activeBody,
    sun,
    moon,
    weather,
    localTimeText: formatTimeWithOffset(date, weather.utcOffsetSeconds),
    lightColor,
    lightIntensity,
    lightPosition,
    shadowOffset,
    shadowOpacity,
    ambientTint,
    hazeOpacity,
    hazeColor,
  };
}
