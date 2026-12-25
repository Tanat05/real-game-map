import type { GameThemePack, ThemeId } from '../types/map';
import { TRANSLATIONS, type Locale } from '../i18n/translations';
import { Cube3DIcon, ThemeSwatchIcon } from './PixelIcons';

interface ThemeHotbarProps {
  themes: GameThemePack[];
  activeThemeId: ThemeId;
  is3D: boolean;
  locale: Locale;
  onSelectTheme: (id: ThemeId) => void;
  onToggle3D: () => void;
}

export function ThemeHotbar({
  themes,
  activeThemeId,
  is3D,
  locale,
  onSelectTheme,
  onToggle3D,
}: ThemeHotbarProps) {
  const t = TRANSLATIONS[locale];
  const activeTheme = themes.find((th) => th.id === activeThemeId) ?? themes[0];
  const activeText = t.themes[activeTheme.id];

  return (
    <div className="hotbar-container" aria-label={t.hotbarAria}>
      <div className="hotbar-toast">
        {activeText.name} · {is3D ? t.view3D : t.view2D}
      </div>
      <div className="hotbar" role="toolbar" aria-label={t.hotbarAria}>
        {themes.map((theme) => {
          const isActive = theme.id === activeThemeId;
          const thText = t.themes[theme.id];
          return (
            <button
              key={theme.id}
              id={`hotbar-theme-${theme.id}`}
              type="button"
              className={`hotbar-slot ${isActive ? 'active' : ''}`}
              title={`${thText.name} (${t.hotkeyPrefix} ${theme.slotNumber}) — ${thText.description}`}
              onClick={() => onSelectTheme(theme.id)}
            >
              <span className="slot-key">{theme.slotNumber}</span>
              <ThemeSwatchIcon themeId={theme.id} />
              <span className="slot-label">{thText.shortName}</span>
            </button>
          );
        })}

        <div className="hotbar-divider" aria-hidden="true" />

        <button
          id="hotbar-toggle-3d"
          type="button"
          className={`hotbar-slot ${is3D ? 'active' : ''}`}
          title={t.toggle3DTitle}
          onClick={onToggle3D}
        >
          <span className="slot-key">5</span>
          <Cube3DIcon active={is3D} />
          <span className="slot-label">{is3D ? t.view3DShort : t.view2DShort}</span>
        </button>
      </div>
    </div>
  );
}
