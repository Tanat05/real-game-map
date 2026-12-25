import { useEffect, useRef, useState } from 'react';
import { WARP_PRESETS, type WarpPreset } from '../data/koreanLandmarks';

interface MapControlsProps {
  bearing: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onLocateMe: () => void;
  onWarp: (preset: WarpPreset) => void;
}

export function MapControls({
  bearing,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onLocateMe,
  onWarp,
}: MapControlsProps) {
  const [warpOpen, setWarpOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setWarpOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div className="map-controls" aria-label="지도 컨트롤">
      {/* Korea Quick Warp Menu */}
      <div className="warp-wrap" ref={wrapRef}>
        <button
          id="btn-warp-menu"
          type="button"
          className="mc-btn warp-trigger"
          onClick={() => setWarpOpen((v) => !v)}
          title="국내 주요 지역 바로 이동"
        >
          <span aria-hidden="true">⚡</span>
          <span className="warp-trigger-label">국내 워프</span>
        </button>

        {warpOpen && (
          <div className="mc-panel warp-menu" role="menu" aria-label="국내 명소 워프">
            <div className="warp-menu-title">국내 주요 명소 이동</div>
            {WARP_PRESETS.map((preset) => (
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
                <span>{preset.name}</span>
                <span className="warp-badge">{preset.badge}</span>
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
        title="북쪽 정렬"
        aria-label="나침반 북쪽 정렬"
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
          aria-label="확대"
          title="확대"
        >
          +
        </button>
        <button
          id="btn-zoom-out"
          type="button"
          className="mc-btn ctrl-btn"
          onClick={onZoomOut}
          aria-label="축소"
          title="축소"
        >
          −
        </button>
      </div>

      {/* My Location GPS */}
      <button
        id="btn-gps-locate"
        type="button"
        className="mc-btn ctrl-btn"
        onClick={onLocateMe}
        aria-label="내 위치"
        title="현재 위치로 이동"
      >
        ◎
      </button>
    </div>
  );
}
