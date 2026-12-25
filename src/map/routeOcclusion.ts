import type { Coordinates } from '../types/map';
import type { BuildingGroup, ExtrusionFeature } from './koreanLandmarkBuildings';

const M_PER_DEG_LAT = 111320;
const ROUTE_SAMPLE_STEP_M = 16;

export interface OcclusionViewport {
  center: Coordinates;
  west: number;
  east: number;
  south: number;
  north: number;
  bearingDeg: number;
  pitchDeg: number;
}

export interface OcclusionSplitResult {
  opaqueWalls: ExtrusionFeature[];
  opaqueRoofs: ExtrusionFeature[];
  ghostWalls: ExtrusionFeature[];
  ghostRoofs: ExtrusionFeature[];
  occludedCount: number;
  signature: string;
}

interface LocalSample {
  x: number;
  y: number;
  isPlayer: boolean;
}

function emptyFC(): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  return { type: 'FeatureCollection', features: [] };
}

export function toExtrusionFC(
  features: ExtrusionFeature[],
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  return features.length > 0
    ? { type: 'FeatureCollection', features }
    : (emptyFC() as GeoJSON.FeatureCollection<GeoJSON.Polygon>);
}

/**
 * Splits 3D building groups into opaque (100% solid) vs. ghost (translucent)
 * based solely on whether each building actually blocks the camera's view of
 * the active navigation route or live player marker.
 *
 * When no route is active (or in 2D mode), every building stays 100% opaque.
 */
