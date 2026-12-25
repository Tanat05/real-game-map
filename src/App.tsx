import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapCanvas, type MapCanvasHandle } from './components/MapCanvas';
import { SearchNavPanel } from './components/SearchNavPanel';
import { NavigationHud } from './components/NavigationHud';
import { ThemeHotbar } from './components/ThemeHotbar';
import { MapControls } from './components/MapControls';
import { getThemeList, getThemePack } from './textures/themePacks';
import {
  DEFAULT_DESTINATION,
  DEFAULT_ORIGIN,
  type WarpPreset,
} from './data/koreanLandmarks';
import { platform, pushRecentPlace } from './services/platform';
import {
  fetchRoute,
  findNearestDistanceAlongRoute,
  interpolateAlongRoute,
} from './services/routing';
import type {
  LiveNavState,
  PlaceResult,
  RouteData,
  SimulationSpeed,
  ThemeId,
  TravelMode,
} from './types/map';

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

export default function App() {
  const mapRef = useRef<MapCanvasHandle | null>(null);
  const themes = useMemo(() => getThemeList(), []);

  const [themeId, setThemeId] = useState<ThemeId>('minecraft-overworld');
  const [is3D, setIs3D] = useState(true);
  const theme = useMemo(() => getThemePack(themeId), [themeId]);

  const [origin, setOrigin] = useState<PlaceResult | null>(DEFAULT_ORIGIN);
  const [destination, setDestination] = useState<PlaceResult | null>(DEFAULT_DESTINATION);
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

  const simDistRef = useRef(0);
  const lastSpokenStepRef = useRef(-1);
  const gpsWatchRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Sync dynamic CSS theme accent variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.palette.uiAccent);
    root.style.setProperty('--accent-dark', theme.palette.uiAccentDark);
    root.style.setProperty('--accent-text', theme.palette.uiAccentText);
  }, [theme]);

  // Keyboard shortcuts 1–5 for Minecraft Hotbar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === '1') setThemeId('minecraft-overworld');
      else if (e.key === '2') setThemeId('minecraft-night');
      else if (e.key === '3') setThemeId('minecraft-nether');
      else if (e.key === '4') setThemeId('pixel-rpg');
      else if (e.key === '5') setIs3D((v) => !v);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const stopNavigation = useCallback(() => {
    platform.clearWatch(gpsWatchRef.current);
    gpsWatchRef.current = null;
    platform.stopSpeech();
    lastSpokenStepRef.current = -1;
    setLiveNav(INITIAL_NAV_STATE);
  }, []);

  const handleFindRoute = useCallback(
    async (overrideOrigin?: PlaceResult, overrideDest?: PlaceResult, overrideMode?: TravelMode) => {
      const o = overrideOrigin ?? origin;
      const d = overrideDest ?? destination;
      const m = overrideMode ?? mode;
      if (!o || !d) return;

      stopNavigation();
      setIsRouting(true);
      setRouteError(null);

      try {
        const result = await fetchRoute(o, d, m);
        setRoute(result);
        setRecentPlaces(pushRecentPlace(d));
        mapRef.current?.fitRoute(result);
        showToast(
          `${result.provider === 'valhalla' ? 'Valhalla 한국어' : 'OSRM'} 경로 안내가 준비되었습니다.`,
        );
      } catch (err: any) {
        setRoute(null);
        setRouteError(
          err?.message || '경로를 찾을 수 없습니다. 다른 출발지나 도착지를 선택해 주세요.',
        );
      } finally {
        setIsRouting(false);
      }
    },
    [origin, destination, mode, stopNavigation, showToast],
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

    const startPt = interpolateAlongRoute(route.geometry, route.cumulativeDistances, 0);
    const firstStep = route.steps[0];
    setLiveNav({
      status: 'simulating',
      position: { lng: startPt.lng, lat: startPt.lat },
      bearing: startPt.bearing,
      currentStepIndex: 0,
      distanceToNextTurn: firstStep?.distanceMeters ?? route.distanceMeters,
      traveledDistance: 0,
      remainingDistance: route.distanceMeters,
      remainingSeconds: route.durationSeconds,
      speedMetersPerSec: 18,
      followCamera: true,
    });

    if (voiceEnabled && firstStep?.instruction) {
      platform.speakKorean(`안내를 시작합니다. ${firstStep.instruction}`);
    }
  }, [route, voiceEnabled]);

  const handleStartGpsNav = useCallback(async () => {
    if (!route) return;
    stopNavigation();

    try {
      const initial = await platform.getCurrentPosition();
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
        bearing: initial.heading ?? 0,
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
        platform.speakKorean('실시간 GPS 안내를 시작합니다.');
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
            bearing: pos.heading ?? prev.bearing,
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

          if (voiceEnabled && idx !== lastSpokenStepRef.current) {
            lastSpokenStepRef.current = idx;
            const instr = route.steps[idx]?.instruction;
            if (instr) platform.speakKorean(instr);
          }
        },
        (err) => {
          showToast(err.message);
        },
      );
    } catch (err: any) {
      showToast(
        `${err?.message || 'GPS를 사용할 수 없습니다.'} 주행 시뮬레이션을 이용해 보세요!`,
      );
    }
  }, [route, stopNavigation, voiceEnabled, showToast]);

  // Smooth requestAnimationFrame simulation loop
  useEffect(() => {
    if (liveNav.status !== 'simulating' || !route) return;

    const totalLen =
      route.cumulativeDistances[route.cumulativeDistances.length - 1] ||
      route.distanceMeters;
    // Comfortable visual base speed (m/s) scaled by travel mode
    const baseSpeed =
      mode === 'walking' ? 22 : mode === 'cycling' ? 38 : 65;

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

      if (voiceEnabled && stepIdx !== lastSpokenStepRef.current && currentStep) {
        lastSpokenStepRef.current = stepIdx;
        platform.speakKorean(currentStep.instruction);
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
          platform.speakKorean(`${route.destination.name}에 도착했습니다.`);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [liveNav.status, route, mode, simSpeed, voiceEnabled]);

  // Clean up GPS watch on unmount
  useEffect(() => {
    return () => {
      platform.clearWatch(gpsWatchRef.current);
      platform.stopSpeech();
    };
  }, []);

  const handleWarp = useCallback(
    (preset: WarpPreset) => {
      mapRef.current?.flyTo(preset.coords, preset.zoom, is3D ? preset.pitch : 0, preset.bearing);
      showToast(`${preset.name}(으)로 워프했습니다!`);
    },
    [is3D, showToast],
  );

  const handleLocateMe = useCallback(async () => {
    try {
      const pos = await platform.getCurrentPosition();
      mapRef.current?.flyTo(pos.coords, 16.2, is3D ? 55 : 0);
      showToast('현재 위치로 이동했습니다.');
    } catch (err: any) {
      showToast(err?.message || '현재 위치를 찾을 수 없습니다.');
    }
  }, [is3D, showToast]);

  const isNavigating = liveNav.status !== 'idle';

  // F3-style Minecraft coordinates (scaled from lat/lng around Seoul origin)
  const blockX = Math.round((viewport.lng - 126.9769) * 88000);
  const blockZ = Math.round((37.5712 - viewport.lat) * 111000);

  return (
    <main className="app-root">
      <MapCanvas
        ref={mapRef}
        theme={theme}
        is3D={is3D}
        origin={origin}
        destination={destination}
        route={route}
        liveNav={liveNav}
        onSelectOrigin={(place) => {
          setOrigin(place);
          showToast(`출발지: ${place.name}`);
        }}
        onSelectDestination={(place) => {
          setDestination(place);
          showToast(`도착지: ${place.name}`);
          if (origin) {
            handleFindRoute(origin, place, mode);
          }
        }}
        onViewportChange={setViewport}
        onUserDragMap={() => {
          if (liveNav.followCamera && isNavigating) {
            setLiveNav((prev) => ({ ...prev, followCamera: false }));
          }
        }}
      />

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
      />

      {isNavigating && route && (
        <NavigationHud
          route={route}
          liveNav={liveNav}
          simSpeed={simSpeed}
          voiceEnabled={voiceEnabled}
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
        onZoomIn={() => mapRef.current?.zoomIn()}
        onZoomOut={() => mapRef.current?.zoomOut()}
        onResetNorth={() => mapRef.current?.resetNorth()}
        onLocateMe={handleLocateMe}
        onWarp={handleWarp}
      />

      <ThemeHotbar
        themes={themes}
        activeThemeId={themeId}
        is3D={is3D}
        onSelectTheme={setThemeId}
        onToggle3D={() => setIs3D((v) => !v)}
      />

      <div className="coord-bar" aria-hidden="true">
        <span>
          XYZ <b>{blockX}</b> / <b>{Math.round(viewport.zoom)}</b> / <b>{blockZ}</b>
        </span>
        <span>
          {viewport.lat.toFixed(4)}°N {viewport.lng.toFixed(4)}°E
        </span>
      </div>

      {toast && (
        <div className="status-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
