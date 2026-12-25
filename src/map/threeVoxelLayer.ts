import maplibregl, { type CustomLayerInterface, type Map as MapLibreMap } from 'maplibre-gl';
import * as THREE from 'three';
import type { BuildingStyleMode, GameThemePack, TextureMap } from '../types/map';

const M_PER_DEG_LAT = 111320;
const BLOCK_M = 3.0;
const MAX_INSTANCES_PER_MAT = 16000;
const MAX_VOXEL_BUILDINGS = 650;

type BlockMatKey =
  | 'cobble'
  | 'planks'
  | 'brick'
  | 'stone'
  | 'concrete'
  | 'glass'
  | 'litWindow'
  | 'roofOak'
  | 'roofSpruce'
  | 'roofTerracotta'
  | 'roofStone'
  | 'roofHay'
  | 'log';

const MAT_TO_TEX: Record<BlockMatKey, keyof TextureMap> = {
  cobble: 'villageWallCobble',
  planks: 'villageWallPlains',
  brick: 'wallBrick',
  stone: 'bldgBase',
  concrete: 'wallApartment',
  glass: 'wallTower',
  litWindow: 'roofBeacon',
  roofOak: 'villageRoofOak',
  roofSpruce: 'villageRoofSpruce',
  roofTerracotta: 'roofTerracotta',
  roofStone: 'roofStone',
  roofHay: 'villageRoofHay',
  log: 'roofWood',
};

