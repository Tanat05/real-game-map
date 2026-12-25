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
  // distanceToNextTurn is remaining distance to the END of currentStep (where nextStep begins).
  // Display upcomingStep (nextStep) so icon, distance, text, and voice guidance ALWAYS match!
  const upcomingStep = route.steps[liveNav.currentStepIndex + 1] ?? currentStep;
  const afterNextStep = route.steps[liveNav.currentStepIndex + 1]
    ? route.steps[liveNav.currentStepIndex + 2]
    : undefined;

  return (
    <>
      {/* Top Turn-by-Turn Banner (Naver Map clean emerald card) */}
      <section
        className={`mc-panel nav-hud ${isArrived ? 'arrived' : ''}`}
        aria-label={t.hudAria}
      >
        <div className="nav-hud-main">
          <div className="nav-hud-icon">
            <TurnIcon
              maneuver={isArrived ? 'arrive' : upcomingStep?.maneuver ?? 'straight'}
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
                : upcomingStep?.instruction ?? t.defaultInstruction}
            </div>
          </div>
        </div>
        {!isArrived && afterNextStep && (
          <div className="nav-hud-next-strip">
            <span className="nav-hud-next-badge">{t.nextPrefix}</span>
            <span className="nav-hud-next-text">{afterNextStep.instruction}</span>
          </div>
        )}
      </section>

      {/* Floating Re-center Pill above bottom bar so it never crowds/clips the mobile control row */}
      {!liveNav.followCamera && !isArrived && (
        <button
          id="btn-nav-recenter"
          type="button"
          className="nav-recenter-btn"
          onClick={onToggleFollow}
        >
          ◎ {t.followMe}
        </button>
      )}

      {/* Bottom Floating Navigation Bar (Naver Map style) */}
      <div className="mc-panel nav-bottom-bar" role="region" aria-label={t.remainingPrefix}>
        <div className="nav-bottom-stats">
          <span className="nav-bottom-time">
            {formatDurationLocalized(liveNav.remainingSeconds, locale)}
          </span>
          <span className="nav-bottom-meta">
            {formatDistance(liveNav.remainingDistance)} · {formatEta(liveNav.remainingSeconds)}
          </span>
        </div>

        <div className="nav-hud-controls">
          {(liveNav.status === 'simulating' || liveNav.status === 'paused') && (
            <>
              <div className="nav-speed-group">
                {([1, 2, 4] as SimulationSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    id={`btn-speed-${spd}x`}
                    type="button"
                    className={`nav-speed-btn ${simSpeed === spd ? 'active' : ''}`}
                    onClick={() => onChangeSpeed(spd)}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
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

          <button
            id="btn-nav-voice"
            type="button"
            className="mc-btn nav-icon-btn"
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
    </>
  );
}
