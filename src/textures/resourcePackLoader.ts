import JSZip from 'jszip';
import type { TextureMap } from '../types/map';

export interface LoadedResourcePack {
  name: string;
  matchedBlocks: number;
  overrides: Partial<Record<keyof TextureMap, ImageData>>;
  animatedOverrides: Partial<Record<keyof TextureMap, ImageData[]>>;
}

interface BlockMappingRule {
  target: keyof TextureMap;
  /** Candidate Minecraft block PNG filenames (without .png), ordered by priority */
  candidates: string[];
  /** Optional multiply tint for grayscale Minecraft biome textures (grass, leaves, water) */
  tintHex?: string;
}

/**
 * Maps standard Minecraft Java Edition `assets/minecraft/textures/block/*.png`
 * filenames to CraftNavi's unified `TextureMap` keys.
 * Also supports legacy `textures/blocks/*.png` packs.
 */
const BLOCK_MAPPINGS: BlockMappingRule[] = [
  // Terrain & Biomes
  { target: 'grass', candidates: ['grass_block_top', 'grass_top'], tintHex: '#79c05a' },
  { target: 'grassWild', candidates: ['grass_block_top', 'grass_top'], tintHex: '#86c963' },
  { target: 'park', candidates: ['moss_block', 'grass_block_top'], tintHex: '#71bf54' },
  { target: 'forest', candidates: ['oak_leaves', 'spruce_leaves', 'dark_oak_leaves', 'leaves_oak'], tintHex: '#59ae30' },
  { target: 'water', candidates: ['water_still'], tintHex: '#3f76e4' },
  { target: 'sand', candidates: ['sand'] },
  { target: 'farmland', candidates: ['farmland_moist', 'farmland'] },
  { target: 'residential', candidates: ['coarse_dirt', 'grass_block_top'], tintHex: '#8ab36e' },
  { target: 'commercial', candidates: ['smooth_stone', 'stone_bricks', 'andesite'] },
  { target: 'industrial', candidates: ['gravel', 'tuff', 'basalt_top'] },

  // Roads, Rails & Bridges
  { target: 'roadHighway', candidates: ['deepslate', 'blackstone', 'gray_concrete'] },
  { target: 'roadPrimary', candidates: ['andesite', 'stone', 'light_gray_concrete'] },
  { target: 'roadMinor', candidates: ['cobblestone', 'mossy_cobblestone'] },
  { target: 'roadPath', candidates: ['dirt_path_top', 'grass_path_top', 'dirt'] },
  { target: 'rail', candidates: ['rail', 'rail_normal'] },
  { target: 'bridgeDeck', candidates: ['spruce_planks', 'oak_planks', 'planks_spruce'] },

  // Modular Building Foundation & Walls
  { target: 'bldgBase', candidates: ['cobblestone', 'polished_andesite', 'stone_bricks'] },
  { target: 'wallWood', candidates: ['oak_planks', 'spruce_planks', 'planks_oak'] },
  { target: 'wallBrick', candidates: ['bricks', 'brick'] },
  { target: 'wallHall', candidates: ['stone_bricks', 'smooth_sandstone', 'stonebrick'] },
  { target: 'wallApartment', candidates: ['diorite', 'calcite', 'white_concrete', 'smooth_stone'] },
  { target: 'wallTower', candidates: ['quartz_block_side', 'quartz_block', 'light_blue_stained_glass', 'glass'] },
  { target: 'wallCrown', candidates: ['polished_andesite', 'iron_block', 'smooth_stone'] },
  { target: 'wallShop', candidates: ['birch_planks', 'terracotta', 'oak_planks'] },
  { target: 'wallHospital', candidates: ['white_concrete', 'quartz_block_side', 'snow'] },
  { target: 'wallSchool', candidates: ['red_nether_bricks', 'bricks', 'granite'] },
  { target: 'wallIndustrial', candidates: ['iron_block', 'gray_concrete', 'basalt_side'] },
  { target: 'wallGoldTower', candidates: ['gold_block', 'yellow_terracotta', 'honeycomb_block'] },

  // Windowless Roofs
  { target: 'roofWood', candidates: ['dark_oak_planks', 'spruce_planks', 'planks_big_oak'] },
  { target: 'roofTerracotta', candidates: ['terracotta', 'red_terracotta', 'hardened_clay'] },
  { target: 'roofGiwa', candidates: ['deepslate_tiles', 'polished_deepslate', 'gray_terracotta'] },
  { target: 'roofStone', candidates: ['smooth_stone', 'stone_bricks', 'stone'] },
  { target: 'roofConcrete', candidates: ['light_gray_concrete', 'andesite', 'smooth_stone'] },
  { target: 'roofQuartz', candidates: ['quartz_block_top', 'quartz_block', 'white_concrete'] },
  { target: 'roofBeacon', candidates: ['sea_lantern', 'glowstone', 'beacon'] },
  { target: 'roofHospital', candidates: ['white_concrete', 'snow', 'quartz_block_top'] },
  { target: 'roofMetal', candidates: ['iron_block', 'polished_basalt_side', 'gray_concrete'] },
  { target: 'roofCopper', candidates: ['oxidized_copper', 'weathered_copper', 'prismarine_bricks'] },

  // Authentic Minecraft Villager Village Blocks
  { target: 'villageWallPlains', candidates: ['oak_planks', 'planks_oak'] },
  { target: 'villageWallWhite', candidates: ['white_terracotta', 'stripped_birch_log', 'calcite', 'birch_planks'] },
  { target: 'villageWallCobble', candidates: ['cobblestone', 'mossy_cobblestone'] },
  { target: 'villageWallSand', candidates: ['smooth_sandstone', 'sandstone', 'cut_sandstone'] },
  { target: 'villageRoofOak', candidates: ['oak_planks', 'planks_oak'] },
  { target: 'villageRoofSpruce', candidates: ['spruce_planks', 'planks_spruce'] },
  { target: 'villageRoofCobble', candidates: ['cobblestone', 'stone_bricks'] },
  { target: 'villageRoofHay', candidates: ['hay_block_side', 'hay_block_top'] },
  { target: 'villageRoofSand', candidates: ['cut_sandstone', 'sandstone_top', 'sandstone'] },
  { target: 'villageRoofSnow', candidates: ['snow', 'powder_snow'] },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function decodePngBlobToFrames(
  blob: Blob,
  targetSize: number,
  tintHex?: string,
): Promise<ImageData[]> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        URL.revokeObjectURL(url);
        const frameSize = img.naturalWidth;
        if (frameSize <= 0 || img.naturalHeight <= 0) {
          reject(new Error('Invalid texture image dimensions'));
          return;
        }

        // Detect Minecraft vertical animation strips (e.g. water_still.png, lava_still.png, sea_lantern.png)
        const isVerticalStrip =
          img.naturalHeight >= frameSize * 2 && img.naturalHeight % frameSize === 0;
        const frameCount = isVerticalStrip
          ? Math.min(32, Math.floor(img.naturalHeight / frameSize))
          : 1;
        const srcSize = Math.min(img.naturalWidth, img.naturalHeight);

        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.imageSmoothingEnabled = false;

        const tintRgb = tintHex ? parseHexRgb(tintHex) : null;
        const frames: ImageData[] = [];

        for (let f = 0; f < frameCount; f++) {
          ctx.clearRect(0, 0, targetSize, targetSize);
          ctx.drawImage(
            img,
            0,
            isVerticalStrip ? f * frameSize : 0,
            srcSize,
            srcSize,
            0,
            0,
            targetSize,
            targetSize,
          );
          const data = ctx.getImageData(0, 0, targetSize, targetSize);
          if (tintRgb) {
            const [tr, tg, tb] = tintRgb;
            const d = data.data;
            for (let i = 0; i < d.length; i += 4) {
              if (d[i + 3] === 0) continue;
              d[i] = Math.round((d[i] * tr) / 255);
              d[i + 1] = Math.round((d[i + 1] * tg) / 255);
              d[i + 2] = Math.round((d[i + 2] * tb) / 255);
              if (tintHex === '#3f76e4') {
                // Ensure water is opaque so terrain beneath doesn't bleed through
                d[i + 3] = 255;
              }
            }
          }
          frames.push(data);
        }

        resolve(frames);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode PNG texture'));
    };
    img.src = url;
  });
}

