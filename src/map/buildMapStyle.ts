import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import type { GameThemePack, TextureMap } from '../types/map';
import type { Locale } from '../i18n/translations';
import {
  create2DMapTextures,
  createBeaconPinSprite,
  createPlayerArrowSprite,
  createPoiSprites,
} from '../textures/pixelCanvas';

const TEXTURE_PREFIX = 'craft_';

export function texId(key: keyof TextureMap): string {
  return `${TEXTURE_PREFIX}${key}`;
}

export const SPRITE_ORIGIN = 'craft_sprite_origin';
export const SPRITE_DEST = 'craft_sprite_dest';
export const SPRITE_PLAYER = 'craft_sprite_player';

/**
 * Registers all procedural pixel textures and navigation sprites into the
 * current MapLibre style. Must be called on every `style.load` because
 * `map.setStyle(...)` clears previously registered images.
 */
function patternPixelRatio(key: keyof TextureMap): number {
  if (
    key === 'bldgBase' ||
    key.startsWith('wall') ||
    key.startsWith('roof')
  ) {
    return 4;
  }
  if (
    key === 'roadHighway' ||
    key === 'roadPrimary' ||
    key === 'roadMinor' ||
    key === 'roadPath' ||
    key === 'rail' ||
    key === 'bridgeDeck'
  ) {
    return 2.5;
  }
  return 3;
}

export function registerThemeTextures(map: MapLibreMap, theme: GameThemePack): void {
  const keys = Object.keys(theme.textures) as Array<keyof TextureMap>;
  for (const key of keys) {
    const id = texId(key);
    const imgData = theme.textures[key];
    if (map.hasImage(id)) {
      map.updateImage(id, imgData);
    } else {
      map.addImage(id, imgData, { pixelRatio: patternPixelRatio(key) });
    }
  }

  // Register authentic 2D Minecraft Map item textures
  const map2dTextures = create2DMapTextures();
  for (const [id, imgData] of Object.entries(map2dTextures)) {
    if (map.hasImage(id)) map.updateImage(id, imgData);
    else map.addImage(id, imgData, { pixelRatio: 3 });
  }

  // Register Minecraft pixel-art POI sprites (steak, cafe, monument, rail, etc.)
  const poiSprites = createPoiSprites();
  for (const [id, imgData] of Object.entries(poiSprites)) {
    if (map.hasImage(id)) map.updateImage(id, imgData);
    else map.addImage(id, imgData, { pixelRatio: 2 });
  }

  // Origin beacon (Emerald block pin)
  const originImg = createBeaconPinSprite('#22c55e', '#86efac', '#15803d');
  if (map.hasImage(SPRITE_ORIGIN)) map.updateImage(SPRITE_ORIGIN, originImg);
  else map.addImage(SPRITE_ORIGIN, originImg, { pixelRatio: 2 });

  // Destination beacon (Redstone / Diamond-red block pin)
  const destImg = createBeaconPinSprite('#ef4444', '#fca5a5', '#991b1b');
  if (map.hasImage(SPRITE_DEST)) map.updateImage(SPRITE_DEST, destImg);
  else map.addImage(SPRITE_DEST, destImg, { pixelRatio: 2 });

  // Player directional pointer (authentic Minecraft in-game white map pointer)
  const playerImg = createPlayerArrowSprite();
  if (map.hasImage(SPRITE_PLAYER)) map.updateImage(SPRITE_PLAYER, playerImg);
  else map.addImage(SPRITE_PLAYER, playerImg, { pixelRatio: 2 });
}

function nameExpr(locale: Locale): any {
  if (locale === 'en') {
    return ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  }
  if (locale === 'ja') {
    return ['coalesce', ['get', 'name:ja'], ['get', 'name']];
  }
  if (locale === 'zh') {
    return ['coalesce', ['get', 'name:zh'], ['get', 'name:zh-Hans'], ['get', 'name']];
  }
  return ['coalesce', ['get', 'name:ko'], ['get', 'name']];
}

