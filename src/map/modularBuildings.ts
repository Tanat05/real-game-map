import type { Map as MapLibreMap } from 'maplibre-gl';
import type { TextureMap } from '../types/map';

const M_PER_DEG_LAT = 111320;
const MAX_BUILDINGS = 2200;

export interface ModularBuildingCollections {
  wallsFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string; base: number; height: number }>;
  roofsFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string; base: number; height: number }>;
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

  // Approximate centroid (average of vertices) for local projection origin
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

  // Local metric coordinates & longest edge orientation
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

  // Oriented bounding box along longest edge angle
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
  // Ensure theta aligns with lengthM axis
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
  theta: number,
  mPerDegLng: number,
): [number, number][] {
  const hw = lengthM * 0.5;
  const hh = widthM * 0.5;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
    [-hw, -hh],
  ];
  return corners.map(([lx, ly]) => {
    const wx = lx * cosT - ly * sinT;
    const wy = lx * sinT + ly * cosT;
    return [cx + wx / mPerDegLng, cy + wy / M_PER_DEG_LAT];
  });
}

function pushPoly(
  arr: GeoJSON.Feature<GeoJSON.Polygon, { tex: string; base: number; height: number }>[],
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

/**
 * Generates size-, aspect-ratio-, and shape-aware modular Minecraft voxel
 * building layers (`wallsFC` with vertical shading + `roofsFC` windowless caps).
 */
export function buildModularBuildingGeoJSON(map: MapLibreMap): ModularBuildingCollections {
  const walls: ModularBuildingCollections['wallsFC']['features'] = [];
  const roofs: ModularBuildingCollections['roofsFC']['features'] = [];

  const bounds = map.getBounds();
  const padLng = (bounds.getEast() - bounds.getWest()) * 0.14;
  const padLat = (bounds.getNorth() - bounds.getSouth()) * 0.14;
  const minLng = bounds.getWest() - padLng;
  const maxLng = bounds.getEast() + padLng;
  const minLat = bounds.getSouth() - padLat;
  const maxLat = bounds.getNorth() + padLat;
  const center = map.getCenter();

  let rawFeatures: ReturnType<MapLibreMap['querySourceFeatures']> = [];
  try {
    rawFeatures = map.querySourceFeatures('openmaptiles', {
      sourceLayer: 'building',
    });
  } catch {
    return {
      wallsFC: { type: 'FeatureCollection', features: walls },
      roofsFC: { type: 'FeatureCollection', features: roofs },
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

      const key = `${Math.round(m.cx * 5000)}:${Math.round(m.cy * 5000)}:${Math.round(m.areaM2 / 6)}:${Math.round(rawH)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      // Prioritize closer and taller/larger buildings when capping count
      const dLng = (m.cx - center.lng) * m.mPerDegLng;
      const dLat = (m.cy - center.lat) * M_PER_DEG_LAT;
      const distSq = dLng * dLng + dLat * dLat;
      const priority = rawH * 150 + Math.sqrt(m.areaM2) * 20 - distSq * 0.002;

      candidates.push({ ring, metrics: m, rawHeight: rawH, minHeight: minH, priority });
    }
  }

  if (candidates.length > MAX_BUILDINGS) {
    candidates.sort((a, b) => b.priority - a.priority);
    candidates.length = MAX_BUILDINGS;
  }

  for (const { ring, metrics: m, rawHeight, minHeight } of candidates) {
    const hHash = hashCoord(m.cx, m.cy);
    const totalH = Math.max(minHeight + 4, rawHeight);
    const netH = totalH - minHeight;
    const isCompact = m.compactness >= 0.68;
    const centroidInside = pointInRing(m.cx, m.cy, ring);

    // Roof height overhang cap
    const baseTop = minHeight;

    // --------------------------------------------------------
    // 1. COTTAGE / SMALL HOUSE (area < 190m², height <= 13m)
    // --------------------------------------------------------
    if (m.areaM2 < 190 && totalH <= 13) {
      const plinthH = Math.min(1.5, netH * 0.22);
      const wallKey: keyof TextureMap = hHash > 0.42 ? 'wallWood' : 'wallBrick';
      const roofKey: keyof TextureMap =
        hHash < 0.36 ? 'roofWood' : hHash < 0.72 ? 'roofTerracotta' : 'roofGiwa';

      // Cobblestone foundation
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinthH);
      // Timber or brick wall body
      pushPoly(walls, ring, wallKey, baseTop + plinthH, totalH);

      // 3-tier stepped Minecraft pitched roof (zero windows!)
      if (isCompact) {
        const tier1 = totalH + 1.1;
        const tier2 = tier1 + 1.25;
        const tier3 = tier2 + 1.15;
        pushPoly(roofs, ring, roofKey, totalH, tier1);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.70), roofKey, tier1, tier2);
        pushPoly(roofs, insetRing(ring, m.cx, m.cy, 0.38), roofKey, tier2, tier3);
      } else {
        pushPoly(roofs, ring, roofKey, totalH, totalH + 1.1);
        if (centroidInside) {
          const cap = buildOrientedBox(m.cx, m.cy, m.widthM * 0.36, m.lengthM * 0.42, m.theta, m.mPerDegLng);
          pushPoly(roofs, cap, roofKey, totalH + 1.1, totalH + 2.3);
        }
      }
      continue;
    }

    // --------------------------------------------------------
    // 2. HALL / PALACE / CIVIC PAVILION (area >= 480m², height <= 22m)
    // --------------------------------------------------------
    if (m.areaM2 >= 480 && totalH <= 22) {
      const plinthH = Math.min(2.8, netH * 0.24);
      const roofKey: keyof TextureMap = hHash < 0.72 ? 'roofGiwa' : 'roofStone';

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
        if (centroidInside) {
          const skylight = buildOrientedBox(
            m.cx,
            m.cy,
            Math.max(4, Math.min(12, m.widthM * 0.32)),
            Math.max(4, Math.min(16, m.lengthM * 0.36)),
            m.theta,
            m.mPerDegLng,
          );
          pushPoly(walls, skylight, 'wallCrown', totalH + 1.3, totalH + 3.2);
          pushPoly(roofs, skylight, roofKey, totalH + 3.2, totalH + 4.1);
        }
      }
      continue;
    }

    // --------------------------------------------------------
    // 3. TOWNHOUSE / URBAN VILLA (mid footprint, <= 22m)
    // --------------------------------------------------------
    if (totalH <= 22) {
      const plinthH = Math.min(3.2, netH * 0.22);
      const wallKey: keyof TextureMap = hHash < 0.65 ? 'wallBrick' : 'wallHall';
      const roofKey: keyof TextureMap = hHash < 0.55 ? 'roofStone' : 'roofTerracotta';

      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + plinthH);
      pushPoly(walls, ring, wallKey, baseTop + plinthH, totalH);
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.0);

      // Rooftop stairwell / 옥탑방 voxel module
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
      continue;
    }

    // --------------------------------------------------------
    // 4. KOREAN APARTMENT BAR (22 < H <= 80m, elongated ratio >= 1.65)
    // --------------------------------------------------------
    if (totalH <= 80 && m.aspectRatio >= 1.65) {
      const podiumH = 4.2;
      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
      pushPoly(walls, ring, 'wallApartment', baseTop + podiumH, totalH);
      pushPoly(roofs, ring, 'roofConcrete', totalH, totalH + 1.2);

      // Elongated elevator & water-tank rooftop core aligned to main axis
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
      continue;
    }

    // --------------------------------------------------------
    // 5. MID-RISE / OFFICE TOWER (22 < H <= 80m, compact/boxy)
    // --------------------------------------------------------
    if (totalH <= 80) {
      const podiumH = 4.5;
      const wallKey: keyof TextureMap = totalH > 45 ? 'wallTower' : 'wallApartment';
      const roofKey: keyof TextureMap = totalH > 45 ? 'roofQuartz' : 'roofConcrete';

      pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
      pushPoly(walls, ring, wallKey, baseTop + podiumH, totalH);
      pushPoly(roofs, ring, roofKey, totalH, totalH + 1.2);

      if (isCompact) {
        const crownRing = insetRing(ring, m.cx, m.cy, 0.54);
        pushPoly(walls, crownRing, 'wallCrown', totalH + 1.2, totalH + 4.6);
        pushPoly(roofs, crownRing, roofKey, totalH + 4.6, totalH + 5.6);
      } else if (centroidInside) {
        const mech = buildOrientedBox(
          m.cx,
          m.cy,
          Math.max(4, Math.min(10, m.widthM * 0.36)),
          Math.max(4, Math.min(12, m.lengthM * 0.36)),
          m.theta,
          m.mPerDegLng,
        );
        pushPoly(walls, mech, 'wallCrown', totalH + 1.2, totalH + 4.6);
        pushPoly(roofs, mech, roofKey, totalH + 4.6, totalH + 5.5);
      }
      continue;
    }

    // --------------------------------------------------------
    // 6. SKYSCRAPER (H > 80m) — Podium + Setback + Crown + Beacon Spire
    // --------------------------------------------------------
    const podiumH = Math.min(8.5, netH * 0.14);
    const setbackBase = baseTop + netH * 0.80;

    pushPoly(walls, ring, 'bldgBase', baseTop, baseTop + podiumH);
    pushPoly(walls, ring, 'wallTower', baseTop + podiumH, setbackBase);

    if (isCompact) {
      const upperRing = insetRing(ring, m.cx, m.cy, 0.80);
      const crownRing = insetRing(ring, m.cx, m.cy, 0.50);
      pushPoly(roofs, ring, 'roofQuartz', setbackBase, setbackBase + 1.3);
      pushPoly(walls, upperRing, 'wallTower', setbackBase + 1.3, totalH);
      pushPoly(roofs, upperRing, 'roofQuartz', totalH, totalH + 1.5);
      pushPoly(walls, crownRing, 'wallCrown', totalH + 1.5, totalH + 6.5);
      pushPoly(roofs, crownRing, 'roofQuartz', totalH + 6.5, totalH + 7.8);
    } else {
      pushPoly(walls, ring, 'wallTower', setbackBase, totalH);
      pushPoly(roofs, ring, 'roofQuartz', totalH, totalH + 1.5);
    }

    // Glowing Minecraft beacon spire on skyscrapers!
    if (centroidInside) {
      const spireSize = Math.max(3.0, Math.min(7.5, m.widthM * 0.18));
      const spire = buildOrientedBox(m.cx, m.cy, spireSize, spireSize, m.theta, m.mPerDegLng);
      const beaconBase = isCompact ? totalH + 7.8 : totalH + 1.5;
      pushPoly(walls, spire, 'wallCrown', beaconBase, beaconBase + 4.5);
      pushPoly(roofs, spire, 'roofBeacon', beaconBase + 4.5, beaconBase + 10.5);
    }
  }

  return {
    wallsFC: { type: 'FeatureCollection', features: walls },
    roofsFC: { type: 'FeatureCollection', features: roofs },
  };
}
