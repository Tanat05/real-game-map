import type { ManeuverIcon, ThemeId, TravelMode } from '../types/map';

export function CraftLogoIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {/* Grass Block isometric mini icon */}
      <polygon points="8,1 15,4 8,7 1,4" fill="#79b546" />
      <polygon points="8,1 11,2.5 8,4 5,2.5" fill="#8fd159" />
      <polygon points="1,4 8,7 8,15 1,12" fill="#866043" />
      <polygon points="8,7 15,4 15,12 8,15" fill="#6b4a32" />
      <polygon points="1,4 8,7 8,9 5,8 3,9 1,7" fill="#5da030" />
      <polygon points="8,7 15,4 15,6.5 13,8 10,7 8,9" fill="#4f8c27" />
      {/* Mini road/diamond highlight */}
      <rect x="6" y="3" width="4" height="2" fill="#32f5e6" opacity="0.9" />
      <polygon points="8,1 15,4 15,12 8,15 1,12 1,4" fill="none" stroke="#141210" strokeWidth="0.9" />
    </svg>
  );
}

export function ThemeSwatchIcon({ themeId }: { themeId: ThemeId }) {
  if (themeId === 'minecraft-overworld') {
    return (
      <svg width="24" height="24" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="1" width="10" height="4" fill="#79b546" />
        <rect x="1" y="4" width="10" height="2" fill="#58942e" />
        <rect x="3" y="4" width="2" height="3" fill="#58942e" />
        <rect x="8" y="4" width="2" height="2" fill="#58942e" />
        <rect x="1" y="6" width="10" height="5" fill="#866043" />
        <rect x="2" y="8" width="2" height="1" fill="#6b4a32" />
        <rect x="7" y="9" width="2" height="1" fill="#a07452" />
        <rect x="1" y="1" width="10" height="10" fill="none" stroke="#141210" strokeWidth="0.9" />
      </svg>
    );
  }
  if (themeId === 'minecraft-night') {
    return (
      <svg width="24" height="24" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="1" width="10" height="10" fill="#1b263b" />
        <rect x="2" y="2" width="3" height="3" fill="#ffe07a" />
        <rect x="3" y="2" width="2" height="2" fill="#1b263b" />
        <rect x="7" y="5" width="3" height="6" fill="#3a414d" />
        <rect x="8" y="6" width="1" height="1" fill="#ffd54f" />
        <rect x="8" y="8" width="1" height="1" fill="#ffe07a" />
        <rect x="2" y="7" width="4" height="4" fill="#2e3645" />
        <rect x="4" y="8" width="1" height="1" fill="#ffe07a" />
        <rect x="1" y="1" width="10" height="10" fill="none" stroke="#0d111a" strokeWidth="0.9" />
      </svg>
    );
  }
  if (themeId === 'minecraft-nether') {
    return (
      <svg width="24" height="24" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="1" width="10" height="6" fill="#782d2d" />
        <rect x="2" y="2" width="2" height="2" fill="#99262c" />
        <rect x="7" y="3" width="3" height="2" fill="#5e2020" />
        <rect x="1" y="7" width="10" height="4" fill="#e06616" />
        <rect x="2" y="8" width="4" height="1" fill="#ffb830" />
        <rect x="7" y="9" width="3" height="1" fill="#ffe066" />
        <rect x="1" y="1" width="10" height="10" fill="none" stroke="#1c0c0e" strokeWidth="0.9" />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#4eb85c" />
      <rect x="1" y="8" width="10" height="3" fill="#2eb1f0" />
      <rect x="3" y="3" width="6" height="4" fill="#f0e6d2" />
      <rect x="2" y="2" width="8" height="2" fill="#c96747" />
      <rect x="5" y="5" width="2" height="2" fill="#7d562d" />
      <rect x="1" y="1" width="10" height="10" fill="none" stroke="#1a2b4a" strokeWidth="0.9" />
    </svg>
  );
}

export function Cube3DIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <polygon points="8,1 14,4.5 8,8 2,4.5" fill={active ? '#32f5e6' : '#a8a29a'} />
      <polygon points="2,4.5 8,8 8,14.5 2,11" fill={active ? '#19a8a0' : '#7a746c'} />
      <polygon points="8,8 14,4.5 14,11 8,14.5" fill={active ? '#0f736d' : '#57524c'} />
      <polygon points="8,1 14,4.5 14,11 8,14.5 2,11 2,4.5" fill="none" stroke="#141210" strokeWidth="1" />
    </svg>
  );
}

