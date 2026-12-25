import type { PlaceResult } from '../types/map';

export interface WarpPreset extends PlaceResult {
  zoom: number;
  pitch: number;
  bearing: number;
  badge: string;
}

export const KOREAN_LANDMARKS: PlaceResult[] = [
  {
    id: 'lm-gwanghwamun',
    name: '광화문광장',
    address: '서울특별시 종로구 세종대로 172',
    category: '명소',
    coords: { lng: 126.9769, lat: 37.5724 },
    source: 'landmark',
  },
  {
    id: 'lm-cityhall',
    name: '서울시청',
    address: '서울특별시 중구 세종대로 110',
    category: '관공서',
    coords: { lng: 126.978, lat: 37.5665 },
    source: 'landmark',
  },
  {
    id: 'lm-seoul-station',
    name: '서울역',
    address: '서울특별시 용산구 한강대로 405',
    category: '역',
    coords: { lng: 126.9707, lat: 37.5547 },
    source: 'landmark',
  },
  {
    id: 'lm-gangnam',
    name: '강남역',
    address: '서울특별시 강남구 강남대로 396',
    category: '역',
    coords: { lng: 127.0276, lat: 37.4979 },
    source: 'landmark',
  },
  {
    id: 'lm-hongdae',
    name: '홍대입구역',
    address: '서울특별시 마포구 양화로 160',
    category: '역',
    coords: { lng: 126.9244, lat: 37.5572 },
    source: 'landmark',
  },
  {
    id: 'lm-lotte-tower',
    name: '잠실 롯데월드타워',
    address: '서울특별시 송파구 올림픽로 300',
    category: '랜드마크',
    coords: { lng: 127.1025, lat: 37.5125 },
    source: 'landmark',
  },
  {
    id: 'lm-yeouido',
    name: '여의도 한강공원',
    address: '서울특별시 영등포구 여의동로 330',
    category: '공원',
    coords: { lng: 126.9341, lat: 37.5284 },
    source: 'landmark',
  },
  {
    id: 'lm-gyeongbokgung',
    name: '경복궁',
    address: '서울특별시 종로구 사직로 161',
    category: '궁궐',
    coords: { lng: 126.977, lat: 37.5796 },
    source: 'landmark',
  },
  {
    id: 'lm-namsan',
    name: '남산서울타워',
    address: '서울특별시 용산구 남산공원길 105',
    category: '명소',
    coords: { lng: 126.9882, lat: 37.5512 },
    source: 'landmark',
  },
  {
    id: 'lm-coex',
    name: '코엑스 (삼성역)',
    address: '서울특별시 강남구 영동대로 513',
    category: '복합시설',
    coords: { lng: 127.0591, lat: 37.5116 },
    source: 'landmark',
  },
  {
    id: 'lm-myeongdong',
    name: '명동성당',
    address: '서울특별시 중구 명동길 74',
    category: '명소',
    coords: { lng: 126.9873, lat: 37.5633 },
    source: 'landmark',
  },
  {
    id: 'lm-pangyo',
    name: '판교역',
    address: '경기도 성남시 분당구 판교역로 160',
    category: '역',
    coords: { lng: 127.1112, lat: 37.3948 },
    source: 'landmark',
  },
  {
    id: 'lm-incheon-airport',
    name: '인천국제공항',
    address: '인천광역시 중구 공항로 272',
    category: '공항',
    coords: { lng: 126.4505, lat: 37.4602 },
    source: 'landmark',
  },
  {
    id: 'lm-busan-station',
    name: '부산역',
    address: '부산광역시 동구 중앙대로 206',
    category: '역',
    coords: { lng: 129.0413, lat: 35.1152 },
    source: 'landmark',
  },
  {
    id: 'lm-haeundae',
    name: '부산 해운대해수욕장',
    address: '부산광역시 해운대구 우동',
    category: '해변',
    coords: { lng: 129.1604, lat: 35.1587 },
    source: 'landmark',
  },
  {
    id: 'lm-daegu-dongseongro',
    name: '대구 동성로',
    address: '대구광역시 중구 동성로2길',
    category: '명소',
    coords: { lng: 128.5964, lat: 35.8691 },
    source: 'landmark',
  },
  {
    id: 'lm-jeju-airport',
    name: '제주국제공항',
    address: '제주특별자치도 제주시 공항로 2',
    category: '공항',
    coords: { lng: 126.4928, lat: 33.5066 },
    source: 'landmark',
  },
];

export const WARP_PRESETS: WarpPreset[] = [
  {
    ...KOREAN_LANDMARKS[0],
    badge: '서울',
    zoom: 16.0,
    pitch: 56,
    bearing: -12,
  },
  {
    ...KOREAN_LANDMARKS[3],
    badge: '서울',
    zoom: 16.2,
    pitch: 58,
    bearing: 18,
  },
  {
    ...KOREAN_LANDMARKS[2],
    badge: '서울',
    zoom: 15.8,
    pitch: 54,
    bearing: -20,
  },
  {
    ...KOREAN_LANDMARKS[4],
    badge: '서울',
    zoom: 16.2,
    pitch: 54,
    bearing: 8,
  },
  {
    ...KOREAN_LANDMARKS[5],
    badge: '초고층',
    zoom: 15.6,
    pitch: 62,
    bearing: -35,
  },
  {
    ...KOREAN_LANDMARKS[11],
    badge: '경기',
    zoom: 15.9,
    pitch: 55,
    bearing: 0,
  },
  {
    ...KOREAN_LANDMARKS[14],
    badge: '부산',
    zoom: 15.3,
    pitch: 55,
    bearing: 28,
  },
  {
    ...KOREAN_LANDMARKS[16],
    badge: '제주',
    zoom: 14.5,
    pitch: 48,
    bearing: 0,
  },
];

export const DEFAULT_ORIGIN = KOREAN_LANDMARKS[0]; // 광화문광장
export const DEFAULT_DESTINATION = KOREAN_LANDMARKS[3]; // 강남역
