import type {
  LiveNavState,
  RouteData,
  SimulationSpeed,
} from '../types/map';
import { formatDistance, formatDuration, formatEta } from '../services/routing';
import { SpeakerIcon, TurnIcon } from './PixelIcons';

interface NavigationHudProps {
  route: RouteData;
  liveNav: LiveNavState;
  simSpeed: SimulationSpeed;
  voiceEnabled: boolean;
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
  onToggleVoice,
  onChangeSpeed,
  onTogglePause,
  onToggleFollow,
  onStop,
}: NavigationHudProps) {
  const isArrived = liveNav.status === 'arrived';
  const currentStep = route.steps[liveNav.currentStepIndex] ?? route.steps[0];
  const nextStep = route.steps[liveNav.currentStepIndex + 1];

  return (
    <section
      className={`mc-panel nav-hud ${isArrived ? 'arrived' : ''}`}
      aria-label="실시간 내비게이션 안내"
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
              ? '도착 완료!'
              : formatDistance(liveNav.distanceToNextTurn)}
          </div>
          <div className="nav-hud-instr">
            {isArrived
              ? `${route.destination.name}에 도착했습니다.`
              : currentStep?.instruction ?? '경로를 따라 이동하세요'}
          </div>
          {!isArrived && nextStep && (
            <div className="nav-hud-next">
              다음: {nextStep.instruction}
            </div>
          )}
        </div>
      </div>

      <div className="nav-hud-bar">
        <div className="nav-hud-stats">
          <span>남은 {formatDistance(liveNav.remainingDistance)}</span>
          <span style={{ color: '#ffcf40' }}>
            {formatDuration(liveNav.remainingSeconds)}
          </span>
          <span style={{ color: '#b8b0a4', fontSize: 11.5 }}>
            {formatEta(liveNav.remainingSeconds)} 도착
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
                {liveNav.status === 'paused' ? '재개' : '일시정지'}
              </button>
            </>
          )}

          {!liveNav.followCamera && !isArrived && (
            <button
              type="button"
              className="mc-btn mc-btn-primary"
              onClick={onToggleFollow}
            >
              내 위치
            </button>
          )}

          <button
            id="btn-nav-voice"
            type="button"
            className="mc-btn"
            onClick={onToggleVoice}
            title={voiceEnabled ? '음성 안내 끄기' : '음성 안내 켜기'}
            aria-label={voiceEnabled ? '음성 안내 끄기' : '음성 안내 켜기'}
          >
            <SpeakerIcon enabled={voiceEnabled} />
          </button>

          <button
            id="btn-nav-stop"
            type="button"
            className="mc-btn mc-btn-danger"
            onClick={onStop}
          >
            종료
          </button>
        </div>
      </div>
    </section>
  );
}
