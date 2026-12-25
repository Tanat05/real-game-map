import type { PlaceResult, ThemeId } from '../types/map';

export type Locale = 'ko' | 'en' | 'ja' | 'zh';

export interface LocaleOption {
  id: Locale;
  label: string;
  short: string;
  bcp47: string;
  valhalla: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { id: 'ko', label: '한국어', short: 'KO', bcp47: 'ko-KR', valhalla: 'ko-KR' },
  { id: 'en', label: 'English', short: 'EN', bcp47: 'en-US', valhalla: 'en-US' },
  { id: 'ja', label: '日本語', short: 'JA', bcp47: 'ja-JP', valhalla: 'ja-JP' },
  { id: 'zh', label: '中文', short: 'ZH', bcp47: 'zh-CN', valhalla: 'zh-CN' },
];

export const LOCALE_MAP: Record<Locale, LocaleOption> = {
  ko: LOCALE_OPTIONS[0],
  en: LOCALE_OPTIONS[1],
  ja: LOCALE_OPTIONS[2],
  zh: LOCALE_OPTIONS[3],
};

const LOCALE_STORAGE_KEY = 'craftnavi_locale_v1';

export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'ko';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'ko' || saved === 'en' || saved === 'ja' || saved === 'zh') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'ko').toLowerCase();
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('zh')) return 'zh';
  if (nav.startsWith('en')) return 'en';
  return 'ko';
}

export function saveLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore quota errors
  }
}

export interface UIStrings {
  pageTitle: string;
  brandTitle: string;
  brandSub: string;
  panelAria: string;
  collapse: string;
  expand: string;
  originBadge: string;
  destBadge: string;
  originPlaceholder: string;
  destPlaceholder: string;
  clearOrigin: string;
  clearDest: string;
  swapTitle: string;
  suggestionsAria: string;
  searching: string;
  noResults: string;
  tagLandmark: string;
  tagSearch: string;
  modeDriving: string;
  modeWalking: string;
  modeCycling: string;
  modeAria: string;
  findRoute: string;
  findingRoute: string;
  sampleGwanghwamunGangnam: string;
  sampleSeoulLotte: string;
  sampleHongdaeYeouido: string;
  etaSuffix: string;
  startSim: string;
  startGps: string;
  stepsLabel: (count: number) => string;
  startOrEnd: string;
  mapClickHint: string;
  mapAria: string;
  popupLoading: string;
  popupDefaultTitle: string;
  popupOriginBtn: string;
  popupDestBtn: string;
  // Navigation HUD
  hudAria: string;
  arrivedTitle: string;
  arrivedDesc: (dest: string) => string;
  defaultInstruction: string;
  nextPrefix: string;
  remainingPrefix: string;
  pause: string;
  resume: string;
  followMe: string;
  voiceOffTitle: string;
  voiceOnTitle: string;
  stopNav: string;
  simStartSpeech: (instr: string) => string;
  gpsStartSpeech: string;
  arrivedSpeech: (dest: string) => string;
  // Controls & Warp
  controlsAria: string;
  warpBtn: string;
  warpBtnTitle: string;
  warpMenuTitle: string;
  langBtnTitle: string;
  langMenuTitle: string;
  compassTitle: string;
  zoomInTitle: string;
  zoomOutTitle: string;
  locateMeTitle: string;
  // Hotbar
  hotbarAria: string;
  view3D: string;
  view2D: string;
  view3DShort: string;
  view2DShort: string;
  toggle3DTitle: string;
  hotkeyPrefix: string;
  themes: Record<ThemeId, { name: string; shortName: string; description: string }>;
  // Toasts & Errors
  toastRouteReady: (provider: 'valhalla' | 'osrm') => string;
  toastRouteError: string;
  toastOriginSet: (name: string) => string;
  toastDestSet: (name: string) => string;
  toastWarp: (name: string) => string;
  toastLocated: string;
  toastLocateFail: string;
  toastGpsFallback: (msg: string) => string;
  geoUnsupported: string;
  geoDenied: string;
  geoTimeout: string;
  geoUnknown: string;
  geoWatchUnsupported: string;
  geoWatchDenied: string;
  geoWatchLost: string;
  langSwitched: string;
}

