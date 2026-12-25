import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import type { GameThemePack, MapDataSource, TextureMap } from '../types/map';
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
const registeredSizes = new WeakMap<MapLibreMap, Map<string, number>>();

function setPatternImage(
  map: MapLibreMap,
  id: string,
  imgData: ImageData,
  pixelRatio: number,
): void {
  let sizes = registeredSizes.get(map);
  if (!sizes) {
    sizes = new Map<string, number>();
    registeredSizes.set(map, sizes);
  }
  const prevSize = sizes.get(id);
  const nextSize = imgData.width * 10000 + imgData.height;

  if (map.hasImage(id)) {
    if (prevSize === nextSize) {
      map.updateImage(id, imgData);
      return;
    }
    map.removeImage(id);
  }
  map.addImage(id, imgData, { pixelRatio });
  sizes.set(id, nextSize);
}

/**
 * Registers all procedural pixel textures and navigation sprites into the
 * current MapLibre style. Must be called on every `style.load` because
 * `map.setStyle(...)` clears previously registered images.
 *
 * Because MapLibre GL doubles pattern world-scale at every integer zoom,
 * halving pixelRatio (32 → 16 → 8 → 4 → 2) EXACTLY at integer zoom boundaries
 * (14, 15, 16, 17, 18) keeps every window and block locked to constant real-world
 * meters with ZERO window-count jumping across zooms!
 */

export function texLodExpr(key: keyof TextureMap): any {
  return texId(key);
}

function registerZoomTiers(map: MapLibreMap, id: string, imgData: ImageData): void {
  // Single fixed pixelRatio=4 image: zero zoom-boundary size jumps & 75% less GPU atlas memory
  setPatternImage(map, id, imgData, 4);
}

