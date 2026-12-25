import { useEffect, useRef, useState } from 'react';
import type {
  Coordinates,
  PlaceResult,
  RouteData,
  TravelMode,
} from '../types/map';
import {
  formatDurationLocalized,
  localizePlace,
  TRANSLATIONS,
  type Locale,
} from '../i18n/translations';
import { searchKoreanPlaces } from '../services/geocoding';
import { formatDistance, formatEta } from '../services/routing';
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
  locale: Locale;
  onChangeOrigin: (place: PlaceResult | null) => void;
  onChangeDestination: (place: PlaceResult | null) => void;
  onSwapPlaces: () => void;
  onChangeMode: (mode: TravelMode) => void;
  onFindRoute: (o?: PlaceResult, d?: PlaceResult, m?: TravelMode) => void;
  onStartSimulation: () => void;
  onStartGpsNav: () => void;
  onFocusPlace: (place: PlaceResult) => void;
  onFocusStep: (coords: Coordinates, index: number) => void;
  onOpenSettings: () => void;
  onEnterCarPlay: () => void;
}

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
  locale,
  onChangeOrigin,
  onChangeDestination,
  onSwapPlaces,
  onChangeMode,
  onFindRoute,
  onStartSimulation,
  onStartGpsNav,
  onFocusPlace,
  onFocusStep,
  onOpenSettings,
  onEnterCarPlay,
}: SearchNavPanelProps) {
  const t = TRANSLATIONS[locale];
  const travelModes: Array<{ id: TravelMode; label: string }> = [
    { id: 'driving', label: t.modeDriving },
    { id: 'walking', label: t.modeWalking },
    { id: 'cycling', label: t.modeCycling },
  ];

  const [collapsed, setCollapsed] = useState(false);
  const [panelTab, setPanelTab] = useState<'search' | 'route'>(() => (route || origin || destination ? 'route' : 'search'));
  const [singleSearchText, setSingleSearchText] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(null);
  const [originText, setOriginText] = useState(origin?.name ?? '');
  const [destText, setDestText] = useState(destination?.name ?? '');
  const [activeField, setActiveField] = useState<'single' | 'origin' | 'dest' | null>(null);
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

  useEffect(() => {
    if (route) setPanelTab('route');
  }, [route]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setActiveField(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const triggerSearch = (query: string, field: 'single' | 'origin' | 'dest') => {
    setActiveField(field);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    const q = query.trim();
    if (!q) {
      const defaults = (
        recentPlaces.length > 0 ? recentPlaces : KOREAN_LANDMARKS.slice(0, 6)
      ).map((p) => localizePlace(p, locale));
      setSuggestions(defaults);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      const results = await searchKoreanPlaces(q, mapCenter, controller.signal, locale);
      if (!controller.signal.aborted) {
        setSuggestions(results);
        setSearching(false);
      }
    }, 240);
  };

  const handlePickSuggestion = (place: PlaceResult) => {
    if (activeField === 'single') {
      setSelectedPlace(place);
      setSingleSearchText(place.name);
      onFocusPlace(place);
    } else if (activeField === 'origin') {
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
    const locFrom = localizePlace(from, locale);
    const locTo = localizePlace(to, locale);
    setPanelTab('route');
    onChangeOrigin(locFrom);
    onChangeDestination(locTo);
    setOriginText(locFrom.name);
    setDestText(locTo.name);
    setActiveField(null);
    onFindRoute(locFrom, locTo, mode);
  };

  if (isNavigating) {
    return null;
  }

  return (
    <aside
      ref={panelRef}
      className={`mc-panel search-panel ${collapsed ? 'collapsed' : ''}`}
      aria-label={t.panelAria}
    >
      <div className="panel-header">
        <div className="brand-mark">
          <CraftLogoIcon />
          {!collapsed && (
            <div>
              <h1 className="brand-title">{t.brandTitle}</h1>
              <div className="brand-sub">{t.brandSub}</div>
            </div>
          )}
        </div>
        <div className="header-actions">
          <button
            id="btn-open-carplay"
            type="button"
            className="icon-pill-btn"
            onClick={onEnterCarPlay}
            title="CarPlay Mode"
            aria-label="CarPlay Mode"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2" />
              <circle cx="6.5" cy="16.5" r="2.5" />
              <circle cx="16.5" cy="16.5" r="2.5" />
            </svg>
          </button>
          <button
            id="btn-open-settings"
            type="button"
            className="icon-pill-btn"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Settings"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z" />
            </svg>
          </button>
          <button
            id="btn-toggle-panel"
            type="button"
            className="icon-pill-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? t.expand : t.collapse}
          >
            {collapsed ? t.expand : t.collapse}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="panel-body">
          <div className="panel-mode-tabs" role="tablist" aria-label="Search or Directions">
            <button
              id="btn-tab-search"
              type="button"
              role="tab"
              aria-selected={panelTab === 'search'}
              className={`panel-mode-tab ${panelTab === 'search' ? 'active' : ''}`}
              onClick={() => {
                setPanelTab('search');
                setActiveField(null);
              }}
            >
              {locale === 'ko' ? '장소 검색' : locale === 'ja' ? '場所検索' : locale === 'zh' ? '地点搜索' : 'Search Place'}
            </button>
            <button
              id="btn-tab-route"
              type="button"
              role="tab"
              aria-selected={panelTab === 'route'}
              className={`panel-mode-tab ${panelTab === 'route' ? 'active' : ''}`}
              onClick={() => {
                setPanelTab('route');
                setActiveField(null);
              }}
            >
              {locale === 'ko' ? '길찾기' : locale === 'ja' ? '経路検索' : locale === 'zh' ? '路线规划' : 'Directions'}
            </button>
          </div>

          {panelTab === 'search' ? (
            <div className="field-group">
              <div className="input-row">
                <span className="input-badge origin" aria-hidden="true" style={{ background: '#03c75a' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.35-4.35" />
                  </svg>
                </span>
                <input
                  id="input-place-search"
                  type="text"
                  className="mc-input"
                  placeholder={
                    locale === 'ko'
                      ? '장소, 주소, 맛집 검색...'
                      : locale === 'ja'
                        ? '場所・住所・お店を検索...'
                        : locale === 'zh'
                          ? '搜索地点、地址、餐厅...'
                          : 'Search any place or address...'
                  }
                  value={singleSearchText}
                  onFocus={() => triggerSearch(singleSearchText, 'single')}
                  onChange={(e) => {
                    setSingleSearchText(e.target.value);
                    triggerSearch(e.target.value, 'single');
                  }}
                  autoComplete="off"
                />
                {singleSearchText && (
                  <button
                    type="button"
                    className="input-clear-btn"
                    aria-label="Clear search"
                    onClick={() => {
                      setSingleSearchText('');
                      setSelectedPlace(null);
                      triggerSearch('', 'single');
                    }}
                  >
                    ×
                  </button>
                )}
              </div>

              {activeField === 'single' && (
                <div className="suggestions-list" role="listbox" aria-label={t.suggestionsAria}>
                  {searching && (
                    <div className="suggestion-item">
                      <span className="suggestion-addr">{t.searching}</span>
                    </div>
                  )}
                  {!searching && suggestions.length === 0 && (
                    <div className="suggestion-item">
                      <span className="suggestion-addr">{t.noResults}</span>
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
                          ? item.category || t.tagLandmark
                          : item.source === 'nominatim'
                            ? 'KR'
                            : t.tagSearch}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {selectedPlace && !activeField && (
                <div className="place-card" id="selected-place-card">
                  <div className="place-card-head">
                    <div>
                      <div className="place-card-title">{selectedPlace.name}</div>
                      <div className="place-card-addr">{selectedPlace.address}</div>
                    </div>
                    <button
                      type="button"
                      className="input-clear-btn"
                      aria-label="Close"
                      onClick={() => setSelectedPlace(null)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="place-card-actions">
                    <button
                      type="button"
                      id="btn-place-set-origin"
                      className="mc-btn"
                      onClick={() => {
                        onChangeOrigin(selectedPlace);
                        setOriginText(selectedPlace.name);
                        setPanelTab('route');
                      }}
                    >
                      {locale === 'ko' ? '출발' : locale === 'ja' ? '出発' : locale === 'zh' ? '出发' : 'Origin'}
                    </button>
                    <button
                      type="button"
                      id="btn-place-set-dest"
                      className="mc-btn"
                      onClick={() => {
                        onChangeDestination(selectedPlace);
                        setDestText(selectedPlace.name);
                        setPanelTab('route');
                      }}
                    >
                      {locale === 'ko' ? '도착' : locale === 'ja' ? '到着' : locale === 'zh' ? '到达' : 'Dest'}
                    </button>
                    <button
                      type="button"
                      id="btn-place-directions"
                      className="mc-btn mc-btn-primary"
                      onClick={() => {
                        onChangeDestination(selectedPlace);
                        setDestText(selectedPlace.name);
                        setPanelTab('route');
                        if (origin) {
                          onFindRoute(origin, selectedPlace, mode);
                        }
                      }}
                    >
                      {locale === 'ko' ? '길찾기' : locale === 'ja' ? '案内' : locale === 'zh' ? '导航' : 'Route'}
                    </button>
                  </div>
                </div>
              )}

              {!selectedPlace && !activeField && (
                <div className="hint-line">
                  {locale === 'ko'
                    ? '장소를 검색해 지도에서 확인하거나 출발·도착지로 바로 설정하세요.'
                    : locale === 'ja'
                      ? '場所を検索して地図で確認、または出発・目的地に設定できます。'
                      : locale === 'zh'
                        ? '搜索任意地点并在地图查看，或直接设为起点/终点。'
                        : 'Search any place worldwide to inspect it or set it as origin/destination.'}
                </div>
              )}
            </div>
          ) : (
          <>
          <div className="field-group">
            <div className="route-inputs-wrap">
              <div className="route-inputs-col">
                <div className="input-row">
                  <span className="input-badge origin" aria-hidden="true">
                    {t.originBadge}
                  </span>
                  <input
                    id="input-origin"
                    type="text"
                    className="mc-input"
                    placeholder={t.originPlaceholder}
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
                      aria-label={t.clearOrigin}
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
                  <span className="input-badge dest" aria-hidden="true">
                    {t.destBadge}
                  </span>
                  <input
                    id="input-destination"
                    type="text"
                    className="mc-input"
                    placeholder={t.destPlaceholder}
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
                      aria-label={t.clearDest}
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
                title={t.swapTitle}
                onClick={onSwapPlaces}
              >
                ⇅
              </button>
            </div>

            {activeField && (
              <div className="suggestions-list" role="listbox" aria-label={t.suggestionsAria}>
                {searching && (
                  <div className="suggestion-item">
                    <span className="suggestion-addr">{t.searching}</span>
                  </div>
                )}
                {!searching && suggestions.length === 0 && (
                  <div className="suggestion-item">
                    <span className="suggestion-addr">{t.noResults}</span>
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
                        ? item.category || t.tagLandmark
                        : item.source === 'nominatim'
                          ? 'KR'
                          : t.tagSearch}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mode-tabs" role="tablist" aria-label={t.modeAria}>
            {travelModes.map((m) => (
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

          <button
            id="btn-find-route"
            type="button"
            className="mc-btn mc-btn-primary"
            disabled={!origin || !destination || isRouting}
            onClick={() => onFindRoute()}
          >
            {isRouting ? t.findingRoute : t.findRoute}
          </button>

          <div className="quick-route-bar">
            <button
              id="btn-sample-gwanghwamun-gangnam"
              type="button"
              className="quick-chip"
              onClick={() => handleSampleRoute(DEFAULT_ORIGIN, DEFAULT_DESTINATION)}
            >
              {t.sampleGwanghwamunGangnam}
            </button>
            <button
              id="btn-sample-seoul-lotte"
              type="button"
              className="quick-chip"
              onClick={() =>
                handleSampleRoute(KOREAN_LANDMARKS[2], KOREAN_LANDMARKS[5])
              }
            >
              {t.sampleSeoulLotte}
            </button>
            <button
              id="btn-sample-hongdae-yeouido"
              type="button"
              className="quick-chip"
              onClick={() =>
                handleSampleRoute(KOREAN_LANDMARKS[4], KOREAN_LANDMARKS[6])
              }
            >
              {t.sampleHongdaeYeouido}
            </button>
          </div>

          {routeError && <div className="error-banner">{routeError}</div>}

          {route && (
            <div className="route-summary">
              <div className="summary-stats">
                <span className="summary-duration">
                  {formatDurationLocalized(route.durationSeconds, locale)}
                </span>
                <span className="summary-dist">{formatDistance(route.distanceMeters)}</span>
              </div>
              <div className="summary-meta">
                <span>
                  {t.etaSuffix} {formatEta(route.durationSeconds)}
                </span>
                <span className="provider-badge">
                  {route.provider === 'valhalla'
                    ? `VALHALLA ${locale.toUpperCase()}`
                    : 'OSRM'}
                </span>
              </div>
              <div className="nav-action-row">
                <button
                  id="btn-start-sim"
                  type="button"
                  className="mc-btn mc-btn-emerald"
                  onClick={onStartSimulation}
                >
                  {t.startSim}
                </button>
                <button
                  id="btn-start-gps"
                  type="button"
                  className="mc-btn"
                  onClick={onStartGpsNav}
                >
                  {t.startGps}
                </button>
              </div>

              <button
                type="button"
                className="mc-btn steps-toggle"
                onClick={() => setStepsExpanded((v) => !v)}
              >
                <span>{t.stepsLabel(route.steps.length)}</span>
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
                          {step.distanceMeters > 0
                            ? formatDistance(step.distanceMeters)
                            : t.startOrEnd}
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
            <div className="hint-line">{t.mapClickHint}</div>
          )}
          </>
          )}
        </div>
      )}
    </aside>
  );
}
