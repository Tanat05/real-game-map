import type { TextureMap } from '../types/map';

export type RegionBiome =
  | 'east_asia'
  | 'europe'
  | 'desert_mena'
  | 'tropical'
  | 'americas'
  | 'polar';

export interface RegionStyleProfile {
  id: RegionBiome;
  icon: string;
  label: { ko: string; en: string; ja: string; zh: string };
  /** Preferred residential/office roof texture keys for this continent */
  residentialRoofs: (keyof TextureMap)[];
  /** Preferred residential/office wall texture keys for this continent */
  residentialWalls: (keyof TextureMap)[];
  /** Preferred commercial/hall roof texture keys */
  commercialRoofs: (keyof TextureMap)[];
}

export const REGION_PROFILES: Record<RegionBiome, RegionStyleProfile> = {
  east_asia: {
    id: 'east_asia',
    icon: '🌏',
    label: { ko: '동아시아', en: 'East Asia', ja: '東アジア', zh: '东亚' },
    residentialRoofs: ['roofGiwa', 'roofConcrete', 'roofStone', 'roofWood'],
    residentialWalls: ['wallApartment', 'wallBrick', 'wallHall', 'wallWood'],
    commercialRoofs: ['roofGiwa', 'roofQuartz', 'roofStone', 'roofCopper'],
  },
  europe: {
    id: 'europe',
    icon: '🌍',
    label: { ko: '유럽', en: 'Europe', ja: 'ヨーロッパ', zh: '欧洲' },
    residentialRoofs: ['roofTerracotta', 'roofTerracotta', 'roofStone', 'roofCopper'],
    residentialWalls: ['wallHall', 'wallBrick', 'wallWood', 'wallApartment'],
    commercialRoofs: ['roofTerracotta', 'roofCopper', 'roofStone', 'roofGiwa'],
  },
  desert_mena: {
    id: 'desert_mena',
    icon: '🏜️',
    label: { ko: '중동·사막', en: 'Desert / MENA', ja: '中東・砂漠', zh: '中东・沙漠' },
    residentialRoofs: ['roofStone', 'roofQuartz', 'roofTerracotta', 'roofWood'],
    residentialWalls: ['wallHall', 'wallWood', 'wallHospital', 'wallBrick'],
    commercialRoofs: ['roofQuartz', 'roofStone', 'roofTerracotta', 'roofBeacon'],
  },
  tropical: {
    id: 'tropical',
    icon: '🌴',
    label: { ko: '열대', en: 'Tropical', ja: '熱帯', zh: '热带' },
    residentialRoofs: ['roofWood', 'roofTerracotta', 'roofCopper', 'roofMetal'],
    residentialWalls: ['wallWood', 'wallShop', 'wallBrick', 'wallHall'],
    commercialRoofs: ['roofCopper', 'roofTerracotta', 'roofMetal', 'roofQuartz'],
  },
  americas: {
    id: 'americas',
    icon: '🌎',
    label: { ko: '아메리카', en: 'Americas', ja: 'アメリカ', zh: '美洲' },
    residentialRoofs: ['roofConcrete', 'roofWood', 'roofStone', 'roofMetal'],
    residentialWalls: ['wallBrick', 'wallApartment', 'wallTower', 'wallWood'],
    commercialRoofs: ['roofQuartz', 'roofConcrete', 'roofStone', 'roofMetal'],
  },
  polar: {
    id: 'polar',
    icon: '❄️',
    label: { ko: '극지방', en: 'Polar', ja: '極地方', zh: '极地' },
    residentialRoofs: ['roofHospital', 'roofQuartz', 'roofConcrete', 'roofCopper'],
    residentialWalls: ['wallHospital', 'wallHall', 'wallWood', 'wallIndustrial'],
    commercialRoofs: ['roofHospital', 'roofQuartz', 'roofCopper', 'roofStone'],
  },
};

/**
 * Classifies any global (lng, lat) coordinate into a regional Minecraft
 * biome & architectural palette so continents feel unmistakably distinct.
 */
export function detectRegionBiome(lng: number, lat: number): RegionBiome {
  // Polar & sub-polar zones
  if (Math.abs(lat) >= 60) return 'polar';

  // Middle East & North Africa / Sahara / Arabian Peninsula
  if (lng >= -17 && lng <= 60 && lat >= 12 && lat <= 38) return 'desert_mena';
  // Australian Outback interior
  if (lng >= 114 && lng <= 145 && lat >= -32 && lat <= -18) return 'desert_mena';

  // East Asia (Korea, Japan, Eastern China, Taiwan)
  if (lng >= 100 && lng <= 150 && lat >= 22 && lat <= 50) return 'east_asia';

  // Europe
  if (lng >= -12 && lng <= 42 && lat >= 36 && lat <= 60) return 'europe';

  // Tropical belts (SE Asia, India south, Central Africa, Amazon, Caribbean)
  if (lat >= -22 && lat <= 22) return 'tropical';

  // Americas (North & South temperate zones)
  if (lng >= -170 && lng <= -30) return 'americas';

  // Default fallback
  return lat > 45 ? 'europe' : 'east_asia';
}
