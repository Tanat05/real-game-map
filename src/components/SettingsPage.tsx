import { useRef } from 'react';
import type { GameThemePack, ThemeId } from '../types/map';
import { platform, type LocationPermissionState } from '../services/platform';
import type { LoadedResourcePack } from '../textures/resourcePackLoader';
import { LOCALE_OPTIONS, TRANSLATIONS, type Locale } from '../i18n/translations';
import { ThemeSwatchIcon } from './PixelIcons';

interface SettingsPageProps {
  open: boolean;
  themes: GameThemePack[];
  activeThemeId: ThemeId;
  is3D: boolean;
  locale: Locale;
  voiceEnabled: boolean;
  carPlayMode: boolean;
  gpsPermission: LocationPermissionState;
  customPack: LoadedResourcePack | null;
  loadingPack: boolean;
  onClose: () => void;
  onSelectTheme: (id: ThemeId) => void;
  onSetIs3D: (is3D: boolean) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleVoice: () => void;
  onToggleCarPlay: () => void;
  onRequestGps: () => void;
  onUploadResourcePack: (file: File) => void;
  onResetResourcePack: () => void;
}

const SETTINGS_COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    close: string;
    sectionTheme: string;
    sectionPack: string;
    packLabel: string;
    packDesc: string;
    packLoaded: (name: string, count: number) => string;
    packUploadBtn: string;
    packLoading: string;
    packResetBtn: string;
    sectionDisplay: string;
    viewModeLabel: string;
    viewModeDesc: string;
    languageLabel: string;
    voiceLabel: string;
    voiceDesc: string;
    on: string;
    off: string;
    carPlayLabel: string;
    carPlayDesc: string;
    carPlayOpen: string;
    carPlayClose: string;
    sectionGps: string;
    gpsLabel: string;
    gpsRequestBtn: string;
    gpsBlockedHintWeb: string;
    gpsBlockedHintNative: string;
    gpsInsecureHint: string;
    gpsStatus: Record<LocationPermissionState, string>;
  }
