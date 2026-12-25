import type { TextureMap } from '../types/map';

const M_PER_DEG_LAT = 111320;

export interface ExtrusionFeatureProps {
  tex: string;
  base: number;
  height: number;
}

export interface FlatFeatureProps {
  tex: string;
  purpose: string;
}

export type ExtrusionFeature = GeoJSON.Feature<GeoJSON.Polygon, ExtrusionFeatureProps>;
export type FlatFeature = GeoJSON.Feature<GeoJSON.Polygon, FlatFeatureProps>;

export interface LandmarkZone {
  id: string;
  lng: number;
  lat: number;
  radiusMeters: number;
}

/** Exclusion zones so generic modular buildings don't Z-fight with custom voxel landmarks */
export const CUSTOM_LANDMARK_ZONES: LandmarkZone[] = [
  { id: 'lotte-world-tower', lng: 127.1025, lat: 37.5125, radiusMeters: 46 },
  { id: 'n-seoul-tower', lng: 126.9882, lat: 37.5512, radiusMeters: 28 },
  { id: 'geunjeongjeon', lng: 126.977, lat: 37.5786, radiusMeters: 30 },
  { id: 'gwanghwamun-gate', lng: 126.9768, lat: 37.5759, radiusMeters: 26 },
  { id: 'sungnyemun', lng: 126.9753, lat: 37.5599, radiusMeters: 26 },
  { id: 'building-63', lng: 126.9403, lat: 37.5194, radiusMeters: 44 },
];

export function isInsideLandmarkZone(lng: number, lat: number): boolean {
  for (const z of CUSTOM_LANDMARK_ZONES) {
    const mPerDegLng = M_PER_DEG_LAT * Math.cos((z.lat * Math.PI) / 180);
    const dx = (lng - z.lng) * mPerDegLng;
    const dy = (lat - z.lat) * M_PER_DEG_LAT;
    if (dx * dx + dy * dy <= z.radiusMeters * z.radiusMeters) {
      return true;
    }
  }
  return false;
}

function tex(key: keyof TextureMap): string {
  return `craft_${key}`;
}

function makeBox(
  cx: number,
  cy: number,
  widthM: number,
  lengthM: number,
  degAngle = 0,
): [number, number][] {
  const mPerDegLng = M_PER_DEG_LAT * Math.cos((cy * Math.PI) / 180);
  const hw = lengthM * 0.5;
  const hh = widthM * 0.5;
  const rad = (degAngle * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const pts: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
    [-hw, -hh],
  ];
  return pts.map(([lx, ly]) => [
    cx + (lx * c - ly * s) / mPerDegLng,
    cy + (lx * s + ly * c) / M_PER_DEG_LAT,
  ]);
}

function makePolygon(
  cx: number,
  cy: number,
  radiusM: number,
  sides = 8,
  rotDeg = 0,
): [number, number][] {
  const mPerDegLng = M_PER_DEG_LAT * Math.cos((cy * Math.PI) / 180);
  const ring: [number, number][] = [];
  for (let i = 0; i <= sides; i++) {
    const a = ((rotDeg + (i * 360) / sides) * Math.PI) / 180;
    ring.push([
      cx + (Math.cos(a) * radiusM) / mPerDegLng,
      cy + (Math.sin(a) * radiusM) / M_PER_DEG_LAT,
    ]);
  }
  return ring;
}

