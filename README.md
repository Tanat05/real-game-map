# 크래프트내비 (CraftNavi / real-game-map)

마인크래프트 블록 텍스처와 모듈러 3D 복셀 건축 스타일로 도로·건물·강·공원을 표현하고, 국내 장소 검색 및 한국어 턴바이턴 내비게이션을 제공하는 웹 지도 앱입니다.

## 주요 기능

- **크기·모양 기반 모듈러 3D 건물 생성 (`src/map/modularBuildings.ts`)**
  - 건물 바닥 면적·종횡비·컴팩트도·높이에 따라 6가지 건축 유형으로 자동 분기
  - 단독/소형 주택(목재·벽돌 벽 + 3단 계단식 지붕), 궁궐·공공 홀(전통 기와 3단 지붕 + 단청 기둥), 빌라/타운하우스(석재 기단 + 옥탑 계단실), 한국형 아파트(긴 주동 + 축 정렬 옥상 엘리베이터/물탱크), 오피스 타워(기계실 크라운), 초고층 빌딩(셋백 상층부 + 발광 비콘 첨탑)
  - 모든 지붕에 창문이 그려지지 않는 전용 지붕 텍스처 적용
- **4가지 게임 텍스처 테마 (하단 핫바 / 단축키 `1`~`5`)**
  - `1` 마크 오버월드 (기본 낮)
  - `2` 마크 야간 (달빛 + 수직 벽면 창문 불빛)
  - `3` 마크 네더 (용암 강 + 네더 벽돌·흑요석 요새)
  - `4` 도트 RPG (16비트 JRPG 월드맵)
  - `5` 3D 블록뷰 / 2D 평면뷰 전환
- **국내 검색 · 턴바이턴 내비게이션**
  - OpenFreeMap 벡터 타일 + 한글 글리프 (`name:ko` 우선)
  - 국내 주요 명소 즉시 검색 + Nominatim(`countrycodes=kr`, `ko`) + Photon 폴백
  - Valhalla 한국어(`ko-KR`, `auto`/`pedestrian`/`bicycle`) 경로 탐색 + OSRM 자동 폴백
  - 주행 시뮬레이션(`1x`/`2x`/`4x`, 일시정지, 다국어 TTS 음성 안내), 실시간 GPS 안내, 국내 주요 명소 워프
- **다국어 지원 (한국어 · English · 日本語 · 中文)**
  - 우측 상단 언어 선택 버튼(`KO` / `EN` / `JA` / `ZH`)으로 UI, 3D 지도 라벨(`name:ko`/`name:en`/`name:ja`/`name:zh`), 장소 검색, Valhalla 경로 안내 언어, 음성 안내(TTS) 언어를 한 번에 전환 (브라우저 언어 자동 감지 및 `localStorage` 저장)
- **네이티브 앱(iOS/Android) 확장 대비**
  - `capacitor.config.ts` 및 `src/services/platform.ts` 추상화 계층 적용

## 로컬 실행

```bash
npm install
npm run dev
```

## 빌드

```bash
npm run build
```

## Capacitor 네이티브 빌드 (추후 확장)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/geolocation
npx cap add android
npx cap add ios
npm run build && npx cap sync
```