export function registerThemeTextures(map: MapLibreMap, theme: GameThemePack): void {
  const keys = Object.keys(theme.textures) as Array<keyof TextureMap>;
  for (const key of keys) {
    const id = texId(key);
    const imgData = theme.textures[key];
    // Road, rail, and bridge patterns use a single safe pixelRatio: 4 image
    if (
      key === 'roadHighway' ||
      key === 'roadPrimary' ||
      key === 'roadMinor' ||
      key === 'roadPath' ||
      key === 'rail' ||
      key === 'bridgeDeck'
    ) {
      setPatternImage(map, id, imgData, 4);
    } else {
      registerZoomTiers(map, id, imgData);
    }
  }

  // Register authentic 2D Minecraft Map item textures at safe zoom tiers
  const map2dTextures = create2DMapTextures();
  for (const [id, imgData] of Object.entries(map2dTextures)) {
    registerZoomTiers(map, id, imgData);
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
  mapSource: MapDataSource = 'openfreemap',
): StyleSpecification {
  const p = theme.palette;

  if (mapSource === 'osm-raster' || mapSource === 'esri-satellite') {
    const isSat = mapSource === 'esri-satellite';
    return {
      version: 8,
      name: isSat ? 'CraftNavi - Satellite' : 'CraftNavi - OSM Standard',
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        'alt-raster': {
          type: 'raster',
          tiles: isSat
            ? ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}']
            : ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: isSat ? 'Tiles © Esri' : '© OpenStreetMap contributors',
        },
      },
      layers: [
        {
          id: 'alt-raster-base',
          type: 'raster',
          source: 'alt-raster',
          minzoom: 0,
          maxzoom: 22,
          paint:
            theme.id === 'minecraft-night'
              ? { 'raster-brightness-max': 0.52, 'raster-saturation': -0.2 }
              : {},
        },
      ],
    };
  }

  const KO_NAME_EXPR = nameExpr(locale);

  // Use authentic Minecraft Filled Map item ground textures across both 3D and 2D Overworld
  const use2DMapItem = theme.id === 'minecraft-overworld';

  const terrainPatternOpacity: any = [
    'interpolate',
    ['linear'],
    ['zoom'],
    12.5,
    0,
    14.8,
    1,
  ];
  const waterPatternOpacity: any = [
    'interpolate',
    ['linear'],
    ['zoom'],
    11.5,
    0,
    14.5,
    1,
  ];

  const grassBase = use2DMapItem
    ? '#7fb238'
    : theme.id === 'minecraft-night'
      ? '#1d361d'
      : '#6ca83b';
  const forestBase = use2DMapItem
    ? '#007c00'
    : theme.id === 'minecraft-night'
      ? '#132614'
      : '#2f6c23';
  const parkBase = use2DMapItem
    ? '#69b334'
    : theme.id === 'minecraft-night'
      ? '#1a3b1f'
      : '#59a93c';
  const sandBase = use2DMapItem
    ? '#e8d994'
    : theme.id === 'minecraft-night'
      ? '#4a4536'
      : '#dfd29f';
  const urbanBase = use2DMapItem
    ? '#a7a7a7'
    : theme.id === 'minecraft-night'
      ? '#262b33'
      : '#9ea3a8';
  const waterBase = use2DMapItem
    ? '#4040ff'
    : theme.id === 'minecraft-night'
      ? '#142959'
      : '#2f6de0';

  const lodPat = (id: string): any => id;

  const layers: StyleSpecification['layers'] = [
    // --- BASE TERRAIN (Solid clean biome colors underneath + zoom-faded pixel patterns) ---
    {
      id: 'bg-fallback',
      type: 'background',
      paint: {
        'background-color': grassBase,
      },
    },
    {
      id: 'bg-pattern',
      type: 'background',
      minzoom: 12.5,
      paint: {
        'background-pattern': lodPat(use2DMapItem ? 'craft_map2d_grass' : texId('grass')),
        'background-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landcover-farmland-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'farmland'],
      paint: { 'fill-color': use2DMapItem ? '#7fb238' : '#73603e' },
    },
    {
      id: 'landcover-farmland',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: 12.5,
      filter: ['==', ['get', 'class'], 'farmland'],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_grass' : texId('farmland')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landcover-sand-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'sand'],
      paint: { 'fill-color': sandBase },
    },
    {
      id: 'landcover-sand',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: 12.5,
      filter: ['==', ['get', 'class'], 'sand'],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_sand' : texId('sand')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landuse-residential-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
      paint: { 'fill-color': use2DMapItem ? '#7fb238' : theme.isDark ? '#203021' : '#749e52' },
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_grass' : texId('residential')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landuse-commercial-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail', 'school', 'university', 'college', 'hospital']]],
      paint: { 'fill-color': urbanBase },
    },
    {
      id: 'landuse-commercial',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail', 'school', 'university', 'college', 'hospital']]],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_urban' : texId('commercial')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landuse-industrial-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['industrial', 'railway', 'quarry']]],
      paint: { 'fill-color': theme.isDark ? '#22242b' : '#858a91' },
    },
    {
      id: 'landuse-industrial',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['industrial', 'railway', 'quarry']]],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_urban' : texId('industrial')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landcover-grass-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wetland']]],
      paint: { 'fill-color': grassBase },
    },
    {
      id: 'landcover-grass',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wetland']]],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_grass' : texId('grassWild')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landcover-wood-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'wood'],
      paint: { 'fill-color': forestBase },
    },
    {
      id: 'landcover-wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: 12.5,
      filter: ['==', ['get', 'class'], 'wood'],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_forest' : texId('forest')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'park-fill-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: { 'fill-color': parkBase },
    },
    {
      id: 'park-fill',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      minzoom: 12.5,
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_park' : texId('park')),
        'fill-opacity': terrainPatternOpacity,
      },
    },
    {
      id: 'landuse-pitch-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['pitch', 'stadium', 'playground', 'cemetery', 'grass']]],
      paint: { 'fill-color': parkBase },
    },
    {
      id: 'landuse-pitch',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['pitch', 'stadium', 'playground', 'cemetery', 'grass']]],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_park' : texId('park')),
        'fill-opacity': terrainPatternOpacity,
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
        'line-color': use2DMapItem ? '#4040ff' : p.waterLine,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 14, 4, 17, 10],
      },
    },
    {
      id: 'water-fill-base',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      filter: ['!=', ['get', 'intermittent'], 1],
      paint: {
        'fill-color': waterBase,
      },
    },
    {
      id: 'water-fill',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      minzoom: 11.5,
      filter: ['!=', ['get', 'intermittent'], 1],
      paint: {
        'fill-pattern': lodPat(use2DMapItem ? 'craft_map2d_water' : texId('water')),
        'fill-opacity': waterPatternOpacity,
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
  ];

  const roadPatternOpacity: any = [
    'interpolate',
    ['linear'],
    ['zoom'],
    15.8,
    0,
    16.8,
    0.85,
  ];
  const roadHighwayColor = use2DMapItem
    ? '#6f6f6f'
    : theme.isDark
      ? '#30343d'
      : '#4a4f57';
  const roadPrimaryColor = use2DMapItem
    ? '#b8b8b8'
    : theme.isDark
      ? '#454b56'
      : '#666d78';
  const roadMinorColor = use2DMapItem
    ? '#c4c4c4'
    : theme.isDark
      ? '#505661'
      : '#7a808a';
  const roadPathColor = use2DMapItem
    ? '#c4a15a'
    : theme.isDark
      ? '#695430'
      : '#b8944f';

  // Shared exact width expressions so bridges and regular roads ALWAYS match 1:1
  const pathCasingW: any = ['interpolate', ['linear'], ['zoom'], 13.8, 2.2, 16, 5.5, 18, 10.5];
  const pathFillW: any = ['interpolate', ['linear'], ['zoom'], 13.8, 1.5, 16, 4.2, 18, 8.2];
  const minorCasingW: any = ['interpolate', ['linear'], ['zoom'], 12.5, 1.8, 15, 6, 17, 13, 19, 24];
  const minorFillW: any = ['interpolate', ['linear'], ['zoom'], 12.5, 1.1, 15, 4.4, 17, 10, 19, 20];
  const primaryCasingW: any = ['interpolate', ['linear'], ['zoom'], 9, 1.5, 12, 4.5, 15, 13, 17, 25, 19, 44];
  const primaryFillW: any = ['interpolate', ['linear'], ['zoom'], 9, 0.9, 12, 3.2, 15, 10.2, 17, 20.5, 19, 38];
  const highwayCasingW: any = ['interpolate', ['linear'], ['zoom'], 6, 1.6, 10, 4.5, 13, 10, 15, 18, 17, 32, 19, 54];
  const highwayFillW: any = ['interpolate', ['linear'], ['zoom'], 6, 1.0, 10, 3.2, 13, 7.6, 15, 14.5, 17, 26.5, 19, 46];
  const primaryDashW: any = ['interpolate', ['linear'], ['zoom'], 14.5, 0.8, 17, 1.6];
  const highwayDashW: any = ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 2];

  // --- AEROWAYS ---
  layers.push(
    {
      id: 'aeroway-runway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'aeroway',
      filter: ['==', ['get', 'class'], 'runway'],
      paint: {
        'line-color': roadHighwayColor,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 28],
      },
    },
    // --- ROADS: FOOTPATHS & SIDEWALKS (Authentic Minecraft Village dirt_path!) ---
    {
      id: 'road-path-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 13.8,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track', 'footway', 'cycleway']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': theme.isDark ? '#3d301c' : '#7a5d2e',
        'line-opacity': 0.52,
        'line-width': pathCasingW,
      },
    },
    {
      id: 'road-path-base',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 13.8,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track', 'footway', 'cycleway']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': roadPathColor,
        'line-width': pathFillW,
      },
    },
    {
      id: 'road-path-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14.4,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track', 'footway', 'cycleway']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadPath'),
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.4, 0, 15.2, 1],
        'line-width': ['interpolate', ['linear'], ['zoom'], 14.4, 2.2, 16, 4.2, 18, 8.2],
      },
    },
    // --- TUNNELS (Underground roads rendered softly dashed so they never clash with surface roads) ---
    {
      id: 'road-tunnel-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'class'], 'rail']],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': '#2b3038',
        'line-opacity': 0.48,
        'line-dasharray': [1.8, 1.6],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 4.5, ['primary', 'secondary', 'tertiary'], 2.5, 1.0],
          15,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 18, ['primary', 'secondary', 'tertiary'], 13, ['minor', 'service'], 6, 4.2],
          17,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 32, ['primary', 'secondary', 'tertiary'], 25, ['minor', 'service'], 13, 8],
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
        'line-color': '#49505c',
        'line-opacity': 0.42,
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 3.2, ['primary', 'secondary', 'tertiary'], 1.6, 0.6],
          15,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 14.5, ['primary', 'secondary', 'tertiary'], 10.2, ['minor', 'service'], 4.4, 2.8],
          17,
          ['match', ['get', 'class'], ['motorway', 'trunk'], 26.5, ['primary', 'secondary', 'tertiary'], 20.5, ['minor', 'service'], 10, 6.2],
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
        'line-width': minorCasingW,
      },
    },
    {
      id: 'road-minor-base',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': roadMinorColor,
        'line-width': minorFillW,
      },
    },
    {
      id: 'road-minor-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 15.8,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadMinor'),
        'line-opacity': roadPatternOpacity,
        'line-width': ['interpolate', ['linear'], ['zoom'], 15.8, 6.6, 17, 10, 19, 20],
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
        'line-width': primaryCasingW,
      },
    },
    {
      id: 'road-primary-base',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': roadPrimaryColor,
        'line-width': primaryFillW,
      },
    },
    {
      id: 'road-primary-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 15.8,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadPrimary'),
        'line-opacity': roadPatternOpacity,
        'line-width': ['interpolate', ['linear'], ['zoom'], 15.8, 14.3, 17, 20.5, 19, 38],
      },
    },
    {
      id: 'road-primary-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14.5,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]]],
      paint: {
        'line-color': p.primaryLineMark,
        'line-opacity': 0.72,
        'line-width': primaryDashW,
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
        'line-width': highwayCasingW,
      },
    },
    {
      id: 'road-highway-base',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': roadHighwayColor,
        'line-width': highwayFillW,
      },
    },
    {
      id: 'road-highway-fill',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 15.8,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-pattern': texId('roadHighway'),
        'line-opacity': roadPatternOpacity,
        'line-width': ['interpolate', ['linear'], ['zoom'], 15.8, 19.3, 17, 26.5, 19, 46],
      },
    },
    {
      id: 'road-highway-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      paint: {
        'line-color': p.highwayLineMark,
        'line-opacity': 0.88,
        'line-width': highwayDashW,
        'line-dasharray': [2.2, 2.2],
      },
    },
    // --- BRIDGES (1:1 exact width, color, and lane dashes matching connecting surface roads!) ---
    {
      id: 'road-bridge-path-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 13.8,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track', 'footway', 'cycleway']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': theme.isDark ? '#3d301c' : '#7a5d2e',
        'line-opacity': 0.65,
        'line-width': pathCasingW,
      },
    },
    {
      id: 'road-bridge-path-deck',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 13.8,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['path', 'pedestrian', 'track', 'footway', 'cycleway']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': roadPathColor,
        'line-width': pathFillW,
      },
    },
    {
      id: 'road-bridge-minor-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': minorCasingW,
      },
    },
    {
      id: 'road-bridge-minor-deck',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['minor', 'service']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': roadMinorColor,
        'line-width': minorFillW,
      },
    },
    {
      id: 'road-bridge-primary-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': primaryCasingW,
      },
    },
    {
      id: 'road-bridge-primary-deck',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary', 'primary']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': roadPrimaryColor,
        'line-width': primaryFillW,
      },
    },
    {
      id: 'road-bridge-primary-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 14.5,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]]],
      paint: {
        'line-color': p.primaryLineMark,
        'line-opacity': 0.72,
        'line-width': primaryDashW,
        'line-dasharray': [2.5, 3],
      },
    },
    {
      id: 'road-bridge-highway-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': p.roadCasing,
        'line-width': highwayCasingW,
      },
    },
    {
      id: 'road-bridge-highway-deck',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: {
        'line-color': roadHighwayColor,
        'line-width': highwayFillW,
      },
    },
    {
      id: 'road-bridge-highway-dash',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
      paint: {
        'line-color': p.highwayLineMark,
        'line-opacity': 0.88,
        'line-width': highwayDashW,
        'line-dasharray': [2.2, 2.2],
      },
    },
    // --- RAILWAYS (Minecart Rails!) ---
    {
      id: 'rail-track',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: [
        'all',
        ['!=', ['get', 'brunnel'], 'tunnel'],
        ['==', ['get', 'class'], 'rail'],
      ],
      paint: {
        'line-pattern': texId('rail'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 15, 7, 18, 13],
      },
    },
  );

  // --- BUILDINGS (Clean color-coded LOD footprints at far zoom; crisp modular 3D/2D voxels at close zoom) ---
  const bldgLowColor: any = theme.isDark
    ? [
        'case',
        ['>', ['coalesce', ['get', 'render_height'], 10], 80],
        '#6e8fa8',
        ['>', ['coalesce', ['get', 'render_height'], 10], 22],
        '#4c5563',
        ['>', ['coalesce', ['get', 'render_height'], 10], 13],
        '#8a7042',
        '#6e5a38',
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

  // --- NIGHT LIGHTING & CITY GLOW (Torch / Lantern / Streetlamp Illumination) ---
  if (theme.id === 'minecraft-night') {
    layers.push(
      // 1. Zoomed-out metropolitan / town warm light dome (visible even at z4–z14 before buildings load!)
      {
        id: 'night-city-glow',
        type: 'circle',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 3,
        maxzoom: 15.5,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'quarter']]],
        paint: {
          'circle-color': '#ffbe55',
          'circle-blur': 1.0,
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4, ['match', ['get', 'class'], 'city', 22, 'town', 12, 7],
            9, ['match', ['get', 'class'], 'city', 68, 'town', 38, 'suburb', 26, 18],
            13, ['match', ['get', 'class'], 'city', 120, 'town', 75, 'suburb', 54, 38],
          ],
          'circle-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4, 0.34,
            10, 0.28,
            13.5, 0.16,
            15.2, 0,
          ],
        },
      },
      // 2. Warm urban landuse glow (commercial/residential blocks glow softly at night)
      {
        id: 'night-urban-glow',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landuse',
        minzoom: 8,
        maxzoom: 16.5,
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'retail', 'industrial', 'suburb']]],
        paint: {
          'fill-color': '#ffca6b',
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            8, 0.18,
            12, 0.16,
            14.5, 0.10,
            16.2, 0.04,
          ],
        },
      },
      // 3. Streetlamp / glowstone road illumination along highways & main avenues
      {
        id: 'night-road-glow',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 8,
        filter: [
          'all',
          ['!=', ['get', 'brunnel'], 'tunnel'],
          ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
        ],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#ffb84d',
          'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 3, 14, 7, 17, 11],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2.5, 13, 8, 16, 18, 18, 28],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.28, 13, 0.34, 17, 0.26],
        },
      },
      // 4. Warm Minecraft lantern pools around shops, restaurants, and landmarks at street level
      {
        id: 'night-poi-lantern-glow',
        type: 'circle',
        source: 'openmaptiles',
        'source-layer': 'poi',
        minzoom: 14.2,
        paint: {
          'circle-color': '#ffd166',
          'circle-blur': 0.9,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.2, 10, 16.5, 22, 18, 34],
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 14.2, 0.18, 15.5, 0.32],
        },
      },
    );
  }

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
