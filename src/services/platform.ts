import type { Coordinates, PlaceResult } from '../types/map';
import { LOCALE_MAP, type Locale } from '../i18n/translations';

/**
 * Platform abstraction layer supporting both Web browsers and native
 * Capacitor Android/iOS shells (`@capacitor/geolocation` accessed dynamically
 * so the web bundle stays dependency-free while APK builds get true native
 * runtime permission dialogs and GPS fixes).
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
  isNativeApp(): boolean;
  queryLocationPermission(): Promise<LocationPermissionState>;
  requestLocationPermission(): Promise<LocationPermissionState>;
  watchLocationPermission(onChange: (state: LocationPermissionState) => void): () => void;
  getCurrentPosition(): Promise<GeoPositionUpdate>;
  /** Must be called synchronously inside a user click/tap handler so Safari/Chrome always show the location permission dialog */
  requestLocationOnGesture(
    onSuccess: (pos: GeoPositionUpdate) => void,
    onError: (err: Error, code?: number | string) => void,
  ): void;
  watchPosition(
    onUpdate: (pos: GeoPositionUpdate) => void,
    onError: (err: Error) => void,
  ): string | number | null;
  clearWatch(watchId: string | number | null): void;
  speak(text: string, locale?: Locale, interrupt?: boolean): void;
  stopSpeech(): void;
  loadRecents(): PlaceResult[];
  saveRecents(items: PlaceResult[]): void;
}

interface CapacitorGeolocationPlugin {
  checkPermissions(): Promise<{ location?: string; coarseLocation?: string }>;
  requestPermissions(opts?: { permissions?: string[] }): Promise<{ location?: string; coarseLocation?: string }>;
  getCurrentPosition(opts?: {
    enableHighAccuracy?: boolean;
    timeout?: number;
    maximumAge?: number;
  }): Promise<{
    coords: {
      latitude: number;
      longitude: number;
      heading?: number | null;
      speed?: number | null;
      accuracy?: number;
    };
  }>;
  watchPosition(
    opts: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number },
    callback: (
      pos: {
        coords: {
          latitude: number;
          longitude: number;
          heading?: number | null;
          speed?: number | null;
          accuracy?: number;
        };
      } | null,
      err?: { message?: string; code?: string | number },
    ) => void,
  ): Promise<string>;
  clearWatch(opts: { id: string }): Promise<void>;
}

const RECENTS_STORAGE_KEY = 'craftnavi_recent_places_v1';
const MAX_RECENTS = 8;

function getCapacitorGeolocation(): CapacitorGeolocationPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { Geolocation?: CapacitorGeolocationPlugin };
    };
  }).Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins?.Geolocation ?? null;
}

function mapCapacitorPerm(raw?: string, coarse?: string): LocationPermissionState {
  if (raw === 'granted' || coarse === 'granted') return 'granted';
  if (raw === 'denied' && (!coarse || coarse === 'denied')) return 'denied';
  if (raw === 'prompt' || raw === 'prompt-with-rationale' || coarse === 'prompt') return 'prompt';
  return 'prompt';
}

function mapGeoError(err: GeolocationPositionError | { code?: number | string; message?: string }): Error {
  const code = err?.code;
  const msg = String(err?.message ?? '').toLowerCase();
  if (code === 1 || code === 'PERMISSION_DENIED') {
    return new Error('위치 권한이 차단/거부되었습니다. 브라우저 주소창 자물쇠(또는 기기 설정)에서 허용해 주세요.');
  }
  if (msg.includes('location services') || msg.includes('disabled')) {
    return new Error('기기의 위치 서비스(GPS)가 꺼져 있습니다. 위치 기능을 켜고 다시 시도해 주세요.');
  }
  if (code === 3 || code === 'TIMEOUT' || msg.includes('timeout')) {
    return new Error('위치 확인 시간이 초과되었습니다. GPS 신호가 잘 잡히는 곳에서 다시 시도해 주세요.');
  }
  return new Error('현재 위치를 확인할 수 없습니다. 브라우저/기기 위치 설정을 확인하거나 IP 기반 위치를 사용해 주세요.');
}

class HybridPlatformBridge implements PlatformBridge {
  get kind(): 'web' | 'native' {
    return this.isNativeApp() ? 'native' : 'web';
  }

  isNativeApp(): boolean {
    return getCapacitorGeolocation() !== null;
  }

