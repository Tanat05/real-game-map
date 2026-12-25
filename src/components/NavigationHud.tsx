import type {
  LiveNavState,
  RouteData,
  SimulationSpeed,
} from '../types/map';
import { formatDurationLocalized, TRANSLATIONS, type Locale } from '../i18n/translations';
import { formatDistance, formatEta } from '../services/routing';
import { SpeakerIcon, TurnIcon } from './PixelIcons';

interface NavigationHudProps {
  route: RouteData;
  liveNav: LiveNavState;
  simSpeed: SimulationSpeed;
  voiceEnabled: boolean;
  locale: Locale;
  onToggleVoice: () => void;
  onChangeSpeed: (speed: SimulationSpeed) => void;
  onTogglePause: () => void;
  onToggleFollow: () => void;
  onStop: () => void;
}

export function NavigationHud({
  route,
  liveNav,
  simSpeed,
  voiceEnabled,
  locale,
  onToggleVoice,
  onChangeSpeed,
  onTogglePause,
  onToggleFollow,
  onStop,
}: NavigationHudProps) {
  const t = TRANSLATIONS[locale];
  const isArrived = liveNav.status === 'arrived';
  const currentStep = route.steps[liveNav.currentStepIndex] ?? route.steps[0];
  const nextStep = route.steps[liveNav.currentStepIndex + 1];

  return (
    <section
      className={`mc-panel nav-hud ${isArrived ? 'arrived' : ''}`}
      aria-label={t.hudAria}
    >
      <div className="nav-hud-main">
        <div className="nav-hud-icon">
          <TurnIcon
            maneuver={isArrived ? 'arrive' : currentStep?.maneuver ?? 'straight'}
            size={34}
          />
        </div>
        <div className="nav-hud-copy">
          <div className="nav-hud-dist">
            {isArrived
              ? t.arrivedTitle
              : formatDistance(liveNav.distanceToNextTurn)}
          </div>
          <div className="nav-hud-instr">
            {isArrived
              ? t.arrivedDesc(route.destination.name)
              : currentStep?.instruction ?? t.defaultInstruction}
          </div>
          {!isArrived && nextStep && (
            <div className="nav-hud-next">
              {t.nextPrefix}: {nextStep.instruction}
            </div>
          )}
        </div>
      </div>

      <div className="nav-hud-bar">
        <div className="nav-hud-stats">
          <span>
            {t.remainingPrefix} {formatDistance(liveNav.remainingDistance)}
          </span>
          <span style={{ color: '#ffcf40' }}>
            {formatDurationLocalized(liveNav.remainingSeconds, locale)}
          </span>
          <span style={{ color: '#b8b0a4', fontSize: 11.5 }}>
            {formatEta(liveNav.remainingSeconds)}
          </span>
        </div>

        <div className="nav-hud-controls">
          {(liveNav.status === 'simulating' || liveNav.status === 'paused') && (
            <>
              {([1, 2, 4] as SimulationSpeed[]).map((spd) => (
                <button
                  key={spd}
                  id={`btn-speed-${spd}x`}
                  type="button"
                  className={`mc-btn speed-btn ${simSpeed === spd ? 'active' : ''}`}
                  onClick={() => onChangeSpeed(spd)}
                >
                  {spd}x
                </button>
              ))}
              <button
                id="btn-nav-pause"
                type="button"
                className="mc-btn"
                onClick={onTogglePause}
              >
                {liveNav.status === 'paused' ? t.resume : t.pause}
              </button>
            </>
          )}

          {!liveNav.followCamera && !isArrived && (
            <button
              type="button"
              className="mc-btn mc-btn-primary"
              onClick={onToggleFollow}
            >
              {t.followMe}
            </button>
          )}

          <button
            id="btn-nav-voice"
            type="button"
            className="mc-btn"
            onClick={onToggleVoice}
            title={voiceEnabled ? t.voiceOffTitle : t.voiceOnTitle}
            aria-label={voiceEnabled ? t.voiceOffTitle : t.voiceOnTitle}
          >
            <SpeakerIcon enabled={voiceEnabled} />
          </button>

          <button
            id="btn-nav-stop"
            type="button"
            className="mc-btn mc-btn-danger"
            onClick={onStop}
          >
            {t.stopNav}
          </button>
        </div>
      </div>
    </section>
  );
}
