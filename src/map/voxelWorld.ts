import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Unified global Minecraft voxel block size in meters.
 * Both buildings and roads/lanes snap to this exact 90° N-S / E-W grid so
 * ZERO diagonal (30°/60°) lines or walls exist at street level.
 */
export const VOXEL_BLOCK_M = 3.0;

const M_PER_DEG_LAT = 111320;

export interface VoxelRoadCollections {
  roadBlocksFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string }>;
  laneBlocksFC: GeoJSON.FeatureCollection<GeoJSON.Polygon, { color: string }>;
}

const ROAD_PRIORITY: Record<string, { radius: number; tex: string; laneColor: string | null; priority: number }> = {
  motorway: { radius: 2, tex: 'craft_roadHighway', laneColor: '#f5c542', priority: 5 },
  trunk: { radius: 2, tex: 'craft_roadHighway', laneColor: '#f5c542', priority: 5 },
  primary: { radius: 1, tex: 'craft_roadPrimary', laneColor: '#f4f6f8', priority: 4 },
  secondary: { radius: 1, tex: 'craft_roadPrimary', laneColor: '#f4f6f8', priority: 3 },
  tertiary: { radius: 1, tex: 'craft_roadPrimary', laneColor: '#e2e8f0', priority: 3 },
  minor: { radius: 1, tex: 'craft_roadMinor', laneColor: null, priority: 2 },
  service: { radius: 0, tex: 'craft_roadMinor', laneColor: null, priority: 1 },
  path: { radius: 0, tex: 'craft_roadPath', laneColor: null, priority: 1 },
  footway: { radius: 0, tex: 'craft_roadPath', laneColor: null, priority: 1 },
  pedestrian: { radius: 0, tex: 'craft_roadPath', laneColor: null, priority: 1 },
  cycleway: { radius: 0, tex: 'craft_roadPath', laneColor: null, priority: 1 },
  track: { radius: 0, tex: 'craft_roadPath', laneColor: null, priority: 1 },
};

/**
 * Rasterizes all visible OpenMapTiles `transportation` road lines onto a strict
 * 90° orthogonal Minecraft voxel grid, generating block-by-block roads AND
 * block-by-block dashed lane markings, row-merged for 60fps WebGL rendering.
 */