> = {
  ko: {
    title: '설정',
    subtitle: '지도 테마, 마인크래프트 리소스팩, 언어 및 GPS 권한을 관리합니다',
    close: '닫기',
    sectionTheme: '지도 테마',
    sectionPack: '실제 마인크래프트 리소스팩 (.zip)',
    packLabel: '커스텀 블록 텍스처 적용',
    packDesc: '소지 중인 마크 리소스팩(.zip — 기본·Faithful 등)을 불러오면 실제 블록 PNG 텍스처가 즉시 적용됩니다',
    packLoaded: (name, count) => `적용됨: ${name} (${count}종 블록)`,
    packUploadBtn: 'ZIP 불러오기',
    packLoading: '불러오는 중...',
    packResetBtn: '기본값 복원',
    sectionDisplay: '보기 및 안내',
    viewModeLabel: '지도 시점',
    viewModeDesc: '3D 복셀 건물뷰 또는 2D 탑뷰 지붕 지도',
    languageLabel: '언어',
    voiceLabel: '음성 안내 (TTS)',
    voiceDesc: '회전 및 도착 시 음성으로 안내합니다',
    on: '켜기',
    off: '끄기',
    carPlayLabel: '카플레이 / 차량 모드',
    carPlayDesc: '큰 글씨와 좌측 독이 있는 가로형 주행 HUD',
    carPlayOpen: '켜기',
    carPlayClose: '끄기',
    sectionGps: '위치 권한 (GPS)',
    gpsLabel: '현재 권한 상태',
    gpsRequestBtn: '권한 요청',
    gpsBlockedHintWeb: '브라우저 주소창 왼쪽 자물쇠/설정 아이콘 → 위치 → "허용"으로 변경 후 다시 시도하세요. (카톡·인스타 등 인앱 브라우저에서는 Chrome/Safari로 열어 주세요.)',
    gpsBlockedHintNative: '휴대폰 설정 → 앱 → CraftNavi → 권한 → 위치 → "앱 사용 중에만 허용"으로 변경해 주세요.',
    gpsInsecureHint: 'HTTPS 보안 연결에서만 위치 정보(GPS)가 동작합니다.',
    gpsStatus: {
      granted: '허용됨',
      prompt: '요청 필요',
      denied: '거부됨',
      unavailable: '미지원',
    },
  },
  en: {
    title: 'Settings',
    subtitle: 'Manage map theme, Minecraft resource pack, language, and GPS permissions',
    close: 'Close',
    sectionTheme: 'Map Theme',
    sectionPack: 'Real Minecraft Resource Pack (.zip)',
    packLabel: 'Load custom block textures',
    packDesc: 'Import your own Minecraft resource pack (.zip — Default, Faithful, etc.) to apply real block PNGs locally',
    packLoaded: (name, count) => `Loaded: ${name} (${count} blocks)`,
    packUploadBtn: 'Load ZIP',
    packLoading: 'Loading...',
    packResetBtn: 'Reset',
    sectionDisplay: 'Display & Guidance',
    viewModeLabel: 'Map View',
    viewModeDesc: '3D voxel buildings or 2D top-down roof map',
    languageLabel: 'Language',
    voiceLabel: 'Voice Guidance (TTS)',
    voiceDesc: 'Spoken turn-by-turn directions',
    on: 'On',
    off: 'Off',
    carPlayLabel: 'CarPlay / Vehicle Mode',
    carPlayDesc: 'Large-text widescreen driving HUD with dock',
    carPlayOpen: 'Enter',
    carPlayClose: 'Exit',
    sectionGps: 'Location (GPS)',
    gpsLabel: 'Permission status',
    gpsRequestBtn: 'Request GPS',
    gpsBlockedHintWeb: 'Click the lock/settings icon in your browser address bar → Location → Allow, then retry. (In KakaoTalk/Instagram in-app browsers, open in Chrome/Safari.)',
    gpsBlockedHintNative: 'Go to Device Settings → Apps → CraftNavi → Permissions → Location → Allow while using the app.',
    gpsInsecureHint: 'Location (GPS) requires a secure HTTPS connection.',
    gpsStatus: {
      granted: 'Granted',
      prompt: 'Not requested',
      denied: 'Denied',
      unavailable: 'Unavailable',
    },
  },
  ja: {
    title: '設定',
    subtitle: '地図テーマ・マイクラリソースパック・言語・GPS権限を管理します',
    close: '閉じる',
    sectionTheme: '地図テーマ',
    sectionPack: 'マイクラ リソースパック (.zip)',
    packLabel: '実際のブロックテクスチャを適用',
    packDesc: 'お手持ちのリソースパック(.zip)を読み込むと実際のマイクラブロックPNGを適用できます',
    packLoaded: (name, count) => `適用中: ${name} (${count}種)`,
    packUploadBtn: 'ZIPを読み込む',
    packLoading: '読み込み中...',
    packResetBtn: 'リセット',
    sectionDisplay: '表示と案内',
    viewModeLabel: '地図の視点',
    viewModeDesc: '3Dボクセル建築または2D屋根マップ',
    languageLabel: '言語',
    voiceLabel: '音声案内 (TTS)',
    voiceDesc: '右左折や到着時に音声で案内します',
    on: 'オン',
    off: 'オフ',
    carPlayLabel: 'CarPlay / 車載モード',
    carPlayDesc: '大きな文字と左ドック付きの横画面ナビHUD',
    carPlayOpen: '開始',
    carPlayClose: '終了',
    sectionGps: '位置情報権限 (GPS)',
    gpsLabel: '現在の状態',
    gpsRequestBtn: '権限をリクエスト',
    gpsBlockedHintWeb: 'アドレスバー左の鍵/設定アイコン → 位置情報 →「許可」に変更後、再試行してください。',
    gpsBlockedHintNative: '端末の設定 → アプリ → CraftNavi → 権限 → 位置情報 →「アプリの使用中のみ許可」に変更してください。',
    gpsInsecureHint: '位置情報(GPS)はHTTPS接続でのみ利用できます。',
    gpsStatus: {
      granted: '許可済み',
      prompt: '未設定',
      denied: '拒否済み',
      unavailable: '非対応',
    },
  },
  zh: {
    title: '设置',
    subtitle: '管理地图主题、我的世界材质包、语言与 GPS 定位权限',
    close: '关闭',
    sectionTheme: '地图主题',
    sectionPack: '我的世界材质包 (.zip)',
    packLabel: '加载真实方块贴图',
    packDesc: '导入你的 Minecraft 资源包 (.zip) 即可在本地实时应用真实方块 PNG 贴图',
    packLoaded: (name, count) => `已加载: ${name} (${count} 种方块)`,
    packUploadBtn: '导入 ZIP',
    packLoading: '加载中...',
    packResetBtn: '恢复默认',
    sectionDisplay: '显示与导航',
    viewModeLabel: '地图视角',
    viewModeDesc: '3D 体素建筑或 2D 俯视屋顶地图',
    languageLabel: '语言',
    voiceLabel: '语音播报 (TTS)',
    voiceDesc: '转弯和到达时进行语音提示',
    on: '开启',
    off: '关闭',
    carPlayLabel: 'CarPlay / 车载模式',
    carPlayDesc: '大字体横屏驾驶 HUD 与左侧快捷栏',
    carPlayOpen: '进入',
    carPlayClose: '退出',
    sectionGps: '定位权限 (GPS)',
    gpsLabel: '当前状态',
    gpsRequestBtn: '请求定位',
    gpsBlockedHintWeb: '点击浏览器地址栏左侧的锁/设置图标 → 位置信息 → 允许，然后重试。',
    gpsBlockedHintNative: '请在系统设置 → 应用 → CraftNavi → 权限 → 位置信息中设为“仅在使用时允许”。',
    gpsInsecureHint: '定位功能 (GPS) 仅支持 HTTPS 安全连接。',
    gpsStatus: {
      granted: '已允许',
      prompt: '待授权',
      denied: '已拒绝',
      unavailable: '不支持',
    },
  },
};

