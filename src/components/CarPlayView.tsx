import { useEffect, useState } from 'react';
import type { LiveNavState, RouteData, SimulationSpeed } from '../types/map';
import { formatDurationLocalized, TRANSLATIONS, type Locale } from '../i18n/translations';
import { formatDistance, formatEta } from '../services/routing';
import { SpeakerIcon, TurnIcon } from './PixelIcons';

interface CarPlayViewProps {
  route: RouteData | null;
  liveNav: LiveNavState;
  simSpeed: SimulationSpeed;
  voiceEnabled: boolean;
  is3D: boolean;
  locale: Locale;
  onStartSampleRoute: () => void;
  onStartSim: () => void;
  onStartGps: () => void;
  onTogglePause: () => void;
  onChangeSpeed: (spd: SimulationSpeed) => void;
  onToggleVoice: () => void;
  onToggle3D: () => void;
  onOpenSettings: () => void;
  onExitCarPlay: () => void;
}

export function CarPlayView({
  route,
  liveNav,
  simSpeed,
  voiceEnabled,
  is3D,
  locale,
  onStartSampleRoute,
  onStartSim,
  onStartGps,
  onTogglePause,
  onChangeSpeed,
  onToggleVoice,
  onToggle3D,
  onOpenSettings,
  onExitCarPlay,
}: CarPlayViewProps) {
  const t = TRANSLATIONS[locale];
  const [clock, setClock] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setClock(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const isArrived = liveNav.status === 'arrived';
  const currentStep =
    liveNav.status === 'idle'
      ? route?.steps[0]
      : route?.steps[liveNav.currentStepIndex + 1] ?? route?.steps[liveNav.currentStepIndex];
  const speedKmh = Math.max(0, Math.round(liveNav.speedMetersPerSec * 3.6));

  return (
    <>
      {/* Apple CarPlay-style Left Dock Bar */}
      <aside className="carplay-dock" aria-label="CarPlay Dock">
        <div>
          <div className="carplay-clock">{clock}</div>
          <div style={{ fontSize: 10, color: '#34d399', textAlign: 'center', marginTop: 2 }}>
            GPS
          </div>
        </div>

        <div className="carplay-dock-icons">
          <button
            type="button"
            className="carplay-dock-btn active"
            title={t.startGps}
            onClick={route ? onStartGps : onStartSampleRoute}
          >
            ◎
          </button>
          <button
            type="button"
            className="carplay-dock-btn"
            title={t.toggle3DTitle}
            onClick={onToggle3D}
            style={{ fontSize: 13, fontWeight: 800 }}
          >
            {is3D ? '3D' : '2D'}
          </button>
          <button
            type="button"
            className="carplay-dock-btn"
            title={voiceEnabled ? t.voiceOffTitle : t.voiceOnTitle}
            onClick={onToggleVoice}
          >
            <SpeakerIcon enabled={voiceEnabled} />
          </button>
          <button
            type="button"
            className="carplay-dock-btn"
            title="Settings"
            onClick={onOpenSettings}
          >
            ⚙
          </button>
        </div>

        <button
          id="btn-carplay-exit"
          type="button"
          className="carplay-dock-btn exit"
          title="Exit CarPlay"
          onClick={onExitCarPlay}
          style={{ fontSize: 16, fontWeight: 900 }}
        >
          ✕
        </button>
      </aside>

      {/* Large High-Contrast Driving Turn Card */}
      <section className="carplay-card" aria-label="CarPlay Navigation">
        {route ? (
          <>
            <div className={`carplay-turn-header ${isArrived ? 'arrived' : ''}`}>
              <div className="carplay-turn-icon">
                <TurnIcon
                  maneuver={isArrived ? 'arrive' : currentStep?.maneuver ?? 'straight'}
                  size={38}
                />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="carplay-turn-dist">
                  {isArrived
                    ? t.arrivedTitle
                    : formatDistance(
                        liveNav.status === 'idle'
                          ? currentStep?.distanceMeters ?? route.distanceMeters
                          : liveNav.distanceToNextTurn,
                      )}
                </div>
                <div className="carplay-turn-instr">
                  {isArrived
                    ? t.arrivedDesc(route.destination.name)
                    : currentStep?.instruction ?? t.defaultInstruction}
                </div>
              </div>
            </div>

            <div className="carplay-meta-bar">
              <div className="carplay-stats-row">
                <span className="carplay-eta">
                  {formatDurationLocalized(
                    liveNav.status === 'idle' ? route.durationSeconds : liveNav.remainingSeconds,
                    locale,
                  )}
                </span>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#e2e8f0' }}>
                  {formatDistance(
                    liveNav.status === 'idle' ? route.distanceMeters : liveNav.remainingDistance,
                  )}{' '}
                  · {formatEta(liveNav.status === 'idle' ? route.durationSeconds : liveNav.remainingSeconds)}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                {liveNav.status === 'idle' ? (
                  <>
                    <button
                      type="button"
                      className="mc-btn mc-btn-primary"
                      style={{ flex: 1 }}
                      onClick={onStartSim}
                    >
                      {t.startSim}
                    </button>
                    <button
                      type="button"
                      className="mc-btn"
                      style={{ flex: 1, background: '#1e293b', color: '#fff', borderColor: '#334155' }}
                      onClick={onStartGps}
                    >
                      {t.startGps}
                    </button>
                  </>
                ) : (
                  <>
                    {([1, 2, 4] as SimulationSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        className={`mc-btn speed-btn ${simSpeed === spd ? 'active' : ''}`}
                        style={{
                          padding: '6px 10px',
                          background: simSpeed === spd ? '#03c75a' : '#1e293b',
                          color: '#fff',
                          borderColor: '#334155',
                        }}
                        onClick={() => onChangeSpeed(spd)}
                      >
                        {spd}x
                      </button>
                    ))}
                    <button
                      type="button"
                      className="mc-btn"
                      style={{ flex: 1, background: '#1e293b', color: '#fff', borderColor: '#334155' }}
                      onClick={onTogglePause}
                    >
                      {liveNav.status === 'paused' ? t.resume : t.pause}
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="carplay-meta-bar" style={{ padding: 20 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>CarPlay Mode</div>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>{t.mapClickHint}</div>
            <button
              type="button"
              className="mc-btn mc-btn-primary"
              onClick={onStartSampleRoute}
            >
              {t.sampleGwanghwamunGangnam}
            </button>
          </div>
        )}
      </section>

      {/* Speedometer Badge */}
      <div className="carplay-speed-pill" aria-label="Speed">
        <span className="carplay-speed-num">{speedKmh}</span>
        <span className="carplay-speed-unit">km/h</span>
      </div>
    </>
  );
}
