import { useRef } from 'react';
import type { MapDisplaySettings, TimeOfDayMode } from '../types/map';
import { platform, type LocationPermissionState } from '../services/platform';
import type { LoadedResourcePack } from '../textures/resourcePackLoader';
import { LOCALE_OPTIONS, type Locale } from '../i18n/translations';

interface SettingsPageProps {
  open: boolean;
  timeOfDayMode: TimeOfDayMode;
  is3D: boolean;
  locale: Locale;
  voiceEnabled: boolean;
  carPlayMode: boolean;
  gpsPermission: LocationPermissionState;
  displaySettings: MapDisplaySettings;
  envStatusText?: string;
  customPack: LoadedResourcePack | null;
  loadingPack: boolean;
  onClose: () => void;
  onChangeTimeOfDayMode: (mode: TimeOfDayMode) => void;
  onSetIs3D: (is3D: boolean) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleVoice: () => void;
  onToggleCarPlay: () => void;
  onRequestGps: () => void;
  onChangeDisplaySettings: (next: MapDisplaySettings) => void;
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
    sectionLabels: string;
    storeNamesLabel: string;
    storeNamesDesc: string;
    roadNamesLabel: string;
    roadNamesDesc: string;
    placeNamesLabel: string;
    placeNamesDesc: string;
    buildingsLabel: string;
    buildingsDesc: string;
    viewModeLabel: string;
    viewModeDesc: string;
    languageLabel: string;
    voiceLabel: string;
    voiceDesc: string;
    on: string;
    off: string;
    carPlayLabel: string;
    carPlayDesc: string;
    carPlayNativeNote: string;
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
    subtitle: '지도 테마, 표시 항목, 리소스팩 및 GPS 권한을 관리합니다',
    close: '닫기',
    sectionTheme: '지도 테마',
    sectionPack: '실제 마인크래프트 리소스팩 / 클라이언트 (.zip · .jar)',
    packLabel: '실제 게임 텍스처 직접 불러오기',
    packDesc: '소지 중인 마크 게임 파일(.jar — versions/버전.jar)이나 리소스팩(.zip)을 선택하면 실제 PNG 텍스처가 기기에 저장·적용됩니다 (서버 업로드 없음)',
    packLoaded: (name, count) => `적용·저장됨: ${name} (${count}종 블록)`,
    packUploadBtn: 'ZIP / JAR 불러오기',
    packLoading: '불러오는 중...',
    packResetBtn: '기본값 복원',
    sectionDisplay: '보기 및 안내',
    sectionLabels: '지도 표시 항목',
    storeNamesLabel: '가게 / 장소 이름·아이콘',
    storeNamesDesc: '식당·카페·편의점·랜드마크 등 POI 아이콘 및 상호 표시',
    roadNamesLabel: '도로 이름',
    roadNamesDesc: '세종대로·강남대로 등 도로명 라벨 표시',
    placeNamesLabel: '지역 / 동네 이름',
    placeNamesDesc: '시·구·동 및 하천 이름 라벨 표시',
    buildingsLabel: '건물 표시',
    buildingsDesc: '끄면 도로와 지형만 깔끔하게 표시합니다',
    viewModeLabel: '지도 시점',
    viewModeDesc: '3D 복셀 건물뷰 또는 2D 탑뷰 지붕 지도',
    languageLabel: '언어',
    voiceLabel: '음성 안내 (TTS)',
    voiceDesc: '회전 및 도착 시 음성으로 안내합니다',
    on: '켜기',
    off: '끄기',
    carPlayLabel: '차량용 화면 미리보기 (HUD)',
    carPlayDesc: '실제 차량 연결과 유사한 큰 글씨 가로형 주행 HUD',
    carPlayNativeNote: '※ 실제 차량 Apple CarPlay / Android Auto 화면 연동은 웹이 아닌 네이티브 앱 권한(Apple CarPlay Entitlement / Android Auto CarAppService) 및 스토어 심사가 필요합니다. APK에는 Android Auto 매니페스트 구성을 포함했습니다.',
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
    subtitle: 'Manage map theme, labels, resource pack, and GPS permissions',
    close: 'Close',
    sectionTheme: 'Map Theme',
    sectionPack: 'Real Minecraft Resource Pack / Client (.zip · .jar)',
    packLabel: 'Load official game textures locally',
    packDesc: 'Select your own Minecraft client (.jar) or resource pack (.zip) to apply & save real PNG block textures locally (never uploaded)',
    packLoaded: (name, count) => `Loaded & saved: ${name} (${count} blocks)`,
    packUploadBtn: 'Load ZIP / JAR',
    packLoading: 'Loading...',
    packResetBtn: 'Reset',
    sectionDisplay: 'Display & Guidance',
    sectionLabels: 'Map Labels & Layers',
    storeNamesLabel: 'Store / POI names & icons',
    storeNamesDesc: 'Show restaurants, cafés, shops, and landmark pins',
    roadNamesLabel: 'Road names',
    roadNamesDesc: 'Show street and highway name labels',
    placeNamesLabel: 'City / district names',
    placeNamesDesc: 'Show neighborhoods, cities, and water labels',
    buildingsLabel: 'Buildings',
    buildingsDesc: 'Hide to view only clean roads and terrain',
    viewModeLabel: 'Map View',
    viewModeDesc: '3D voxel buildings or 2D top-down roof map',
    languageLabel: 'Language',
    voiceLabel: 'Voice Guidance (TTS)',
    voiceDesc: 'Spoken turn-by-turn directions',
    on: 'On',
    off: 'Off',
    carPlayLabel: 'Vehicle Dashboard Preview (HUD)',
    carPlayDesc: 'Large-text widescreen driving HUD for dashboards & tablets',
    carPlayNativeNote: 'Note: Real Apple CarPlay / Android Auto head-unit projection requires a native app with Apple/Google entitlements & review. Android Auto manifest metadata is included in APK builds (see docs/CARPLAY_ANDROID_AUTO.md).',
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
    subtitle: '地図テーマ・表示項目・リソースパック・GPS権限を管理します',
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
    sectionLabels: '地図の表示項目',
    storeNamesLabel: '店舗・施設名とアイコン',
    storeNamesDesc: '飲食店・カフェ・店舗などのPOI表示',
    roadNamesLabel: '道路名',
    roadNamesDesc: '通りや高速道路の名前ラベルを表示',
    placeNamesLabel: '地域・町名',
    placeNamesDesc: '市区町村・地区・河川名ラベルを表示',
    buildingsLabel: '建物',
    buildingsDesc: 'オフにすると道路と地形のみ表示します',
    viewModeLabel: '地図の視点',
    viewModeDesc: '3Dボクセル建築または2D屋根マップ',
    languageLabel: '言語',
    voiceLabel: '音声案内 (TTS)',
    voiceDesc: '右左折や到着時に音声で案内します',
    on: 'オン',
    off: 'オフ',
    carPlayLabel: '車載画面プレビュー (HUD)',
    carPlayDesc: '大きな文字の横画面ドライブHUD',
    carPlayNativeNote: '※ 実車の Apple CarPlay / Android Auto 接続にはネイティブ権限・審査が必要です。APKにはAndroid Auto用メタデータを含めています。',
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
    subtitle: '管理地图主题、显示图层、材质包与 GPS 定位权限',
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
    sectionLabels: '地图显示项',
    storeNamesLabel: '店铺 / POI 名称与图标',
    storeNamesDesc: '显示餐厅、咖啡厅、商店及地标图标',
    roadNamesLabel: '道路名称',
    roadNamesDesc: '显示街道与高速路名称标签',
    placeNamesLabel: '地区 / 城市名称',
    placeNamesDesc: '显示社区、城市与河流名称',
    buildingsLabel: '建筑物',
    buildingsDesc: '关闭后仅显示清晰道路与地形',
    viewModeLabel: '地图视角',
    viewModeDesc: '3D 体素建筑或 2D 俯视屋顶地图',
    languageLabel: '语言',
    voiceLabel: '语音播报 (TTS)',
    voiceDesc: '转弯和到达时进行语音提示',
    on: '开启',
    off: '关闭',
    carPlayLabel: '车载画面预览 (HUD)',
    carPlayDesc: '大字体横屏驾驶 HUD 预览模式',
    carPlayNativeNote: '※ 实车 Apple CarPlay / Android Auto 投屏需原生应用权限及商店审核。APK 已包含 Android Auto 配置元数据。',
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
  timeOfDayMode,
  is3D,
  locale,
  voiceEnabled,
  carPlayMode,
  gpsPermission,
  displaySettings,
  envStatusText,
  customPack,
  loadingPack,
  onClose,
  onChangeTimeOfDayMode,
  onSetIs3D,
  onChangeLocale,
  onToggleVoice,
  onToggleCarPlay,
  onRequestGps,
  onChangeDisplaySettings,
  onUploadResourcePack,
  onResetResourcePack,
}: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  const s = SETTINGS_COPY[locale];
  const todTitle =
    locale === 'ko'
      ? '시간대 / 화면 모드'
      : locale === 'ja'
        ? '時間帯 / 表示モード'
        : locale === 'zh'
          ? '时间段 / 显示模式'
          : 'Time of Day & Lighting';
  const todOptions: Array<{ id: TimeOfDayMode; label: string }> =
    locale === 'ko'
      ? [
          { id: 'auto', label: '자동' },
          { id: 'day', label: '주간' },
          { id: 'night', label: '야간' },
        ]
      : locale === 'ja'
        ? [
            { id: 'auto', label: '自動' },
            { id: 'day', label: '昼' },
            { id: 'night', label: '夜' },
          ]
        : locale === 'zh'
          ? [
              { id: 'auto', label: '自动' },
              { id: 'day', label: '白天' },
              { id: 'night', label: '夜间' },
            ]
          : [
              { id: 'auto', label: 'Auto' },
              { id: 'day', label: 'Day' },
              { id: 'night', label: 'Night' },
            ];
  const todDesc =
    timeOfDayMode === 'auto'
      ? envStatusText ||
        (locale === 'ko'
          ? '현재 위치의 실제 시간·날씨에 따라 주간/야간 및 그림자가 자동 연동됩니다'
          : 'Automatically switches day/night lighting and shadows using real local time & weather')
      : timeOfDayMode === 'day'
        ? locale === 'ko'
          ? '시간과 관계없이 항상 밝은 오버월드 주간 모드와 낮 그림자를 유지합니다'
          : locale === 'ja'
            ? '時間に関係なく常に明るい昼モードを維持します'
            : locale === 'zh'
              ? '无论当前时间，始终保持明亮的白天模式与日光阴影'
              : 'Locks bright Overworld daylight theme and sun shadows regardless of clock'
        : locale === 'ko'
          ? '시간과 관계없이 항상 달빛과 창문 불빛이 켜진 야간 모드를 유지합니다'
          : locale === 'ja'
            ? '時間に関係なく常に月明かりと窓の灯りの夜モードを維持します'
            : locale === 'zh'
              ? '无论当前时间，始终保持月光与亮窗的夜间模式'
              : 'Locks moonlit Night theme with glowing windows regardless of clock';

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
          {/* Top Unified Time-of-Day Mode (Auto / Day / Night) */}
          <section>
            <h3 className="settings-section-title">{todTitle}</h3>
            <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
              <div className="segmented-ctrl" role="group" aria-label={todTitle} style={{ width: '100%' }}>
                {todOptions.map((opt) => (
                  <button
                    key={opt.id}
                    id={`btn-tod-${opt.id}`}
                    type="button"
                    className={`seg-btn ${timeOfDayMode === opt.id ? 'active' : ''}`}
                    style={{ flex: 1, padding: '9px 10px', fontSize: 13 }}
                    onClick={() => onChangeTimeOfDayMode(opt.id)}
                  >
                    {opt.id === 'auto' ? '🌤 ' : opt.id === 'day' ? '☀️ ' : '🌙 '}
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="settings-row-desc">{todDesc}</div>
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
                  accept=".zip,.jar,application/zip,application/java-archive"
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

          </section>

          {/* Map Labels & Layers Section */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <h3 className="settings-section-title" style={{ marginBottom: 2 }}>
              {s.sectionLabels}
            </h3>

            <div className="settings-row">
              <div>
                <div className="settings-row-label">
                  {locale === 'ko'
                    ? '건물 스타일 모드'
                    : locale === 'ja'
                      ? '建物スタイルモード'
                      : locale === 'zh'
                        ? '建筑风格模式'
                        : 'Building Style Mode'}
                </div>
                <div className="settings-row-desc">
                  {locale === 'ko'
                    ? '1) 실제 블록 · 2) 주민마을 텍스처/변형 · 3) 주민마을 집 모델링 그대로 배치'
                    : locale === 'ja'
                      ? '1) 実建築 · 2) 村テクスチャ変換 · 3) 村の建物モデル配置'
                      : locale === 'zh'
                        ? '1) 真实方块 · 2) 村庄贴图改造 · 3) 村民房屋模型摆放'
                        : '1) Realistic Blocks · 2) Village Textures · 3) Discrete Village House Models'}
                </div>
              </div>
              <div className="seg-group" role="group" aria-label="Building Style Mode">
                <button
                  id="btn-style-blocks"
                  type="button"
                  className={`seg-btn ${displaySettings.buildingStyle === 'blocks' || !displaySettings.buildingStyle ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, buildingStyle: 'blocks' })
                  }
                >
                  {locale === 'ko'
                    ? '실제 블록'
                    : locale === 'ja'
                      ? '実建築'
                      : locale === 'zh'
                        ? '真实方块'
                        : 'Blocks'}
                </button>
                <button
                  id="btn-style-village"
                  type="button"
                  className={`seg-btn ${displaySettings.buildingStyle === 'village' ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, buildingStyle: 'village' })
                  }
                >
                  {locale === 'ko'
                    ? '마을 텍스처'
                    : locale === 'ja'
                      ? '村テクスチャ'
                      : locale === 'zh'
                        ? '村庄贴图'
                        : 'Village Tex'}
                </button>
                <button
                  id="btn-style-village-models"
                  type="button"
                  className={`seg-btn ${displaySettings.buildingStyle === 'village-models' ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, buildingStyle: 'village-models' })
                  }
                >
                  {locale === 'ko'
                    ? '마을 모델'
                    : locale === 'ja'
                      ? '村モデル'
                      : locale === 'zh'
                        ? '村庄模型'
                        : 'Models'}
                </button>
              </div>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-row-label">
                  {locale === 'ko'
                    ? '지도 데이터 소스'
                    : locale === 'ja'
                      ? '地図データソース'
                      : locale === 'zh'
                        ? '地图数据源'
                        : 'Map Data Source'}
                </div>
                <div className="settings-row-desc">
                  {locale === 'ko'
                    ? '빈 땅이 보일 때 OSM 표준 지도 또는 위성 사진으로 전환해 확인하세요'
                    : locale === 'ja'
                      ? '空白地がある場合はOSM標準地図や衛星画像に切り替えられます'
                      : locale === 'zh'
                        ? '若出现空白区域，可切换至 OSM 标准地图或卫星影像'
                        : 'Switch to OSM Standard or Satellite imagery if vector land data is missing'}
                </div>
              </div>
              <div className="seg-group" role="group" aria-label="Map Data Source">
                <button
                  id="btn-mapsrc-openfreemap"
                  type="button"
                  className={`seg-btn ${(displaySettings.mapSource ?? 'openfreemap') === 'openfreemap' ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, mapSource: 'openfreemap' })
                  }
                >
                  {locale === 'ko' ? '마크 벡터' : locale === 'ja' ? 'マイクラ' : locale === 'zh' ? '体素矢量' : 'Voxel'}
                </button>
                <button
                  id="btn-mapsrc-osm-raster"
                  type="button"
                  className={`seg-btn ${displaySettings.mapSource === 'osm-raster' ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, mapSource: 'osm-raster' })
                  }
                >
                  OSM
                </button>
                <button
                  id="btn-mapsrc-esri-satellite"
                  type="button"
                  className={`seg-btn ${displaySettings.mapSource === 'esri-satellite' ? 'active' : ''}`}
                  onClick={() =>
                    onChangeDisplaySettings({ ...displaySettings, mapSource: 'esri-satellite' })
                  }
                >
                  {locale === 'ko' ? '위성' : locale === 'ja' ? '衛星' : locale === 'zh' ? '卫星' : 'Satellite'}
                </button>
              </div>
            </div>

            {(
              [
                ['showStoreNames', s.storeNamesLabel, s.storeNamesDesc],
                ['showRoadNames', s.roadNamesLabel, s.roadNamesDesc],
                ['showPlaceNames', s.placeNamesLabel, s.placeNamesDesc],
                ['showBuildings', s.buildingsLabel, s.buildingsDesc],
              ] as const
            ).map(([key, label, desc]) => {
              const active = displaySettings[key];
              return (
                <div key={key} className="settings-row">
                  <div>
                    <div className="settings-row-label">{label}</div>
                    <div className="settings-row-desc">{desc}</div>
                  </div>
                  <button
                    id={`btn-toggle-${key}`}
                    type="button"
                    className={`mc-btn ${active ? 'mc-btn-primary' : ''}`}
                    onClick={() =>
                      onChangeDisplaySettings({ ...displaySettings, [key]: !active })
                    }
                    style={{ minWidth: 66 }}
                  >
                    {active ? s.on : s.off}
                  </button>
                </div>
              );
            })}
          </section>

          <section>
            <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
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
                  style={{ minWidth: 70, flexShrink: 0 }}
                >
                  {carPlayMode ? s.carPlayClose : s.carPlayOpen}
                </button>
              </div>
              <div className="settings-row-desc" style={{ fontSize: 11, lineHeight: 1.45, opacity: 0.85 }}>
                {s.carPlayNativeNote}
              </div>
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

          {/* App Version Section */}
          <section>
            <h3 className="settings-section-title">
              {locale === 'ko'
                ? '앱 정보'
                : locale === 'ja'
                  ? 'アプリ情報'
                  : locale === 'zh'
                    ? '应用信息'
                    : 'App Info'}
            </h3>
            <div className="settings-row">
              <div>
                <div className="settings-row-label">
                  {locale === 'ko'
                    ? '현재 버전'
                    : locale === 'ja'
                      ? '現在のバージョン'
                      : locale === 'zh'
                        ? '当前版本'
                        : 'Current Version'}
                </div>
                <div className="settings-row-desc">CraftNavi (real-game-map)</div>
              </div>
              <span
                id="settings-app-version"
                style={{
                  fontFamily: 'var(--font-pixel)',
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: 'rgba(3, 199, 90, 0.12)',
                  color: 'var(--nm-green-dark)',
                  border: '1px solid rgba(3, 199, 90, 0.28)',
                }}
              >
                v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.6.2'}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
