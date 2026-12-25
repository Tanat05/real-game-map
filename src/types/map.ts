export interface Coordinates {
  lng: number;
  lat: number;
}

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  category?: string;
  coords: Coordinates;
  source: 'landmark' | 'nominatim' | 'photon' | 'pin';
}

export type TravelMode = 'driving' | 'walking' | 'cycling';

export type ManeuverIcon =
  | 'depart'
  | 'arrive'
  | 'straight'
  | 'slight-left'
  | 'left'
  | 'sharp-left'
  | 'slight-right'
  | 'right'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'ramp-left'
  | 'ramp-right';

export interface RouteStep {
  index: number;
  instruction: string;
  streetName?: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuver: ManeuverIcon;
  location: Coordinates;
  /** Distance from route start where this step starts */
  startDistanceMeters: number;
  /** Distance from route start where this step ends */
  endDistanceMeters: number;
  /** Raw geometry start index in RouteData.geometry */
  shapeIndex: number;
}

export interface RouteData {
  origin: PlaceResult;
  destination: PlaceResult;
  mode: TravelMode;
  provider: 'valhalla' | 'osrm';
  distanceMeters: number;
  durationSeconds: number;
  geometry: [number, number][]; // [lng, lat]
  cumulativeDistances: number[];
  steps: RouteStep[];
}

export type ThemeId =
  | 'minecraft-overworld'
  | 'minecraft-night';

export type TimeOfDayMode = 'auto' | 'day' | 'night';

export interface TextureMap {
  grass: string;
  grassWild: string;
  forest: string;
  park: string;
  water: string;
  sand: string;
  farmland: string;
  residential: string;
  commercial: string;
  industrial: string;
  roadHighway: string;
  roadPrimary: string;
  roadMinor: string;
  roadPath: string;
  rail: string;
  bridgeDeck: string;
  // Modular building foundation & walls
  bldgBase: string;
  wallWood: string;
  wallBrick: string;
  wallHall: string;
  wallApartment: string;
  wallTower: string;
  wallCrown: string;
  // Purpose-specific & landmark walls
  wallShop: string;
  wallHospital: string;
  wallSchool: string;
  wallIndustrial: string;
  wallGoldTower: string;
  // Windowless roofs (zero windows on roofs!)
  roofWood: string;
  roofTerracotta: string;
  roofGiwa: string;
  roofStone: string;
  roofConcrete: string;
  roofQuartz: string;
  roofBeacon: string;
  roofHospital: string;
  roofMetal: string;
  roofCopper: string;
  // Authentic Minecraft Villager Village textures
  villageWallPlains: string;
  villageWallWhite: string;
  villageWallCobble: string;
  villageWallSand: string;
  villageRoofOak: string;
  villageRoofSpruce: string;
  villageRoofCobble: string;
  villageRoofHay: string;
  villageRoofSand: string;
  villageRoofSnow: string;
}

export interface ThemePalette {
  bgFallback: string;
  waterLine: string;
  roadCasing: string;
  bridgeCasing: string;
  highwayLineMark: string;
  primaryLineMark: string;
  routeCasing: string;
  routeCore: string;
  routeGlow: string;
  routePassed: string;
  labelText: string;
  labelHalo: string;
  labelSubText: string;
  poiText: string;
  poiHalo: string;
  boundary: string;
  lightColor: string;
  lightIntensity: number;
  lightPosition: [number, number, number];
  skyAtmosphere: string;
  uiAccent: string;
  uiAccentDark: string;
  uiAccentText: string;
}

export interface GameThemePack {
  id: ThemeId;
  name: string;
  shortName: string;
  slotNumber: number;
  description: string;
  isDark: boolean;
  swatchColors: [string, string, string];
  palette: ThemePalette;
  textures: Record<keyof TextureMap, ImageData>;
  animatedTextures?: Partial<Record<keyof TextureMap, ImageData[]>>;
}

export type NavigationStatus = 'idle' | 'gps' | 'simulating' | 'paused' | 'arrived';

export type SimulationSpeed = 1 | 2 | 4;

export interface LiveNavState {
  status: NavigationStatus;
  position: Coordinates | null;
  bearing: number;
  currentStepIndex: number;
  distanceToNextTurn: number;
  traveledDistance: number;
  remainingDistance: number;
  remainingSeconds: number;
  speedMetersPerSec: number;
  followCamera: boolean;
}

export type BuildingStyleMode = 'blocks' | 'village' | 'village-models';

export type MapDataSource = 'openfreemap' | 'osm-raster' | 'esri-satellite';

export interface MapDisplaySettings {
  showStoreNames: boolean;
  showRoadNames: boolean;
  showPlaceNames: boolean;
  showBuildings: boolean;
  buildingStyle: BuildingStyleMode;
  mapSource: MapDataSource;
}

export const DEFAULT_DISPLAY_SETTINGS: MapDisplaySettings = {
  showStoreNames: true,
  showRoadNames: true,
  showPlaceNames: true,
  showBuildings: true,
  buildingStyle: 'blocks',
  mapSource: 'openfreemap',
};