/**
 * Generates a complete MapLibre GL StyleSpecification backed by OpenFreeMap
 * vector tiles (OpenMapTiles schema) and multilingual Noto Sans glyphs.
 */
export function buildMapStyle(
  theme: GameThemePack,
  is3D: boolean,
  locale: Locale = 'ko',
): StyleSpecification {
  const p = theme.palette;
  const KO_NAME_EXPR = nameExpr(locale);

  const use2DMapItem = !is3D && theme.id === 'minecraft-overworld';

  const layers: StyleSpecification['layers'] = [
    // --- BASE TERRAIN ---
    {
      id: 'bg-fallback',
      type: 'background',
      paint: {
        'background-color': use2DMapItem ? '#5e9630' : p.bgFallback,
        'background-pattern': use2DMapItem ? 'craft_map2d_grass' : texId('grass'),
      },
    },
    {
      id: 'landcover-farmland',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'farmland'],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_grass' : texId('farmland'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landcover-sand',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'sand'],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_sand' : texId('sand'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_grass' : texId('residential'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landuse-commercial',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail', 'school', 'university', 'college', 'hospital']]],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_urban' : texId('commercial'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landuse-industrial',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['industrial', 'railway', 'quarry']]],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_urban' : texId('industrial'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landcover-grass',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wetland']]],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_grass' : texId('grassWild'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landcover-wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'wood'],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_forest' : texId('forest'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'park-fill',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_park' : texId('park'),
        'fill-opacity': 1,
      },
    },
    {
      id: 'landuse-pitch',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['pitch', 'stadium', 'playground', 'cemetery', 'grass']]],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_park' : texId('park'),
      },
    },
    // --- WATER ---
    {
      id: 'waterway-line',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': use2DMapItem ? '#3f52ff' : p.waterLine,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 14, 4, 17, 10],
      },
    },
    {
      id: 'water-fill',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      filter: ['!=', ['get', 'intermittent'], 1],
      paint: {
        'fill-pattern': use2DMapItem ? 'craft_map2d_water' : texId('water'),
      },
    },
    // --- BOUNDARIES ---
    {
      id: 'boundary-admin',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['<=', ['get', 'admin_level'], 6],
      paint: {
        'line-color': p.boundary,
        'line-opacity': 0.35,
        'line-width': 1.2,
        'line-dasharray': [3, 3],
      },
    },
    // --- AEROWAYS ---
    {
      id: 'aeroway-runway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'aeroway',
      filter: ['==', ['get', 'class'], 'runway'],
      paint: {
        'line-pattern': texId('roadHighway'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 28],
      },
    },
    // --- ROADS: FOOTPATHS & ALLEYS ---
    {
      id: 'road-path-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': p.roadCasing,
        'line-opacity': 0.45,
        'line-width': ['interpolate', ['linear'], ['zoom'], 14, 2, 16, 4.5, 18, 9],
      },
    },
    {
      id: 'road-path-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadPath'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.4, 16, 3.2, 18, 6.8],
      },
    },
    // --- TUNNELS (Underground roads rendered dashed & muted so they remain clearly visible) ---
    {
      id: 'road-tunnel-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'class'], 'rail']],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': '#2b3038',
        'line-opacity': 0.72,
        'line-dasharray': [2.2, 1.4],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 4.0, ['primary', 'secondary', 'tertiary'], 2.2, 1.0],
          14,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 12, ['primary', 'secondary', 'tertiary'], 8, ['minor', 'service', 'track'], 4.5, 2.2],
          17,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 28, ['primary', 'secondary', 'tertiary'], 21, ['minor', 'service', 'track'], 11, 5.5],
        ],
      },
    },
    {
      id: 'road-tunnel-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'class'], 'rail']],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': '#555d6b',
        'line-opacity': 0.58,
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 2.8, ['primary', 'secondary', 'tertiary'], 1.4, 0.6],
          14,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 9.2, ['primary', 'secondary', 'tertiary'], 5.8, ['minor', 'service', 'track'], 3.0, 1.4],
          17,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 22.5, ['primary', 'secondary', 'tertiary'], 16.5, ['minor', 'service', 'track'], 8.0, 3.6],
        ],
      },
    },
    {
      id: 'road-minor-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 1.8, 15, 6, 17, 13, 19, 24],
      },
    },
    {
      id: 'road-minor-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadMinor'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 1.1, 15, 4.4, 17, 10, 19, 20],
      },
    },
    // --- ROADS: ARTERIAL (secondary / tertiary / primary) ---
    {
      id: 'road-primary-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 12, 4.5, 15, 13, 17, 25, 19, 44],
      },
    },
    {
      id: 'road-primary-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadPrimary'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.9, 12, 3.2, 15, 10.2, 17, 20.5, 19, 38],
      },
    },
    {
      id: 'road-primary-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14.5,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]]],
      paint: {
        'line-color': p.primaryLineMark,
        'line-opacity': 0.72,
        'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.8, 17, 1.6],
        'line-dasharray': [2.5, 3],
      },
    },
    // --- ROADS: HIGHWAY (motorway / trunk) ---
    {
      id: 'road-highway-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.6, 10, 4.5, 13, 10, 15, 18, 17, 32, 19, 54],
      },
    },
    {
      id: 'road-highway-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadHighway'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.0, 10, 3.2, 13, 7.6, 15, 14.5, 17, 26.5, 19, 46],
      },
    },
    {
      id: 'road-highway-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      paint: {
        'line-color': p.highwayLineMark,
        'line-opacity': 0.9,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 1.8],
        'line-dasharray': [2.2, 2.2],
      },
    },
    // --- BRIDGES (Class-accurate widths so minor roads & footpaths never render overly thick) ---
    {
      id: 'road-bridge-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['!=', ['get', 'class'], 'rail']],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            4.0,
            ['primary', 'secondary', 'tertiary'],
            2.2,
            1.0,
          ],
          14,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            12,
            ['primary', 'secondary', 'tertiary'],
            8,
            ['minor', 'service', 'track'],
            4.5,
            2.2,
          ],
          17,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            28,
            ['primary', 'secondary', 'tertiary'],
            21,
            ['minor', 'service', 'track'],
            11,
            5.5,
          ],
        ],
      },
    },
    {
      id: 'road-bridge-deck',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['!=', ['get', 'class'], 'rail']],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-pattern': texId('roadPrimary'),
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            2.8,
            ['primary', 'secondary', 'tertiary'],
            1.4,
            0.6,
          ],
          14,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            9.2,
            ['primary', 'secondary', 'tertiary'],
            5.8,
            ['minor', 'service', 'track'],
            3.0,
            1.4,
          ],
          17,
          [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk'],
            22.5,
            ['primary', 'secondary', 'tertiary'],
            16.5,
            ['minor', 'service', 'track'],
            8.0,
            3.6,
          ],
        ],
      },
    },
    // --- RAILWAYS (Minecart Rails!) ---
    {
      id: 'rail-track',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 11,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['==', ['get', 'class'], 'rail'],
      ],
      paint: {
        'line-pattern': texId('rail'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 3, 15, 7, 18, 13],
      },
    },
  ];

  // --- BUILDINGS (Clean color-coded LOD footprints at far zoom; crisp modular 3D/2D voxels at close zoom) ---
  const bldgLowColor: any = theme.isDark
    ? [
        'case',
        ['>', ['coalesce', ['get', 'render_height'], 10], 80],
        '#6e8fa8',
        ['>', ['coalesce', ['get', 'render_height'], 10], 22],
        '#4c5563',
        ['>', ['coalesce', ['get', 'render_height'], 10], 13],
        '#443934',
        '#3a312c',
      ]
    : [
        'case',
        ['>', ['coalesce', ['get', 'render_height'], 10], 80],
        '#cbd9e6',
        ['>', ['coalesce', ['get', 'render_height'], 10], 22],
        '#b8bec4',
        ['>', ['coalesce', ['get', 'render_height'], 10], 13],
        '#c7a690',
        '#b58d72',
      ];

  if (is3D) {
    // Low-zoom (z12.0 - 14.6): crisp solid-color footprints (no giant stretched textures!)
    layers.push({
      id: 'building-2d-low',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 12.0,
      maxzoom: 14.8,
      paint: {
        'fill-color': bldgLowColor,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12.0, 0.72, 14.0, 0.85, 14.7, 0.25],
      },
    });
    // High-zoom (z >= 13.8): subtle contact shadow keeps building tiles loaded for querySourceFeatures
    layers.push({
      id: 'building-2d-shadow',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13.8,
      paint: {
        'fill-color': '#141210',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.8, 0.08, 15.0, 0.2],
      },
    });
  } else {
    layers.push(
      {
        id: 'building-2d-outline',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 12.5,
        paint: {
          'line-color': p.roadCasing,
          'line-width': 0.8,
          'line-opacity': 0.32,
        },
      },
      {
        id: 'building-2d-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 12.5,
        maxzoom: 14.4,
        paint: {
          'fill-color': bldgLowColor,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0.75, 14.0, 0.88, 14.3, 0.35],
        },
      },
    );
  }

  // --- KOREAN-FIRST LABELS ---
  layers.push(
    {
      id: 'water-name-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      layout: {
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 15],
        'text-letter-spacing': 0.08,
      },
      paint: {
        'text-color': '#dff4ff',
        'text-halo-color': '#0b2247',
        'text-halo-width': 2.2,
      },
    },
    {
      id: 'road-name-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
      minzoom: 13.5,
      layout: {
        'symbol-placement': 'line',
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13.5, 10.5, 17, 13.5],
        'symbol-spacing': 260,
      },
      paint: {
        'text-color': p.labelSubText,
        'text-halo-color': p.labelHalo,
        'text-halo-width': 2,
      },
    },
    {
      id: 'poi-featured-icons',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      minzoom: 14.5,
      filter: [
        'all',
        ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
        [
          'any',
          [
            'in',
            ['get', 'class'],
            [
              'literal',
              [
                'restaurant',
                'fast_food',
                'butcher',
                'sushi',
                'food_court',
                'bbq',
                'cafe',
                'ice_cream',
                'bakery',
                'bar',
                'beer',
                'monument',
                'castle',
                'attraction',
                'museum',
                'art_gallery',
                'town_hall',
                'place_of_worship',
                'railway',
                'railway_metro',
                'railway_light',
                'hospital',
                'doctors',
                'pharmacy',
                'lodging',
                'park',
                'garden',
              ],
            ],
          ],
          [
            'in',
            ['get', 'subclass'],
            [
              'literal',
              [
                'restaurant',
                'fast_food',
                'butcher',
                'sushi',
                'food_court',
                'bbq',
                'cafe',
                'ice_cream',
                'bakery',
                'bar',
                'beer',
                'pub',
                'monument',
                'memorial',
                'castle',
                'attraction',
                'museum',
                'art_gallery',
                'town_hall',
                'place_of_worship',
                'station',
                'subway_entrance',
                'halt',
                'hospital',
                'clinic',
                'doctors',
                'pharmacy',
                'hotel',
                'hostel',
                'guest_house',
                'park',
                'garden',
              ],
            ],
          ],
        ],
      ],
      layout: {
        'icon-image': [
          'match',
          ['coalesce', ['get', 'subclass'], ['get', 'class']],
          ['restaurant', 'fast_food', 'butcher', 'sushi', 'food_court', 'bbq'],
          'craft_poi_steak',
          ['cafe', 'ice_cream'],
          'craft_poi_cafe',
          ['bakery'],
          'craft_poi_bakery',
          ['bar', 'beer', 'pub'],
          'craft_poi_drink',
          ['monument', 'memorial', 'castle', 'attraction', 'museum', 'art_gallery', 'town_hall', 'place_of_worship'],
          'craft_poi_monument',
          ['railway', 'railway_metro', 'railway_light', 'station', 'subway_entrance', 'halt'],
          'craft_poi_rail',
          ['hospital', 'clinic', 'doctors', 'pharmacy'],
          'craft_poi_hospital',
          ['lodging', 'hotel', 'hostel', 'guest_house'],
          'craft_poi_lodging',
          ['park', 'garden'],
          'craft_poi_park',
          [
            'match',
            ['get', 'class'],
            ['restaurant', 'fast_food', 'butcher', 'sushi', 'food_court', 'bbq'],
            'craft_poi_steak',
            ['cafe', 'ice_cream'],
            'craft_poi_cafe',
            ['bakery'],
            'craft_poi_bakery',
            ['bar', 'beer'],
            'craft_poi_drink',
            ['monument', 'castle', 'attraction', 'museum', 'art_gallery', 'town_hall', 'place_of_worship'],
            'craft_poi_monument',
            ['railway', 'railway_metro', 'railway_light'],
            'craft_poi_rail',
            ['hospital', 'doctors', 'pharmacy'],
            'craft_poi_hospital',
            ['lodging'],
            'craft_poi_lodging',
            ['park', 'garden'],
            'craft_poi_park',
            'craft_poi_monument',
          ],
        ],
        'icon-anchor': 'bottom',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14.5, 0.85, 16.5, 1.15, 18, 1.4],
        'icon-padding': 4,
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Bold'],
        'text-anchor': 'top',
        'text-offset': [0, 0.22],
        'text-size': ['interpolate', ['linear'], ['zoom'], 14.5, 10.5, 17, 12.5],
        'text-max-width': 9,
        'text-padding': 4,
      },
      paint: {
        'text-color': p.poiText,
        'text-halo-color': p.poiHalo,
        'text-halo-width': 2.2,
      },
    },
    {
      id: 'poi-general-icons',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      minzoom: 15.5,
      filter: [
        'all',
        ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
        ['<=', ['coalesce', ['get', 'rank'], 10], 15],
        [
          'in',
          ['get', 'class'],
          ['literal', ['shop', 'grocery', 'clothing_store', 'gift', 'school', 'college', 'library', 'bank']],
        ],
      ],
      layout: {
        'icon-image': [
          'match',
          ['get', 'class'],
          ['shop', 'grocery', 'clothing_store', 'gift'],
          'craft_poi_shop',
          ['school', 'college', 'library'],
          'craft_poi_school',
          ['bank'],
          'craft_poi_bank',
          'craft_poi_shop',
        ],
        'icon-anchor': 'bottom',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 15.5, 0.82, 17.5, 1.15],
        'icon-padding': 5,
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Regular'],
        'text-anchor': 'top',
        'text-offset': [0, 0.2],
        'text-size': ['interpolate', ['linear'], ['zoom'], 15.5, 10, 17.5, 11.5],
        'text-max-width': 8,
        'text-padding': 6,
      },
      paint: {
        'text-color': p.labelSubText,
        'text-halo-color': p.poiHalo,
        'text-halo-width': 2,
      },
    },
    {
      id: 'place-neighbourhood-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      minzoom: 11.5,
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
      layout: {
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 11.5, 15, 14.5],
      },
      paint: {
        'text-color': p.labelText,
        'text-halo-color': p.labelHalo,
        'text-halo-width': 2.2,
      },
    },
    {
      id: 'place-city-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': KO_NAME_EXPR,
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 10, 18, 14, 22],
      },
      paint: {
        'text-color': p.labelText,
        'text-halo-color': p.labelHalo,
        'text-halo-width': 2.6,
      },
    },
  );

  return {
    version: 8,
    name: `CraftNavi - ${theme.name}`,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light: {
      anchor: 'viewport',
      color: p.lightColor,
      intensity: p.lightIntensity,
      position: p.lightPosition,
    },
    sources: {
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
      },
    },
    layers,
  };
}
