import type { Coordinates, PlaceResult } from '../types/map';
import { LOCALE_MAP, type Locale } from '../i18n/translations';

/**
 * Platform abstraction layer so CraftNavi can run identically on the web
 * and later swap in Capacitor native plugins (@capacitor/geolocation,
 * @capacitor-community/text-to-speech, @capacitor/preferences) without
 * touching any UI components.
 */

export interface GeoPositionUpdate {
  coords: Coordinates;
  heading: number | null;
  speed: number | null;
  accuracy: number;
}

export type LocationPermissionState = 'granted' | 'prompt' | 'denied' | 'unavailable';

export interface PlatformBridge {
  readonly kind: 'web' | 'native';
  queryLocationPermission(): Promise<LocationPermissionState>;
  getCurrentPosition(): Promise<GeoPositionUpdate>;
  watchPosition(
    onUpdate: (pos: GeoPositionUpdate) => void,
    onError: (err: Error) => void,
  ): number | null;
  clearWatch(watchId: number | null): void;
  speak(text: string, locale?: Locale): void;
  stopSpeech(): void;
  loadRecents(): PlaceResult[];
  saveRecents(items: PlaceResult[]): void;
}

const RECENTS_STORAGE_KEY = 'craftnavi_recent_places_v1';
const MAX_RECENTS = 8;

class WebPlatformBridge implements PlatformBridge {
  readonly kind = 'web' as const;

  async queryLocationPermission(): Promise<LocationPermissionState> {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return 'unavailable';
    }
    try {
      if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
        const status = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
          return status.state;
        }
      }
    } catch {
      // Some WebViews don't implement permissions.query('geolocation')
    }
    return 'prompt';
  }

  getCurrentPosition(): Promise<GeoPositionUpdate> {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('이 브라우저에서는 위치 정보(GPS)를 지원하지 않습니다.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            coords: {
              lng: pos.coords.longitude,
              lat: pos.coords.latitude,
            },
            heading: pos.coords.heading,
            speed: pos.coords.speed,
            accuracy: pos.coords.accuracy,
          }),
        (err) => {
          const message =
            err.code === err.PERMISSION_DENIED
              ? '위치 권한이 거부되었습니다. 브라우저/앱 설정에서 허용해 주세요.'
              : err.code === err.TIMEOUT
                ? '위치 확인 시간이 초과되었습니다.'
                : '현재 위치를 확인할 수 없습니다.';
          reject(new Error(message));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 5000,
        },
      );
    });
  }

  watchPosition(
    onUpdate: (pos: GeoPositionUpdate) => void,
    onError: (err: Error) => void,
  ): number | null {
    if (!('geolocation' in navigator)) {
      onError(new Error('이 브라우저에서는 실시간 GPS를 지원하지 않습니다.'));
      return null;
    }
    return navigator.geolocation.watchPosition(
      (pos) =>
        onUpdate({
          coords: {
            lng: pos.coords.longitude,
            lat: pos.coords.latitude,
          },
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          accuracy: pos.coords.accuracy,
        }),
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? '위치 권한이 필요합니다.'
            : 'GPS 신호를 수신할 수 없습니다.';
        onError(new Error(message));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 2000,
      },
    );
  }

  clearWatch(watchId: number | null): void {
    if (watchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchId);
    }
  }

  speak(text: string, locale: Locale = 'ko'): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const bcp47 = LOCALE_MAP[locale].bcp47;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = bcp47;
      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const langPrefix = locale.toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (matchedVoice) utterance.voice = matchedVoice;

      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors in restricted/headless environments
    }
  }

  stopSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }

  loadRecents(): PlaceResult[] {
    try {
      const raw = window.localStorage.getItem(RECENTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENTS) : [];
    } catch {
      return [];
    }
  }

  saveRecents(items: PlaceResult[]): void {
    try {
      window.localStorage.setItem(
        RECENTS_STORAGE_KEY,
        JSON.stringify(items.slice(0, MAX_RECENTS)),
      );
    } catch {
      // Ignore quota errors
    }
  }
}

export const platform: PlatformBridge = new WebPlatformBridge();

export function pushRecentPlace(place: PlaceResult): PlaceResult[] {
  const existing = platform.loadRecents();
  const deduped = existing.filter(
    (item) =>
      item.id !== place.id &&
      !(
        item.name === place.name &&
        Math.abs(item.coords.lat - place.coords.lat) < 0.0002 &&
        Math.abs(item.coords.lng - place.coords.lng) < 0.0002
      ),
  );
  const next = [place, ...deduped].slice(0, MAX_RECENTS);
  platform.saveRecents(next);
  return next;
}
