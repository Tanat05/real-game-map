import { KOREAN_LANDMARKS } from '../data/koreanLandmarks';
import { LANDMARK_I18N, localizePlace, TRANSLATIONS, type Locale } from '../i18n/translations';
import type { Coordinates, PlaceResult } from '../types/map';

const NOMINATIM_SEARCH = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE = 'https://nominatim.openstreetmap.org/reverse';
const PHOTON_SEARCH = 'https://photon.komoot.io/api';

function matchLocalLandmarks(query: string, locale: Locale): PlaceResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return KOREAN_LANDMARKS.slice(0, 6).map((p) => localizePlace(p, locale));

  return KOREAN_LANDMARKS.filter((item) => {
    if (
      item.name.toLowerCase().includes(q) ||
      item.address.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q))
    ) {
      return true;
    }
    const i18n = LANDMARK_I18N[item.id];
    if (!i18n) return false;
    return Object.values(i18n).some(
      (meta) =>
        meta.name.toLowerCase().includes(q) ||
        meta.address.toLowerCase().includes(q) ||
        meta.category.toLowerCase().includes(q),
    );
  })
    .slice(0, 5)
    .map((p) => localizePlace(p, locale));
}

function deduplicatePlaces(items: PlaceResult[]): PlaceResult[] {
  const out: PlaceResult[] = [];
  for (const item of items) {
    const dup = out.some(
      (existing) =>
        existing.name === item.name &&
        Math.abs(existing.coords.lat - item.coords.lat) < 0.002 &&
        Math.abs(existing.coords.lng - item.coords.lng) < 0.002,
    );
    if (!dup) out.push(item);
  }
  return out;
}

function formatAddress(raw: string, locale: Locale): string {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== '대한민국' && s !== 'South Korea' && s !== '大韓民国' && s !== '韩国');
  if (locale === 'en') {
    return parts.slice(0, 4).join(', ');
  }
  return parts.reverse().slice(0, 4).join(' ');
}

export async function searchKoreanPlaces(
  query: string,
  biasCenter?: Coordinates,
  signal?: AbortSignal,
  locale: Locale = 'ko',
): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  const localMatches = matchLocalLandmarks(trimmed, locale);
  if (trimmed.length < 1) {
    return localMatches;
  }

  let remoteMatches: PlaceResult[] = [];

  // Primary: Nominatim constrained to South Korea with requested language
  try {
    const params = new URLSearchParams({
      format: 'json',
      'accept-language': locale,
      countrycodes: 'kr',
      limit: '6',
      addressdetails: '1',
      q: trimmed,
    });
    const res = await fetch(`${NOMINATIM_SEARCH}?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        remoteMatches = data.map((row: any, idx: number): PlaceResult => {
          const title =
            row.name ||
            row.display_name?.split(',')[0]?.trim() ||
            trimmed;
          return {
            id: `nom-${row.place_id ?? idx}`,
            name: title,
            address: formatAddress(row.display_name || '', locale),
            category: row.type || row.class,
            coords: {
              lng: parseFloat(row.lon),
              lat: parseFloat(row.lat),
            },
            source: 'nominatim',
          };
        });
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return localMatches;
  }

  // Fallback: Photon geocoder biased toward Korea
  if (remoteMatches.length === 0) {
    try {
      const params = new URLSearchParams({
        q: trimmed,
        limit: '6',
        lat: String(biasCenter?.lat ?? 37.5665),
        lon: String(biasCenter?.lng ?? 126.978),
        lang: locale === 'ko' ? 'default' : locale === 'ja' ? 'en' : locale === 'zh' ? 'en' : 'en',
      });
      const res = await fetch(`${PHOTON_SEARCH}?${params.toString()}`, { signal });
      if (res.ok) {
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        remoteMatches = features
          .filter((f: any) => !f?.properties?.countrycode || f.properties.countrycode === 'KR')
          .map((f: any, idx: number): PlaceResult => {
            const props = f.properties || {};
            const [lng, lat] = f.geometry?.coordinates || [126.978, 37.5665];
            const addressParts = [props.state, props.city, props.district, props.street]
              .filter(Boolean)
              .join(' ');
            return {
              id: `pho-${props.osm_id ?? idx}`,
              name: props.name || addressParts || trimmed,
              address: addressParts || props.country || 'South Korea',
              category: props.osm_value,
              coords: { lng, lat },
              source: 'photon',
            };
          });
      }
    } catch {
      // Return local matches only
    }
  }

  return deduplicatePlaces([...localMatches, ...remoteMatches]).slice(0, 8);
}

export async function reverseGeocode(
  coords: Coordinates,
  locale: Locale = 'ko',
): Promise<PlaceResult> {
  const defaultTitle = TRANSLATIONS[locale].popupDefaultTitle;
  const fallback: PlaceResult = {
    id: `pin-${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`,
    name: defaultTitle,
    address: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
    coords,
    source: 'pin',
  };

  try {
    const params = new URLSearchParams({
      format: 'json',
      'accept-language': locale,
      lat: String(coords.lat),
      lon: String(coords.lng),
      zoom: '18',
      addressdetails: '1',
    });
    const res = await fetch(`${NOMINATIM_REVERSE}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const addr = data?.address || {};
    const shortTitle =
      data?.name ||
      addr.building ||
      addr.amenity ||
      addr.road ||
      addr.neighbourhood ||
      addr.suburb ||
      defaultTitle;
    const fullAddress =
      formatAddress(data?.display_name || '', locale) || fallback.address;

    return {
      id: `pin-${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`,
      name: shortTitle,
      address: fullAddress,
      coords,
      source: 'pin',
    };
  } catch {
    return fallback;
  }
}
