import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BuildingStyleMode, TextureMap } from '../types/map';
import {
  appendCustomLandmarks,
  isInsideLandmarkZone,
  type BuildingGroup,
  type ExtrusionFeature,
  type FlatFeature,
} from './koreanLandmarkBuildings';
import { detectRegionBiome, REGION_PROFILES } from './regionalStyle';

const M_PER_DEG_LAT = 111320;
const MAX_BUILDINGS =
  typeof window !== 'undefined' && window.innerWidth <= 720 ? 1100 : 1650;

export type BuildingPurpose =
  | 'hospital'
  | 'school'
  | 'worship'
  | 'commercial'
  | 'industrial'
  | 'palace'
  | 'residential'
  | 'office'
  | 'skyscraper';

export interface ModularBuildingCollections {
  wallsFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string; base: number; height: number }>;
  roofsFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string; base: number; height: number }>;
  flat2DFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string; purpose: string }>;
  groups: BuildingGroup[];
}

function tex(key: keyof TextureMap): string {
  return `craft_${key}`;
}

function hashCoord(lng: number, lat: number): number {
  const s = Math.sin(lng * 12989.81 + lat * 78233.13) * 43758.5453;
  return s - Math.floor(s);
}

interface RingMetrics {
  cx: number;
  cy: number;
  areaM2: number;
  widthM: number;
  lengthM: number;
  aspectRatio: number;
  compactness: number;
  theta: number;
  cosLat: number;
  mPerDegLng: number;
}

function analyzeRing(ring: [number, number][]): RingMetrics | null {
  const n = ring.length;
  if (n < 4) return null;
  const count =
    ring[0][0] === ring[n - 1][0] && ring[0][1] === ring[n - 1][1] ? n - 1 : n;
  if (count < 3) return null;

  let avgLng = 0;
  let avgLat = 0;
  for (let i = 0; i < count; i++) {
    avgLng += ring[i][0];
    avgLat += ring[i][1];
  }
  avgLng /= count;
  avgLat /= count;

  const cosLat = Math.cos((avgLat * Math.PI) / 180);
  const mPerDegLng = M_PER_DEG_LAT * cosLat;

  const pts: [number, number][] = [];
  let signedArea = 0;
  let longestEdgeSq = 0;
  let theta = 0;

  for (let i = 0; i < count; i++) {
    const x = (ring[i][0] - avgLng) * mPerDegLng;
    const y = (ring[i][1] - avgLat) * M_PER_DEG_LAT;
    pts.push([x, y]);
  }

  let cxM = 0;
  let cyM = 0;
  for (let i = 0; i < count; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % count];
    const cross = x0 * y1 - x1 * y0;
    signedArea += cross;
    cxM += (x0 + x1) * cross;
    cyM += (y0 + y1) * cross;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = dx * dx + dy * dy;
    if (lenSq > longestEdgeSq) {
      longestEdgeSq = lenSq;
      theta = Math.atan2(dy, dx);
    }
  }

  const areaM2 = Math.abs(signedArea) * 0.5;
  if (!Number.isFinite(areaM2) || areaM2 < 14) return null;

  const centroidX = signedArea !== 0 ? cxM / (3 * signedArea) : 0;
  const centroidY = signedArea !== 0 ? cyM / (3 * signedArea) : 0;
  const cx = avgLng + centroidX / mPerDegLng;
  const cy = avgLat + centroidY / M_PER_DEG_LAT;

  const cosT = Math.cos(-theta);
  const sinT = Math.sin(-theta);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < count; i++) {
    const rx = pts[i][0] - centroidX;
    const ry = pts[i][1] - centroidY;
    const u = rx * cosT - ry * sinT;
    const v = rx * sinT + ry * cosT;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const spanU = Math.max(1, maxU - minU);
  const spanV = Math.max(1, maxV - minV);
  const lengthM = Math.max(spanU, spanV);
  const widthM = Math.min(spanU, spanV);
  const alignedTheta = spanV > spanU ? theta + Math.PI / 2 : theta;
  const aspectRatio = lengthM / widthM;
  const compactness = Math.min(1, areaM2 / (spanU * spanV));

  return {
    cx,
    cy,
    areaM2,
    widthM,
    lengthM,
    aspectRatio,
    compactness,
    theta: alignedTheta,
    cosLat,
    mPerDegLng,
  };
}