function pushExtrude(
  arr: ExtrusionFeature[],
  ring: [number, number][],
  textureKey: keyof TextureMap,
  base: number,
  height: number,
): void {
  arr.push({
    type: 'Feature',
    properties: { tex: tex(textureKey), base, height },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
}

function pushFlat(
  arr: FlatFeature[],
  ring: [number, number][],
  textureKey: keyof TextureMap,
): void {
  arr.push({
    type: 'Feature',
    properties: { tex: tex(textureKey), purpose: 'landmark' },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
}

export function appendCustomLandmarks(
  minLng: number,
  maxLng: number,
  minLat: number,
  maxLat: number,
  walls: ExtrusionFeature[],
  roofs: ExtrusionFeature[],
  flat2D: FlatFeature[],
  is3D: boolean,
): void {
  const inBounds = (lng: number, lat: number) =>
    lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;

  // 1. 잠실 롯데월드타워 (Lotte World Tower) — 9-tier slender tapered megatower + split crown
  if (inBounds(127.1025, 37.5125)) {
    const cx = 127.1025;
    const cy = 37.5125;
    const rot = -12;
    if (is3D) {
      pushExtrude(walls, makeBox(cx, cy, 52, 52, rot), 'bldgBase', 0, 14);
      pushExtrude(roofs, makeBox(cx, cy, 54, 54, rot), 'roofQuartz', 14, 16);

      const tiers: Array<[number, number, number]> = [
        [44, 16, 62],
        [39, 62, 108],
        [34, 108, 152],
        [29, 152, 192],
        [24, 192, 226],
        [19, 226, 252],
        [15, 252, 272],
      ];
      for (const [size, b, h] of tiers) {
        pushExtrude(walls, makeBox(cx, cy, size, size, rot), 'wallTower', b, h);
        pushExtrude(roofs, makeBox(cx, cy, size + 1.2, size + 1.2, rot), 'roofQuartz', h - 1.2, h + 0.6);
      }
      // Iconic split-crown glowing top
      const mPerDegLng = M_PER_DEG_LAT * Math.cos((cy * Math.PI) / 180);
      const off = 4.2 / mPerDegLng;
      pushExtrude(walls, makeBox(cx - off, cy, 5.2, 12, rot), 'wallTower', 272, 294);
      pushExtrude(walls, makeBox(cx + off, cy, 5.2, 12, rot), 'wallTower', 272, 294);
      pushExtrude(roofs, makeBox(cx - off, cy, 5.4, 12.2, rot), 'roofBeacon', 294, 299);
      pushExtrude(roofs, makeBox(cx + off, cy, 5.4, 12.2, rot), 'roofBeacon', 294, 299);
    } else {
      pushFlat(flat2D, makeBox(cx, cy, 52, 52, rot), 'roofQuartz');
      pushFlat(flat2D, makeBox(cx, cy, 24, 24, rot), 'roofBeacon');
    }
  }

  // 2. 남산서울타워 (N Seoul Tower) — Octagonal base + slender white shaft + observation pod + spire
  if (inBounds(126.9882, 37.5512)) {
    const cx = 126.9882;
    const cy = 37.5512;
    if (is3D) {
      pushExtrude(walls, makePolygon(cx, cy, 20, 8, 22), 'bldgBase', 0, 12);
      pushExtrude(roofs, makePolygon(cx, cy, 21, 8, 22), 'roofStone', 12, 14);
      pushExtrude(walls, makePolygon(cx, cy, 14, 8, 22), 'wallHall', 14, 24);
      pushExtrude(roofs, makePolygon(cx, cy, 15, 8, 22), 'roofCopper', 24, 27);
      // Slender tower shaft
      pushExtrude(walls, makePolygon(cx, cy, 4.2, 8, 0), 'wallHospital', 27, 118);
      // Wide observation pod
      pushExtrude(walls, makePolygon(cx, cy, 13.5, 8, 22), 'wallTower', 118, 134);
      pushExtrude(roofs, makePolygon(cx, cy, 14.5, 8, 22), 'roofQuartz', 134, 137);
      pushExtrude(walls, makePolygon(cx, cy, 9.5, 8, 22), 'wallHospital', 137, 145);
      // Antenna spire + glowing beacon tip
      pushExtrude(walls, makePolygon(cx, cy, 2.2, 8, 0), 'wallCrown', 145, 196);
      pushExtrude(roofs, makePolygon(cx, cy, 3.0, 8, 0), 'roofBeacon', 196, 208);
    } else {
      pushFlat(flat2D, makePolygon(cx, cy, 20, 8, 22), 'roofCopper');
      pushFlat(flat2D, makePolygon(cx, cy, 9, 8, 22), 'roofBeacon');
    }
  }

  // 3. 경복궁 근정전 (Geunjeongjeon Hall) — 2-tier Woldae + Dancheong hall + 4-tier sweeping Giwa roof
  if (inBounds(126.977, 37.5786)) {
    const cx = 126.977;
    const cy = 37.5786;
    if (is3D) {
      pushExtrude(walls, makeBox(cx, cy, 44, 52, 0), 'bldgBase', 0, 3.5);
      pushExtrude(roofs, makeBox(cx, cy, 44.5, 52.5, 0), 'roofStone', 3.5, 4.5);
      pushExtrude(walls, makeBox(cx, cy, 36, 44, 0), 'bldgBase', 4.5, 7.5);
      pushExtrude(roofs, makeBox(cx, cy, 36.5, 44.5, 0), 'roofStone', 7.5, 8.5);
      // Lower hall + lower sweeping Giwa eaves
      pushExtrude(walls, makeBox(cx, cy, 26, 34, 0), 'wallHall', 8.5, 18.5);
      pushExtrude(roofs, makeBox(cx, cy, 32, 40, 0), 'roofGiwa', 18.5, 21.0);
      pushExtrude(roofs, makeBox(cx, cy, 28, 36, 0), 'roofGiwa', 21.0, 23.0);
      // Upper hall + grand 4-tier Giwa roof
      pushExtrude(walls, makeBox(cx, cy, 18, 26, 0), 'wallHall', 23.0, 29.5);
      pushExtrude(roofs, makeBox(cx, cy, 24, 32, 0), 'roofGiwa', 29.5, 32.0);
      pushExtrude(roofs, makeBox(cx, cy, 19, 27, 0), 'roofGiwa', 32.0, 34.4);
      pushExtrude(roofs, makeBox(cx, cy, 12, 22, 0), 'roofGiwa', 34.4, 36.8);
      pushExtrude(roofs, makeBox(cx, cy, 4.5, 18, 0), 'roofStone', 36.8, 38.0);
    } else {
      pushFlat(flat2D, makeBox(cx, cy, 44, 52, 0), 'roofStone');
      pushFlat(flat2D, makeBox(cx, cy, 30, 38, 0), 'roofGiwa');
    }
  }

  // 4. 광화문 (Gwanghwamun Gate) — Stone fortress wall + double-tier Giwa gatehouse
  if (inBounds(126.9768, 37.5759)) {
    const cx = 126.9768;
    const cy = 37.5759;
    if (is3D) {
      pushExtrude(walls, makeBox(cx, cy, 16, 46, 0), 'bldgBase', 0, 10);
      pushExtrude(roofs, makeBox(cx, cy, 16.5, 46.5, 0), 'roofStone', 10, 11.2);
      pushExtrude(walls, makeBox(cx, cy, 12, 28, 0), 'wallHall', 11.2, 18.5);
      pushExtrude(roofs, makeBox(cx, cy, 16, 33, 0), 'roofGiwa', 18.5, 20.8);
      pushExtrude(walls, makeBox(cx, cy, 9.5, 22, 0), 'wallHall', 20.8, 25.5);
      pushExtrude(roofs, makeBox(cx, cy, 13, 27, 0), 'roofGiwa', 25.5, 28.0);
      pushExtrude(roofs, makeBox(cx, cy, 8, 21, 0), 'roofGiwa', 28.0, 30.2);
      pushExtrude(roofs, makeBox(cx, cy, 3, 17, 0), 'roofStone', 30.2, 31.3);
    } else {
      pushFlat(flat2D, makeBox(cx, cy, 16, 46, 0), 'roofGiwa');
    }
  }

  // 5. 숭례문 (Sungnyemun / Namdaemun) — Fortress wall + double-tier Giwa gatehouse
  if (inBounds(126.9753, 37.5599)) {
    const cx = 126.9753;
    const cy = 37.5599;
    if (is3D) {
      pushExtrude(walls, makeBox(cx, cy, 16, 38, 5), 'bldgBase', 0, 10.5);
      pushExtrude(roofs, makeBox(cx, cy, 16.5, 38.5, 5), 'roofStone', 10.5, 11.6);
      pushExtrude(walls, makeBox(cx, cy, 12, 24, 5), 'wallHall', 11.6, 18.8);
      pushExtrude(roofs, makeBox(cx, cy, 16, 29, 5), 'roofGiwa', 18.8, 21.0);
      pushExtrude(walls, makeBox(cx, cy, 9.5, 19, 5), 'wallHall', 21.0, 26.0);
      pushExtrude(roofs, makeBox(cx, cy, 13, 24, 5), 'roofGiwa', 26.0, 28.4);
      pushExtrude(roofs, makeBox(cx, cy, 8, 18, 5), 'roofGiwa', 28.4, 30.6);
    } else {
      pushFlat(flat2D, makeBox(cx, cy, 16, 38, 5), 'roofGiwa');
    }
  }

  // 6. 여의도 63빌딩 (63 Building) — Iconic golden reflective glass skyscraper
  if (inBounds(126.9403, 37.5194)) {
    const cx = 126.9403;
    const cy = 37.5194;
    const rot = 22;
    if (is3D) {
      pushExtrude(walls, makeBox(cx, cy, 38, 66, rot), 'bldgBase', 0, 12);
      pushExtrude(roofs, makeBox(cx, cy, 39, 67, rot), 'roofQuartz', 12, 13.5);
      pushExtrude(walls, makeBox(cx, cy, 24, 56, rot), 'wallGoldTower', 13.5, 138);
      pushExtrude(roofs, makeBox(cx, cy, 25, 57, rot), 'roofQuartz', 138, 140);
      pushExtrude(walls, makeBox(cx, cy, 18, 46, rot), 'wallGoldTower', 140, 188);
      pushExtrude(roofs, makeBox(cx, cy, 19, 47, rot), 'roofQuartz', 188, 190);
      pushExtrude(walls, makeBox(cx, cy, 11, 32, rot), 'wallGoldTower', 190, 214);
      pushExtrude(roofs, makeBox(cx, cy, 12, 33, rot), 'roofBeacon', 214, 219);
    } else {
      pushFlat(flat2D, makeBox(cx, cy, 38, 66, rot), 'wallGoldTower');
      pushFlat(flat2D, makeBox(cx, cy, 16, 38, rot), 'roofBeacon');
    }
  }
}