function imageDataToThreeTexture(img: ImageData): THREE.DataTexture {
  const tex = new THREE.DataTexture(
    new Uint8Array(img.data),
    img.width,
    img.height,
    THREE.RGBAFormat,
  );
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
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

export class ThreeVoxelBuildingLayer implements CustomLayerInterface {
  id = 'craft-three-voxels';
  type: 'custom' = 'custom';
  renderingMode: '3d' = '3d';

  private map: MapLibreMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
  private dirLight = new THREE.DirectionalLight(0xfff5e0, 0.78);

  private boxGeo = new THREE.BoxGeometry(BLOCK_M, BLOCK_M, BLOCK_M);
  private materials = new Map<BlockMatKey, THREE.MeshLambertMaterial>();
  private meshes = new Map<BlockMatKey, THREE.InstancedMesh>();
  private dummy = new THREE.Object3D();

  private originLng = 126.9769;
  private originLat = 37.5712;
  private modelMatrix = new THREE.Matrix4();
  private enabled = true;
  private isNight = false;

  constructor(theme: GameThemePack) {
    this.scene.add(this.ambientLight);
    this.dirLight.position.set(120, 180, 260);
    this.scene.add(this.dirLight);
    this.syncTheme(theme);
  }

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: false,
    });
    this.renderer.autoClear = false;
    this.updateOrigin(map.getCenter().lng, map.getCenter().lat);
  }

  onRemove(): void {
    this.disposeMeshes();
    this.boxGeo.dispose();
    for (const mat of this.materials.values()) {
      mat.map?.dispose();
      mat.dispose();
    }
    this.materials.clear();
    this.renderer?.dispose();
    this.renderer = null;
    this.map = null;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  syncTheme(theme: GameThemePack): void {
    this.isNight = theme.id === 'minecraft-night';
    this.ambientLight.intensity = this.isNight ? 0.38 : 0.74;
    this.ambientLight.color.set(this.isNight ? 0x6b82b8 : 0xffffff);
    this.dirLight.intensity = this.isNight ? 0.42 : 0.78;
    this.dirLight.color.set(this.isNight ? 0x9ab8ff : 0xfff7e0);

    (Object.keys(MAT_TO_TEX) as BlockMatKey[]).forEach((key) => {
      const img = theme.textures[MAT_TO_TEX[key]];
      const threeTex = imageDataToThreeTexture(img);
      const existing = this.materials.get(key);
      if (existing) {
        existing.map?.dispose();
        existing.map = threeTex;
        existing.emissive.set(key === 'litWindow' && this.isNight ? 0xffb84d : 0x000000);
        existing.emissiveIntensity = key === 'litWindow' && this.isNight ? 0.85 : 0;
        existing.needsUpdate = true;
      } else {
        const mat = new THREE.MeshLambertMaterial({
          map: threeTex,
          emissive: key === 'litWindow' && this.isNight ? 0xffb84d : 0x000000,
          emissiveIntensity: key === 'litWindow' && this.isNight ? 0.85 : 0,
        });
        this.materials.set(key, mat);
        const mesh = new THREE.InstancedMesh(this.boxGeo, mat, MAX_INSTANCES_PER_MAT);
        mesh.count = 0;
        mesh.frustumCulled = false;
        this.meshes.set(key, mesh);
        this.scene.add(mesh);
      }
    });
  }

  private disposeMeshes(): void {
    for (const mesh of this.meshes.values()) {
      this.scene.remove(mesh);
      mesh.dispose();
    }
    this.meshes.clear();
  }

  private updateOrigin(lng: number, lat: number): void {
    this.originLng = lng;
    this.originLat = lat;
    const merc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    const s = merc.meterInMercatorCoordinateUnits();
    // Map local meters (East=+X, North=+Y, Up=+Z) to MapLibre Mercator (East=+X, South=+Y, Up=+Z)
    this.modelMatrix.makeTranslation(merc.x, merc.y, merc.z);
    this.modelMatrix.scale(new THREE.Vector3(s, -s, s));
  }

  /**
   * Rebuilds all visible buildings as TRUE 3D 1×1×1 Minecraft voxel cubes
   * with world-locked UV textures (zero texture scaling when zooming!).
   */
  rebuildFromMap(buildingStyle: BuildingStyleMode): void {
    const map = this.map;
    if (!map || !this.enabled || map.getZoom() < 14.4) {
      for (const mesh of this.meshes.values()) mesh.count = 0;
      return;
    }

    let features: any[] = [];
    try {
      features = map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' });
    } catch {
      return;
    }

    const center = map.getCenter();
    this.updateOrigin(center.lng, center.lat);

    const mPerDegLng = Math.max(10000, M_PER_DEG_LAT * Math.cos((this.originLat * Math.PI) / 180));
    const dLng = BLOCK_M / mPerDegLng;
    const dLat = BLOCK_M / M_PER_DEG_LAT;

    const counts = new Map<BlockMatKey, number>();
    for (const key of this.meshes.keys()) counts.set(key, 0);

    const placeBlock = (matKey: BlockMatKey, gx: number, gy: number, gz: number) => {
      const mesh = this.meshes.get(matKey);
      if (!mesh) return;
      const idx = counts.get(matKey) ?? 0;
      if (idx >= MAX_INSTANCES_PER_MAT) return;

      const lng = (gx + 0.5) * dLng;
      const lat = (gy + 0.5) * dLat;
      const eastM = (lng - this.originLng) * mPerDegLng;
      const northM = (lat - this.originLat) * M_PER_DEG_LAT;
      const upM = (gz + 0.5) * BLOCK_M;

      this.dummy.position.set(eastM, northM, upM);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);
      counts.set(matKey, idx + 1);
    };

    const bounds = map.getBounds();
    const seen = new Set<string>();
    let builtCount = 0;

    for (let i = 0; i < features.length && builtCount < MAX_VOXEL_BUILDINGS; i++) {
      const f = features[i];
      const geom = f.geometry;
      if (!geom) continue;
      const ring: [number, number][] | null =
        geom.type === 'Polygon'
          ? (geom.coordinates[0] as [number, number][])
          : geom.type === 'MultiPolygon'
            ? (geom.coordinates[0]?.[0] as [number, number][])
            : null;
      if (!ring || ring.length < 4) continue;

      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (let k = 0; k < ring.length; k++) {
        const [lng, lat] = ring[k];
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }

      const cx = (minLng + maxLng) * 0.5;
      const cy = (minLat + maxLat) * 0.5;
      if (
        cx < bounds.getWest() - 0.001 ||
        cx > bounds.getEast() + 0.001 ||
        cy < bounds.getSouth() - 0.001 ||
        cy > bounds.getNorth() + 0.001
      ) {
        continue;
      }

      const key = `${Math.round(cx * 4500)}:${Math.round(cy * 4500)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      builtCount++;

      const rawH = Number(f.properties?.render_height ?? f.properties?.height ?? 9);
      const h = hash2(cx * 1000, cy * 1000);
      const isVillage = buildingStyle === 'village' || buildingStyle === 'village-models';

      const gx0 = Math.floor(minLng / dLng);
      const gx1 = Math.min(gx0 + 9, Math.ceil(maxLng / dLng));
      const gy0 = Math.floor(minLat / dLat);
      const gy1 = Math.min(gy0 + 9, Math.ceil(maxLat / dLat));

      const cells = new Set<string>();
      const cellList: Array<[number, number]> = [];
      for (let gy = gy0; gy < gy1; gy++) {
        for (let gx = gx0; gx < gx1; gx++) {
          if (pointInRing((gx + 0.5) * dLng, (gy + 0.5) * dLat, ring)) {
            cells.add(`${gx},${gy}`);
            cellList.push([gx, gy]);
          }
        }
      }
      if (cellList.length === 0) {
        const cgx = Math.floor(cx / dLng);
        const cgy = Math.floor(cy / dLat);
        cells.add(`${cgx},${cgy}`);
        cellList.push([cgx, cgy]);
      }

      const layersZ = isVillage
        ? Math.max(2, Math.min(4, Math.round(rawH / (BLOCK_M * 1.6))))
        : Math.max(2, Math.min(14, Math.round(rawH / BLOCK_M)));

      const wallMat: BlockMatKey = isVillage
        ? h < 0.55
          ? 'planks'
          : 'cobble'
        : h < 0.35
          ? 'concrete'
          : h < 0.65
            ? 'brick'
            : h < 0.85
              ? 'stone'
              : 'planks';
      const roofMat: BlockMatKey = isVillage
        ? h < 0.45
          ? 'roofOak'
          : h < 0.78
            ? 'roofSpruce'
            : 'roofHay'
        : h < 0.35
          ? 'roofStone'
          : h < 0.7
            ? 'roofTerracotta'
            : 'roofOak';

      for (let c = 0; c < cellList.length; c++) {
        const [gx, gy] = cellList[c];
        const hasN = cells.has(`${gx},${gy + 1}`);
        const hasS = cells.has(`${gx},${gy - 1}`);
        const hasE = cells.has(`${gx + 1},${gy}`);
        const hasW = cells.has(`${gx - 1},${gy}`);
        const isEdge = !hasN || !hasS || !hasE || !hasW;
        const isCorner = (!hasN || !hasS) && (!hasE || !hasW);

        if (isEdge) {
          // Ground foundation block
          placeBlock('cobble', gx, gy, 0);
          // Upper exterior wall blocks (with real corner pillars & window cubes!)
          for (let gz = 1; gz < layersZ; gz++) {
            if (isCorner && isVillage) {
              placeBlock('log', gx, gy, gz);
            } else if (!isCorner && gz % 2 === 1 && (gx + gy) % 2 === 0) {
              placeBlock(this.isNight && hash2(gx + gz, gy) < 0.6 ? 'litWindow' : 'glass', gx, gy, gz);
            } else {
              placeBlock(wallMat, gx, gy, gz);
            }
          }
        }
        // Top roof block (stepped 1 block higher on interior cells for pitched Minecraft roof!)
        placeBlock(roofMat, gx, gy, isEdge ? layersZ : layersZ + 1);
      }
    }

    for (const [key, mesh] of this.meshes.entries()) {
      mesh.count = counts.get(key) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    map.triggerRepaint();
  }

  render(_gl: WebGLRenderingContext, options: any): void {
    if (!this.renderer || !this.enabled || !this.map || this.map.getZoom() < 14.4) return;
    const rawMatrix: number[] | Float64Array | Float32Array =
      options?.defaultProjectionData?.mainMatrix ?? options;
    if (!rawMatrix || rawMatrix.length < 16) return;

    const proj = new THREE.Matrix4().fromArray(rawMatrix as number[]);
    this.camera.projectionMatrix = proj.multiply(this.modelMatrix);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
  }
}