function pointInRing(lng: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function insetRing(
  ring: [number, number][],
  cx: number,
  cy: number,
  scale: number,
): [number, number][] {
  return ring.map(([lng, lat]) => [
    cx + (lng - cx) * scale,
    cy + (lat - cy) * scale,
  ]);
}

function buildOrientedBox(
  cx: number,
  cy: number,
  widthM: number,
  lengthM: number,
  _theta: number,
  mPerDegLng: number,
): [number, number][] {
  // Strictly axis-aligned (North-South / East-West) like Minecraft's voxel grid
  const side = Math.max(2, Math.min(widthM, lengthM));
  const hw = side * 0.5;
  const hh = side * 0.5;
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
    [-hw, -hh],
  ];
  return corners.map(([lx, ly]) => [
    cx + lx / mPerDegLng,
    cy + ly / M_PER_DEG_LAT,
  ]);
}

function pushPoly(
  arr: ExtrusionFeature[],
  ring: [number, number][],
  textureKey: keyof TextureMap,
  base: number,
  height: number,
): void {
  if (height <= base + 0.05) return;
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
  purpose: string,
): void {
  arr.push({
    type: 'Feature',
    properties: { tex: tex(textureKey), purpose },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
}

interface PoiHint {
  lng: number;
  lat: number;
  purpose: BuildingPurpose;
}

function mapPoiToPurpose(cls: string, sub: string): BuildingPurpose | null {
  const k = `${cls}|${sub}`.toLowerCase();
  if (
    k.includes('hospital') ||
    k.includes('clinic') ||
    k.includes('doctors') ||
    k.includes('pharmacy')
  ) {
    return 'hospital';
  }
  if (k.includes('school') || k.includes('college') || k.includes('university') || k.includes('library')) {
    return 'school';
  }
  if (k.includes('place_of_worship') || k.includes('church') || k.includes('cathedral') || k.includes('temple')) {
    return 'worship';
  }
  if (k.includes('castle') || k.includes('museum') || k.includes('monument') || k.includes('town_hall')) {
    return 'palace';
  }
  if (k.includes('industrial') || k.includes('warehouse') || k.includes('factory')) {
    return 'industrial';
  }
  if (
    k.includes('restaurant') ||
    k.includes('fast_food') ||
    k.includes('cafe') ||
    k.includes('bakery') ||
    k.includes('bar') ||
    k.includes('shop') ||
    k.includes('grocery') ||
    k.includes('clothing') ||
    k.includes('bank') ||
    k.includes('mall') ||
    k.includes('lodging') ||
    k.includes('hotel')
  ) {
    return 'commercial';
  }
  return null;
}

function classifyBuildingPurpose(
  m: RingMetrics,
  totalH: number,
  poiHints: PoiHint[],
): BuildingPurpose {
  // 1. Check nearby POI hint within ~26m
  const maxR2 = 26 * 26;
  let bestDist2 = maxR2;
  let matched: BuildingPurpose | null = null;
  for (const poi of poiHints) {
    const dx = (poi.lng - m.cx) * m.mPerDegLng;
    const dy = (poi.lat - m.cy) * M_PER_DEG_LAT;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      matched = poi.purpose;
    }
  }
  if (matched && totalH <= 85) {
    return matched;
  }

  // 2. Fallback to geometric heuristics
  if (totalH > 80) return 'skyscraper';
  if (m.areaM2 >= 480 && totalH <= 22) {
    return m.aspectRatio >= 1.9 ? 'school' : 'palace';
  }
  if (totalH > 22 && totalH <= 80) {
    return m.aspectRatio >= 1.65 ? 'residential' : 'office';
  }
  if (m.areaM2 >= 260 && totalH <= 14 && m.aspectRatio >= 1.5) {
    return 'industrial';
  }
  if (m.areaM2 >= 190 && totalH <= 22) {
    return 'commercial';
  }
  return 'residential';
}

export interface NavigationLookahead {
  /** Upcoming route coordinates [lng, lat] ahead of the vehicle */
  aheadPoints?: [number, number][];
  /** Vehicle heading in degrees (0 = North, 90 = East) */
  bearing?: number;
  /** Vehicle center position */
  vehiclePos?: { lng: number; lat: number };
}

/**
 * Generates size-, shape-, and purpose-aware modular Minecraft voxel buildings
 * (`wallsFC` + `roofsFC` for 3D mode, `flat2DFC` for rich top-down 2D mode),
 * plus custom multi-tier Korean voxel landmarks.
 * When `lookahead` is supplied during navigation, bounds extend forward along
 * the route/heading so upcoming buildings are pre-built before the camera arrives.
 */
export function buildModularBuildingGeoJSON(
  map: MapLibreMap,
  is3D = true,
  buildingStyle: BuildingStyleMode = 'blocks',
  lookahead?: NavigationLookahead,
): ModularBuildingCollections {
  const walls: ExtrusionFeature[] = [];
  const roofs: ExtrusionFeature[] = [];
  const flat2D: FlatFeature[] = [];
  const groups: BuildingGroup[] = [];

  const bounds = map.getBounds();
  const basePadFactor = lookahead ? 0.24 : 0.16;
  const padLng = (bounds.getEast() - bounds.getWest()) * basePadFactor;
  const padLat = (bounds.getNorth() - bounds.getSouth()) * basePadFactor;
  let minLng = bounds.getWest() - padLng;
  let maxLng = bounds.getEast() + padLng;
  let minLat = bounds.getSouth() - padLat;
  let maxLat = bounds.getNorth() + padLat;
  const center = map.getCenter();
  let focusLng = center.lng;
  let focusLat = center.lat;

  if (lookahead?.vehiclePos) {
    const mPerDegLng = Math.max(1000, M_PER_DEG_LAT * Math.cos((lookahead.vehiclePos.lat * Math.PI) / 180));
    const aheadDistM = 480;
    const bearingRad = ((lookahead.bearing ?? 0) * Math.PI) / 180;
    const fwdLng = lookahead.vehiclePos.lng + (Math.sin(bearingRad) * aheadDistM) / mPerDegLng;
    const fwdLat = lookahead.vehiclePos.lat + (Math.cos(bearingRad) * aheadDistM) / M_PER_DEG_LAT;
    const marginLng = 280 / mPerDegLng;
    const marginLat = 280 / M_PER_DEG_LAT;

    minLng = Math.min(minLng, fwdLng - marginLng);
    maxLng = Math.max(maxLng, fwdLng + marginLng);
    minLat = Math.min(minLat, fwdLat - marginLat);
    maxLat = Math.max(maxLat, fwdLat + marginLat);

    // Shift priority focus forward along the direction of travel
    focusLng = lookahead.vehiclePos.lng + (Math.sin(bearingRad) * 260) / mPerDegLng;
    focusLat = lookahead.vehiclePos.lat + (Math.cos(bearingRad) * 260) / M_PER_DEG_LAT;
  }

  if (lookahead?.aheadPoints && lookahead.aheadPoints.length > 0) {
    const mPerDegLng = Math.max(1000, M_PER_DEG_LAT * Math.cos((center.lat * Math.PI) / 180));
    const corridorLng = 220 / mPerDegLng;
    const corridorLat = 220 / M_PER_DEG_LAT;
    for (const [pLng, pLat] of lookahead.aheadPoints) {
      if (pLng - corridorLng < minLng) minLng = pLng - corridorLng;
      if (pLng + corridorLng > maxLng) maxLng = pLng + corridorLng;
      if (pLat - corridorLat < minLat) minLat = pLat - corridorLat;
      if (pLat + corridorLat > maxLat) maxLat = pLat + corridorLat;
    }
  }

  // Gather nearby POI hints for purpose-based architecture
  const poiHints: PoiHint[] = [];
  try {
    const rawPois = map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' });
    for (const p of rawPois) {
      if (p.geometry?.type !== 'Point') continue;
      const [lng, lat] = p.geometry.coordinates;
      if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) continue;
      const props = p.properties || {};
      const purpose = mapPoiToPurpose(String(props.class ?? ''), String(props.subclass ?? ''));
      if (purpose) {
        poiHints.push({ lng, lat, purpose });
      }
    }
  } catch {
    // Proceed with geometry heuristics only
  }

  // Append custom multi-tier Korean & global voxel landmarks first
  appendCustomLandmarks(minLng, maxLng, minLat, maxLat, walls, roofs, flat2D, is3D, groups);

  let rawFeatures: ReturnType<MapLibreMap['querySourceFeatures']> = [];
  try {
    rawFeatures = map.querySourceFeatures('openmaptiles', {
      sourceLayer: 'building',
    });
  } catch {
    return {
      wallsFC: { type: 'FeatureCollection', features: walls },
      roofsFC: { type: 'FeatureCollection', features: roofs },
      flat2DFC: { type: 'FeatureCollection', features: flat2D },
      groups,
    };
  }

  const seen = new Set<string>();
  const candidates: Array<{
    ring: [number, number][];
    metrics: RingMetrics;
    rawHeight: number;
    minHeight: number;
    priority: number;
  }> = [];

  for (const feat of rawFeatures) {
    const props = feat.properties || {};
    if (props.hide_3d === true || props.hide_3d === 'true') continue;

    const rawH = Math.max(4, Number(props.render_height) || 10);
    const minH = Math.max(0, Number(props.render_min_height) || 0);
    const geom = feat.geometry;
    if (!geom) continue;

    const outerRings: [number, number][][] = [];
    if (geom.type === 'Polygon' && geom.coordinates[0]) {
      outerRings.push(geom.coordinates[0] as [number, number][]);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        if (poly[0]) outerRings.push(poly[0] as [number, number][]);
      }
    }

    for (const ring of outerRings) {
      const m = analyzeRing(ring);
      if (!m) continue;
      if (m.cx < minLng || m.cx > maxLng || m.cy < minLat || m.cy > maxLat) continue;
      if (isInsideLandmarkZone(m.cx, m.cy)) continue;

      const key = `${Math.round(m.cx * 5000)}:${Math.round(m.cy * 5000)}:${Math.round(m.areaM2 / 6)}:${Math.round(rawH)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const dLng = (m.cx - focusLng) * m.mPerDegLng;
      const dLat = (m.cy - focusLat) * M_PER_DEG_LAT;
      const distSq = dLng * dLng + dLat * dLat;
      const priority = rawH * 150 + Math.sqrt(m.areaM2) * 20 - distSq * 0.002;

      candidates.push({ ring, metrics: m, rawHeight: rawH, minHeight: minH, priority });
    }
  }

  if (candidates.length > MAX_BUILDINGS) {
    candidates.sort((a, b) => b.priority - a.priority);
    candidates.length = MAX_BUILDINGS;
  }

  const emitCandidate = (
    ring: [number, number][],
    m: RingMetrics,
    rawHeight: number,
    minHeight: number,
  ) => {
    const hHash = hashCoord(m.cx, m.cy);
    const totalH = Math.max(minHeight + 4, rawHeight);
    const netH = totalH - minHeight;
    const isCompact = m.compactness >= 0.68;
    const centroidInside = pointInRing(m.cx, m.cy, ring);
    const baseTop = minHeight;
    const purpose = classifyBuildingPurpose(m, totalH, poiHints);

    // --- AUTHENTIC MINECRAFT VILLAGER VILLAGE MODES ---
    // 'village'        = biome-aware village textures & stepped roofs on real building footprints
    // 'village-models' = discrete blocky Villager Village structure models placed at each lot center
    if (buildingStyle === 'village' || buildingStyle === 'village-models') {
      const biome = detectRegionBiome(m.cx, m.cy);
      let villageRoof: keyof TextureMap;
      let wallKey: keyof TextureMap;

      if (biome === 'desert_mena') {
        wallKey = 'villageWallSand';
        villageRoof = hHash < 0.18 && (purpose === 'commercial' || purpose === 'school')
          ? 'villageRoofHay'
          : 'villageRoofSand';
      } else if (biome === 'polar') {
        wallKey = purpose === 'industrial' || purpose === 'worship'
          ? 'villageWallCobble'
          : hHash < 0.55
            ? 'villageWallWhite'
            : 'villageWallPlains';
        villageRoof = hHash < 0.65 ? 'villageRoofSnow' : 'villageRoofSpruce';
      } else if (purpose === 'worship' || purpose === 'skyscraper') {
        // Classic Minecraft Village Church / Cleric tower (Cobblestone masonry!)
        wallKey = 'villageWallCobble';
        villageRoof = 'villageRoofCobble';
      } else if (purpose === 'industrial') {
        // Blacksmith / Armorer
        wallKey = 'villageWallCobble';
        villageRoof = 'villageRoofCobble';
      } else if (purpose === 'school' || purpose === 'hospital') {
        // Library / Cartographer / Butcher (White terracotta + oak frame)
        wallKey = 'villageWallWhite';
        villageRoof = hHash < 0.55 ? 'villageRoofOak' : 'villageRoofSpruce';
      } else if (purpose === 'commercial') {
        // Village market stall / farm storage / tavern
        wallKey = hHash < 0.5 ? 'villageWallWhite' : 'villageWallPlains';
        villageRoof = hHash < 0.34 ? 'villageRoofHay' : hHash < 0.72 ? 'villageRoofOak' : 'villageRoofSpruce';
      } else {
        // Plains / Taiga cottages
        wallKey = hHash < 0.52 ? 'villageWallPlains' : hHash < 0.80 ? 'villageWallWhite' : 'villageWallCobble';
        villageRoof =
          hHash < 0.16
            ? 'villageRoofHay'
            : hHash < 0.58
              ? 'villageRoofOak'
              : hHash < 0.84
                ? 'villageRoofSpruce'
                : 'villageRoofCobble';
      }

      const isChurch = purpose === 'worship' || purpose === 'skyscraper';

      if (buildingStyle === 'village-models') {
        // Build discrete axis-aligned Minecraft Village structure model scaled cleanly to the lot
        const makeRect = (cx: number, cy: number, wM: number, hM: number): [number, number][] => {
          const hw = wM * 0.5;
          const hh = hM * 0.5;
          return [
            [cx - hw / m.mPerDegLng, cy - hh / M_PER_DEG_LAT],
            [cx + hw / m.mPerDegLng, cy - hh / M_PER_DEG_LAT],
            [cx + hw / m.mPerDegLng, cy + hh / M_PER_DEG_LAT],
            [cx - hw / m.mPerDegLng, cy + hh / M_PER_DEG_LAT],
            [cx - hw / m.mPerDegLng, cy - hh / M_PER_DEG_LAT],
          ];
        };

        const lotSide = Math.max(4.8, Math.min(isChurch ? 13 : 11.5, Math.min(m.widthM, m.lengthM) * 0.86));
        const rectW = isChurch ? lotSide * 0.82 : lotSide;
        const rectH = isChurch ? lotSide * 1.08 : Math.min(lotSide * 1.22, 13.5);
        const bodyRing = makeRect(m.cx, m.cy, rectW, rectH);

        if (!is3D) {
          pushFlat(flat2D, makeRect(m.cx, m.cy, rectW + 1.0, rectH + 1.0), villageRoof, purpose);
          return;
        }

        const baseH = 1.2;
        const wallH = isChurch ? 9.5 : purpose === 'school' ? 6.8 : purpose === 'industrial' ? 4.8 : 5.2;

        // Cobblestone foundation + main plank/terracotta walls
        pushPoly(walls, bodyRing, 'villageWallCobble', baseTop, baseTop + baseH);
        pushPoly(walls, bodyRing, wallKey, baseTop + baseH, baseTop + baseH + wallH);

        // 4 Corner oak log pillars (authentic Minecraft cottage silhouette)
        if (!isChurch && rectW >= 5.5) {
          const px = (rectW * 0.5) / m.mPerDegLng;
          const py = (rectH * 0.5) / M_PER_DEG_LAT;
          for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
              const pillar = makeRect(m.cx + sx * px, m.cy + sy * py, 0.9, 0.9);
              pushPoly(walls, pillar, 'roofWood', baseTop, baseTop + baseH + wallH + 0.2);
            }
          }
        }

        // Pitched stepped Minecraft stair roof (3 tiers with overhanging eaves)
        const roofBase = baseTop + baseH + wallH;
        if (isChurch) {
          pushPoly(roofs, makeRect(m.cx, m.cy, rectW + 0.8, rectH + 0.8), 'villageRoofCobble', roofBase, roofBase + 1.1);
          const towerW = Math.max(3.6, rectW * 0.56);
          const towerRing = makeRect(m.cx, m.cy - (rectH * 0.16) / M_PER_DEG_LAT, towerW, towerW);
          pushPoly(walls, towerRing, 'villageWallCobble', roofBase + 1.1, roofBase + 7.2);
          pushPoly(roofs, makeRect(m.cx, m.cy - (rectH * 0.16) / M_PER_DEG_LAT, towerW + 0.6, towerW + 0.6), 'villageRoofCobble', roofBase + 7.2, roofBase + 8.4);
        } else {
          pushPoly(roofs, makeRect(m.cx, m.cy, rectW + 1.2, rectH + 1.2), villageRoof, roofBase, roofBase + 1.0);
          pushPoly(roofs, makeRect(m.cx, m.cy, rectW * 0.72, rectH + 0.8), villageRoof, roofBase + 1.0, roofBase + 2.05);
          pushPoly(roofs, makeRect(m.cx, m.cy, Math.max(1.4, rectW * 0.36), rectH + 0.6), villageRoof, roofBase + 2.05, roofBase + 3.0);
          // Blacksmith chimney
          if (purpose === 'industrial') {
            const chim = makeRect(m.cx + (rectW * 0.28) / m.mPerDegLng, m.cy, 1.3, 1.3);
            pushPoly(walls, chim, 'villageWallCobble', roofBase + 1.0, roofBase + 4.4);
          }
        }
        return;
      }

      // 2D mode displays the EXACT same authentic Minecraft village roof texture!
      if (!is3D) {
        pushFlat(flat2D, ring, villageRoof, purpose);
        return;
      }

      // Scale heights down toward authentic cozy Minecraft Village proportions (1–2 stories + church tower)
      const vHeight = isChurch
        ? Math.min(20, Math.max(11, totalH * 0.42))
        : Math.min(10.5, Math.max(5.8, totalH * 0.44));
      const plinth = Math.min(1.8, vHeight * 0.25);

      pushPoly(walls, ring, 'villageWallCobble', baseTop, baseTop + plinth);
      pushPoly(walls, ring, wallKey, baseTop + plinth, baseTop + vHeight);

      if (isCompact && !isChurch) {
        // Overhanging 3-tier Minecraft stepped stair roof (eaves overhang = 1.05!)
        const r1 = baseTop + vHeight + 1.05;
        const r2 = r1 + 1.15;
        const r3 = r2 + 1.0;
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 1.05), villageRoof, baseTop + vHeight, r1);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.76), villageRoof, r1, r2);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.46), villageRoof, r2, r3);
      } else if (isChurch) {
        // Flat cobblestone battlement rim on Village Church
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 1.03), villageRoof, baseTop + vHeight, baseTop + vHeight + 1.2);
      } else {
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 1.04), villageRoof, baseTop + vHeight, baseTop + vHeight + 1.15);
      }

      // Church bell tower / Blacksmith chimney
      if (centroidInside && (isChurch || (purpose === 'industrial' && m.widthM >= 5))) {
        const cap = buildOrientedBox(m.cx, m.cy, 3.0, 3.0, m.theta, m.mPerDegLng);
        pushPoly(walls, cap, 'villageWallCobble', baseTop + vHeight + 1.2, baseTop + vHeight + 5.6);
        pushPoly(roofs, cap, isChurch ? 'villageRoofCobble' : 'roofStone', baseTop + vHeight + 5.6, baseTop + vHeight + 6.8);
      }
      return;
    }

    // Pick diverse roof/wall combination per purpose
    if (purpose === 'hospital') {
      if (!is3D) {
        pushFlat(flat2D, ring, 'roofHospital', purpose);
        return;
      }
      const plinth = Math.min(3.8, netH * 0.22);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinth);
      pushPoly(walls, ring, 'wallHospital', baseTop + plinth, totalH);
      pushPoly(roofs, ring, 'roofHospital', totalH, totalH + 1.2);
      if (centroidInside) {
        const pad = buildOrientedBox(m.cx, m.cy, Math.max(4, m.widthM * 0.45), Math.max(4, m.lengthM * 0.45), m.theta, m.mPerDegLng);
        pushPoly(walls, pad, 'wallHospital', totalH + 1.2, totalH + 3.4);
        pushPoly(roofs, pad, 'roofHospital', totalH + 3.4, totalH + 4.2);
      }
      return;
    }

    if (purpose === 'school') {
      const roofKey: keyof TextureMap = hHash < 0.55 ? 'roofTerracotta' : 'roofCopper';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const plinth = Math.min(2.8, netH * 0.22);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinth);
      pushPoly(walls, ring, 'wallSchool', baseTop + plinth, totalH);
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.2);
      if (centroidInside) {
        const bell = buildOrientedBox(m.cx, m.cy, 4.2, 4.2, m.theta, m.mPerDegLng);
        pushPoly(walls, bell, 'wallSchool', totalH + 1.2, totalH + 6.2);
        pushPoly(roofs, bell, 'roofCopper', totalH + 6.2, totalH + 8.0);
      }
      return;
    }

    if (purpose === 'worship') {
      const roofKey: keyof TextureMap = hHash < 0.6 ? 'roofCopper' : 'roofStone';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const plinth = Math.min(2.5, netH * 0.22);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinth);
      pushPoly(walls, ring, 'wallHall', baseTop + plinth, totalH);
      if (isCompact) {
        pushPoly(roofs, ring, roofKey, totalH, totalH + 1.4);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.72), roofKey, totalH + 1.4, totalH + 3.2);
      } else {
        pushPoly(roofs, ring, roofKey, totalH, totalH + 1.4);
      }
      if (centroidInside) {
        const steeple = buildOrientedBox(m.cx, m.cy, 3.2, 3.2, m.theta, m.mPerDegLng);
        pushPoly(walls, steeple, 'wallHall', totalH + 3.2, totalH + 10.5);
        pushPoly(roofs, steeple, 'roofBeacon', totalH + 10.5, totalH + 13.0);
      }
      return;
    }

    if (purpose === 'industrial') {
      if (!is3D) {
        pushFlat(flat2D, ring, 'roofMetal', purpose);
        return;
      }
      const plinth = Math.min(1.6, netH * 0.2);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinth);
      pushPoly(walls, ring, 'wallIndustrial', baseTop + plinth, totalH);
      pushPoly(roofs, ring, 'roofMetal', totalH, totalH + 0.9);
      if (centroidInside) {
        const stack = buildOrientedBox(m.cx, m.cy, 2.8, 2.8, m.theta, m.mPerDegLng);
        pushPoly(walls, stack, 'wallCrown', totalH + 0.9, totalH + 9.0);
        pushPoly(roofs, stack, 'roofStone', totalH + 9.0, totalH + 9.8);
      }
      return;
    }

    if (purpose === 'palace') {
      const roofKey: keyof TextureMap = hHash < 0.78 ? 'roofGiwa' : 'roofCopper';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const plinthH = Math.min(2.8, netH * 0.24);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinthH);
      pushPoly(walls, ring, 'wallHall', baseTop + plinthH, totalH);
      if (isCompact) {
        const t1 = totalH + 1.3;
        const t2 = t1 + 1.5;
        const t3 = t2 + 1.4;
        pushPoly(roofs, ring, roofKey, totalH, t1);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.78), roofKey, t1, t2);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.50), roofKey, t2, t3);
      } else {
        pushPoly(roofs, ring, roofKey, totalH, totalH + 1.3);
      }
      return;
    }

    if (purpose === 'commercial') {
      const upperWall: keyof TextureMap =
        hHash < 0.35 ? 'wallBrick' : hHash < 0.7 ? 'wallHall' : 'wallApartment';
      const roofKey: keyof TextureMap =
        hHash < 0.35 ? 'roofTerracotta' : hHash < 0.65 ? 'roofStone' : 'roofCopper';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const shopFloorH = Math.min(4.6, netH * 0.35);
      pushPoly(walls, ring, 'wallShop', baseTop, baseTop + shopFloorH);
      if (totalH > baseTop + shopFloorH + 1) {
        pushPoly(walls, ring, upperWall, baseTop + shopFloorH, totalH);
      }
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.0);
      if (centroidInside && m.widthM >= 6) {
        const box = buildOrientedBox(
          m.cx,
          m.cy,
          Math.max(3, Math.min(6.5, m.widthM * 0.38)),
          Math.max(3, Math.min(7.5, m.lengthM * 0.36)),
          m.theta,
          m.mPerDegLng,
        );
        pushPoly(walls, box, 'wallCrown', totalH + 1.0, totalH + 3.4);
        pushPoly(roofs, box, 'roofStone', totalH + 3.4, totalH + 4.1);
      }
      return;
    }

    if (purpose === 'skyscraper') {
      const wallKey: keyof TextureMap = hHash < 0.16 ? 'wallGoldTower' : 'wallTower';
      if (!is3D) {
        pushFlat(flat2D, ring, wallKey === 'wallGoldTower' ? 'wallGoldTower' : 'roofQuartz', purpose);
        return;
      }
      const podiumH = Math.min(8.5, netH * 0.14);
      const setbackBase = baseTop + netH * 0.80;
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
      pushPoly(walls, ring, wallKey, baseTop + podiumH, setbackBase);
      if (isCompact) {
        const upperRing = insetRing(ring, m.cx, m.cy, 0.80);
        const crownRing = insetRing(ring, m.cx, m.cy, 0.50);
        pushPoly(roofs, ring, 'roofQuartz', setbackBase, setbackBase + 1.3);
        pushPoly(walls, upperRing, wallKey, setbackBase + 1.3, totalH);
        pushPoly(roofs, upperRing, 'roofQuartz', totalH, totalH + 1.5);
        pushPoly(walls, crownRing, 'wallCrown', totalH + 1.5, totalH + 6.5);
        pushPoly(roofs, crownRing, 'roofQuartz', totalH + 6.5, totalH + 7.8);
      } else {
        pushPoly(walls, ring, wallKey, setbackBase, totalH);
        pushPoly(roofs, ring, 'roofQuartz', totalH, totalH + 1.5);
      }
      if (centroidInside) {
        const spireSize = Math.max(3.0, Math.min(7.5, m.widthM * 0.18));
        const spire = buildOrientedBox(m.cx, m.cy, spireSize, spireSize, m.theta, m.mPerDegLng);
        const beaconBase = isCompact ? totalH + 7.8 : totalH + 1.5;
        pushPoly(walls, spire, 'wallCrown', beaconBase, beaconBase + 4.5);
        pushPoly(roofs, spire, 'roofBeacon', beaconBase + 4.5, beaconBase + 10.5);
      }
      return;
    }

    if (purpose === 'office') {
      const wallKey: keyof TextureMap = totalH > 45 ? 'wallTower' : hHash < 0.25 ? 'wallGoldTower' : 'wallApartment';
      const roofKey: keyof TextureMap = totalH > 45 ? 'roofQuartz' : hHash < 0.5 ? 'roofConcrete' : 'roofCopper';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const podiumH = 4.5;
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
      pushPoly(walls, ring, wallKey, baseTop + podiumH, totalH);
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.2);
      if (isCompact) {
        const crownRing = insetRing(ring, m.cx, m.cy, 0.54);
        pushPoly(walls, crownRing, 'wallCrown', totalH + 1.2, totalH + 4.6);
        pushPoly(roofs, crownRing, roofKey, totalH + 4.6, totalH + 5.6);
      }
      return;
    }

    // RESIDENTIAL (Cottages / Villas / Regional Architecture)
    if (m.areaM2 < 190 && totalH <= 13) {
      const region = REGION_PROFILES[detectRegionBiome(m.cx, m.cy)];
      const wallIdx = Math.floor(hHash * region.residentialWalls.length) % region.residentialWalls.length;
      const roofIdx = Math.floor((hHash * 7) * region.residentialRoofs.length) % region.residentialRoofs.length;
      const wallKey: keyof TextureMap = region.residentialWalls[wallIdx];
      const roofKey: keyof TextureMap = region.residentialRoofs[roofIdx];
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const plinthH = Math.min(1.5, netH * 0.22);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinthH);
      pushPoly(walls, ring, wallKey, baseTop + plinthH, totalH);
      if (isCompact) {
        const tier1 = totalH + 1.1;
        const tier2 = tier1 + 1.25;
        const tier3 = tier2 + 1.15;
        pushPoly(roofs, ring, roofKey, totalH, tier1);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.70), roofKey, tier1, tier2);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.38), roofKey, tier2, tier3);
      } else {
        pushPoly(roofs, ring, roofKey, totalH, totalH + 1.1);
      }
    } else if (totalH > 22) {
      // Korean Apartment Bar
      if (!is3D) {
        pushFlat(flat2D, ring, 'roofConcrete', purpose);
        return;
      }
      const podiumH = 4.2;
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
      pushPoly(walls, ring, 'wallApartment', baseTop + podiumH, totalH);
      pushPoly(roofs, ring, 'roofConcrete', totalH, totalH + 1.2);
      if (centroidInside) {
        const mechBox = buildOrientedBox(
          m.cx,
          m.cy,
          Math.max(3.5, m.widthM * 0.42),
          Math.max(5.0, m.lengthM * 0.28),
          m.theta,
          m.mPerDegLng,
        );
        pushPoly(walls, mechBox, 'wallCrown', totalH + 1.2, totalH + 4.8);
        pushPoly(roofs, mechBox, 'roofStone', totalH + 4.8, totalH + 5.7);
      }
    } else {
      const roofKey: keyof TextureMap = hHash < 0.5 ? 'roofStone' : 'roofTerracotta';
      if (!is3D) {
        pushFlat(flat2D, ring, roofKey, purpose);
        return;
      }
      const plinthH = Math.min(2.8, netH * 0.22);
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinthH);
      pushPoly(walls, ring, hHash < 0.5 ? 'wallBrick' : 'wallWood', baseTop + plinthH, totalH);
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.0);
    }
  };

  for (let i = 0; i < candidates.length; i++) {
    const { ring, metrics: m, rawHeight, minHeight } = candidates[i];
    const w0 = walls.length;
    const r0 = roofs.length;
    emitCandidate(ring, m, rawHeight, minHeight);
    if (!is3D) continue;
    const wSlice = walls.slice(w0);
    const rSlice = roofs.slice(r0);
    if (wSlice.length === 0 && rSlice.length === 0) continue;
    let minLngR = Infinity;
    let maxLngR = -Infinity;
    let minLatR = Infinity;
    let maxLatR = -Infinity;
    for (const [lng, lat] of ring) {
      if (lng < minLngR) minLngR = lng;
      if (lng > maxLngR) maxLngR = lng;
      if (lat < minLatR) minLatR = lat;
      if (lat > maxLatR) maxLatR = lat;
    }
    let maxH = Math.max(minHeight + 4, rawHeight);
    for (const f of wSlice) if (f.properties.height > maxH) maxH = f.properties.height;
    for (const f of rSlice) if (f.properties.height > maxH) maxH = f.properties.height;
    groups.push({
      id: `b:${i}:${Math.round(m.cx * 10000)}:${Math.round(m.cy * 10000)}`,
      cx: m.cx,
      cy: m.cy,
      halfEastM: Math.max(2, (maxLngR - minLngR) * 0.5 * m.mPerDegLng),
      halfNorthM: Math.max(2, (maxLatR - minLatR) * 0.5 * M_PER_DEG_LAT),
      heightM: maxH,
      walls: wSlice,
      roofs: rSlice,
    });
  }

  return {
    wallsFC: { type: 'FeatureCollection', features: walls },
    roofsFC: { type: 'FeatureCollection', features: roofs },
    flat2DFC: { type: 'FeatureCollection', features: flat2D },
    groups,
  };
}