  async queryLocationPermission(): Promise<LocationPermissionState> {
    const nativeGeo = getCapacitorGeolocation();
    if (nativeGeo) {
      try {
        const res = await nativeGeo.checkPermissions();
        return mapCapacitorPerm(res.location, res.coarseLocation);
      } catch {
        return 'prompt';
      }
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      return 'unavailable';
    }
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
      // Some WebViews / older Safari versions don't support permissions.query('geolocation')
    }
    return 'prompt';
  }

  async requestLocationPermission(): Promise<LocationPermissionState> {
    const nativeGeo = getCapacitorGeolocation();
    if (nativeGeo) {
      try {
        const cur = await nativeGeo.checkPermissions();
        const curState = mapCapacitorPerm(cur.location, cur.coarseLocation);
        if (curState === 'granted') return 'granted';
        const req = await nativeGeo.requestPermissions({
          permissions: ['location', 'coarseLocation'],
        });
        return mapCapacitorPerm(req.location, req.coarseLocation);
      } catch {
        return 'prompt';
      }
    }

    // On Web, calling getCurrentPosition triggers the browser permission prompt
    try {
      await this.getWebPosition({ enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
      return 'granted';
    } catch (err) {
      const next = await this.queryLocationPermission();
      if (next === 'denied') return 'denied';
      const msg = String((err as Error)?.message ?? '');
      if (msg.includes('거부') || msg.includes('차단')) return 'denied';
      return next;
    }
  }

  watchLocationPermission(onChange: (state: LocationPermissionState) => void): () => void {
    if (this.isNativeApp()) {
      return () => {};
    }
    if (
      typeof navigator === 'undefined' ||
      !('permissions' in navigator) ||
      typeof navigator.permissions.query !== 'function'
    ) {
      return () => {};
    }

    let cancelled = false;
    let statusRef: PermissionStatus | null = null;
    const handle = () => {
      if (cancelled || !statusRef) return;
      if (
        statusRef.state === 'granted' ||
        statusRef.state === 'prompt' ||
        statusRef.state === 'denied'
      ) {
        onChange(statusRef.state);
      }
    };

    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (cancelled) return;
        statusRef = status;
        handle();
        status.addEventListener('change', handle);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      statusRef?.removeEventListener('change', handle);
    };
  }

  private getWebPosition(options: PositionOptions): Promise<GeoPositionUpdate> {
    return new Promise((resolve, reject) => {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        reject(new Error('보안 연결(HTTPS)에서만 위치 정보(GPS)를 사용할 수 있습니다.'));
        return;
      }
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
        (err) => reject(err),
        options,
      );
    });
  }

  async getCurrentPosition(): Promise<GeoPositionUpdate> {
    const nativeGeo = getCapacitorGeolocation();
    if (nativeGeo) {
      try {
        const perm = await nativeGeo.checkPermissions();
        let state = mapCapacitorPerm(perm.location, perm.coarseLocation);
        if (state !== 'granted') {
          const req = await nativeGeo.requestPermissions({
            permissions: ['location', 'coarseLocation'],
          });
          state = mapCapacitorPerm(req.location, req.coarseLocation);
        }
        if (state !== 'granted') {
          throw new Error('위치 권한이 차단/거부되었습니다. 기기 설정 → 앱 → CraftNavi → 권한에서 위치를 허용해 주세요.');
        }

        // Try high-accuracy GPS first, fall back to network/fused location indoors
        try {
          const pos = await nativeGeo.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 5000,
          });
          return {
            coords: { lng: pos.coords.longitude, lat: pos.coords.latitude },
            heading: pos.coords.heading ?? null,
            speed: pos.coords.speed ?? null,
            accuracy: pos.coords.accuracy ?? 0,
          };
        } catch {
          const fallbackPos = await nativeGeo.getCurrentPosition({
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 60000,
          });
          return {
            coords: { lng: fallbackPos.coords.longitude, lat: fallbackPos.coords.latitude },
            heading: fallbackPos.coords.heading ?? null,
            speed: fallbackPos.coords.speed ?? null,
            accuracy: fallbackPos.coords.accuracy ?? 0,
          };
        }
      } catch (err) {
        throw mapGeoError(err as { code?: number | string; message?: string });
      }
    }

    // Web path: try high accuracy first, fall back to coarse/network fix on timeout or unavailable
    try {
      return await this.getWebPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      });
    } catch (err: any) {
      if (err?.code === 1) {
        throw mapGeoError(err);
      }
      try {
        return await this.getWebPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
      } catch (fallbackErr: any) {
        throw mapGeoError(fallbackErr);
      }
    }
  }

  requestLocationOnGesture(
    onSuccess: (pos: GeoPositionUpdate) => void,
    onError: (err: Error, code?: number | string) => void,
  ): void {
    const nativeGeo = getCapacitorGeolocation();
    if (nativeGeo) {
      this.getCurrentPosition()
        .then(onSuccess)
        .catch((err: Error) => {
          const isDenied = err.message.includes('차단') || err.message.includes('거부');
          onError(err, isDenied ? 1 : 2);
        });
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      onError(new Error('보안 연결(HTTPS)에서만 위치 정보(GPS)를 사용할 수 있습니다.'), 'INSECURE');
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      onError(new Error('이 브라우저에서는 위치 정보(GPS)를 지원하지 않습니다.'), 'UNAVAILABLE');
      return;
    }

    // Call synchronously inside the click/tap stack with zero awaits before it
    // so Chrome, Safari, Edge, Firefox & Samsung Internet ALWAYS show the prompt.
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSuccess({
          coords: { lng: pos.coords.longitude, lat: pos.coords.latitude },
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        if (err.code === 1) {
          onError(mapGeoError(err), 1);
          return;
        }
        // Retry once with coarse/network fix if high-accuracy timed out indoors
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => {
            onSuccess({
              coords: { lng: fallbackPos.coords.longitude, lat: fallbackPos.coords.latitude },
              heading: fallbackPos.coords.heading,
              speed: fallbackPos.coords.speed,
              accuracy: fallbackPos.coords.accuracy,
            });
          },
          (fallbackErr) => onError(mapGeoError(fallbackErr), fallbackErr.code),
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  watchPosition(
    onUpdate: (pos: GeoPositionUpdate) => void,
    onError: (err: Error) => void,
  ): string | number | null {
    const nativeGeo = getCapacitorGeolocation();
    if (nativeGeo) {
      let activeId: string | null = null;
      let stopped = false;
      nativeGeo
        .watchPosition(
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 2000 },
          (pos, err) => {
            if (stopped) return;
            if (err) {
              onError(mapGeoError(err));
              return;
            }
            if (!pos) return;
            onUpdate({
              coords: { lng: pos.coords.longitude, lat: pos.coords.latitude },
              heading: pos.coords.heading ?? null,
              speed: pos.coords.speed ?? null,
              accuracy: pos.coords.accuracy ?? 0,
            });
          },
        )
        .then((id) => {
          activeId = id;
          if (stopped && activeId) {
            nativeGeo.clearWatch({ id: activeId }).catch(() => {});
          }
        })
        .catch((err) => onError(mapGeoError(err)));
      // Return sentinel string; Capacitor clearWatch will be tracked via activeId closure
      const key = `cap:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      capWatchCleanups.set(key, () => {
        stopped = true;
        if (activeId) nativeGeo.clearWatch({ id: activeId }).catch(() => {});
      });
      return key;
    }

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
      (err) => onError(mapGeoError(err)),
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 2000,
      },
    );
  }

  clearWatch(watchId: string | number | null): void {
    if (watchId === null) return;
    if (typeof watchId === 'string') {
      const cleanup = capWatchCleanups.get(watchId);
      if (cleanup) {
        cleanup();
        capWatchCleanups.delete(watchId);
      }
      return;
    }
    if ('geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchId);
    }
  }

  private speechTimer: number | null = null;

  speak(text: string, locale: Locale = 'ko', interrupt = true): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (this.speechTimer !== null) {
        window.clearTimeout(this.speechTimer);
        this.speechTimer = null;
      }
      if (interrupt) {
        window.speechSynthesis.cancel();
      }

      const enqueue = () => {
        this.speechTimer = null;
        try {
          const bcp47 = LOCALE_MAP[locale].bcp47;
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = bcp47;
          utterance.rate = 1.06;
          utterance.pitch = 1.0;

          const voices = window.speechSynthesis.getVoices();
          const langPrefix = locale.toLowerCase();
          const matchedVoice =
            voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
            voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
          if (matchedVoice) utterance.voice = matchedVoice;

          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          window.speechSynthesis.speak(utterance);
        } catch {
          // Ignore synthesis errors in restricted/headless environments
        }
      };

      // Small 40ms gap after cancel() prevents Chrome/Android WebView from dropping the new utterance
      if (interrupt) {
        this.speechTimer = window.setTimeout(enqueue, 40);
      } else {
        enqueue();
      }
    } catch {
      // Ignore synthesis errors in restricted/headless environments
    }
  }

  stopSpeech(): void {
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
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

const capWatchCleanups = new Map<string, () => void>();

export const platform: PlatformBridge = new HybridPlatformBridge();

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