export const TRANSLATIONS: Record<Locale, UIStrings> = {
  ko: {
    pageTitle: '크래프트내비 (CraftNavi) — 마인크래프트 스타일 3D 지도 · 내비게이션',
    brandTitle: '크래프트내비',
    brandSub: 'WORLD 3D MAP',
    panelAria: '경로 검색 및 내비게이션',
    collapse: '접기',
    expand: '검색',
    originBadge: '출',
    destBadge: '도',
    originPlaceholder: '출발지 검색 (예: 광화문, Tokyo, Paris)',
    destPlaceholder: '도착지 검색 (예: 강남역, 에펠탑, NYC)',
    clearOrigin: '출발지 지우기',
    clearDest: '도착지 지우기',
    swapTitle: '출발지·도착지 바꾸기',
    suggestionsAria: '장소 검색 결과',
    searching: '장소 검색 중...',
    noResults: '검색 결과가 없습니다. 지도를 직접 클릭해 보세요.',
    tagLandmark: '명소',
    tagSearch: '검색',
    modeDriving: '자동차',
    modeWalking: '도보',
    modeCycling: '자전거',
    modeAria: '이동 수단',
    findRoute: '길찾기',
    findingRoute: '경로 탐색 중...',
    sampleGwanghwamunGangnam: '광화문 → 강남역',
    sampleSeoulLotte: '서울역 → 롯데타워',
    sampleHongdaeYeouido: '홍대 → 여의도',
    etaSuffix: '도착 예정',
    startSim: '▶ 주행 시뮬레이션',
    startGps: '◎ GPS 안내',
    stepsLabel: (n) => `상세 경로 (${n}단계)`,
    startOrEnd: '출발/도착',
    mapClickHint: '지도를 클릭하면 출발지·도착지를 바로 지정할 수 있습니다.',
    mapAria: '크래프트내비 3D 지도',
    popupLoading: '위치 확인 중...',
    popupDefaultTitle: '선택 위치',
    popupOriginBtn: '출발지',
    popupDestBtn: '도착지',
    hudAria: '실시간 내비게이션 안내',
    arrivedTitle: '도착 완료!',
    arrivedDesc: (dest) => `${dest}에 도착했습니다.`,
    defaultInstruction: '경로를 따라 이동하세요',
    nextPrefix: '다음',
    remainingPrefix: '남은',
    pause: '일시정지',
    resume: '재개',
    followMe: '내 위치',
    voiceOffTitle: '음성 안내 끄기',
    voiceOnTitle: '음성 안내 켜기',
    stopNav: '종료',
    simStartSpeech: (instr) => `안내를 시작합니다. ${instr}`,
    gpsStartSpeech: '실시간 GPS 안내를 시작합니다.',
    arrivedSpeech: (dest) => `${dest}에 도착했습니다.`,
    controlsAria: '지도 컨트롤',
    warpBtn: '월드 워프',
    warpBtnTitle: '전 세계 주요 명소 바로 이동',
    warpMenuTitle: '전 세계 명소 워프',
    langBtnTitle: '언어 변경',
    langMenuTitle: '언어 선택',
    compassTitle: '북쪽 정렬',
    zoomInTitle: '확대',
    zoomOutTitle: '축소',
    locateMeTitle: '현재 위치로 이동',
    hotbarAria: '텍스처 팩 핫바',
    view3D: '3D 블록뷰',
    view2D: '2D 평면뷰',
    view3DShort: '3D ON',
    view2DShort: '2D MAP',
    toggle3DTitle: '3D 블록 / 2D 지도 시점 전환 (단축키 5)',
    hotkeyPrefix: '단축키',
    themes: {
      'minecraft-overworld': {
        name: '마크 오버월드',
        shortName: '오버월드',
        description: '잔디·벽돌·기와·석영 블록 모듈러 건축 테마',
      },
      'minecraft-night': {
        name: '마크 야간',
        shortName: '야간',
        description: '달빛과 불 켜진 창문이 빛나는 밤 모듈러 모드',
      },
      'minecraft-nether': {
        name: '마크 네더',
        shortName: '네더',
        description: '용암 강과 네더 벽돌·흑요석 요새 테마',
      },
      'pixel-rpg': {
        name: '도트 RPG',
        shortName: 'RPG',
        description: '16비트 클래식 JRPG 월드맵 모듈러 타운',
      },
    },
    toastRouteReady: (p) =>
      `${p === 'valhalla' ? 'Valhalla 한국어' : 'OSRM'} 경로 안내가 준비되었습니다.`,
    toastRouteError: '경로를 찾을 수 없습니다. 다른 출발지나 도착지를 선택해 주세요.',
    toastOriginSet: (n) => `출발지: ${n}`,
    toastDestSet: (n) => `도착지: ${n}`,
    toastWarp: (n) => `${n}(으)로 워프했습니다!`,
    toastLocated: '현재 위치로 이동했습니다.',
    toastLocateFail: '현재 위치를 찾을 수 없습니다.',
    toastGpsFallback: (m) => `${m} 주행 시뮬레이션을 이용해 보세요!`,
    geoUnsupported: '이 브라우저에서는 위치 정보(GPS)를 지원하지 않습니다.',
    geoDenied: '위치 권한이 거부되었습니다. 브라우저 설정에서 허용해 주세요.',
    geoTimeout: '위치 확인 시간이 초과되었습니다.',
    geoUnknown: '현재 위치를 확인할 수 없습니다.',
    geoWatchUnsupported: '이 브라우저에서는 실시간 GPS를 지원하지 않습니다.',
    geoWatchDenied: '위치 권한이 필요합니다.',
    geoWatchLost: 'GPS 신호를 수신할 수 없습니다.',
    langSwitched: '언어가 한국어로 변경되었습니다.',
  },
  en: {
    pageTitle: 'CraftNavi — Minecraft-Style 3D Map & Navigation',
    brandTitle: 'CraftNavi',
    brandSub: 'WORLD 3D MAP',
    panelAria: 'Route search and navigation',
    collapse: 'Hide',
    expand: 'Search',
    originBadge: 'A',
    destBadge: 'B',
    originPlaceholder: 'Search origin (e.g. Seoul, Paris, NYC)',
    destPlaceholder: 'Search destination (e.g. Tokyo, London)',
    clearOrigin: 'Clear origin',
    clearDest: 'Clear destination',
    swapTitle: 'Swap origin and destination',
    suggestionsAria: 'Place search results',
    searching: 'Searching places...',
    noResults: 'No results found. Try clicking on the map.',
    tagLandmark: 'Spot',
    tagSearch: 'Search',
    modeDriving: 'Drive',
    modeWalking: 'Walk',
    modeCycling: 'Bike',
    modeAria: 'Travel mode',
    findRoute: 'Find Route',
    findingRoute: 'Routing...',
    sampleGwanghwamunGangnam: 'Gwanghwamun → Gangnam',
    sampleSeoulLotte: 'Seoul Stn → Lotte Tower',
    sampleHongdaeYeouido: 'Hongdae → Yeouido',
    etaSuffix: 'ETA',
    startSim: '▶ Simulate',
    startGps: '◎ Live GPS',
    stepsLabel: (n) => `Directions (${n} steps)`,
    startOrEnd: 'Start/End',
    mapClickHint: 'Click anywhere on the map to set origin or destination.',
    mapAria: 'CraftNavi 3D Map',
    popupLoading: 'Checking location...',
    popupDefaultTitle: 'Selected Location',
    popupOriginBtn: 'Origin',
    popupDestBtn: 'Destination',
    hudAria: 'Live turn-by-turn navigation',
    arrivedTitle: 'Arrived!',
    arrivedDesc: (dest) => `You have arrived at ${dest}.`,
    defaultInstruction: 'Follow the route',
    nextPrefix: 'Next',
    remainingPrefix: 'Left',
    pause: 'Pause',
    resume: 'Resume',
    followMe: 'Recenter',
    voiceOffTitle: 'Mute voice guidance',
    voiceOnTitle: 'Enable voice guidance',
    stopNav: 'Exit',
    simStartSpeech: (instr) => `Starting navigation. ${instr}`,
    gpsStartSpeech: 'Starting live GPS navigation.',
    arrivedSpeech: (dest) => `You have arrived at ${dest}.`,
    controlsAria: 'Map controls',
    warpBtn: 'Warp',
    warpBtnTitle: 'Jump to famous landmarks worldwide',
    warpMenuTitle: 'World Warp',
    langBtnTitle: 'Change language',
    langMenuTitle: 'Select language',
    compassTitle: 'Reset North',
    zoomInTitle: 'Zoom in',
    zoomOutTitle: 'Zoom out',
    locateMeTitle: 'Go to my location',
    hotbarAria: 'Texture pack hotbar',
    view3D: '3D Blocks',
    view2D: '2D Flat',
    view3DShort: '3D ON',
    view2DShort: '2D MAP',
    toggle3DTitle: 'Toggle 3D / 2D view (Key 5)',
    hotkeyPrefix: 'Key',
    themes: {
      'minecraft-overworld': {
        name: 'Overworld',
        shortName: 'Overworld',
        description: 'Daylight grass, brick, Giwa & quartz modular blocks',
      },
      'minecraft-night': {
        name: 'Night',
        shortName: 'Night',
        description: 'Moonlit blocks with glowing lit windows',
      },
      'minecraft-nether': {
        name: 'Nether',
        shortName: 'Nether',
        description: 'Lava rivers with nether brick & gilded blackstone',
      },
      'pixel-rpg': {
        name: 'Pixel RPG',
        shortName: 'RPG',
        description: '16-bit classic JRPG world map town style',
      },
    },
    toastRouteReady: (p) =>
      `Route ready via ${p === 'valhalla' ? 'Valhalla' : 'OSRM'}.`,
    toastRouteError: 'Could not find a route. Try another origin or destination.',
    toastOriginSet: (n) => `Origin: ${n}`,
    toastDestSet: (n) => `Destination: ${n}`,
    toastWarp: (n) => `Warped to ${n}!`,
    toastLocated: 'Moved to your location.',
    toastLocateFail: 'Could not determine your location.',
    toastGpsFallback: (m) => `${m} Try Simulation mode!`,
    geoUnsupported: 'Geolocation is not supported in this browser.',
    geoDenied: 'Location permission denied. Allow it in browser settings.',
    geoTimeout: 'Location request timed out.',
    geoUnknown: 'Unable to determine your location.',
    geoWatchUnsupported: 'Live GPS is not supported in this browser.',
    geoWatchDenied: 'Location permission is required.',
    geoWatchLost: 'Unable to receive GPS signal.',
    langSwitched: 'Language switched to English.',
  },
  ja: {
    pageTitle: 'クラフトナビ (CraftNavi) — マイクラ風3D地図・ナビ',
    brandTitle: 'クラフトナビ',
    brandSub: 'WORLD 3D MAP',
    panelAria: 'ルート検索とナビゲーション',
    collapse: '閉じる',
    expand: '検索',
    originBadge: '発',
    destBadge: '着',
    originPlaceholder: '出発地を検索 (例: 光化門, 東京, パリ)',
    destPlaceholder: '目的地を検索 (例: 江南駅, エッフェル塔, NY)',
    clearOrigin: '出発地を消去',
    clearDest: '目的地を消去',
    swapTitle: '出発地・目的地を入れ替え',
    suggestionsAria: '検索候補',
    searching: '場所を検索中...',
    noResults: '結果が見つかりません。地図をクリックしてください。',
    tagLandmark: '名所',
    tagSearch: '検索',
    modeDriving: '車',
    modeWalking: '徒歩',
    modeCycling: '自転車',
    modeAria: '移動手段',
    findRoute: 'ルート検索',
    findingRoute: 'ルート探索中...',
    sampleGwanghwamunGangnam: '光化門 → 江南駅',
    sampleSeoulLotte: 'ソウル駅 → ロッテタワー',
    sampleHongdaeYeouido: '弘大 → 汝矣島',
    etaSuffix: '到着予定',
    startSim: '▶ シミュレーション',
    startGps: '◎ GPS案内',
    stepsLabel: (n) => `詳細ルート (${n}段階)`,
    startOrEnd: '発/着',
    mapClickHint: '地図をクリックすると出発地・目的地を指定できます。',
    mapAria: 'クラフトナビ 3D地図',
    popupLoading: '位置を確認中...',
    popupDefaultTitle: '選択した場所',
    popupOriginBtn: '出発地',
    popupDestBtn: '目的地',
    hudAria: 'リアルタイムナビ案内',
    arrivedTitle: '到着しました！',
    arrivedDesc: (dest) => `${dest}に到着しました。`,
    defaultInstruction: 'ルートに沿って進んでください',
    nextPrefix: '次',
    remainingPrefix: '残り',
    pause: '一時停止',
    resume: '再開',
    followMe: '現在地',
    voiceOffTitle: '音声案内をオフ',
    voiceOnTitle: '音声案内をオン',
    stopNav: '終了',
    simStartSpeech: (instr) => `案内を開始します。${instr}`,
    gpsStartSpeech: 'リアルタイムGPS案内を開始します。',
    arrivedSpeech: (dest) => `${dest}に到着しました。`,
    controlsAria: '地図コントロール',
    warpBtn: 'ワープ',
    warpBtnTitle: '世界の主要スポットへ移動',
    warpMenuTitle: 'ワールド ワープ',
    langBtnTitle: '言語切替',
    langMenuTitle: '言語を選択',
    compassTitle: '北を上に戻す',
    zoomInTitle: '拡大',
    zoomOutTitle: '縮小',
    locateMeTitle: '現在地へ移動',
    hotbarAria: 'テクスチャパック ホットバー',
    view3D: '3Dブロック',
    view2D: '2Dマップ',
    view3DShort: '3D ON',
    view2DShort: '2D MAP',
    toggle3DTitle: '3D / 2D 視点切替 (キー5)',
    hotkeyPrefix: 'キー',
    themes: {
      'minecraft-overworld': {
        name: 'オーバーワールド',
        shortName: '通常',
        description: '草・レンガ・瓦・クォーツのモジュラー建築テーマ',
      },
      'minecraft-night': {
        name: 'マイクラ夜間',
        shortName: '夜間',
        description: '月明かりと窓の灯りが輝く夜モード',
      },
      'minecraft-nether': {
        name: 'ネザー',
        shortName: 'ネザー',
        description: '溶岩の川とネザーレンガの要塞テーマ',
      },
      'pixel-rpg': {
        name: 'ドットRPG',
        shortName: 'RPG',
        description: '16ビット風クラシックJRPGワールドマップ',
      },
    },
    toastRouteReady: (p) =>
      `${p === 'valhalla' ? 'Valhalla' : 'OSRM'} のルート案内を準備しました。`,
    toastRouteError: 'ルートが見つかりません。別の場所をお試しください。',
    toastOriginSet: (n) => `出発地: ${n}`,
    toastDestSet: (n) => `目的地: ${n}`,
    toastWarp: (n) => `${n}へワープしました！`,
    toastLocated: '現在地へ移動しました。',
    toastLocateFail: '現在地を取得できませんでした。',
    toastGpsFallback: (m) => `${m} シミュレーションをお試しください。`,
    geoUnsupported: 'このブラウザは位置情報(GPS)に対応していません。',
    geoDenied: '位置情報の許可が拒否されました。ブラウザ設定を確認してください。',
    geoTimeout: '位置情報の取得がタイムアウトしました。',
    geoUnknown: '現在地を確認できません。',
    geoWatchUnsupported: 'このブラウザはリアルタイムGPSに対応していません。',
    geoWatchDenied: '位置情報の許可が必要です。',
    geoWatchLost: 'GPS信号を受信できません。',
    langSwitched: '言語を日本語に切り替えました。',
  },
  zh: {
    pageTitle: 'CraftNavi — 我的世界风格 3D 地图 · 导航',
    brandTitle: 'CraftNavi',
    brandSub: 'WORLD 3D MAP',
    panelAria: '路线搜索与导航',
    collapse: '收起',
    expand: '搜索',
    originBadge: '起',
    destBadge: '终',
    originPlaceholder: '搜索起点 (例如: 光化门, 东京, 巴黎)',
    destPlaceholder: '搜索终点 (例如: 江南站, 埃菲尔铁塔, 纽约)',
    clearOrigin: '清除起点',
    clearDest: '清除终点',
    swapTitle: '互换起点与终点',
    suggestionsAria: '搜索建议',
    searching: '正在搜索地点...',
    noResults: '未找到结果，请直接点击地图选择。',
    tagLandmark: '地标',
    tagSearch: '搜索',
    modeDriving: '驾车',
    modeWalking: '步行',
    modeCycling: '骑行',
    modeAria: '出行方式',
    findRoute: '规划路线',
    findingRoute: '正在计算...',
    sampleGwanghwamunGangnam: '光化门 → 江南站',
    sampleSeoulLotte: '首尔站 → 乐天塔',
    sampleHongdaeYeouido: '弘大 → 汝矣岛',
    etaSuffix: '预计到达',
    startSim: '▶ 模拟导航',
    startGps: '◎ GPS导航',
    stepsLabel: (n) => `详细路线 (${n}步)`,
    startOrEnd: '起/终',
    mapClickHint: '点击地图任意位置即可设为起点或终点。',
    mapAria: 'CraftNavi 3D 地图',
    popupLoading: '正在定位...',
    popupDefaultTitle: '所选位置',
    popupOriginBtn: '设为起点',
    popupDestBtn: '设为终点',
    hudAria: '实时转向导航',
    arrivedTitle: '已到达！',
    arrivedDesc: (dest) => `已到达 ${dest}。`,
    defaultInstruction: '请沿路线前行',
    nextPrefix: '下一步',
    remainingPrefix: '剩余',
    pause: '暂停',
    resume: '继续',
    followMe: '回到位置',
    voiceOffTitle: '关闭语音播报',
    voiceOnTitle: '开启语音播报',
    stopNav: '结束',
    simStartSpeech: (instr) => `开始导航。${instr}`,
    gpsStartSpeech: '开始实时 GPS 导航。',
    arrivedSpeech: (dest) => `已到达 ${dest}。`,
    controlsAria: '地图控件',
    warpBtn: '传送',
    warpBtnTitle: '快速传送到全球热门地标',
    warpMenuTitle: '全球地标传送',
    langBtnTitle: '切换语言',
    langMenuTitle: '选择语言',
    compassTitle: '正北重置',
    zoomInTitle: '放大',
    zoomOutTitle: '缩小',
    locateMeTitle: '定位当前位置',
    hotbarAria: '材质包快捷栏',
    view3D: '3D 方块视图',
    view2D: '2D 平面视图',
    view3DShort: '3D ON',
    view2DShort: '2D MAP',
    toggle3DTitle: '切换 3D / 2D 视角 (按键 5)',
    hotkeyPrefix: '按键',
    themes: {
      'minecraft-overworld': {
        name: '主世界',
        shortName: '主世界',
        description: '草地、砖块、瓦顶与石英模块化建筑风格',
      },
      'minecraft-night': {
        name: '夜晚',
        shortName: '夜晚',
        description: '月光与亮窗交织的夜景方块模式',
      },
      'minecraft-nether': {
        name: '下界',
        shortName: '下界',
        description: '岩浆河流与下界砖要塞风格',
      },
      'pixel-rpg': {
        name: '像素 RPG',
        shortName: 'RPG',
        description: '16 位经典 JRPG 世界地图风格',
      },
    },
    toastRouteReady: (p) =>
      `已生成 ${p === 'valhalla' ? 'Valhalla' : 'OSRM'} 导航路线。`,
    toastRouteError: '无法规划路线，请尝试其他起点或终点。',
    toastOriginSet: (n) => `起点: ${n}`,
    toastDestSet: (n) => `终点: ${n}`,
    toastWarp: (n) => `已传送至 ${n}！`,
    toastLocated: '已移至当前位置。',
    toastLocateFail: '无法获取当前位置。',
    toastGpsFallback: (m) => `${m} 请尝试模拟导航！`,
    geoUnsupported: '当前浏览器不支持定位(GPS)。',
    geoDenied: '定位权限已被拒绝，请在浏览器设置中允许。',
    geoTimeout: '定位请求超时。',
    geoUnknown: '无法获取当前位置。',
    geoWatchUnsupported: '当前浏览器不支持实时 GPS。',
    geoWatchDenied: '需要开启定位权限。',
    geoWatchLost: '无法接收 GPS 信号。',
    langSwitched: '已切换为中文。',
  },
};

