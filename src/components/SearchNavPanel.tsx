import { useEffect, useRef, useState } from 'react';
import type {
  Coordinates,
  PlaceResult,
  RouteData,
  TravelMode,
} from '../types/map';
import { searchKoreanPlaces } from '../services/geocoding';
import { formatDistance, formatDuration, formatEta } from '../services/routing';
import { DEFAULT_DESTINATION, DEFAULT_ORIGIN, KOREAN_LANDMARKS } from '../data/koreanLandmarks';
import { CraftLogoIcon, ModeIcon, TurnIcon } from './PixelIcons';

interface SearchNavPanelProps {
  origin: PlaceResult | null;
  destination: PlaceResult | null;
  mode: TravelMode;
  route: RouteData | null;
  isRouting: boolean;
  routeError: string | null;
  mapCenter: Coordinates;
  recentPlaces: PlaceResult[];
  activeStepIndex: number;
  isNavigating: boolean;
  onChangeOrigin: (place: PlaceResult | null) => void;
  onChangeDestination: (place: PlaceResult | null) => void;
  onSwapPlaces: () => void;
  onChangeMode: (mode: TravelMode) => void;
  onFindRoute: (o?: PlaceResult, d?: PlaceResult, m?: TravelMode) => void;
  onStartSimulation: () => void;
  onStartGpsNav: () => void;
  onFocusPlace: (place: PlaceResult) => void;
  onFocusStep: (coords: Coordinates, index: number) => void;
}

const TRAVEL_MODES: Array<{ id: TravelMode; label: string }> = [
  { id: 'driving', label: '자동차' },
  { id: 'walking', label: '도보' },
  { id: 'cycling', label: '자전거' },
];

