import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import maplibregl, { Map as MapLibreMap, Popup } from 'maplibre-gl';
import type {
  Coordinates,
  GameThemePack,
  LiveNavState,
  MapDisplaySettings,
  PlaceResult,
  RouteData,
} from '../types/map';
import {
  buildMapStyle,
  registerThemeTextures,
  SPRITE_DEST,
  SPRITE_ORIGIN,
  SPRITE_PLAYER,
  texId,
} from '../map/buildMapStyle';
import { reverseGeocode } from '../services/geocoding';
import { haversineMeters } from '../services/routing';
import { buildModularBuildingGeoJSON } from '../map/modularBuildings';
import { buildVoxelRoadGeoJSON } from '../map/voxelWorld';
import { ThreeVoxelBuildingLayer } from '../map/threeVoxelLayer';
import type { BuildingGroup } from '../map/koreanLandmarkBuildings';
import {
  splitBuildingsByRouteOcclusion,
  toExtrusionFC,
} from '../map/routeOcclusion';
import { TRANSLATIONS, type Locale } from '../i18n/translations';
import type { EnvironmentState } from '../services/environment';

export interface MapCanvasHandle {
  flyTo(coords: Coordinates, zoom?: number, pitch?: number, bearing?: number): void;
  fitRoute(route: RouteData): void;
  zoomIn(): void;
  zoomOut(): void;
  resetNorth(): void;
  setPitchMode(is3D: boolean): void;
  getCenter(): Coordinates;
}

interface MapCanvasProps {
  theme: GameThemePack;
  is3D: boolean;
  locale: Locale;
  displaySettings: MapDisplaySettings;
  environment: EnvironmentState | null;
  origin: PlaceResult | null;
  destination: PlaceResult | null;
  route: RouteData | null;
  liveNav: LiveNavState;
  onSelectOrigin: (place: PlaceResult) => void;
  onSelectDestination: (place: PlaceResult) => void;
  onViewportChange: (info: { lng: number; lat: number; zoom: number; bearing: number }) => void;
  onUserDragMap: () => void;
}

const SRC_VOXEL_ROADS = 'craft-voxel-roads-src';
const SRC_VOXEL_LANES = 'craft-voxel-lanes-src';
const SRC_MODULAR_WALLS = 'craft-modular-walls-src';
const SRC_MODULAR_ROOFS = 'craft-modular-roofs-src';
const SRC_MODULAR_WALLS_GHOST = 'craft-modular-walls-ghost-src';
const SRC_MODULAR_ROOFS_GHOST = 'craft-modular-roofs-ghost-src';
const SRC_MODULAR_2D = 'craft-modular-2d-src';
const SRC_ROUTE = 'craft-route-src';
const SRC_ROUTE_PASSED = 'craft-route-passed-src';
const SRC_BEACONS = 'craft-beacons-src';
const SRC_PLAYER = 'craft-player-src';

const INITIAL_CENTER: [number, number] = [126.9769, 37.5712]; // 광화문광장 ~ 시청

function emptyFC() {
  return { type: 'FeatureCollection' as const, features: [] };
}

function buildRouteFeature(coords: [number, number][]) {
  if (coords.length < 2) return emptyFC();
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'LineString' as const, coordinates: coords },
      },
    ],
  };
}

function buildPassedCoords(
  route: RouteData,
  traveledMeters: number,
  currentPos?: Coordinates | null,
): [number, number][] {
  if (traveledMeters <= 1 || route.geometry.length < 2) return [];
  const pts: [number, number][] = [route.geometry[0]];
  for (let i = 1; i < route.geometry.length; i++) {
    if ((route.cumulativeDistances[i] ?? 0) <= traveledMeters) {
      pts.push(route.geometry[i]);
    } else {
      break;
    }
  }
  if (currentPos) {
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - currentPos.lng) > 1e-7 || Math.abs(last[1] - currentPos.lat) > 1e-7) {
      pts.push([currentPos.lng, currentPos.lat]);
    }
  }
  return pts;
}

function buildBeaconsFC(origin: PlaceResult | null, destination: PlaceResult | null) {
  const features: any[] = [];
  if (origin) {
    features.push({
      type: 'Feature',
      properties: { kind: 'origin', title: origin.name },
      geometry: { type: 'Point', coordinates: [origin.coords.lng, origin.coords.lat] },
    });
  }
  if (destination) {
    features.push({
      type: 'Feature',
      properties: { kind: 'dest', title: destination.name },
      geometry: { type: 'Point', coordinates: [destination.coords.lng, destination.coords.lat] },
    });
  }
  return { type: 'FeatureCollection' as const, features };
}

function buildPlayerFC(liveNav: LiveNavState) {
  if (!liveNav.position) return emptyFC();
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { bearing: liveNav.bearing },
        geometry: {
          type: 'Point' as const,
          coordinates: [liveNav.position.lng, liveNav.position.lat],
        },
      },
    ],
  };
}

