import type { GameThemePack, ThemeId } from '../types/map';
import { Cube3DIcon, ThemeSwatchIcon } from './PixelIcons';

interface ThemeHotbarProps {
  themes: GameThemePack[];
  activeThemeId: ThemeId;
  is3D: boolean;
  onSelectTheme: (id: ThemeId) => void;
  onToggle3D: () => void;
}

export function ThemeHotbar({
  themes,
  activeThemeId,
  is3D,
  onSelectTheme,
  onToggle3D,
}: ThemeHotbarProps) {
  const activeTheme = themes.find((t) => t.id === activeThemeId) ?? themes[0];

  return (
    <div className="hotbar-container" aria-label="텍스처 팩 핫바">
      <div className="hotbar-toast">
        {activeTheme.name} · {is3D ? '3D 블록뷰' : '2D 평면뷰'}
      </div>
      <div className="hotbar" role="toolbar" aria-label="게임 텍스처 테마 선택">
        {themes.map((theme) => {
          const isActive = theme.id === activeThemeId;
          return (
            <button
              key={theme.id}
              id={`hotbar-theme-${theme.id}`}
              type="button"
              className={`hotbar-slot ${isActive ? 'active' : ''}`}
              title={`${theme.name} (단축키 ${theme.slotNumber}) — ${theme.description}`}
              onClick={() => onSelectTheme(theme.id)}
            >
              <span className="slot-key">{theme.slotNumber}</span>
              <ThemeSwatchIcon themeId={theme.id} />
              <span className="slot-label">{theme.shortName}</span>
            </button>
          );
        })}

        <div className="hotbar-divider" aria-hidden="true" />

        <button
          id="hotbar-toggle-3d"
          type="button"
          className={`hotbar-slot ${is3D ? 'active' : ''}`}
          title="3D 블록 / 2D 지도 시점 전환 (단축키 5)"
          onClick={onToggle3D}
        >
          <span className="slot-key">5</span>
          <Cube3DIcon active={is3D} />
          <span className="slot-label">{is3D ? '3D ON' : '2D MAP'}</span>
        </button>
      </div>
    </div>
  );
}
