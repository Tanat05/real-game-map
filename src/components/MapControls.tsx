import { useEffect, useRef, useState } from 'react';
import {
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
}: MapControlsProps) {
  const t = TRANSLATIONS[locale];
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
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
          onClick={() => setLangOpen((v) => !v)}
          title={t.langBtnTitle}
          aria-label={t.langBtnTitle}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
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
                className={`warp-item ${opt.id === locale ? 'selected' : ''}`}
                role="menuitem"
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
