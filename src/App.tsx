import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapCanvas, type MapCanvasHandle } from './components/MapCanvas';
import { SearchNavPanel } from './components/SearchNavPanel';
import { NavigationHud } from './components/NavigationHud';
import { MapControls } from './components/MapControls';
import { SettingsPage } from './components/SettingsPage';
import { CarPlayView } from './components/CarPlayView';
import { WeatherOverlay } from './components/WeatherOverlay';
import { getThemePack } from './textures/themePacks';
import {
  clearSavedResourcePack,
  loadMinecraftResourcePackZip,
  loadSavedResourcePack,
  saveResourcePackFile,
  type LoadedResourcePack,
} from './textures/resourcePackLoader';
import {
  DEFAULT_DESTINATION,
  DEFAULT_ORIGIN,
} from './data/koreanLandmarks';
import {
  detectInitialLocale,
  localizePlace,
  saveLocale,
  TRANSLATIONS,
  type Locale,
} from './i18n/translations';
import {
  platform,
  pushRecentPlace,
  type LocationPermissionState,
} from './services/platform';
import {
  fetchRoute,
  findNearestDistanceAlongRoute,
  interpolateAlongRoute,
} from './services/routing';
import {
  computeEnvironmentState,
  fetchLiveWeather,
  type EnvironmentState,
  type LiveWeatherData,
  type WeatherKind,
} from './services/environment';
import { detectRegionBiome, REGION_PROFILES } from './map/regionalStyle';
import { fetchIpLocation } from './services/ipLocation';
import {
  DEFAULT_DISPLAY_SETTINGS,
  type LiveNavState,
  type MapDisplaySettings,
  type PlaceResult,
  type RouteData,
  type SimulationSpeed,
  type ThemeId,
  type TimeOfDayMode,
  type TravelMode,
} from './types/map';

const TIME_MODE_STORAGE_KEY = 'craftnavi_time_mode_v1';

const WEATHER_LABELS: Record<Locale, Record<WeatherKind, string>> = {
  ko: { clear: '맑음', cloudy: '흐림', fog: '안개', rain: '비', snow: '눈', storm: '뇌우' },
  en: { clear: 'Clear', cloudy: 'Cloudy', fog: 'Fog', rain: 'Rain', snow: 'Snow', storm: 'Storm' },
  ja: { clear: '晴れ', cloudy: '曇り', fog: '霧', rain: '雨', snow: '雪', storm: '雷雨' },
  zh: { clear: '晴', cloudy: '多云', fog: '雾', rain: '雨', snow: '雪', storm: '雷暴' },
};

function getEnvironmentIcon(env: EnvironmentState): string {
  switch (env.weather.kind) {
    case 'storm':
      return '⛈️';
    case 'rain':
      return '🌧️';
    case 'snow':
      return '🌨️';
    case 'fog':
      return '🌫️';
    case 'cloudy':
      return '☁️';
    default:
      if (env.phase === 'night') return '🌙';
      if (env.phase === 'twilight' || env.phase === 'golden') return '🌅';
      return '☀️';
  }
}

function formatEnvStatusText(env: EnvironmentState, locale: Locale): string {
  const icon = getEnvironmentIcon(env);
  const wLabel = WEATHER_LABELS[locale][env.weather.kind];
  const altDeg = Math.round(
    env.activeBody === 'sun' ? env.sun.altitudeDeg : env.moon.altitudeDeg,
  );
  const bodyLabel: Record<Locale, { sun: string; moon: string }> = {
    ko: { sun: `태양 고도 ${altDeg}°`, moon: `달 고도 ${altDeg}°` },
    en: { sun: `Sun ${altDeg}°`, moon: `Moon ${altDeg}°` },
    ja: { sun: `太陽高度 ${altDeg}°`, moon: `月高度 ${altDeg}°` },
    zh: { sun: `太阳高度 ${altDeg}°`, moon: `月球高度 ${altDeg}°` },
  };
  return `${icon} ${wLabel} · ${env.localTimeText} · ${env.weather.temperatureC}°C · ${bodyLabel[locale][env.activeBody]}`;
}

const INITIAL_NAV_STATE: LiveNavState = {
  status: 'idle',
  position: null,
  bearing: 0,
  currentStepIndex: 0,
  distanceToNextTurn: 0,
  traveledDistance: 0,
  remainingDistance: 0,
  remainingSeconds: 0,
  speedMetersPerSec: 0,
  followCamera: true,
};

function findStepIndexForDistance(route: RouteData, distMeters: number): number {
  for (let i = 0; i < route.steps.length; i++) {
    const s = route.steps[i];
    if (distMeters < s.endDistanceMeters || i === route.steps.length - 1) {
      return i;
    }
  }
  return 0;
}