function indexBlockPngs(zip: JSZip): Map<string, JSZip.JSZipObject> {
  const map = new Map<string, JSZip.JSZipObject>();
  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const normalized = relativePath.replace(/\\/g, '/').toLowerCase();
    const match = normalized.match(/(?:^|\/)textures\/blocks?\/([a-z0-9_]+)\.png$/);
    if (match && match[1]) {
      // Prefer modern `textures/block/` over legacy `textures/blocks/`
      const name = match[1];
      const isModern = normalized.includes('/textures/block/');
      if (!map.has(name) || isModern) {
        map.set(name, entry);
      }
    }
  });
  return map;
}

export async function loadMinecraftResourcePackZip(file: File): Promise<LoadedResourcePack> {
  const zip = await JSZip.loadAsync(file);
  const blockIndex = indexBlockPngs(zip);

  const overrides: Partial<Record<keyof TextureMap, ImageData>> = {};
  const animatedOverrides: Partial<Record<keyof TextureMap, ImageData[]>> = {};
  const uniqueMatchedPngs = new Set<string>();

  for (const rule of BLOCK_MAPPINGS) {
    let matchedName: string | null = null;
    let entry: JSZip.JSZipObject | undefined;
    for (const candidate of rule.candidates) {
      const found = blockIndex.get(candidate);
      if (found) {
        matchedName = candidate;
        entry = found;
        break;
      }
    }
    if (!entry || !matchedName) continue;

    try {
      const blob = await entry.async('blob');
      // Use unified 64×64 output (4× on standard 16×16 packs, crisp nearest-neighbor)
      const frames = await decodePngBlobToFrames(blob, 64, rule.tintHex);
      if (frames.length === 0) continue;
      overrides[rule.target] = frames[0];
      if (frames.length > 1 && rule.target !== 'water') {
        animatedOverrides[rule.target] = frames;
      }
      uniqueMatchedPngs.add(matchedName);
    } catch {
      // Skip unreadable entries gracefully
    }
  }

  const matchedBlocks = uniqueMatchedPngs.size;
  if (matchedBlocks === 0) {
    throw new Error('NO_MINECRAFT_TEXTURES');
  }

  const cleanName = file.name.replace(/\.(zip|jar)$/i, '');
  return {
    name: cleanName,
    matchedBlocks,
    overrides,
    animatedOverrides,
  };
}

const IDB_NAME = 'craftnavi_resource_pack_db';
const IDB_STORE = 'packs';
const IDB_KEY = 'active_pack';

function openPackDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveResourcePackFile(file: File): Promise<void> {
  try {
    const buf = await file.arrayBuffer();
    const db = await openPackDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ name: file.name, buffer: buf }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB quota or private-mode errors
  }
}

export async function loadSavedResourcePack(): Promise<LoadedResourcePack | null> {
  try {
    const db = await openPackDB();
    const record = await new Promise<{ name: string; buffer: ArrayBuffer } | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record?.buffer || !record?.name) return null;
    const file = new File([record.buffer], record.name);
    return await loadMinecraftResourcePackZip(file);
  } catch {
    return null;
  }
}

export async function clearSavedResourcePack(): Promise<void> {
  try {
    const db = await openPackDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