export function buildVoxelRoadGeoJSON(map: MapLibreMap): VoxelRoadCollections {
  const emptyRoads: GeoJSON.FeatureCollection<GeoJSON.Polygon, { tex: string }> = {
    type: 'FeatureCollection',
    features: [],
  };
  const emptyLanes: GeoJSON.FeatureCollection<GeoJSON.Polygon, { color: string }> = {
    type: 'FeatureCollection',
    features: [],
  };

  if (map.getZoom() < 14.4) {
    return { roadBlocksFC: emptyRoads, laneBlocksFC: emptyLanes };
  }

  let rawFeatures: any[] = [];
  try {
    rawFeatures = map.querySourceFeatures('openmaptiles', {
      sourceLayer: 'transportation',
    });
  } catch {
    return { roadBlocksFC: emptyRoads, laneBlocksFC: emptyLanes };
  }

  if (rawFeatures.length === 0) {
    return { roadBlocksFC: emptyRoads, laneBlocksFC: emptyLanes };
  }

  const bounds = map.getBounds();
  const center = map.getCenter();
  const mPerDegLng = Math.max(10000, M_PER_DEG_LAT * Math.cos((center.lat * Math.PI) / 180));
  const dLng = VOXEL_BLOCK_M / mPerDegLng;
  const dLat = VOXEL_BLOCK_M / M_PER_DEG_LAT;

  // Pad viewport slightly so blocks don't pop at screen edges
  const padLng = (bounds.getEast() - bounds.getWest()) * 0.18;
  const padLat = (bounds.getNorth() - bounds.getSouth()) * 0.18;
  const minGx = Math.floor((bounds.getWest() - padLng) / dLng);
  const maxGx = Math.ceil((bounds.getEast() + padLng) / dLng);
  const minGy = Math.floor((bounds.getSouth() - padLat) / dLat);
  const maxGy = Math.ceil((bounds.getNorth() + padLat) / dLat);

  // Key: gy -> Map<gx, { tex, priority }>
  const roadRows = new Map<number, Map<number, { tex: string; priority: number }>>();
  // Key: gy -> Map<gx, color>
  const laneRows = new Map<number, Map<number, string>>();

  const stampRoad = (gx: number, gy: number, tex: string, priority: number) => {
    if (gx < minGx || gx > maxGx || gy < minGy || gy > maxGy) return;
    let row = roadRows.get(gy);
    if (!row) {
      row = new Map();
      roadRows.set(gy, row);
    }
    const existing = row.get(gx);
    if (!existing || priority > existing.priority) {
      row.set(gx, { tex, priority });
    }
  };

  const stampLane = (gx: number, gy: number, color: string) => {
    if (gx < minGx || gx > maxGx || gy < minGy || gy > maxGy) return;
    let row = laneRows.get(gy);
    if (!row) {
      row = new Map();
      laneRows.set(gy, row);
    }
    row.set(gx, color);
  };

  const rasterizeLine = (
    coords: [number, number][],
    spec: { radius: number; tex: string; laneColor: string | null; priority: number },
  ) => {
    let stepCount = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      const [lng0, lat0] = coords[i];
      const [lng1, lat1] = coords[i + 1];
      let x0 = Math.floor(lng0 / dLng);
      let y0 = Math.floor(lat0 / dLat);
      const x1 = Math.floor(lng1 / dLng);
      const y1 = Math.floor(lat1 / dLat);

      // Quick segment bbox reject
      if (
        (x0 < minGx && x1 < minGx) ||
        (x0 > maxGx && x1 > maxGx) ||
        (y0 < minGy && y1 < minGy) ||
        (y0 > maxGy && y1 > maxGy)
      ) {
        continue;
      }

      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      const maxSteps = Math.min(400, dx + dy + 2);

      for (let s = 0; s < maxSteps; s++) {
        // Stamp orthogonal square brush of radius r
        const r = spec.radius;
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            stampRoad(x0 + ox, y0 + oy, spec.tex, spec.priority);
          }
        }
        // Dashed block-by-block center lane markings (every 2 blocks ON, 2 blocks OFF)
        if (spec.laneColor && (stepCount % 4 === 0 || stepCount % 4 === 1)) {
          stampLane(x0, y0, spec.laneColor);
        }
        stepCount++;

        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          y0 += sy;
        }
      }
    }
  };

  // Cap processed features to guarantee 60fps
  const limit = Math.min(rawFeatures.length, 900);
  for (let i = 0; i < limit; i++) {
    const f = rawFeatures[i];
    const props = f.properties ?? {};
    if (props.brunnel === 'tunnel') continue;
    const cls = String(props.class ?? '');
    const spec = ROAD_PRIORITY[cls];
    if (!spec) continue;

    const geom = f.geometry;
    if (!geom) continue;
    if (geom.type === 'LineString') {
      rasterizeLine(geom.coordinates as [number, number][], spec);
    } else if (geom.type === 'MultiLineString') {
      const lines = geom.coordinates as [number, number][][];
      for (let k = 0; k < lines.length; k++) {
        rasterizeLine(lines[k], spec);
      }
    }
  }

  // Row-merge contiguous road cells with identical texture into minimal 90° rectangles
  const roadFeatures: GeoJSON.Feature<GeoJSON.Polygon, { tex: string }>[] = [];
  for (const [gy, row] of roadRows) {
    const xs = Array.from(row.keys()).sort((a, b) => a - b);
    const y0 = gy * dLat;
    const y1 = (gy + 1) * dLat;
    let idx = 0;
    while (idx < xs.length) {
      const startX = xs[idx];
      const tex = row.get(startX)!.tex;
      let endX = startX;
      while (idx + 1 < xs.length && xs[idx + 1] === endX + 1 && row.get(xs[idx + 1])!.tex === tex) {
        endX = xs[idx + 1];
        idx++;
      }
      const x0 = startX * dLng;
      const x1 = (endX + 1) * dLng;
      roadFeatures.push({
        type: 'Feature',
        properties: { tex },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
              [x0, y0],
            ],
          ],
        },
      });
      idx++;
    }
  }

  // Emit crisp single-block center lane markings (inset slightly inside each block)
  const laneFeatures: GeoJSON.Feature<GeoJSON.Polygon, { color: string }>[] = [];
  const insetLng = dLng * 0.28;
  const insetLat = dLat * 0.28;
  for (const [gy, row] of laneRows) {
    const y0 = gy * dLat + insetLat;
    const y1 = (gy + 1) * dLat - insetLat;
    for (const [gx, color] of row) {
      const x0 = gx * dLng + insetLng;
      const x1 = (gx + 1) * dLng - insetLng;
      laneFeatures.push({
        type: 'Feature',
        properties: { color },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
              [x0, y0],
            ],
          ],
        },
      });
    }
  }

  return {
    roadBlocksFC: { type: 'FeatureCollection', features: roadFeatures },
    laneBlocksFC: { type: 'FeatureCollection', features: laneFeatures },
  };
}