function formatTurnVoicePrompt(
  instruction: string,
  stage: '300m' | '100m' | 'now',
  locale: Locale,
): string {
  if (stage === '300m') {
    if (locale === 'ko') return `약 300미터 앞, ${instruction}`;
    if (locale === 'ja') return `およそ300メートル先、${instruction}`;
    if (locale === 'zh') return `约300米后，${instruction}`;
    return `In 300 meters, ${instruction}`;
  }
  if (stage === '100m') {
    if (locale === 'ko') return `약 100미터 앞, ${instruction}`;
    if (locale === 'ja') return `およそ100メートル先、${instruction}`;
    if (locale === 'zh') return `约100米后，${instruction}`;
    return `In 100 meters, ${instruction}`;
  }
  if (locale === 'ko') return `잠시 후, ${instruction}`;
  if (locale === 'ja') return `まもなく、${instruction}`;
  if (locale === 'zh') return `前方即将，${instruction}`;
  return `Now, ${instruction}`;
}

export default function App() {
  const mapRef = useRef<MapCanvasHandle | null>(null);

  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const t = TRANSLATIONS[locale];

  const [is3D, setIs3D] = useState(true);
  const [customPack, setCustomPack] = useState<LoadedResourcePack | null>(null);
  const [loadingPack, setLoadingPack] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [carPlayMode, setCarPlayMode] = useState(false);
  const [gpsPermission, setGpsPermission] = useState<LocationPermissionState>('prompt');
  const [displaySettings, setDisplaySettings] = useState<MapDisplaySettings>(() => {
    try {
      const raw = window.localStorage.getItem('craftnavi_display_settings_v1');
      if (raw) return { ...DEFAULT_DISPLAY_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // Fallback to defaults
    }
    return DEFAULT_DISPLAY_SETTINGS;
  });

  const handleChangeDisplaySettings = useCallback((next: MapDisplaySettings) => {
    setDisplaySettings(next);
    try {
      window.localStorage.setItem('craftnavi_display_settings_v1', JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const [timeOfDayMode, setTimeOfDayMode] = useState<TimeOfDayMode>(() => {
    try {
      const raw = window.localStorage.getItem(TIME_MODE_STORAGE_KEY);
      if (raw === 'auto' || raw === 'day' || raw === 'night') return raw;
    } catch {
      // Default to auto
    }
    return 'auto';
  });
  const [liveWeather, setLiveWeather] = useState<LiveWeatherData | null>(null);
  const [envNow, setEnvNow] = useState<Date>(() => new Date());

  const handleChangeTimeOfDayMode = useCallback((next: TimeOfDayMode) => {
    setTimeOfDayMode(next);
    try {
      window.localStorage.setItem(TIME_MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const [origin, setOrigin] = useState<PlaceResult | null>(null);
  const [destination, setDestination] = useState<PlaceResult | null>(null);
  const [mode, setMode] = useState<TravelMode>('driving');
  const [route, setRoute] = useState<RouteData | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [recentPlaces, setRecentPlaces] = useState<PlaceResult[]>(() => platform.loadRecents());

  const [liveNav, setLiveNav] = useState<LiveNavState>(INITIAL_NAV_STATE);
  const [simSpeed, setSimSpeed] = useState<SimulationSpeed>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [viewport, setViewport] = useState({
    lng: 126.9769,
    lat: 37.5712,
    zoom: 16.0,
    bearing: -12,
  });

  // Update real-time astronomical sun/moon clock once per minute in Auto mode
  useEffect(() => {
    if (timeOfDayMode !== 'auto') return;
    setEnvNow(new Date());
    const id = window.setInterval(() => {
      setEnvNow(new Date());
    }, 60_000);
    return () => window.clearInterval(id);
  }, [timeOfDayMode]);

  // Fetch live weather from Open-Meteo (free, keyless, CORS) per 0.1° cell in Auto mode
  const weatherLatKey = Math.round(viewport.lat * 10) / 10;
  const weatherLngKey = Math.round(viewport.lng * 10) / 10;
  useEffect(() => {
    if (timeOfDayMode !== 'auto') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const data = await fetchLiveWeather(
        { lat: weatherLatKey, lng: weatherLngKey },
        controller.signal,
      );
      if (data && !controller.signal.aborted) {
        setLiveWeather(data);
      }
    }, 600);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [timeOfDayMode, weatherLatKey, weatherLngKey]);

  const environment = useMemo(
    () =>
      computeEnvironmentState(
        { lng: viewport.lng, lat: viewport.lat },
        envNow,
        liveWeather,
        timeOfDayMode,
      ),
    [timeOfDayMode, viewport.lng, viewport.lat, envNow, liveWeather],
  );

  const themeId: ThemeId =
    timeOfDayMode === 'day'
      ? 'minecraft-overworld'
      : timeOfDayMode === 'night'
        ? 'minecraft-night'
        : environment.phase === 'night'
          ? 'minecraft-night'
          : 'minecraft-overworld';

  const baseTheme = useMemo(() => getThemePack(themeId), [themeId]);
  const theme = useMemo(() => {
    if (!customPack) return baseTheme;
    const mergedAnimated = { ...(baseTheme.animatedTextures ?? {}) };
    for (const key of Object.keys(customPack.overrides) as Array<keyof typeof customPack.overrides>) {
      delete mergedAnimated[key];
    }
    Object.assign(mergedAnimated, customPack.animatedOverrides);
    return {
      ...baseTheme,
      textures: { ...baseTheme.textures, ...customPack.overrides },
      animatedTextures: mergedAnimated,
    };
  }, [baseTheme, customPack]);

  const envStatusText = useMemo(
    () => formatEnvStatusText(environment, locale),
    [environment, locale],
  );

  const simDistRef = useRef(0);
  const lastSpokenStepRef = useRef(-1);
  const spokenStagesRef = useRef<Set<string>>(new Set());
  const gpsWatchRef = useRef<string | number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autoPromptedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const [gpsPromptDismissed, setGpsPromptDismissed] = useState(false);
  const userDraggedRef = useRef(false);

  // Check GPS permission, listen for live changes, and center the initial map
  // on exact GPS (if granted / native) or free IP geolocation fallback.
  useEffect(() => {
    if (autoPromptedRef.current) return;
    autoPromptedRef.current = true;
    let cancelled = false;

    const unsubscribe = platform.watchLocationPermission((state) => {
      if (!cancelled) setGpsPermission(state);
    });

    const centerViaIp = async () => {
      const ipLoc = await fetchIpLocation();
      if (cancelled || !ipLoc || userDraggedRef.current) return;
      mapRef.current?.flyTo(ipLoc.coords, 14.5, is3D ? 48 : 0);
    };

    (async () => {
      const state = await platform.queryLocationPermission();
      if (cancelled) return;
      setGpsPermission(state);

      if (platform.isNativeApp() && state !== 'unavailable' && state !== 'denied') {
        const next = state === 'granted' ? 'granted' : await platform.requestLocationPermission();
        if (cancelled) return;
        setGpsPermission(next);
        if (next === 'granted') {
          try {
            const pos = await platform.getCurrentPosition();
            if (!cancelled) {
              setLiveNav((prev) =>
                prev.status === 'idle'
                  ? { ...prev, position: pos.coords, bearing: pos.heading ?? prev.bearing }
                  : prev,
              );
              if (!userDraggedRef.current) {
                mapRef.current?.flyTo(pos.coords, 16.0, is3D ? 55 : 0);
              }
            }
            return;
          } catch {
            // Fall through to IP centering
          }
        }
        await centerViaIp();
        return;
      }

      if (state === 'granted') {
        try {
          const pos = await platform.getCurrentPosition();
          if (cancelled) return;
          setLiveNav((prev) =>
            prev.status === 'idle'
              ? { ...prev, position: pos.coords, bearing: pos.heading ?? prev.bearing }
              : prev,
          );
          if (!userDraggedRef.current) {
            mapRef.current?.flyTo(pos.coords, 16.0, is3D ? 55 : 0);
          }
          return;
        } catch {
          // Fall through to IP centering
        }
      }

      // Immediately show user's approximate region based on IP while waiting for GPS consent
      await centerViaIp();
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Keep <html lang> and document title synced with active locale
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.pageTitle;
  }, [locale, t.pageTitle]);

  // Sync dynamic CSS theme accent variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.palette.uiAccent);
    root.style.setProperty('--accent-dark', theme.palette.uiAccentDark);
    root.style.setProperty('--accent-text', theme.palette.uiAccentText);
  }, [theme]);

  // Keyboard shortcuts 1–5 for quick theme / view switching
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === '1') handleChangeTimeOfDayMode('auto');
      else if (e.key === '2') handleChangeTimeOfDayMode('day');
      else if (e.key === '3') handleChangeTimeOfDayMode('night');
      else if (e.key === '5') setIs3D((v) => !v);
      else if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChangeTimeOfDayMode]);

  const stopNavigation = useCallback(() => {
    platform.clearWatch(gpsWatchRef.current);
    gpsWatchRef.current = null;
    platform.stopSpeech();
    lastSpokenStepRef.current = -1;
    spokenStagesRef.current.clear();
    setLiveNav(INITIAL_NAV_STATE);
  }, []);

  const handleFindRoute = useCallback(
    async (
      overrideOrigin?: PlaceResult,
      overrideDest?: PlaceResult,
      overrideMode?: TravelMode,
      overrideLocale?: Locale,
    ) => {
      const o = overrideOrigin ?? origin;
      const d = overrideDest ?? destination;
      const m = overrideMode ?? mode;
      const loc = overrideLocale ?? locale;
      const tr = TRANSLATIONS[loc];
      if (!o || !d) return;

      stopNavigation();
      setIsRouting(true);
      setRouteError(null);

      try {
        const result = await fetchRoute(o, d, m, loc);
        setRoute(result);
        setRecentPlaces(pushRecentPlace(d));
        mapRef.current?.fitRoute(result);
        showToast(tr.toastRouteReady(result.provider));
      } catch (err: any) {
        setRoute(null);
        setRouteError(err?.message || tr.toastRouteError);
      } finally {
        setIsRouting(false);
      }
    },
    [origin, destination, mode, locale, stopNavigation, showToast],
  );

  const handleChangeLocale = useCallback(
    (nextLocale: Locale) => {
      setLocale(nextLocale);
      saveLocale(nextLocale);
      const nextOrigin = origin ? localizePlace(origin, nextLocale) : null;
      const nextDest = destination ? localizePlace(destination, nextLocale) : null;
      setOrigin(nextOrigin);
      setDestination(nextDest);
      showToast(TRANSLATIONS[nextLocale].langSwitched);
      if (nextOrigin && nextDest && route) {
        handleFindRoute(nextOrigin, nextDest, mode, nextLocale);
      }
    },
    [origin, destination, route, mode, handleFindRoute, showToast],
  );

  const handleChangeMode = useCallback(
    (nextMode: TravelMode) => {
      setMode(nextMode);
      if (origin && destination && route) {
        handleFindRoute(origin, destination, nextMode);
      }
    },
    [origin, destination, route, handleFindRoute],
  );

  const handleSwapPlaces = useCallback(() => {
    const prevO = origin;
    const prevD = destination;
    setOrigin(prevD);
    setDestination(prevO);
    if (prevO && prevD && route) {
      handleFindRoute(prevD, prevO, mode);
    }
  }, [origin, destination, route, mode, handleFindRoute]);

  const handleStartSimulation = useCallback(() => {
    if (!route || route.geometry.length < 2) return;
    platform.clearWatch(gpsWatchRef.current);
    gpsWatchRef.current = null;
    simDistRef.current = 0;
    lastSpokenStepRef.current = 0;
    spokenStagesRef.current.clear();

    const startPt = interpolateAlongRoute(route.geometry, route.cumulativeDistances, 0);
    const firstStep = route.steps[0];
    const simBaseSpeed = mode === 'walking' ? 1.6 : mode === 'cycling' ? 5.5 : 14;
    setLiveNav({
      status: 'simulating',
      position: { lng: startPt.lng, lat: startPt.lat },
      bearing: startPt.bearing,
      currentStepIndex: 0,
      distanceToNextTurn: firstStep?.endDistanceMeters ?? route.distanceMeters,
      traveledDistance: 0,
      remainingDistance: route.distanceMeters,
      remainingSeconds: route.durationSeconds,
      speedMetersPerSec: simBaseSpeed * simSpeed,
      followCamera: true,
    });

    if (voiceEnabled && firstStep?.instruction) {
      platform.speak(t.simStartSpeech(firstStep.instruction), locale);
    }
  }, [route, mode, simSpeed, voiceEnabled, t, locale]);

  const handleStartGpsNav = useCallback(async () => {
    if (!route) return;
    stopNavigation();
    spokenStagesRef.current.clear();

    try {
      const initial = await platform.getCurrentPosition();
      setGpsPermission('granted');
      const nearest = findNearestDistanceAlongRoute(
        route.geometry,
        route.cumulativeDistances,
        initial.coords,
      );
      const stepIdx = findStepIndexForDistance(route, nearest.distanceMeters);
      const remaining = Math.max(0, route.distanceMeters - nearest.distanceMeters);
      const ratio = route.distanceMeters > 0 ? remaining / route.distanceMeters : 0;

      setLiveNav({
        status: 'gps',
        position: initial.coords,
        bearing:
          typeof initial.heading === 'number' && Number.isFinite(initial.heading) && (initial.speed ?? 0) > 1
            ? initial.heading
            : nearest.bearing,
        currentStepIndex: stepIdx,
        distanceToNextTurn: Math.max(
          0,
          (route.steps[stepIdx]?.endDistanceMeters ?? route.distanceMeters) -
            nearest.distanceMeters,
        ),
        traveledDistance: nearest.distanceMeters,
        remainingDistance: remaining,
        remainingSeconds: route.durationSeconds * ratio,
        speedMetersPerSec: initial.speed ?? 0,
        followCamera: true,
      });

      if (voiceEnabled) {
        platform.speak(t.gpsStartSpeech, locale);
      }

      gpsWatchRef.current = platform.watchPosition(
        (pos) => {
          const snap = findNearestDistanceAlongRoute(
            route.geometry,
            route.cumulativeDistances,
            pos.coords,
          );
          const idx = findStepIndexForDistance(route, snap.distanceMeters);
          const rem = Math.max(0, route.distanceMeters - snap.distanceMeters);
          const r = route.distanceMeters > 0 ? rem / route.distanceMeters : 0;
          const arrived = rem < 25;

          setLiveNav((prev) => ({
            ...prev,
            status: arrived ? 'arrived' : 'gps',
            position: pos.coords,
            bearing:
              typeof pos.heading === 'number' && Number.isFinite(pos.heading) && (pos.speed ?? 0) > 1
                ? pos.heading
                : snap.bearing || prev.bearing,
            currentStepIndex: idx,
            distanceToNextTurn: Math.max(
              0,
              (route.steps[idx]?.endDistanceMeters ?? route.distanceMeters) -
                snap.distanceMeters,
            ),
            traveledDistance: snap.distanceMeters,
            remainingDistance: rem,
            remainingSeconds: route.durationSeconds * r,
            speedMetersPerSec: pos.speed ?? 0,
          }));

          if (voiceEnabled) {
            const nextStep = route.steps[idx + 1];
            const distToNext = Math.max(
              0,
              (route.steps[idx]?.endDistanceMeters ?? route.distanceMeters) -
                snap.distanceMeters,
            );
            if (nextStep?.instruction) {
              const stage: '300m' | '100m' | 'now' | null =
                distToNext <= 35
                  ? 'now'
                  : distToNext <= 120
                    ? '100m'
                    : distToNext <= 320
                      ? '300m'
                      : null;
              if (stage) {
                const key = `${idx}:${stage}`;
                if (!spokenStagesRef.current.has(key)) {
                  spokenStagesRef.current.add(key);
                  platform.speak(
                    formatTurnVoicePrompt(nextStep.instruction, stage, locale),
                    locale,
                  );
                }
              }
            }
          }
        },
        (err) => {
          showToast(err.message);
        },
      );
    } catch (err: any) {
      const nextState = await platform.queryLocationPermission();
      setGpsPermission(nextState);
      showToast(t.toastGpsFallback(err?.message || t.geoUnknown));
    }
  }, [route, stopNavigation, voiceEnabled, showToast, t, locale]);

  // Smooth requestAnimationFrame simulation loop
  useEffect(() => {
    if (liveNav.status !== 'simulating' || !route) return;

    const totalLen =
      route.cumulativeDistances[route.cumulativeDistances.length - 1] ||
      route.distanceMeters;
    // Realistic city speeds in m/s: driving ~50km/h, cycling ~20km/h, walking ~5.8km/h
    const baseSpeed = mode === 'walking' ? 1.6 : mode === 'cycling' ? 5.5 : 14;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (ts: number) => {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;

      simDistRef.current += baseSpeed * simSpeed * dt;
      const dist = Math.min(totalLen, simDistRef.current);
      const pos = interpolateAlongRoute(
        route.geometry,
        route.cumulativeDistances,
        dist,
      );
      const stepIdx = findStepIndexForDistance(route, dist);
      const currentStep = route.steps[stepIdx];
      const nextTurnDist = currentStep
        ? Math.max(0, currentStep.endDistanceMeters - dist)
        : 0;
      const remaining = Math.max(0, totalLen - dist);
      const ratio = totalLen > 0 ? remaining / totalLen : 0;
      const arrived = dist >= totalLen;

      if (voiceEnabled) {
        const nextStep = route.steps[stepIdx + 1];
        if (nextStep?.instruction) {
          const stage: '300m' | '100m' | 'now' | null =
            nextTurnDist <= 35
              ? 'now'
              : nextTurnDist <= 120
                ? '100m'
                : nextTurnDist <= 320
                  ? '300m'
                  : null;
          if (stage) {
            const key = `${stepIdx}:${stage}`;
            if (!spokenStagesRef.current.has(key)) {
              spokenStagesRef.current.add(key);
              platform.speak(
                formatTurnVoicePrompt(nextStep.instruction, stage, locale),
                locale,
              );
            }
          }
        }
      }

      setLiveNav((prev) => ({
        ...prev,
        status: arrived ? 'arrived' : 'simulating',
        position: { lng: pos.lng, lat: pos.lat },
        bearing: pos.bearing,
        currentStepIndex: stepIdx,
        distanceToNextTurn: nextTurnDist,
        traveledDistance: dist,
        remainingDistance: remaining,
        remainingSeconds: route.durationSeconds * ratio,
        speedMetersPerSec: baseSpeed * simSpeed,
      }));

      if (arrived) {
        if (voiceEnabled) {
          platform.speak(t.arrivedSpeech(route.destination.name), locale);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [liveNav.status, route, mode, simSpeed, voiceEnabled, locale, t]);

  useEffect(() => {
    return () => {
      platform.clearWatch(gpsWatchRef.current);
      platform.stopSpeech();
    };
  }, []);

  // Continuously update player position & heading in real time when GPS permission is granted
  const lastLiveFixRef = useRef<{ lng: number; lat: number } | null>(null);
  useEffect(() => {
    if (gpsPermission !== 'granted' || liveNav.status !== 'idle') return;
    const watchId = platform.watchPosition(
      (pos) => {
        let nextBearing: number | null =
          typeof pos.heading === 'number' && Number.isFinite(pos.heading)
            ? pos.heading
            : null;
        if (nextBearing === null && lastLiveFixRef.current) {
          const prev = lastLiveFixRef.current;
          const dLat = (pos.coords.lat - prev.lat) * 111320;
          const dLng = (pos.coords.lng - prev.lng) * 111320 * Math.cos((pos.coords.lat * Math.PI) / 180);
          if (Math.hypot(dLng, dLat) >= 2.5) {
            nextBearing = ((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
          }
        }
        lastLiveFixRef.current = pos.coords;
        setLiveNav((prev) =>
          prev.status === 'idle'
            ? {
                ...prev,
                position: pos.coords,
                bearing: nextBearing ?? prev.bearing,
              }
            : prev,
        );
      },
      () => {
        // Ignore transient GPS timeout/signal errors while idle
      },
    );
    return () => {
      platform.clearWatch(watchId);
    };
  }, [gpsPermission, liveNav.status]);

  const handleLocateMe = useCallback(() => {
    platform.requestLocationOnGesture(
      (pos) => {
        setGpsPermission('granted');
        setGpsPromptDismissed(true);
        setLiveNav((prev) => ({
          ...prev,
          position: pos.coords,
          bearing: pos.heading ?? prev.bearing,
        }));
        mapRef.current?.flyTo(pos.coords, 16.2, is3D ? 55 : 0);
        showToast(t.toastLocated);
      },
      (err, code) => {
        if (code === 1) {
          setGpsPermission('denied');
          setGpsPromptDismissed(true);
        } else {
          platform.queryLocationPermission().then(setGpsPermission).catch(() => {});
        }
        showToast(err?.message || t.toastLocateFail);
      },
    );
  }, [is3D, t, showToast]);

  // Auto-restore locally saved Minecraft .zip/.jar resource pack on startup
  useEffect(() => {
    let cancelled = false;
    loadSavedResourcePack().then((pack) => {
      if (pack && !cancelled) setCustomPack(pack);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUploadResourcePack = useCallback(
    async (file: File) => {
      setLoadingPack(true);
      try {
        const pack = await loadMinecraftResourcePackZip(file);
        setCustomPack(pack);
        void saveResourcePackFile(file);
        const msgByLocale: Record<Locale, string> = {
          ko: `리소스팩 적용·저장됨: ${pack.name} (${pack.matchedBlocks}종 블록)`,
          en: `Resource pack loaded & saved: ${pack.name} (${pack.matchedBlocks} blocks)`,
          ja: `リソースパック適用・保存: ${pack.name} (${pack.matchedBlocks}種)`,
          zh: `已加载并保存材质包: ${pack.name} (${pack.matchedBlocks} 种方块)`,
        };
        showToast(msgByLocale[locale]);
      } catch (err: any) {
        const noTex = err?.message === 'NO_MINECRAFT_TEXTURES';
        const errByLocale: Record<Locale, string> = noTex
          ? {
              ko: '파일 내부에서 마인크래프트 블록 텍스처를 찾지 못했습니다 (textures/block/*.png)',
              en: 'No Minecraft block textures found in archive (textures/block/*.png)',
              ja: 'ファイル内にマイクラブロックテクスチャが見つかりません (textures/block/*.png)',
              zh: '文件中未找到 Minecraft 方块贴图 (textures/block/*.png)',
            }
          : {
              ko: `리소스팩 불러오기 실패: ${err?.message || '알 수 없는 오류'}`,
              en: `Failed to load resource pack: ${err?.message || 'Unknown error'}`,
              ja: `リソースパック読み込み失敗: ${err?.message || '不明なエラー'}`,
              zh: `材质包加载失败: ${err?.message || '未知错误'}`,
            };
        showToast(errByLocale[locale]);
      } finally {
        setLoadingPack(false);
      }
    },
    [locale, showToast],
  );

  const handleResetResourcePack = useCallback(() => {
    setCustomPack(null);
    void clearSavedResourcePack();
    const msgByLocale: Record<Locale, string> = {
      ko: '기본 블록 텍스처로 복원되었습니다',
      en: 'Restored default block textures',
      ja: 'デフォルトのブロックテクスチャに戻しました',
      zh: '已恢复默认方块贴图',
    };
    showToast(msgByLocale[locale]);
  }, [locale, showToast]);

  const isNavigating = liveNav.status !== 'idle';

  const blockX = Math.round((viewport.lng - 126.9769) * 88000);
  const blockZ = Math.round((37.5712 - viewport.lat) * 111000);

  return (
    <main className={`app-root ${theme.isDark ? 'dark-ui' : ''} ${isNavigating ? 'is-navigating' : ''}`}>
      <MapCanvas
        ref={mapRef}
        theme={theme}
        is3D={is3D}
        locale={locale}
        displaySettings={displaySettings}
        environment={environment}
        origin={origin}
        destination={destination}
        route={route}
        liveNav={liveNav}
        onSelectOrigin={(place) => {
          setOrigin(place);
          showToast(t.toastOriginSet(place.name));
        }}
        onSelectDestination={(place) => {
          setDestination(place);
          showToast(t.toastDestSet(place.name));
          if (origin) {
            handleFindRoute(origin, place, mode);
          }
        }}
        onViewportChange={setViewport}
        onUserDragMap={() => {
          userDraggedRef.current = true;
          if (liveNav.followCamera && isNavigating) {
            setLiveNav((prev) => ({ ...prev, followCamera: false }));
          }
        }}
      />

      <WeatherOverlay
        environment={environment}
        enabled={timeOfDayMode === 'auto' || timeOfDayMode === 'night'}
      />

      {carPlayMode ? (
        <CarPlayView
          route={route}
          liveNav={liveNav}
          simSpeed={simSpeed}
          voiceEnabled={voiceEnabled}
          is3D={is3D}
          locale={locale}
          onStartSampleRoute={() =>
            handleFindRoute(
              localizePlace(DEFAULT_ORIGIN, locale),
              localizePlace(DEFAULT_DESTINATION, locale),
              'driving',
            )
          }
          onStartSim={handleStartSimulation}
          onStartGps={handleStartGpsNav}
          onTogglePause={() => {
            setLiveNav((prev) => ({
              ...prev,
              status: prev.status === 'paused' ? 'simulating' : 'paused',
            }));
          }}
          onChangeSpeed={setSimSpeed}
          onToggleVoice={() => {
            setVoiceEnabled((v) => {
              if (v) platform.stopSpeech();
              return !v;
            });
          }}
          onToggle3D={() => setIs3D((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitCarPlay={() => setCarPlayMode(false)}
        />
      ) : (
        <>
          <SearchNavPanel
            origin={origin}
            destination={destination}
            mode={mode}
            route={route}
            isRouting={isRouting}
            routeError={routeError}
            mapCenter={{ lng: viewport.lng, lat: viewport.lat }}
            recentPlaces={recentPlaces}
            activeStepIndex={liveNav.currentStepIndex}
            isNavigating={isNavigating}
            locale={locale}
            onChangeOrigin={setOrigin}
            onChangeDestination={setDestination}
            onSwapPlaces={handleSwapPlaces}
            onChangeMode={handleChangeMode}
            onFindRoute={handleFindRoute}
            onStartSimulation={handleStartSimulation}
            onStartGpsNav={handleStartGpsNav}
            onFocusPlace={(place) => {
              mapRef.current?.flyTo(place.coords, 16.0);
            }}
            onFocusStep={(coords, index) => {
              setLiveNav((prev) => ({ ...prev, currentStepIndex: index }));
              mapRef.current?.flyTo(coords, 17.0);
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onEnterCarPlay={() => setCarPlayMode(true)}
          />

          {isNavigating && route && (
            <NavigationHud
              route={route}
              liveNav={liveNav}
              simSpeed={simSpeed}
              voiceEnabled={voiceEnabled}
              locale={locale}
              onToggleVoice={() => {
                setVoiceEnabled((v) => {
                  if (v) platform.stopSpeech();
                  return !v;
                });
              }}
              onChangeSpeed={setSimSpeed}
              onTogglePause={() => {
                setLiveNav((prev) => ({
                  ...prev,
                  status: prev.status === 'paused' ? 'simulating' : 'paused',
                }));
              }}
              onToggleFollow={() => {
                setLiveNav((prev) => ({ ...prev, followCamera: true }));
              }}
              onStop={stopNavigation}
            />
          )}

          <MapControls
            bearing={viewport.bearing}
            locale={locale}
            is3D={is3D}
            onToggle3D={() => setIs3D((v) => !v)}
            onChangeLocale={handleChangeLocale}
            onZoomIn={() => mapRef.current?.zoomIn()}
            onZoomOut={() => mapRef.current?.zoomOut()}
            onResetNorth={() => mapRef.current?.resetNorth()}
            onLocateMe={handleLocateMe}
          />

          {!isNavigating && (
            <button
              type="button"
              id="btn-env-pill"
              className="env-pill"
              onClick={() => setSettingsOpen(true)}
              title={envStatusText}
            >
              {timeOfDayMode === 'auto' ? (
                <>
                  <span className="env-pill-icon" aria-hidden="true">
                    {getEnvironmentIcon(environment)}
                  </span>
                  <span>{environment.localTimeText}</span>
                  <span className="env-pill-sep" aria-hidden="true">·</span>
                  <span className="env-pill-temp">{environment.weather.temperatureC}°C</span>
                  <span className="env-pill-sep" aria-hidden="true">·</span>
                  <span>{WEATHER_LABELS[locale][environment.weather.kind]}</span>
                </>
              ) : (
                <>
                  <span className="env-pill-icon" aria-hidden="true">
                    {timeOfDayMode === 'day' ? '☀️' : '🌙'}
                  </span>
                  <span>
                    {timeOfDayMode === 'day'
                      ? locale === 'ko'
                        ? '주간 고정'
                        : locale === 'ja'
                          ? '昼固定'
                          : locale === 'zh'
                            ? '白天锁定'
                            : 'Day Mode'
                      : locale === 'ko'
                        ? '야간 고정'
                        : locale === 'ja'
                          ? '夜固定'
                          : locale === 'zh'
                            ? '夜间锁定'
                            : 'Night Mode'}
                  </span>
                </>
              )}
              <span className="env-pill-sep" aria-hidden="true">·</span>
              <span>
                {(() => {
                  const r = REGION_PROFILES[detectRegionBiome(viewport.lng, viewport.lat)];
                  return `${r.icon} ${r.label[locale]}`;
                })()}
              </span>
            </button>
          )}

          {!isNavigating && (
            <div className="coord-bar" aria-hidden="true">
              <span>
                XYZ <b>{blockX}</b> / <b>{Math.round(viewport.zoom)}</b> / <b>{blockZ}</b>
              </span>
              <span>
                {viewport.lat.toFixed(4)}°N {viewport.lng.toFixed(4)}°E
              </span>
            </div>
          )}
        </>
      )}

      <SettingsPage
        open={settingsOpen}
        timeOfDayMode={timeOfDayMode}
        is3D={is3D}
        locale={locale}
        voiceEnabled={voiceEnabled}
        carPlayMode={carPlayMode}
        gpsPermission={gpsPermission}
        displaySettings={displaySettings}
        envStatusText={envStatusText}
        customPack={customPack}
        loadingPack={loadingPack}
        onClose={() => setSettingsOpen(false)}
        onChangeTimeOfDayMode={handleChangeTimeOfDayMode}
        onSetIs3D={setIs3D}
        onChangeLocale={handleChangeLocale}
        onToggleVoice={() => {
          setVoiceEnabled((v) => {
            if (v) platform.stopSpeech();
            return !v;
          });
        }}
        onToggleCarPlay={() => setCarPlayMode((v) => !v)}
        onRequestGps={handleLocateMe}
        onChangeDisplaySettings={handleChangeDisplaySettings}
        onUploadResourcePack={handleUploadResourcePack}
        onResetResourcePack={handleResetResourcePack}
      />

      {!carPlayMode &&
        !isNavigating &&
        !settingsOpen &&
        !route &&
        gpsPermission === 'prompt' &&
        !gpsPromptDismissed && (
          <div className="gps-prompt-card" role="dialog" aria-label="Location permission">
            <span className="gps-prompt-icon" aria-hidden="true">📍</span>
            <div className="gps-prompt-body">
              <div className="gps-prompt-title">
                {locale === 'ko'
                  ? '현재 위치를 사용하시겠습니까?'
                  : locale === 'ja'
                    ? '現在地を使用しますか？'
                    : locale === 'zh'
                      ? '要使用您的当前位置吗？'
                      : 'Share your current location?'}
              </div>
              <div className="gps-prompt-desc">
                {locale === 'ko'
                  ? '허용을 누르면 브라우저 위치 권한 창이 열립니다.'
                  : locale === 'ja'
                    ? '許可を押すとブラウザの位置情報確認が表示されます。'
                    : locale === 'zh'
                      ? '点击允许将弹出浏览器的位置共享确认框。'
                      : 'Tap Allow to open your browser’s location prompt.'}
              </div>
            </div>
            <div className="gps-prompt-actions">
              <button
                id="btn-gps-prompt-dismiss"
                type="button"
                className="gps-prompt-btn"
                onClick={() => setGpsPromptDismissed(true)}
              >
                {locale === 'ko'
                  ? '닫기'
                  : locale === 'ja'
                    ? '閉じる'
                    : locale === 'zh'
                      ? '关闭'
                      : 'Later'}
              </button>
              <button
                id="btn-gps-prompt-allow"
                type="button"
                className="gps-prompt-btn primary"
                onClick={handleLocateMe}
              >
                {locale === 'ko'
                  ? '위치 허용'
                  : locale === 'ja'
                    ? '許可する'
                    : locale === 'zh'
                      ? '允许定位'
                      : 'Allow'}
              </button>
            </div>
          </div>
        )}

      {toast && (
        <div className="status-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