function ensureOverlayLayers(map: MapLibreMap, theme: GameThemePack): void {
  const p = theme.palette;

  if (!map.getSource(SRC_VOXEL_ROADS)) {
    map.addSource(SRC_VOXEL_ROADS, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_VOXEL_LANES)) {
    map.addSource(SRC_VOXEL_LANES, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_MODULAR_WALLS)) {
    map.addSource(SRC_MODULAR_WALLS, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_MODULAR_ROOFS)) {
    map.addSource(SRC_MODULAR_ROOFS, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_MODULAR_WALLS_GHOST)) {
    map.addSource(SRC_MODULAR_WALLS_GHOST, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_MODULAR_ROOFS_GHOST)) {
    map.addSource(SRC_MODULAR_ROOFS_GHOST, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_MODULAR_2D)) {
    map.addSource(SRC_MODULAR_2D, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_ROUTE)) {
    map.addSource(SRC_ROUTE, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_ROUTE_PASSED)) {
    map.addSource(SRC_ROUTE_PASSED, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_BEACONS)) {
    map.addSource(SRC_BEACONS, { type: 'geojson', data: emptyFC() });
  }
  if (!map.getSource(SRC_PLAYER)) {
    map.addSource(SRC_PLAYER, { type: 'geojson', data: emptyFC() });
  }

  // Place voxel roads & modular buildings below route & labels
  const beforeBuildingsLabel = map.getLayer('water-name-label')
    ? 'water-name-label'
    : map.getLayer('place-neighbourhood-label')
      ? 'place-neighbourhood-label'
      : undefined;

  const MODULAR_MIN_ZOOM = 14.2;

  if (!map.getLayer('craft-voxel-roads-fill')) {
    map.addLayer(
      {
        id: 'craft-voxel-roads-fill',
        type: 'fill',
        source: SRC_VOXEL_ROADS,
        minzoom: 14.4,
        paint: {
          'fill-pattern': ['get', 'tex'],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.4, 0, 14.9, 1],
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-voxel-lanes-fill')) {
    map.addLayer(
      {
        id: 'craft-voxel-lanes-fill',
        type: 'fill',
        source: SRC_VOXEL_LANES,
        minzoom: 14.6,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.6, 0, 15.1, 0.92],
        },
      },
      beforeBuildingsLabel,
    );
  }

  // Authentic Minecraft Filled Map item 2D mode: flat official MapColor blocks, zero soft shadows or outlines
  if (!map.getLayer('craft-modular-2d-shadow')) {
    map.addLayer(
      {
        id: 'craft-modular-2d-shadow',
        type: 'fill',
        source: SRC_MODULAR_2D,
        minzoom: MODULAR_MIN_ZOOM,
        paint: {
          'fill-color': '#000000',
          'fill-opacity': 0,
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-modular-2d-fill')) {
    map.addLayer(
      {
        id: 'craft-modular-2d-fill',
        type: 'fill',
        source: SRC_MODULAR_2D,
        minzoom: MODULAR_MIN_ZOOM,
        paint: {
          // Exact Minecraft Java Edition MapColor hex values per roof/material
          'fill-color': [
            'match',
            ['get', 'tex'],
            'craft_villageRoofOak', '#8f7748',
            'craft_roofWood', '#8f7748',
            'craft_villageRoofSpruce', '#664c33',
            'craft_villageRoofHay', '#d8b838',
            'craft_villageRoofSand', '#f7e9a3',
            'craft_villageRoofSnow', '#ffffff',
            'craft_villageRoofCobble', '#707070',
            'craft_roofStone', '#707070',
            'craft_roofConcrete', '#999999',
            'craft_roofQuartz', '#e6e2d8',
            'craft_roofTerracotta', '#993333',
            'craft_roofGiwa', '#4c4c4c',
            'craft_roofCopper', '#4c9980',
            'craft_roofHospital', '#f0f0f0',
            'craft_roofMetal', '#7f7f7f',
            '#707070',
          ],
          'fill-opacity': 1,
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-modular-2d-outline')) {
    map.addLayer(
      {
        id: 'craft-modular-2d-outline',
        type: 'line',
        source: SRC_MODULAR_2D,
        minzoom: MODULAR_MIN_ZOOM,
        paint: {
          'line-color': '#525252',
          'line-width': 0.8,
          'line-opacity': 0.25,
        },
      },
      beforeBuildingsLabel,
    );
  }

  // Smoothly grow buildings from ground between z14.2 and z15.2 (zero sudden pop-in!)
  const lodBaseExpr: any = [
    'interpolate',
    ['linear'],
    ['zoom'],
    14.2,
    0,
    15.2,
    ['get', 'base'],
  ];
  const lodHeightExpr: any = [
    'interpolate',
    ['linear'],
    ['zoom'],
    14.2,
    0,
    15.2,
    ['get', 'height'],
  ];

  const solidColorFromTex: any = [
    'match',
    ['get', 'tex'],
    'craft_bldgBase', '#80848a',
    'craft_wallWood', '#b38a5e',
    'craft_wallBrick', '#9f523d',
    'craft_wallHall', '#b5b8bd',
    'craft_wallApartment', '#c8ccd1',
    'craft_wallTower', '#6f97b8',
    'craft_wallCrown', '#969da6',
    'craft_wallShop', '#c48d5a',
    'craft_wallHospital', '#e4eaef',
    'craft_wallSchool', '#b5633e',
    'craft_wallIndustrial', '#656c75',
    'craft_wallGoldTower', '#d4a635',
    'craft_roofWood', '#7a5837',
    'craft_roofTerracotta', '#9c523c',
    'craft_roofGiwa', '#495261',
    'craft_roofStone', '#8f9499',
    'craft_roofConcrete', '#b0b5ba',
    'craft_roofQuartz', '#d8dce0',
    'craft_roofBeacon', '#68cbd4',
    'craft_roofHospital', '#e6ebf0',
    'craft_roofMetal', '#78808a',
    'craft_roofCopper', '#469e90',
    'craft_villageWallPlains', '#b58f57',
    'craft_villageWallWhite', '#ded5c5',
    'craft_villageWallCobble', '#7f8184',
    'craft_villageWallSand', '#dfd09c',
    'craft_villageRoofOak', '#a37f4b',
    'craft_villageRoofSpruce', '#6b4d2e',
    'craft_villageRoofCobble', '#7a7d80',
    'craft_villageRoofHay', '#cbb236',
    'craft_villageRoofSand', '#d9c68b',
    'craft_villageRoofSnow', '#edf3fa',
    '#b5b8bd',
  ];

  // Solid-color 3D extrusion LOD (z14.2–14.6) strictly below textured layers to prevent z-fighting
  if (!map.getLayer('craft-modular-walls-lod')) {
    map.addLayer(
      {
        id: 'craft-modular-walls-lod',
        type: 'fill-extrusion',
        source: SRC_MODULAR_WALLS,
        minzoom: MODULAR_MIN_ZOOM,
        maxzoom: 14.6,
        paint: {
          'fill-extrusion-color': solidColorFromTex,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': 1,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-modular-roofs-lod')) {
    map.addLayer(
      {
        id: 'craft-modular-roofs-lod',
        type: 'fill-extrusion',
        source: SRC_MODULAR_ROOFS,
        minzoom: MODULAR_MIN_ZOOM,
        maxzoom: 14.6,
        paint: {
          'fill-extrusion-color': solidColorFromTex,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': 1,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      beforeBuildingsLabel,
    );
  }

  const modularPatternExpr: any = ['get', 'tex'];

  if (!map.getLayer('craft-modular-walls')) {
    map.addLayer(
      {
        id: 'craft-modular-walls',
        type: 'fill-extrusion',
        source: SRC_MODULAR_WALLS,
        minzoom: 14.6,
        paint: {
          'fill-extrusion-pattern': modularPatternExpr,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': 1,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-modular-roofs')) {
    map.addLayer(
      {
        id: 'craft-modular-roofs',
        type: 'fill-extrusion',
        source: SRC_MODULAR_ROOFS,
        minzoom: 14.6,
        paint: {
          'fill-extrusion-pattern': modularPatternExpr,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': 1,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      beforeBuildingsLabel,
    );
  }

  // Translucent ghost layers ONLY for buildings blocking the active route or player
  if (!map.getLayer('craft-modular-walls-ghost')) {
    map.addLayer(
      {
        id: 'craft-modular-walls-ghost',
        type: 'fill-extrusion',
        source: SRC_MODULAR_WALLS_GHOST,
        minzoom: MODULAR_MIN_ZOOM,
        paint: {
          'fill-extrusion-pattern': modularPatternExpr,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            0.34,
            16.0,
            0.24,
            17.5,
            0.18,
          ],
          'fill-extrusion-vertical-gradient': true,
        },
      },
      beforeBuildingsLabel,
    );
  }
  if (!map.getLayer('craft-modular-roofs-ghost')) {
    map.addLayer(
      {
        id: 'craft-modular-roofs-ghost',
        type: 'fill-extrusion',
        source: SRC_MODULAR_ROOFS_GHOST,
        minzoom: MODULAR_MIN_ZOOM,
        paint: {
          'fill-extrusion-pattern': modularPatternExpr,
          'fill-extrusion-base': lodBaseExpr,
          'fill-extrusion-height': lodHeightExpr,
          'fill-extrusion-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            0.34,
            16.0,
            0.24,
            17.5,
            0.18,
          ],
          'fill-extrusion-vertical-gradient': false,
        },
      },
      beforeBuildingsLabel,
    );
  }

  // Place route lines below place labels so text stays legible
  const beforeLabel = map.getLayer('place-neighbourhood-label')
    ? 'place-neighbourhood-label'
    : undefined;

  if (!map.getLayer('craft-route-casing')) {
    map.addLayer(
      {
        id: 'craft-route-casing',
        type: 'line',
        source: SRC_ROUTE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.routeCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 15, 13, 18, 20],
        },
      },
      beforeLabel,
    );
  }
  if (!map.getLayer('craft-route-core')) {
    map.addLayer(
      {
        id: 'craft-route-core',
        type: 'line',
        source: SRC_ROUTE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.routeCore,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 15, 8.2, 18, 13],
        },
      },
      beforeLabel,
    );
  }
  if (!map.getLayer('craft-route-glow')) {
    map.addLayer(
      {
        id: 'craft-route-glow',
        type: 'line',
        source: SRC_ROUTE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.routeGlow,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 15, 2.8, 18, 4.5],
          'line-dasharray': [1.8, 2.6],
        },
      },
      beforeLabel,
    );
  }
  if (!map.getLayer('craft-route-passed')) {
    map.addLayer(
      {
        id: 'craft-route-passed',
        type: 'line',
        source: SRC_ROUTE_PASSED,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': p.routePassed,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 15, 8.4, 18, 13.2],
        },
      },
      beforeLabel,
    );
  }

  if (!map.getLayer('craft-beacons-layer')) {
    map.addLayer({
      id: 'craft-beacons-layer',
      type: 'symbol',
      source: SRC_BEACONS,
      layout: {
        'icon-image': ['case', ['==', ['get', 'kind'], 'origin'], SPRITE_ORIGIN, SPRITE_DEST],
        'icon-size': 1.8,
        'icon-anchor': 'bottom',
        'icon-allow-overlap': true,
        'text-field': ['get', 'title'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 11.5,
        'text-offset': [0, 0.8],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#141210',
        'text-halo-width': 2.2,
      },
    });
  }

  if (!map.getLayer('craft-player-layer')) {
    map.addLayer({
      id: 'craft-player-layer',
      type: 'symbol',
      source: SRC_PLAYER,
      layout: {
        'icon-image': SPRITE_PLAYER,
        'icon-size': 1.65,
        'icon-rotate': ['get', 'bearing'],
        'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });
  }
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas(
    {
      theme,
      is3D,
      locale,
      displaySettings,
      environment,
      origin,
      destination,
      route,
      liveNav,
      onSelectOrigin,
      onSelectDestination,
      onViewportChange,
      onUserDragMap,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const popupRef = useRef<Popup | null>(null);
    const styleReadyRef = useRef(false);
    const appliedStyleKeyRef = useRef<string>('');
    const buildingGroupsRef = useRef<BuildingGroup[]>([]);
    const threeVoxelRef = useRef<ThreeVoxelBuildingLayer | null>(null);
    const lastOcclusionSigRef = useRef<string>('');
    const lastOcclusionRunRef = useRef<number>(0);
    const lastPassedSyncRef = useRef<number>(0);
    const lastViewportEmitRef = useRef<number>(0);
    const smoothCamRef = useRef<{
      initialized: boolean;
      lng: number;
      lat: number;
      bearing: number;
    }>({ initialized: false, lng: INITIAL_CENTER[0], lat: INITIAL_CENTER[1], bearing: -12 });

    const latestRef = useRef({
      theme,
      is3D,
      locale,
      displaySettings,
      environment,
      origin,
      destination,
      route,
      liveNav,
      onSelectOrigin,
      onSelectDestination,
      onViewportChange,
      onUserDragMap,
    });
    latestRef.current = {
      theme,
      is3D,
      locale,
      displaySettings,
      environment,
      origin,
      destination,
      route,
      liveNav,
      onSelectOrigin,
      onSelectDestination,
      onViewportChange,
      onUserDragMap,
    };

    const applyOcclusionSplit = (map: MapLibreMap, force = false) => {
      if (!styleReadyRef.current) return;
      const wallsSrc = map.getSource(SRC_MODULAR_WALLS) as maplibregl.GeoJSONSource | undefined;
      const roofsSrc = map.getSource(SRC_MODULAR_ROOFS) as maplibregl.GeoJSONSource | undefined;
      const ghostWallsSrc = map.getSource(SRC_MODULAR_WALLS_GHOST) as maplibregl.GeoJSONSource | undefined;
      const ghostRoofsSrc = map.getSource(SRC_MODULAR_ROOFS_GHOST) as maplibregl.GeoJSONSource | undefined;
      if (!wallsSrc || !roofsSrc || !ghostWallsSrc || !ghostRoofsSrc) return;

      const s = latestRef.current;
      if (!s.is3D || map.getZoom() < 14.2) {
        if (force || lastOcclusionSigRef.current !== 'empty-2d') {
          lastOcclusionSigRef.current = 'empty-2d';
          wallsSrc.setData(emptyFC());
          roofsSrc.setData(emptyFC());
          ghostWallsSrc.setData(emptyFC());
          ghostRoofsSrc.setData(emptyFC());
        }
        return;
      }

      const bounds = map.getBounds();
      const center = map.getCenter();
      const result = splitBuildingsByRouteOcclusion(
        buildingGroupsRef.current,
        s.route?.geometry ?? null,
        s.liveNav.position,
        s.is3D,
        {
          center: { lng: center.lng, lat: center.lat },
          west: bounds.getWest(),
          east: bounds.getEast(),
          south: bounds.getSouth(),
          north: bounds.getNorth(),
          bearingDeg: map.getBearing(),
          pitchDeg: map.getPitch(),
        },
      );

      if (!force && result.signature === lastOcclusionSigRef.current) {
        return;
      }
      lastOcclusionSigRef.current = result.signature;

      wallsSrc.setData(toExtrusionFC(result.opaqueWalls));
      roofsSrc.setData(toExtrusionFC(result.opaqueRoofs));
      ghostWallsSrc.setData(toExtrusionFC(result.ghostWalls));
      ghostRoofsSrc.setData(toExtrusionFC(result.ghostRoofs));
    };

    const applyDisplaySettings = (map: MapLibreMap, ds: MapDisplaySettings) => {
      const setVis = (id: string, visible: boolean) => {
        if (map.getLayer(id)) {
          map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
        }
      };
      setVis('poi-featured-icons', ds.showStoreNames);
      setVis('poi-general-icons', ds.showStoreNames);
      setVis('road-name-label', ds.showRoadNames);
      setVis('place-neighbourhood-label', ds.showPlaceNames);
      setVis('place-city-label', ds.showPlaceNames);
      setVis('water-name-label', ds.showPlaceNames);
      setVis('craft-modular-walls-lod', ds.showBuildings);
      setVis('craft-modular-roofs-lod', ds.showBuildings);
      setVis('craft-modular-walls', ds.showBuildings);
      setVis('craft-modular-roofs', ds.showBuildings);
      setVis('craft-modular-walls-ghost', ds.showBuildings);
      setVis('craft-modular-roofs-ghost', ds.showBuildings);
      setVis('craft-modular-2d-shadow', ds.showBuildings);
      setVis('craft-modular-2d-fill', ds.showBuildings);
      setVis('craft-modular-2d-outline', ds.showBuildings);
    };

    const applyEnvironmentLighting = (
      map: MapLibreMap,
      env: EnvironmentState | null,
      activeTheme: GameThemePack,
    ) => {
      if (env) {
        map.setLight({
          anchor: 'map',
          color: env.lightColor,
          intensity: env.lightIntensity,
          position: env.lightPosition,
        });
        if (map.getLayer('craft-modular-2d-shadow')) {
          map.setPaintProperty('craft-modular-2d-shadow', 'fill-translate', env.shadowOffset);
          map.setPaintProperty('craft-modular-2d-shadow', 'fill-opacity', [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            env.shadowOpacity * 0.4,
            15.0,
            env.shadowOpacity,
          ]);
        }
      } else {
        map.setLight({
          anchor: 'viewport',
          color: activeTheme.palette.lightColor,
          intensity: activeTheme.palette.lightIntensity,
          position: activeTheme.palette.lightPosition,
        });
        if (map.getLayer('craft-modular-2d-shadow')) {
          map.setPaintProperty('craft-modular-2d-shadow', 'fill-translate', [2, 2]);
          map.setPaintProperty('craft-modular-2d-shadow', 'fill-opacity', [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            0.06,
            15.0,
            0.16,
          ]);
        }
      }
    };

    const syncStaticOverlays = (map: MapLibreMap) => {
      if (!styleReadyRef.current) return;
      const s = latestRef.current;
      ensureOverlayLayers(map, s.theme);
      applyDisplaySettings(map, s.displaySettings);
      applyEnvironmentLighting(map, s.environment, s.theme);
      applyOcclusionSplit(map, false);

      const routeSrc = map.getSource(SRC_ROUTE) as maplibregl.GeoJSONSource | undefined;
      if (routeSrc) {
        routeSrc.setData(s.route ? buildRouteFeature(s.route.geometry) : emptyFC());
      }

      const beaconSrc = map.getSource(SRC_BEACONS) as maplibregl.GeoJSONSource | undefined;
      if (beaconSrc) {
        beaconSrc.setData(buildBeaconsFC(s.origin, s.destination));
      }

      const passedSrc = map.getSource(SRC_ROUTE_PASSED) as maplibregl.GeoJSONSource | undefined;
      if (passedSrc) {
        passedSrc.setData(
          s.route && s.liveNav.traveledDistance > 5
            ? buildRouteFeature(buildPassedCoords(s.route, s.liveNav.traveledDistance, s.liveNav.position))
            : emptyFC(),
        );
      }

      const playerSrc = map.getSource(SRC_PLAYER) as maplibregl.GeoJSONSource | undefined;
      if (playerSrc) {
        playerSrc.setData(buildPlayerFC(s.liveNav));
      }
    };

    const syncLivePlayer = (map: MapLibreMap) => {
      if (!styleReadyRef.current) return;
      const s = latestRef.current;

      // When camera follow is active, the rAF loop updates BOTH player marker & camera
      // synchronously in the same frame so they never drift apart or jitter.
      const isFollowing =
        s.liveNav.followCamera &&
        (s.liveNav.status === 'simulating' || s.liveNav.status === 'gps');
      if (!isFollowing) {
        const playerSrc = map.getSource(SRC_PLAYER) as maplibregl.GeoJSONSource | undefined;
        if (playerSrc) {
          playerSrc.setData(buildPlayerFC(s.liveNav));
        }
      }

      // Throttle passed-route polyline & occlusion split to avoid GPU stalls every frame
      const now = performance.now();
      if (
        s.liveNav.traveledDistance <= 5 ||
        s.liveNav.status === 'arrived' ||
        now - lastPassedSyncRef.current >= 160
      ) {
        lastPassedSyncRef.current = now;
        const passedSrc = map.getSource(SRC_ROUTE_PASSED) as maplibregl.GeoJSONSource | undefined;
        if (passedSrc) {
          passedSrc.setData(
            s.route && s.liveNav.traveledDistance > 5
              ? buildRouteFeature(buildPassedCoords(s.route, s.liveNav.traveledDistance, s.liveNav.position))
              : emptyFC(),
          );
        }
      }

      if (s.is3D && s.route && buildingGroupsRef.current.length > 0 && now - lastOcclusionRunRef.current >= 480) {
        lastOcclusionRunRef.current = now;
        applyOcclusionSplit(map, false);
      }
    };

    const syncOverlays = syncStaticOverlays;

    useImperativeHandle(ref, () => ({
      flyTo(coords, zoom, pitch, bearing) {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          center: [coords.lng, coords.lat],
          zoom: zoom ?? Math.max(map.getZoom(), 15.6),
          pitch: pitch ?? (latestRef.current.is3D ? 56 : 0),
          bearing: bearing ?? map.getBearing(),
          duration: 1200,
          essential: true,
        });
      },
      fitRoute(routeData) {
        const map = mapRef.current;
        if (!map || routeData.geometry.length < 2) return;
        const bounds = new maplibregl.LngLatBounds();
        for (const pt of routeData.geometry) {
          bounds.extend(pt);
        }
        const vw = window.innerWidth;
        const padding =
          vw <= 720
            ? { top: 72, bottom: Math.min(340, Math.round(window.innerHeight * 0.44)), left: 32, right: 32 }
            : vw <= 1024
              ? { top: 80, bottom: 110, left: 340, right: 56 }
              : { top: 90, bottom: 110, left: 390, right: 70 };
        map.fitBounds(bounds, {
          padding,
          pitch: latestRef.current.is3D ? 42 : 0,
          maxZoom: 16.5,
          duration: 900,
        });
      },
      zoomIn() {
        mapRef.current?.zoomIn({ duration: 220 });
      },
      zoomOut() {
        mapRef.current?.zoomOut({ duration: 220 });
      },
      resetNorth() {
        mapRef.current?.easeTo({ bearing: 0, duration: 350 });
      },
      setPitchMode(next3D) {
        mapRef.current?.easeTo({ pitch: next3D ? 56 : 0, duration: 480 });
      },
      getCenter() {
        const map = mapRef.current;
        if (!map) return { lng: INITIAL_CENTER[0], lat: INITIAL_CENTER[1] };
        const c = map.getCenter();
        return { lng: c.lng, lat: c.lat };
      },
    }));

    // Initialize MapLibre once
    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const initialKey = `${latestRef.current.theme.id}:${latestRef.current.is3D ? '3d' : '2d'}:${latestRef.current.locale}`;
      appliedStyleKeyRef.current = initialKey;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: buildMapStyle(latestRef.current.theme, latestRef.current.is3D, latestRef.current.locale),
        center: INITIAL_CENTER,
        zoom: 16.0,
        pitch: latestRef.current.is3D ? 56 : 0,
        bearing: -12,
        maxPitch: 70,
        canvasContextAttributes: { antialias: true },
        attributionControl: { compact: true },
      });

      mapRef.current = map;

      const rebuildModularBuildings = () => {
        if (!styleReadyRef.current) return;
        const wallsSrc = map.getSource(SRC_MODULAR_WALLS) as maplibregl.GeoJSONSource | undefined;
        const roofsSrc = map.getSource(SRC_MODULAR_ROOFS) as maplibregl.GeoJSONSource | undefined;
        const ghostWallsSrc = map.getSource(SRC_MODULAR_WALLS_GHOST) as maplibregl.GeoJSONSource | undefined;
        const ghostRoofsSrc = map.getSource(SRC_MODULAR_ROOFS_GHOST) as maplibregl.GeoJSONSource | undefined;
        const flatSrc = map.getSource(SRC_MODULAR_2D) as maplibregl.GeoJSONSource | undefined;
        if (!wallsSrc || !roofsSrc || !ghostWallsSrc || !ghostRoofsSrc || !flatSrc) return;

        if (map.getZoom() < 14.2) {
          buildingGroupsRef.current = [];
          lastOcclusionSigRef.current = 'empty-zoom';
          wallsSrc.setData(emptyFC());
          roofsSrc.setData(emptyFC());
          ghostWallsSrc.setData(emptyFC());
          ghostRoofsSrc.setData(emptyFC());
          flatSrc.setData(emptyFC());
          return;
        }

        const is3DMode = latestRef.current.is3D;
        const buildingStyle = latestRef.current.displaySettings.buildingStyle ?? 'blocks';
        const curRoute = latestRef.current.route;
        const nav = latestRef.current.liveNav;
        const isNavActive = nav.status === 'simulating' || nav.status === 'gps';

        // Build directional forward lookahead along the upcoming 650m of the route
        let lookahead:
          | { aheadPoints?: [number, number][]; bearing?: number; vehiclePos?: { lng: number; lat: number } }
          | undefined;
        if (isNavActive && nav.position) {
          const aheadPoints: [number, number][] = [];
          if (curRoute && curRoute.geometry.length > 0) {
            const startD = nav.traveledDistance;
            const endD = startD + 650;
            const cum = curRoute.cumulativeDistances;
            for (let i = 0; i < curRoute.geometry.length; i++) {
              const d = cum[i] ?? 0;
              if (d >= startD && d <= endD) {
                aheadPoints.push(curRoute.geometry[i]);
              }
              if (d > endD) break;
            }
          }
          lookahead = {
            aheadPoints: aheadPoints.length > 0 ? aheadPoints : undefined,
            bearing: nav.bearing,
            vehiclePos: nav.position,
          };
        }

        const { flat2DFC, groups } = buildModularBuildingGeoJSON(
          map,
          is3DMode,
          buildingStyle,
          lookahead,
        );
        const voxelRoadsSrc = map.getSource(SRC_VOXEL_ROADS) as maplibregl.GeoJSONSource | undefined;
        const voxelLanesSrc = map.getSource(SRC_VOXEL_LANES) as maplibregl.GeoJSONSource | undefined;
        if (voxelRoadsSrc && voxelLanesSrc) {
          const { roadBlocksFC, laneBlocksFC } = buildVoxelRoadGeoJSON(map);
          voxelRoadsSrc.setData(roadBlocksFC);
          voxelLanesSrc.setData(laneBlocksFC);
        }
        const curCenter = map.getCenter();
        lastBuildRef.centerLng = curCenter.lng;
        lastBuildRef.centerLat = curCenter.lat;
        lastBuildRef.zoom = map.getZoom();
        lastBuildRef.time = performance.now();

        const useThree3D =
          is3DMode &&
          latestRef.current.displaySettings.showBuildings &&
          (latestRef.current.displaySettings.mapSource ?? 'openfreemap') === 'openfreemap';

        if (useThree3D && threeVoxelRef.current) {
          // Render REAL 3D Three.js Minecraft voxel cubes (zero flat wallpapered extrusions!)
          buildingGroupsRef.current = [];
          lastOcclusionSigRef.current = 'three-3d';
          wallsSrc.setData(emptyFC());
          roofsSrc.setData(emptyFC());
          ghostWallsSrc.setData(emptyFC());
          ghostRoofsSrc.setData(emptyFC());
          flatSrc.setData(emptyFC());
          threeVoxelRef.current.setEnabled(true);
          threeVoxelRef.current.rebuildFromMap(buildingStyle);
        } else if (is3DMode) {
          threeVoxelRef.current?.setEnabled(false);
          buildingGroupsRef.current = groups;
          flatSrc.setData(emptyFC());
          applyOcclusionSplit(map, true);
        } else {
          threeVoxelRef.current?.setEnabled(false);
          buildingGroupsRef.current = [];
          lastOcclusionSigRef.current = 'empty-2d';
          wallsSrc.setData(emptyFC());
          roofsSrc.setData(emptyFC());
          ghostWallsSrc.setData(emptyFC());
          ghostRoofsSrc.setData(emptyFC());
          flatSrc.setData(flat2DFC);
        }
      };

      const lastBuildRef = {
        centerLng: 0,
        centerLat: 0,
        zoom: 0,
        time: 0,
      };

      (map as any).__craftRebuildBuildings = () => {
        lastBuildRef.time = 0;
        rebuildModularBuildings();
      };

      let modularTimer: number | null = null;
      const scheduleModularRebuild = (delayMs = 140, forceThrottle = false) => {
        const now = performance.now();
        // During continuous 60fps jumpTo camera following, NEVER cancel/starve a pending timer!
        if (forceThrottle) {
          if (now - lastBuildRef.time >= 550) {
            if (modularTimer) {
              window.clearTimeout(modularTimer);
              modularTimer = null;
            }
            rebuildModularBuildings();
            return;
          }
          if (!modularTimer) {
            const wait = Math.max(80, 550 - (now - lastBuildRef.time));
            modularTimer = window.setTimeout(() => {
              modularTimer = null;
              rebuildModularBuildings();
            }, wait);
          }
          return;
        }

        // Standard pan/zoom: debounce briefly, but cap max-wait so continuous drags also rebuild
        if (now - lastBuildRef.time >= 550 && modularTimer) {
          return;
        }
        if (modularTimer) window.clearTimeout(modularTimer);
        modularTimer = window.setTimeout(() => {
          modularTimer = null;
          rebuildModularBuildings();
        }, delayMs);
      };

      map.on('styleimagemissing', (e) => {
        if (e.id.startsWith('craft_')) {
          registerThemeTextures(map, latestRef.current.theme);
        }
      });

      map.on('style.load', () => {
        styleReadyRef.current = true;
        lastOcclusionSigRef.current = '';
        lastBuildRef.time = 0;
        registerThemeTextures(map, latestRef.current.theme);
        syncOverlays(map);
        if (!map.getLayer('craft-three-voxels')) {
          const voxelLayer = new ThreeVoxelBuildingLayer(latestRef.current.theme);
          threeVoxelRef.current = voxelLayer;
          const beforeId = map.getLayer('water-name-label')
            ? 'water-name-label'
            : map.getLayer('place-neighbourhood-label')
              ? 'place-neighbourhood-label'
              : undefined;
          map.addLayer(voxelLayer, beforeId);
        }
        scheduleModularRebuild(120);
      });

      map.on('sourcedata', (e) => {
        if (
          e.sourceId === 'openmaptiles' &&
          e.isSourceLoaded &&
          map.getZoom() >= 14.2
        ) {
          const navStatus = latestRef.current.liveNav.status;
          const isNav = navStatus === 'simulating' || navStatus === 'gps';
          scheduleModularRebuild(160, isNav);
        }
      });

      map.on('moveend', () => {
        const navStatus = latestRef.current.liveNav.status;
        const isNav = navStatus === 'simulating' || navStatus === 'gps';
        if (isNav) {
          // Only trigger rebuild when we've driven >= 140m or zoomed >= 0.4 (never starve!)
          const c = map.getCenter();
          const movedM = haversineMeters(
            { lng: lastBuildRef.centerLng, lat: lastBuildRef.centerLat },
            { lng: c.lng, lat: c.lat },
          );
          const zoomDelta = Math.abs(map.getZoom() - lastBuildRef.zoom);
          if (lastBuildRef.time === 0 || movedM >= 140 || zoomDelta >= 0.4) {
            scheduleModularRebuild(140, true);
          }
          return;
        }
        scheduleModularRebuild(80, false);
      });

      map.on('idle', () => {
        if (map.getZoom() >= 14.2) {
          if (latestRef.current.is3D) {
            if (buildingGroupsRef.current.length === 0) {
              rebuildModularBuildings();
            }
          } else {
            const flatSrc = map.getSource(SRC_MODULAR_2D) as maplibregl.GeoJSONSource | undefined;
            if (flatSrc && (flatSrc as any)._data?.features?.length === 0) {
              rebuildModularBuildings();
            }
          }
        }
      });

      const emitViewport = () => {
        const now = performance.now();
        if (now - lastViewportEmitRef.current >= 200) {
          lastViewportEmitRef.current = now;
          const c = map.getCenter();
          latestRef.current.onViewportChange({
            lng: c.lng,
            lat: c.lat,
            zoom: map.getZoom(),
            bearing: map.getBearing(),
          });
        }

        // Dynamically re-classify occluding buildings while panning/rotating/pitching during navigation
        if (
          styleReadyRef.current &&
          latestRef.current.is3D &&
          latestRef.current.route &&
          buildingGroupsRef.current.length > 0 &&
          now - lastOcclusionRunRef.current >= 480
        ) {
          lastOcclusionRunRef.current = now;
          applyOcclusionSplit(map, false);
        }
      };

      map.on('move', emitViewport);
      map.on('load', () => {
        emitViewport();
        scheduleModularRebuild(80);
      });

      map.on('dragstart', () => {
        latestRef.current.onUserDragMap();
      });

      map.on('click', async (e) => {
        const coords: Coordinates = { lng: e.lngLat.lng, lat: e.lngLat.lat };
        const loc = latestRef.current.locale;
        const tr = TRANSLATIONS[loc];
        popupRef.current?.remove();

        const wrapper = document.createElement('div');
        const titleEl = document.createElement('div');
        titleEl.className = 'popup-title';
        titleEl.textContent = tr.popupLoading;

        const addrEl = document.createElement('div');
        addrEl.className = 'popup-addr';
        addrEl.textContent = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;

        const actionsEl = document.createElement('div');
        actionsEl.className = 'popup-actions';

        const btnOrigin = document.createElement('button');
        btnOrigin.className = 'mc-btn mc-btn-emerald';
        btnOrigin.textContent = tr.popupOriginBtn;

        const btnDest = document.createElement('button');
        btnDest.className = 'mc-btn mc-btn-danger';
        btnDest.textContent = tr.popupDestBtn;

        actionsEl.appendChild(btnOrigin);
        actionsEl.appendChild(btnDest);
        wrapper.appendChild(titleEl);
        wrapper.appendChild(addrEl);
        wrapper.appendChild(actionsEl);

        let resolvedPlace: PlaceResult = {
          id: `pin-${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`,
          name: tr.popupDefaultTitle,
          address: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
          coords,
          source: 'pin',
        };

        const popup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
          .setLngLat([coords.lng, coords.lat])
          .setDOMContent(wrapper)
          .addTo(map);
        popupRef.current = popup;

        btnOrigin.addEventListener('click', () => {
          latestRef.current.onSelectOrigin(resolvedPlace);
          popup.remove();
        });
        btnDest.addEventListener('click', () => {
          latestRef.current.onSelectDestination(resolvedPlace);
          popup.remove();
        });

        const place = await reverseGeocode(coords, loc);
        resolvedPlace = place;
        titleEl.textContent = place.name;
        addrEl.textContent = place.address;
      });

      return () => {
        if (modularTimer) window.clearTimeout(modularTimer);
        popupRef.current?.remove();
        map.remove();
        mapRef.current = null;
        styleReadyRef.current = false;
      };
    }, []);

    // Hot-swap theme / 3D-2D / language / custom resource pack cleanly without losing route overlays
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      const src = displaySettings.mapSource ?? 'openfreemap';
      const nextKey = `${theme.id}:${is3D ? '3d' : '2d'}:${locale}:${src}`;
      if (appliedStyleKeyRef.current === nextKey) {
        if (styleReadyRef.current) {
          registerThemeTextures(map, theme);
          threeVoxelRef.current?.syncTheme(theme);
          map.triggerRepaint();
        }
        return;
      }

      appliedStyleKeyRef.current = nextKey;
      styleReadyRef.current = false;
      map.setStyle(buildMapStyle(theme, is3D, locale, src), { diff: false });
      map.easeTo({ pitch: is3D ? 56 : 0, duration: 480 });
    }, [theme, is3D, locale, displaySettings.mapSource]);

    // Animate pulsing beacons and non-water multi-frame resource pack strips (water stays static)
    useEffect(() => {
      const entries = Object.entries(theme.animatedTextures ?? {}).filter(
        (pair): pair is [keyof typeof theme.textures, ImageData[]] =>
          pair[0] !== 'water' && Array.isArray(pair[1]) && pair[1].length > 1,
      );
      if (entries.length === 0) return;

      let tick = 0;
      const timer = window.setInterval(() => {
        if (document.hidden || !styleReadyRef.current) return;
        const map = mapRef.current;
        if (!map) return;
        tick = (tick + 1) % 10000;
        let updated = false;
        for (const [key, frames] of entries) {
          const id = texId(key);
          if (map.hasImage(id)) {
            const frameIdx =
              key === 'roofBeacon'
                ? Math.floor(tick / 3) % frames.length
                : tick % frames.length;
            map.updateImage(id, frames[frameIdx]);
            updated = true;
          }
        }
        if (updated) map.triggerRepaint();
      }, 220);

      return () => window.clearInterval(timer);
    }, [theme]);

    // Update real-time sun/moon directional light & shadows when environment changes
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !styleReadyRef.current) return;
      applyEnvironmentLighting(map, environment, theme);
      map.triggerRepaint();
    }, [environment, theme]);

    // Sync static route & beacons only when origin/destination/route actually changes
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      syncStaticOverlays(map);
    }, [origin, destination, route]);

    // Immediately toggle store names, road names, place names, buildings, and building style
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !styleReadyRef.current) return;
      applyDisplaySettings(map, displaySettings);
      if (typeof (map as any).__craftRebuildBuildings === 'function') {
        (map as any).__craftRebuildBuildings();
      }
      map.triggerRepaint();
    }, [displaySettings]);

    // Sync live player arrow at 60fps without rebuilding the whole route GeoJSON
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      syncLivePlayer(map);
    }, [liveNav.position, liveNav.bearing, liveNav.traveledDistance, liveNav.status]);

    // Silky-smooth 60fps camera follow with exponential damping & shortest-angle bearing smoothing
    useEffect(() => {
      const isFollowing =
        liveNav.followCamera &&
        (liveNav.status === 'simulating' || liveNav.status === 'gps');
      if (!isFollowing) {
        smoothCamRef.current.initialized = false;
        return;
      }

      let rafId = 0;
      let lastTs = performance.now();

      const step = (ts: number) => {
        const map = mapRef.current;
        const s = latestRef.current;
        if (!map || !s.liveNav.followCamera || !s.liveNav.position) {
          smoothCamRef.current.initialized = false;
          return;
        }
        if (s.liveNav.status !== 'simulating' && s.liveNav.status !== 'gps') {
          smoothCamRef.current.initialized = false;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;

        const targetLng = s.liveNav.position.lng;
        const targetLat = s.liveNav.position.lat;
        const targetBearing = s.liveNav.bearing;
        const sc = smoothCamRef.current;

        if (!sc.initialized) {
          const curCenter = map.getCenter();
          const dist = haversineMeters({ lng: curCenter.lng, lat: curCenter.lat }, s.liveNav.position);
          sc.lng = dist > 220 ? targetLng : curCenter.lng;
          sc.lat = dist > 220 ? targetLat : curCenter.lat;
          sc.bearing = map.getBearing();
          sc.initialized = true;
        }

        // Simulation positions are already 60fps-interpolated (zero lag); GPS uses crisp smoothing
        const posAlpha = s.liveNav.status === 'simulating' ? 1 : 1 - Math.exp(-14 * dt);
        const rotAlpha = 1 - Math.exp(-6.5 * dt);
        sc.lng += (targetLng - sc.lng) * posAlpha;
        sc.lat += (targetLat - sc.lat) * posAlpha;

        // Shortest-angle delta so turns around 0°/360° never spin the wrong way
        const deltaB = ((targetBearing - sc.bearing + 540) % 360) - 180;
        sc.bearing += deltaB * rotAlpha;

        const targetPitch = s.is3D ? 58 : 0;
        const curPitch = map.getPitch();
        const nextPitch = curPitch + (targetPitch - curPitch) * (1 - Math.exp(-6.0 * dt));

        const curZoom = map.getZoom();
        const targetZoom = Math.max(curZoom, 16.3);
        const nextZoom = curZoom + (targetZoom - curZoom) * (1 - Math.exp(-4.0 * dt));

        // Update player arrow and camera in the EXACT SAME frame with IDENTICAL coordinates
        // so the screen and player icon stay 100% locked together with zero jitter.
        if (styleReadyRef.current) {
          const playerSrc = map.getSource(SRC_PLAYER) as maplibregl.GeoJSONSource | undefined;
          if (playerSrc) {
            playerSrc.setData({
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  properties: { bearing: sc.bearing },
                  geometry: { type: 'Point', coordinates: [sc.lng, sc.lat] },
                },
              ],
            });
          }
        }

        map.jumpTo({
          center: [sc.lng, sc.lat],
          bearing: sc.bearing,
          pitch: nextPitch,
          zoom: nextZoom,
        });

        rafId = requestAnimationFrame(step);
      };

      rafId = requestAnimationFrame(step);
      return () => cancelAnimationFrame(rafId);
    }, [liveNav.followCamera, liveNav.status]);

    return (
      <div
        ref={containerRef}
        className={`map-container ${!is3D ? 'map-2d-pixel' : ''}`}
        aria-label={TRANSLATIONS[locale].mapAria}
      />
    );
  },
);
