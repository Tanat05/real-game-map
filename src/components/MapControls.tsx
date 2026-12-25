import { useEffect, useRef, useState } from 'react';
import { WARP_PRESETS, type WarpPreset } from '../data/koreanLandmarks';
import {
  LANDMARK_I18N,
  LOCALE_MAP,
  LOCALE_OPTIONS,
  TRANSLATIONS,
  type Locale,
} from '../i18n/translations';

interface MapControlsProps {
  bearing: number;
  locale: Locale;
  is3D: boolean;
  onToggle3D: () => void;
  onChangeLocale: (locale: Locale) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onLocateMe: () => void;
  onWarp: (preset: WarpPreset) => void;
}

export function MapControls({
  bearing,
  locale,
  is3D,
  onToggle3D,
  onChangeLocale,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onLocateMe,
  onWarp,
}: MapControlsProps) {
  const t = TRANSLATIONS[locale];
  const [warpOpen, setWarpOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setWarpOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div className="map-controls" aria-label={t.controlsAria}>
      {/* Language Switcher */}
      <div className="warp-wrap" ref={langRef}>
        <button
          id="btn-lang-menu"
          type="button"
          className="mc-btn warp-trigger"
          onClick={() => {
            setLangOpen((v) => !v);
            setWarpOpen(false);
          }}
          title={t.langBtnTitle}
          aria-label={t.langBtnTitle}
        >
          <span aria-hidden="true">🌐</span>
          <span className="warp-trigger-label">{LOCALE_MAP[locale].short}</span>
        </button>

        {langOpen && (
          <div className="mc-panel warp-menu" role="menu" aria-label={t.langMenuTitle}>
            <div className="warp-menu-title">{t.langMenuTitle}</div>
            {LOCALE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                id={`btn-lang-${opt.id}`}
                type="button"
                className="warp-item"
                role="menuitem"
                style={
                  opt.id === locale
                    ? { background: '#3d3832', borderColor: '#ffcf40' }
                    : undefined
                }
                onClick={() => {
                  onChangeLocale(opt.id);
                  setLangOpen(false);
                }}
              >
                <span>{opt.label}</span>
                <span className="warp-badge">{opt.short}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Korea Quick Warp Menu */}
      <div className="warp-wrap" ref={wrapRef}>
        <button
          id="btn-warp-menu"
          type="button"
          className="mc-btn warp-trigger"
          onClick={() => {
            setWarpOpen((v) => !v);
            setLangOpen(false);
          }}
          title={t.warpBtnTitle}
        >
          <span aria-hidden="true">⚡</span>
          <span className="warp-trigger-label">{t.warpBtn}</span>
        </button>

        {warpOpen && (
          <div className="mc-panel warp-menu" role="menu" aria-label={t.warpMenuTitle}>
            <div className="warp-menu-title">{t.warpMenuTitle}</div>
            {WARP_PRESETS.map((preset) => {
              const meta = LANDMARK_I18N[preset.id]?.[locale];
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="warp-item"
                  role="menuitem"
                  onClick={() => {
                    onWarp(preset);
                    setWarpOpen(false);
                  }}
                >
                  <span>{meta?.name ?? preset.name}</span>
                  <span className="warp-badge">{meta?.badge ?? preset.badge}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Compass Reset */}
      <button
        id="btn-compass"
        type="button"
        className="mc-btn ctrl-btn"
        onClick={onResetNorth}
        title={t.compassTitle}
        aria-label={t.compassTitle}
      >
        <span
          style={{
            display: 'inline-block',
            transform: `rotate(${-bearing}deg)`,
            transition: 'transform 120ms linear',
            color: '#ef4444',
            fontWeight: 900,
          }}
        >
          ▲
        </span>
      </button>

      {/* Zoom +/- */}
      <div className="ctrl-group">
        <button
          id="btn-zoom-in"
          type="button"
          className="mc-btn ctrl-btn"
          onClick={onZoomIn}
          aria-label={t.zoomInTitle}
          title={t.zoomInTitle}
        >
          +
        </button>
        <button
          id="btn-zoom-out"
          type="button"
          className="mc-btn ctrl-btn"
          onClick={onZoomOut}
          aria-label={t.zoomOutTitle}
          title={t.zoomOutTitle}
        >
          −
        </button>
      </div>

      {/* 3D / 2D View Toggle */}
      <button
        id="btn-ctrl-toggle-3d"
        type="button"
        className={`mc-btn ctrl-btn ${is3D ? 'mc-btn-primary' : ''}`}
        onClick={onToggle3D}
        title={t.toggle3DTitle}
        aria-label={t.toggle3DTitle}
        style={{ fontSize: 11, fontFamily: 'var(--font-pixel)' }}
      >
        {is3D ? '3D' : '2D'}
      </button>

      {/* My Location GPS */}
      <button
        id="btn-gps-locate"
        type="button"
        className="mc-btn ctrl-btn"
        onClick={onLocateMe}
        aria-label={t.locateMeTitle}
        title={t.locateMeTitle}
      >
        ◎
      </button>
    </div>
  );
}