export function ModeIcon({ mode }: { mode: TravelMode }) {
  if (mode === 'driving') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
        <rect x="3" y="4" width="10" height="4" />
        <rect x="1" y="7" width="14" height="5" />
        <rect x="3" y="11" width="3" height="2" fill="#141210" />
        <rect x="10" y="11" width="3" height="2" fill="#141210" />
        <rect x="4" y="5" width="3" height="2" fill="#b3ecff" />
        <rect x="9" y="5" width="3" height="2" fill="#b3ecff" />
      </svg>
    );
  }
  if (mode === 'walking') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
        <rect x="7" y="1" width="3" height="3" />
        <rect x="6" y="4" width="4" height="5" />
        <rect x="4" y="5" width="2" height="3" />
        <rect x="10" y="5" width="2" height="3" />
        <rect x="5" y="9" width="2" height="5" />
        <rect x="9" y="9" width="2" height="5" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      <rect x="1" y="9" width="4" height="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="9" width="4" height="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="7" width="8" height="1.8" />
      <rect x="7" y="4" width="2" height="6" />
      <rect x="9" y="4" width="3" height="1.6" />
    </svg>
  );
}

export function TurnIcon({ maneuver, size = 22 }: { maneuver: ManeuverIcon; size?: number }) {
  const color = maneuver === 'arrive' ? '#ffcf40' : '#ffffff';

  if (maneuver === 'arrive') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="2" width="2" height="13" fill="#fff" />
        <rect x="5" y="2" width="8" height="6" fill="#ef4444" />
        <rect x="5" y="2" width="3" height="3" fill="#fff" />
        <rect x="8" y="5" width="3" height="3" fill="#fff" />
      </svg>
    );
  }

  if (maneuver === 'depart') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="6" y="1" width="4" height="4" fill="#22c55e" />
        <rect x="7" y="5" width="2" height="9" fill="#fff" />
        <rect x="4" y="5" width="8" height="2" fill="#fff" />
      </svg>
    );
  }

  if (maneuver === 'uturn') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="square" aria-hidden="true">
        <path d="M11 14V6a3 3 0 0 0-6 0v7" />
        <polyline points="2,10 5,13 8,10" />
      </svg>
    );
  }

  if (maneuver === 'roundabout') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2" aria-hidden="true">
        <circle cx="8" cy="9" r="3.5" />
        <path d="M8 5.5V2" />
        <polyline points="5.5,4 8,1.5 10.5,4" />
      </svg>
    );
  }

  if (maneuver === 'left' || maneuver === 'sharp-left' || maneuver === 'ramp-left') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="square" aria-hidden="true">
        <path d="M11 14V6H4" />
        <polyline points="7,3 3.5,6 7,9" />
      </svg>
    );
  }

  if (maneuver === 'right' || maneuver === 'sharp-right' || maneuver === 'ramp-right') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="square" aria-hidden="true">
        <path d="M5 14V6h7" />
        <polyline points="9,3 12.5,6 9,9" />
      </svg>
    );
  }

  if (maneuver === 'slight-left') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="square" aria-hidden="true">
        <path d="M10 14V8L5 3" />
        <polyline points="4.5,7.5 4.5,2.5 9.5,2.5" />
      </svg>
    );
  }

  if (maneuver === 'slight-right') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="square" aria-hidden="true">
        <path d="M6 14V8l5-5" />
        <polyline points="6.5,2.5 11.5,2.5 11.5,7.5" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="square" aria-hidden="true">
      <path d="M8 14V3" />
      <polyline points="4,7 8,2.5 12,7" />
    </svg>
  );
}

export function SpeakerIcon({ enabled }: { enabled: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="none" aria-hidden="true">
      <rect x="2" y="6" width="3" height="4" fill="#f7f4ee" />
      <polygon points="5,6 9,3 9,13 5,10" fill="#f7f4ee" />
      {enabled ? (
        <>
          <path d="M11 6v4" stroke="#ffcf40" strokeWidth="1.8" />
          <path d="M13.5 4v8" stroke="#ffcf40" strokeWidth="1.8" />
        </>
      ) : (
        <>
          <path d="M11 5.5l4 5" stroke="#ff6b57" strokeWidth="1.8" />
          <path d="M15 5.5l-4 5" stroke="#ff6b57" strokeWidth="1.8" />
        </>
      )}
    </svg>
  );
}