export function SearchNavPanel({
  origin,
  destination,
  mode,
  route,
  isRouting,
  routeError,
  mapCenter,
  recentPlaces,
  activeStepIndex,
  isNavigating,
  onChangeOrigin,
  onChangeDestination,
  onSwapPlaces,
  onChangeMode,
  onFindRoute,
  onStartSimulation,
  onStartGpsNav,
  onFocusPlace,
  onFocusStep,
}: SearchNavPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [originText, setOriginText] = useState(origin?.name ?? '');
  const [destText, setDestText] = useState(destination?.name ?? '');
  const [activeField, setActiveField] = useState<'origin' | 'dest' | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOriginText(origin?.name ?? '');
  }, [origin?.id, origin?.name]);

  useEffect(() => {
    setDestText(destination?.name ?? '');
  }, [destination?.id, destination?.name]);

  // Close suggestions when clicking outside panel
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setActiveField(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const triggerSearch = (query: string, field: 'origin' | 'dest') => {
    setActiveField(field);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    const q = query.trim();
    if (!q) {
      const defaults = recentPlaces.length > 0 ? recentPlaces : KOREAN_LANDMARKS.slice(0, 6);
      setSuggestions(defaults);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      const results = await searchKoreanPlaces(q, mapCenter, controller.signal);
      if (!controller.signal.aborted) {
        setSuggestions(results);
        setSearching(false);
      }
    }, 240);
  };

  const handlePickSuggestion = (place: PlaceResult) => {
    if (activeField === 'origin') {
      onChangeOrigin(place);
      setOriginText(place.name);
      onFocusPlace(place);
    } else if (activeField === 'dest') {
      onChangeDestination(place);
      setDestText(place.name);
      onFocusPlace(place);
    }
    setActiveField(null);
  };

  const handleSampleRoute = (from: PlaceResult, to: PlaceResult) => {
    onChangeOrigin(from);
    onChangeDestination(to);
    setOriginText(from.name);
    setDestText(to.name);
    setActiveField(null);
    onFindRoute(from, to, mode);
  };

  if (isNavigating) {
    return null;
  }

  return (
    <aside
      ref={panelRef}
      className={`mc-panel search-panel ${collapsed ? 'collapsed' : ''}`}
      aria-label="경로 검색 및 내비게이션"
    >
      <div className="panel-header">
        <div className="brand-mark">
          <CraftLogoIcon />
          {!collapsed && (
            <div>
              <h1 className="brand-title">크래프트내비</h1>
              <div className="brand-sub">CRAFTNAVI • KR 3D</div>
            </div>
          )}
        </div>
        <button
          id="btn-toggle-panel"
          type="button"
          className="mc-btn panel-toggle-btn"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? '패널 펼치기' : '패널 접기'}
        >
          {collapsed ? '검색' : '접기'}
        </button>
      </div>

      {!collapsed && (
        <div className="panel-body">
          {/* Origin & Destination inputs */}
          <div className="field-group">
            <div className="route-inputs-wrap">
              <div className="route-inputs-col">
                <div className="input-row">
                  <span className="input-badge origin" aria-hidden="true">출</span>
                  <input
                    id="input-origin"
                    type="text"
                    className="mc-input"
                    placeholder="출발지 검색 (예: 광화문광장)"
                    value={originText}
                    onFocus={() => triggerSearch(originText, 'origin')}
                    onChange={(e) => {
                      setOriginText(e.target.value);
                      triggerSearch(e.target.value, 'origin');
                    }}
                    autoComplete="off"
                  />
                  {originText && (
                    <button
                      type="button"
                      className="input-clear-btn"
                      aria-label="출발지 지우기"
                      onClick={() => {
                        setOriginText('');
                        onChangeOrigin(null);
                        triggerSearch('', 'origin');
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="input-row">
                  <span className="input-badge dest" aria-hidden="true">도</span>
                  <input
                    id="input-destination"
                    type="text"
                    className="mc-input"
                    placeholder="도착지 검색 (예: 강남역, 해운대)"
                    value={destText}
                    onFocus={() => triggerSearch(destText, 'dest')}
                    onChange={(e) => {
                      setDestText(e.target.value);
                      triggerSearch(e.target.value, 'dest');
                    }}
                    autoComplete="off"
                  />
                  {destText && (
                    <button
                      type="button"
                      className="input-clear-btn"
                      aria-label="도착지 지우기"
                      onClick={() => {
                        setDestText('');
                        onChangeDestination(null);
                        triggerSearch('', 'dest');
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <button
                id="btn-swap-places"
                type="button"
                className="mc-btn swap-btn"
                title="출발지·도착지 바꾸기"
                onClick={onSwapPlaces}
              >
                ⇅
              </button>
            </div>

            {activeField && (
              <div className="suggestions-list" role="listbox" aria-label="장소 검색 결과">
                {searching && (
                  <div className="suggestion-item">
                    <span className="suggestion-addr">국내 장소 검색 중...</span>
                  </div>
                )}
                {!searching && suggestions.length === 0 && (
                  <div className="suggestion-item">
                    <span className="suggestion-addr">검색 결과가 없습니다. 지도를 직접 클릭해 보세요.</span>
                  </div>
                )}
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="suggestion-item"
                    onClick={() => handlePickSuggestion(item)}
                  >
                    <div>
                      <div className="suggestion-name">{item.name}</div>
                      <div className="suggestion-addr">{item.address}</div>
                    </div>
                    <span className="suggestion-tag">
                      {item.source === 'landmark'
                        ? item.category || '명소'
                        : item.source === 'nominatim'
                          ? 'KR'
                          : '검색'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Travel Mode Selector */}
          <div className="mode-tabs" role="tablist" aria-label="이동 수단">
            {TRAVEL_MODES.map((m) => (
              <button
                key={m.id}
                id={`btn-mode-${m.id}`}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={`mc-btn mode-tab ${mode === m.id ? 'active' : ''}`}
                onClick={() => onChangeMode(m.id)}
              >
                <ModeIcon mode={m.id} />
                {m.label}
              </button>
            ))}
          </div>

          {/* Find Route Button */}
          <button
            id="btn-find-route"
            type="button"
            className="mc-btn mc-btn-primary"
            disabled={!origin || !destination || isRouting}
            onClick={() => onFindRoute()}
          >
            {isRouting ? '경로 탐색 중...' : '길찾기'}
          </button>

          {/* 1-click Sample Korean Routes */}
          <div className="quick-route-bar">
            <button
              id="btn-sample-gwanghwamun-gangnam"
              type="button"
              className="quick-chip"
              onClick={() => handleSampleRoute(DEFAULT_ORIGIN, DEFAULT_DESTINATION)}
            >
              광화문 → 강남역
            </button>
            <button
              id="btn-sample-seoul-lotte"
              type="button"
              className="quick-chip"
              onClick={() =>
                handleSampleRoute(KOREAN_LANDMARKS[2], KOREAN_LANDMARKS[5])
              }
            >
              서울역 → 롯데타워
            </button>
            <button
              id="btn-sample-hongdae-yeouido"
              type="button"
              className="quick-chip"
              onClick={() =>
                handleSampleRoute(KOREAN_LANDMARKS[4], KOREAN_LANDMARKS[6])
              }
            >
              홍대 → 여의도
            </button>
          </div>

          {routeError && <div className="error-banner">{routeError}</div>}

          {/* Route Summary & Navigation Actions */}
          {route && (
            <div className="route-summary">
              <div className="summary-stats">
                <span className="summary-duration">{formatDuration(route.durationSeconds)}</span>
                <span className="summary-dist">{formatDistance(route.distanceMeters)}</span>
              </div>
              <div className="summary-meta">
                <span>도착 예정 {formatEta(route.durationSeconds)}</span>
                <span className="provider-badge">
                  {route.provider === 'valhalla' ? 'VALHALLA KO' : 'OSRM'}
                </span>
              </div>
              <div className="nav-action-row">
                <button
                  id="btn-start-sim"
                  type="button"
                  className="mc-btn mc-btn-emerald"
                  onClick={onStartSimulation}
                >
                  ▶ 주행 시뮬레이션
                </button>
                <button
                  id="btn-start-gps"
                  type="button"
                  className="mc-btn"
                  onClick={onStartGpsNav}
                >
                  ◎ GPS 안내
                </button>
              </div>

              {/* Turn-by-turn Steps */}
              <button
                type="button"
                className="mc-btn steps-toggle"
                onClick={() => setStepsExpanded((v) => !v)}
              >
                <span>상세 경로 ({route.steps.length}단계)</span>
                <span>{stepsExpanded ? '▲' : '▼'}</span>
              </button>

              {stepsExpanded && (
                <div className="steps-list" role="list">
                  {route.steps.map((step) => (
                    <button
                      key={step.index}
                      type="button"
                      className={`step-row ${step.index === activeStepIndex ? 'active' : ''}`}
                      onClick={() => onFocusStep(step.location, step.index)}
                    >
                      <div className="step-icon-box">
                        <TurnIcon maneuver={step.maneuver} size={18} />
                      </div>
                      <div className="step-text-col">
                        <div className="step-instr">{step.instruction}</div>
                        <div className="step-dist">
                          {step.distanceMeters > 0 ? formatDistance(step.distanceMeters) : '출발/도착'}
                          {step.streetName ? ` · ${step.streetName}` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!route && !routeError && (
            <div className="hint-line">
              지도를 클릭하면 출발지·도착지를 바로 지정할 수 있습니다.
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