export function splitBuildingsByRouteOcclusion(
  groups: BuildingGroup[],
  routeCoords: [number, number][] | null,
  playerPos: Coordinates | null,
  is3D: boolean,
  viewport: OcclusionViewport,
): OcclusionSplitResult {
  const opaqueWalls: ExtrusionFeature[] = [];
  const opaqueRoofs: ExtrusionFeature[] = [];
  const ghostWalls: ExtrusionFeature[] = [];
  const ghostRoofs: ExtrusionFeature[] = [];

  const hasRoute = Boolean(routeCoords && routeCoords.length >= 2);
  if (!is3D || !hasRoute || groups.length === 0) {
    for (const g of groups) {
      for (const w of g.walls) opaqueWalls.push(w);
      for (const r of g.roofs) opaqueRoofs.push(r);
    }
    return {
      opaqueWalls,
      opaqueRoofs,
      ghostWalls,
      ghostRoofs,
      occludedCount: 0,
      signature: 'none',
    };
  }

  const refLng = viewport.center.lng;
  const refLat = viewport.center.lat;
  const cosLat = Math.cos((refLat * Math.PI) / 180);
  const mPerDegLng = M_PER_DEG_LAT * cosLat;

  const toLocalX = (lng: number) => (lng - refLng) * mPerDegLng;
  const toLocalY = (lat: number) => (lat - refLat) * M_PER_DEG_LAT;

  // Pad viewport so tall buildings/route segments right outside screen edge are handled cleanly
  const padLng = Math.max((viewport.east - viewport.west) * 0.25, 260 / Math.max(mPerDegLng, 1));
  const padLat = Math.max((viewport.north - viewport.south) * 0.25, 260 / M_PER_DEG_LAT);
  const vMinLng = viewport.west - padLng;
  const vMaxLng = viewport.east + padLng;
  const vMinLat = viewport.south - padLat;
  const vMaxLat = viewport.north + padLat;

  // Gather densely sampled route points inside the padded viewport
  const samples: LocalSample[] = [];
  let sMinX = Infinity;
  let sMaxX = -Infinity;
  let sMinY = Infinity;
  let sMaxY = -Infinity;

  const pushSample = (lng: number, lat: number, isPlayer: boolean) => {
    if (lng < vMinLng || lng > vMaxLng || lat < vMinLat || lat > vMaxLat) return;
    const x = toLocalX(lng);
    const y = toLocalY(lat);
    samples.push({ x, y, isPlayer });
    if (x < sMinX) sMinX = x;
    if (x > sMaxX) sMaxX = x;
    if (y < sMinY) sMinY = y;
    if (y > sMaxY) sMaxY = y;
  };

  if (playerPos) {
    pushSample(playerPos.lng, playerPos.lat, true);
  }

  const coords = routeCoords!;
  for (let i = 0; i < coords.length - 1; i++) {
    const [lng0, lat0] = coords[i];
    const [lng1, lat1] = coords[i + 1];

    // Quick segment bbox reject against padded viewport
    if (
      (lng0 < vMinLng && lng1 < vMinLng) ||
      (lng0 > vMaxLng && lng1 > vMaxLng) ||
      (lat0 < vMinLat && lat1 < vMinLat) ||
      (lat0 > vMaxLat && lat1 > vMaxLat)
    ) {
      continue;
    }

    const dxM = (lng1 - lng0) * mPerDegLng;
    const dyM = (lat1 - lat0) * M_PER_DEG_LAT;
    const segLen = Math.hypot(dxM, dyM);
    const steps = Math.max(1, Math.min(48, Math.ceil(segLen / ROUTE_SAMPLE_STEP_M)));

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pushSample(lng0 + (lng1 - lng0) * t, lat0 + (lat1 - lat0) * t, false);
    }
    if (i === coords.length - 2) {
      pushSample(lng1, lat1, false);
    }
  }

  if (samples.length === 0) {
    for (const g of groups) {
      for (const w of g.walls) opaqueWalls.push(w);
      for (const r of g.roofs) opaqueRoofs.push(r);
    }
    return {
      opaqueWalls,
      opaqueRoofs,
      ghostWalls,
      ghostRoofs,
      occludedCount: 0,
      signature: 'none',
    };
  }

  // Camera ground-plane look basis: camera looks along +fwd (from -fwd side toward +fwd)
  const bRad = (viewport.bearingDeg * Math.PI) / 180;
  const fwdX = Math.sin(bRad);
  const fwdY = Math.cos(bRad);
  const rightX = Math.cos(bRad);
  const rightY = -Math.sin(bRad);

  const absFwdX = Math.abs(fwdX);
  const absFwdY = Math.abs(fwdY);
  const absRightX = Math.abs(rightX);
  const absRightY = Math.abs(rightY);

  const clampedPitch = Math.max(0, Math.min(viewport.pitchDeg, 72));
  const tanPitch = clampedPitch > 8 ? Math.tan((clampedPitch * Math.PI) / 180) : 0;
  const maxTailGlobal = tanPitch > 0 ? 220 : 12;

  const occludedIds: string[] = [];

  for (const g of groups) {
    const bx = toLocalX(g.cx);
    const by = toLocalY(g.cy);

    const occLen = tanPitch > 0 ? Math.min(g.heightM * tanPitch, maxTailGlobal) : 0;
    const reachX = g.halfEastM + occLen + 20;
    const reachY = g.halfNorthM + occLen + 20;

    // Fast bbox rejection against all visible route samples
    if (
      bx + reachX < sMinX ||
      bx - reachX > sMaxX ||
      by + reachY < sMinY ||
      by - reachY > sMaxY
    ) {
      for (const w of g.walls) opaqueWalls.push(w);
      for (const r of g.roofs) opaqueRoofs.push(r);
      continue;
    }

    const rFwd = absFwdX * g.halfEastM + absFwdY * g.halfNorthM;
    const rRight = absRightX * g.halfEastM + absRightY * g.halfNorthM;
    const maxDist = rFwd + occLen + rRight + 22;
    const maxDistSq = maxDist * maxDist;

    let occluded = false;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const dx = s.x - bx;
      const dy = s.y - by;
      if (dx * dx + dy * dy > maxDistSq) continue;

      const u = dx * fwdX + dy * fwdY; // > 0 means sample sits behind building from camera
      const v = Math.abs(dx * rightX + dy * rightY);

      // 1. Direct footprint overlap (route grazes/passes right through building base)
      if (Math.abs(u) <= rFwd + 2.5 && v <= rRight + 2.5) {
        occluded = true;
        break;
      }

      // 2. Camera line-of-sight occlusion (building stands between camera and route/player)
      if (tanPitch > 0) {
        const latMargin = s.isPlayer ? 15 : 8.5;
        const backMargin = s.isPlayer ? 10 : 4;
        if (u >= -rFwd * 0.15 && u <= rFwd + occLen + backMargin && v <= rRight + latMargin) {
          occluded = true;
          break;
        }
      }
    }

    if (occluded) {
      occludedIds.push(g.id);
      for (const w of g.walls) ghostWalls.push(w);
      for (const r of g.roofs) ghostRoofs.push(r);
    } else {
      for (const w of g.walls) opaqueWalls.push(w);
      for (const r of g.roofs) opaqueRoofs.push(r);
    }
  }

  return {
    opaqueWalls,
    opaqueRoofs,
    ghostWalls,
    ghostRoofs,
    occludedCount: occludedIds.length,
    signature: occludedIds.length > 0 ? occludedIds.join(',') : 'none',
  };
}