export interface LocalizedLandmarkMeta {
  name: string;
  address: string;
  category: string;
  badge?: string;
}

export const LANDMARK_I18N: Record<string, Record<Locale, LocalizedLandmarkMeta>> = {
  'lm-gwanghwamun': {
    ko: { name: '광화문광장', address: '서울특별시 종로구 세종대로 172', category: '명소', badge: '서울' },
    en: { name: 'Gwanghwamun Square', address: '172 Sejong-daero, Jongno-gu, Seoul', category: 'Landmark', badge: 'Seoul' },
    ja: { name: '光化門広場', address: 'ソウル特別市 鐘路区 世宗大路 172', category: '名所', badge: 'ソウル' },
    zh: { name: '光化门广场', address: '首尔特别市 钟路区 世宗大路 172', category: '地标', badge: '首尔' },
  },
  'lm-cityhall': {
    ko: { name: '서울시청', address: '서울특별시 중구 세종대로 110', category: '관공서' },
    en: { name: 'Seoul City Hall', address: '110 Sejong-daero, Jung-gu, Seoul', category: 'Civic' },
    ja: { name: 'ソウル市庁', address: 'ソウル特別市 中区 世宗大路 110', category: '市庁' },
    zh: { name: '首尔市政厅', address: '首尔特别市 中区 世宗大路 110', category: '市政' },
  },
  'lm-seoul-station': {
    ko: { name: '서울역', address: '서울특별시 용산구 한강대로 405', category: '역', badge: '서울' },
    en: { name: 'Seoul Station', address: '405 Hangang-daero, Yongsan-gu, Seoul', category: 'Station', badge: 'Seoul' },
    ja: { name: 'ソウル駅', address: 'ソウル特別市 龍山区 漢江大路 405', category: '駅', badge: 'ソウル' },
    zh: { name: '首尔站', address: '首尔特别市 龙山区 汉江大路 405', category: '车站', badge: '首尔' },
  },
  'lm-gangnam': {
    ko: { name: '강남역', address: '서울특별시 강남구 강남대로 396', category: '역', badge: '서울' },
    en: { name: 'Gangnam Station', address: '396 Gangnam-daero, Gangnam-gu, Seoul', category: 'Station', badge: 'Seoul' },
    ja: { name: '江南駅', address: 'ソウル特別市 江南区 江南大路 396', category: '駅', badge: 'ソウル' },
    zh: { name: '江南站', address: '首尔特别市 江南区 江南大路 396', category: '车站', badge: '首尔' },
  },
  'lm-hongdae': {
    ko: { name: '홍대입구역', address: '서울특별시 마포구 양화로 160', category: '역', badge: '서울' },
    en: { name: 'Hongik Univ. Station', address: '160 Yanghwa-ro, Mapo-gu, Seoul', category: 'Station', badge: 'Seoul' },
    ja: { name: '弘大入口駅', address: 'ソウル特別市 麻浦区 楊花路 160', category: '駅', badge: 'ソウル' },
    zh: { name: '弘大入口站', address: '首尔特别市 麻浦区 杨花路 160', category: '车站', badge: '首尔' },
  },
  'lm-lotte-tower': {
    ko: { name: '잠실 롯데월드타워', address: '서울특별시 송파구 올림픽로 300', category: '랜드마크', badge: '초고층' },
    en: { name: 'Lotte World Tower', address: '300 Olympic-ro, Songpa-gu, Seoul', category: 'Tower', badge: 'Skyscraper' },
    ja: { name: 'ロッテワールドタワー', address: 'ソウル特別市 松坡区 オリンピック路 300', category: 'タワー', badge: '超高層' },
    zh: { name: '乐天世界塔', address: '首尔特别市 松坡区 奥林匹克路 300', category: '地标', badge: '摩天楼' },
  },
  'lm-yeouido': {
    ko: { name: '여의도 한강공원', address: '서울특별시 영등포구 여의동로 330', category: '공원' },
    en: { name: 'Yeouido Hangang Park', address: '330 Yeouidong-ro, Yeongdeungpo-gu, Seoul', category: 'Park' },
    ja: { name: '汝矣島漢江公園', address: 'ソウル特別市 永登浦区 汝矣東路 330', category: '公園' },
    zh: { name: '汝矣岛汉江公园', address: '首尔特别市 永登浦区 汝矣东路 330', category: '公园' },
  },
  'lm-gyeongbokgung': {
    ko: { name: '경복궁', address: '서울특별시 종로구 사직로 161', category: '궁궐' },
    en: { name: 'Gyeongbokgung Palace', address: '161 Sajik-ro, Jongno-gu, Seoul', category: 'Palace' },
    ja: { name: '景福宮', address: 'ソウル特別市 鐘路区 社稷路 161', category: '古宮' },
    zh: { name: '景福宫', address: '首尔特别市 钟路区 社稷路 161', category: '古宫' },
  },
  'lm-namsan': {
    ko: { name: '남산서울타워', address: '서울특별시 용산구 남산공원길 105', category: '명소' },
    en: { name: 'Namsan Seoul Tower', address: '105 Namsangongwon-gil, Yongsan-gu, Seoul', category: 'Landmark' },
    ja: { name: 'Nソウルタワー', address: 'ソウル特別市 龍山区 南山公園キル 105', category: '名所' },
    zh: { name: 'N首尔塔', address: '首尔特别市 龙山区 南山公园路 105', category: '地标' },
  },
  'lm-coex': {
    ko: { name: '코엑스 (삼성역)', address: '서울특별시 강남구 영동대로 513', category: '복합시설' },
    en: { name: 'COEX (Samseong Stn)', address: '513 Yeongdong-daero, Gangnam-gu, Seoul', category: 'Mall' },
    ja: { name: 'COEX (三成駅)', address: 'ソウル特別市 江南区 永東大路 513', category: '複合施設' },
    zh: { name: 'COEX (三成站)', address: '首尔特别市 江南区 永东大路 513', category: '综合体' },
  },
  'lm-myeongdong': {
    ko: { name: '명동성당', address: '서울특별시 중구 명동길 74', category: '명소' },
    en: { name: 'Myeongdong Cathedral', address: '74 Myeongdong-gil, Jung-gu, Seoul', category: 'Landmark' },
    ja: { name: '明洞聖堂', address: 'ソウル特別市 中区 明洞キル 74', category: '名所' },
    zh: { name: '明洞圣堂', address: '首尔特别市 中区 明洞路 74', category: '地标' },
  },
  'lm-pangyo': {
    ko: { name: '판교역', address: '경기도 성남시 분당구 판교역로 160', category: '역', badge: '경기' },
    en: { name: 'Pangyo Station', address: '160 Pangyoyeok-ro, Seongnam, Gyeonggi', category: 'Station', badge: 'Gyeonggi' },
    ja: { name: '板橋駅', address: '京畿道 城南市 盆唐区 板橋駅路 160', category: '駅', badge: '京畿' },
    zh: { name: '板桥站', address: '京畿道 城南市 盆唐区 板桥站路 160', category: '车站', badge: '京畿' },
  },
  'lm-incheon-airport': {
    ko: { name: '인천국제공항', address: '인천광역시 중구 공항로 272', category: '공항' },
    en: { name: 'Incheon Intl Airport', address: '272 Gonghang-ro, Jung-gu, Incheon', category: 'Airport' },
    ja: { name: '仁川国際空港', address: '仁川広域市 中区 空港路 272', category: '空港' },
    zh: { name: '仁川国际机场', address: '仁川广域市 中区 机场路 272', category: '机场' },
  },
  'lm-busan-station': {
    ko: { name: '부산역', address: '부산광역시 동구 중앙대로 206', category: '역' },
    en: { name: 'Busan Station', address: '206 Jungang-daero, Dong-gu, Busan', category: 'Station' },
    ja: { name: '釜山駅', address: '釜山広域市 東区 中央大路 206', category: '駅' },
    zh: { name: '釜山站', address: '釜山广域市 东区 中央大路 206', category: '车站' },
  },
  'lm-haeundae': {
    ko: { name: '부산 해운대해수욕장', address: '부산광역시 해운대구 우동', category: '해변', badge: '부산' },
    en: { name: 'Haeundae Beach, Busan', address: 'U-dong, Haeundae-gu, Busan', category: 'Beach', badge: 'Busan' },
    ja: { name: '釜山 海雲台海水浴場', address: '釜山広域市 海雲台区 佑洞', category: 'ビーチ', badge: '釜山' },
    zh: { name: '釜山 海云台海水浴场', address: '釜山广域市 海云台区 佑洞', category: '海滩', badge: '釜山' },
  },
  'lm-daegu-dongseongro': {
    ko: { name: '대구 동성로', address: '대구광역시 중구 동성로2길', category: '명소' },
    en: { name: 'Dongseong-ro, Daegu', address: 'Dongseong-ro 2-gil, Jung-gu, Daegu', category: 'Street' },
    ja: { name: '大邱 東城路', address: '大邱広域市 中区 東城路2キル', category: '繁華街' },
    zh: { name: '大邱 东城路', address: '大邱广域市 中区 东城路2街', category: '商圈' },
  },
  'lm-jeju-airport': {
    ko: { name: '제주국제공항', address: '제주특별자치도 제주시 공항로 2', category: '공항', badge: '제주' },
    en: { name: 'Jeju Intl Airport', address: '2 Gonghang-ro, Jeju-si, Jeju', category: 'Airport', badge: 'Jeju' },
    ja: { name: '済州国際空港', address: '済州特別自治道 済州市 空港路 2', category: '空港', badge: '済州' },
    zh: { name: '济州国际机场', address: '济州特别自治道 济州市 机场路 2', category: '机场', badge: '济州' },
  },
  'lm-tokyo-tower': {
    ko: { name: '도쿄 타워', address: '일본 도쿄도 미나토구 시바코엔 4-2-8', category: '랜드마크', badge: '도쿄' },
    en: { name: 'Tokyo Tower', address: '4-2-8 Shibakoen, Minato-ku, Tokyo, Japan', category: 'Landmark', badge: 'Tokyo' },
    ja: { name: '東京タワー', address: '東京都港区芝公園4-2-8', category: 'タワー', badge: '東京' },
    zh: { name: '东京塔', address: '日本东京都港区芝公园4-2-8', category: '地标', badge: '东京' },
  },
  'lm-eiffel-tower': {
    ko: { name: '파리 에펠탑', address: '프랑스 파리 샹드마르스 광장', category: '랜드마크', badge: '파리' },
    en: { name: 'Eiffel Tower', address: 'Champ de Mars, Paris, France', category: 'Landmark', badge: 'Paris' },
    ja: { name: 'エッフェル塔', address: 'フランス パリ シャン・ド・マルス', category: '名所', badge: 'パリ' },
    zh: { name: '埃菲尔铁塔', address: '法国巴黎战神广场', category: '地标', badge: '巴黎' },
  },
  'lm-empire-state': {
    ko: { name: '뉴욕 엠파이어 스테이트', address: '미국 뉴욕 맨해튼 350 5th Ave', category: '초고층', badge: '뉴욕' },
    en: { name: 'Empire State Building', address: '350 5th Ave, New York, NY, USA', category: 'Skyscraper', badge: 'NYC' },
    ja: { name: 'エンパイアステートビル', address: 'アメリカ ニューヨーク 350 5th Ave', category: '超高層', badge: 'NY' },
    zh: { name: '帝国大厦', address: '美国纽约曼哈顿第五大道350号', category: '摩天楼', badge: '纽约' },
  },
  'lm-big-ben': {
    ko: { name: '런던 빅벤', address: '영국 런던 웨스트민스터', category: '랜드마크', badge: '런던' },
    en: { name: 'Big Ben', address: 'Westminster, London, UK', category: 'Landmark', badge: 'London' },
    ja: { name: 'ビッグ・ベン', address: 'イギリス ロンドン ウェストミンスター', category: '名所', badge: 'ロンドン' },
    zh: { name: '伦敦大本钟', address: '英国伦敦威斯敏斯特', category: '地标', badge: '伦敦' },
  },
  'lm-sydney-opera': {
    ko: { name: '시드니 오페라하우스', address: '호주 시드니 베넬롱 포인트', category: '랜드마크', badge: '시드니' },
    en: { name: 'Sydney Opera House', address: 'Bennelong Point, Sydney, Australia', category: 'Landmark', badge: 'Sydney' },
    ja: { name: 'シドニー・オペラハウス', address: 'オーストラリア シドニー ベネロング・ポイント', category: '名所', badge: 'シドニー' },
    zh: { name: '悉尼歌剧院', address: '澳大利亚悉尼贝尼朗角', category: '地标', badge: '悉尼' },
  },
};

export function localizePlace(place: PlaceResult, locale: Locale): PlaceResult {
  const meta = LANDMARK_I18N[place.id]?.[locale];
  if (!meta) return place;
  return {
    ...place,
    name: meta.name,
    address: meta.address,
    category: meta.category,
  };
}

export function formatDurationLocalized(seconds: number, locale: Locale): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return locale === 'ko'
      ? '1분 미만'
      : locale === 'ja'
        ? '1分未満'
        : locale === 'zh'
          ? '不到1分钟'
          : '< 1 min';
  }
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 1) {
    return locale === 'ko'
      ? '1분 미만'
      : locale === 'ja'
        ? '1分未満'
        : locale === 'zh'
          ? '不到1分钟'
          : '< 1 min';
  }
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (locale === 'en') {
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
  }
  if (locale === 'ja') {
    if (h === 0) return `${m}分`;
    return m === 0 ? `${h}時間` : `${h}時間 ${m}分`;
  }
  if (locale === 'zh') {
    if (h === 0) return `${m}分钟`;
    return m === 0 ? `${h}小时` : `${h}小时 ${m}分钟`;
  }
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