export function SettingsPage({
  open,
  themes,
  activeThemeId,
  is3D,
  locale,
  voiceEnabled,
  carPlayMode,
  gpsPermission,
  customPack,
  loadingPack,
  onClose,
  onSelectTheme,
  onSetIs3D,
  onChangeLocale,
  onToggleVoice,
  onToggleCarPlay,
  onRequestGps,
  onUploadResourcePack,
  onResetResourcePack,
}: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  const t = TRANSLATIONS[locale];
  const s = SETTINGS_COPY[locale];

  return (
    <div
      className="settings-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={s.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="settings-modal">
        <header className="settings-header">
          <div>
            <h2 className="settings-title">{s.title}</h2>
            <p className="settings-subtitle">{s.subtitle}</p>
          </div>
          <button
            id="btn-settings-close"
            type="button"
            className="mc-btn"
            onClick={onClose}
            style={{ borderRadius: 999, padding: '6px 14px' }}
          >
            {s.close}
          </button>
        </header>

        <div className="settings-body">
          {/* Theme Selection Grid */}
          <section>
            <h3 className="settings-section-title">{s.sectionTheme}</h3>
            <div className="theme-grid">
              {themes.map((th) => {
                const info = t.themes[th.id];
                const active = th.id === activeThemeId;
                return (
                  <button
                    key={th.id}
                    id={`settings-theme-${th.id}`}
                    type="button"
                    className={`theme-card ${active ? 'active' : ''}`}
                    onClick={() => onSelectTheme(th.id)}
                  >
                    <ThemeSwatchIcon themeId={th.id} />
                    <div>
                      <div className="theme-card-name">{info.name}</div>
                      <div className="theme-card-desc">{info.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Real Minecraft Resource Pack (.zip) Loader */}
          <section>
            <h3 className="settings-section-title">{s.sectionPack}</h3>
            <div className="settings-row" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="settings-row-label">{s.packLabel}</div>
                <div className="settings-row-desc">{s.packDesc}</div>
                {customPack && (
                  <div style={{ marginTop: 6 }}>
                    <span className="perm-badge granted">
                      {s.packLoaded(customPack.name, customPack.matchedBlocks)}
                    </span>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                <input
                  ref={fileInputRef}
                  id="input-resource-pack"
                  type="file"
                  accept=".zip,application/zip"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadResourcePack(file);
                    e.target.value = '';
                  }}
                />
                <button
                  id="btn-load-resource-pack"
                  type="button"
                  className="mc-btn mc-btn-primary"
                  disabled={loadingPack}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {loadingPack ? s.packLoading : s.packUploadBtn}
                </button>
                {customPack && (
                  <button
                    id="btn-reset-resource-pack"
                    type="button"
                    className="mc-btn"
                    onClick={onResetResourcePack}
                  >
                    {s.packResetBtn}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Display & Guidance Controls */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <h3 className="settings-section-title" style={{ marginBottom: 2 }}>
              {s.sectionDisplay}
            </h3>

            <div className="settings-row">
              <div>
                <div className="settings-row-label">{s.viewModeLabel}</div>
                <div className="settings-row-desc">{s.viewModeDesc}</div>
              </div>
              <div className="segmented-ctrl">
                <button
                  type="button"
                  className={`seg-btn ${is3D ? 'active' : ''}`}
                  onClick={() => onSetIs3D(true)}
                >
                  3D
                </button>
                <button
                  type="button"
                  className={`seg-btn ${!is3D ? 'active' : ''}`}
                  onClick={() => onSetIs3D(false)}
                >
                  2D
                </button>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row-label">{s.languageLabel}</div>
              <div className="segmented-ctrl">
                {LOCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    id={`settings-lang-${opt.id}`}
                    type="button"
                    className={`seg-btn ${locale === opt.id ? 'active' : ''}`}
                    onClick={() => onChangeLocale(opt.id)}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-row-label">{s.voiceLabel}</div>
                <div className="settings-row-desc">{s.voiceDesc}</div>
              </div>
              <button
                type="button"
                className={`mc-btn ${voiceEnabled ? 'mc-btn-primary' : ''}`}
                onClick={onToggleVoice}
                style={{ minWidth: 70 }}
              >
                {voiceEnabled ? s.on : s.off}
              </button>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-row-label">{s.carPlayLabel}</div>
                <div className="settings-row-desc">{s.carPlayDesc}</div>
              </div>
              <button
                id="btn-settings-carplay"
                type="button"
                className={`mc-btn ${carPlayMode ? 'mc-btn-danger' : 'mc-btn-primary'}`}
                onClick={() => {
                  onToggleCarPlay();
                  onClose();
                }}
                style={{ minWidth: 70 }}
              >
                {carPlayMode ? s.carPlayClose : s.carPlayOpen}
              </button>
            </div>
          </section>

          {/* GPS Permission Section */}
          <section>
            <h3 className="settings-section-title">{s.sectionGps}</h3>
            <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div className="settings-row-label">{s.gpsLabel}</div>
                  <div style={{ marginTop: 4 }}>
                    <span className={`perm-badge ${gpsPermission}`}>
                      {s.gpsStatus[gpsPermission]}
                    </span>
                  </div>
                </div>
                <button
                  id="btn-settings-request-gps"
                  type="button"
                  className="mc-btn mc-btn-primary"
                  onClick={onRequestGps}
                >
                  {s.gpsRequestBtn}
                </button>
              </div>
              {gpsPermission === 'denied' && (
                <div className="settings-row-desc" style={{ color: '#e11d48', lineHeight: 1.45 }}>
                  {platform.isNativeApp() ? s.gpsBlockedHintNative : s.gpsBlockedHintWeb}
                </div>
              )}
              {gpsPermission === 'unavailable' && (
                <div className="settings-row-desc" style={{ color: '#d97706', lineHeight: 1.45 }}>
                  {s.gpsInsecureHint}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
