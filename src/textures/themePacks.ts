import type { GameThemePack, TextureMap, ThemeId } from '../types/map';
import {
  drawBeaconBlock,
  drawGiwaRoof,
  drawModularWall,
  drawShingleRoof,
  drawSlabRoof,
  PixelGrid,
} from './pixelCanvas';

function makeRailTexture(
  bedColors: string[],
  wood: string,
  woodDark: string,
  steel: string,
  steelBright: string,
  seed: number,
): ImageData {
  const g = new PixelGrid(16);
  g.scatter(bedColors, seed, 1);
  for (let y = 1; y < 16; y += 4) {
    g.rect(1, y, 14, 2, wood);
    g.rect(1, y + 1, 14, 1, woodDark);
  }
  g.rect(3, 0, 2, 16, steel);
  g.rect(3, 0, 1, 16, steelBright);
  g.rect(11, 0, 2, 16, steel);
  g.rect(11, 0, 1, 16, steelBright);
  return g.toImageData(64);
}

/**
 * Generates an authentic Minecraft-style `water_still` / `lava_still` animation.
 * Unlike a conveyor-belt vertical scroll, real Minecraft still water slowly breathes
 * and morphs soft organic caustic bands in place across a seamless periodic loop.
 */
function makeLiquidFrames(
  palette: string[],
  ripple: string,
  seed: number,
  highlight: string,
  frameCount = 16,
): ImageData[] {
  const size = 16;
  const targetSize = 64;
  const scale = targetSize / size;

  const parseRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  // Ordered dark -> mid -> light -> highlight tones
  const ramp: [number, number, number][] = [
    parseRgb(palette[0]),
    parseRgb(palette[1] ?? palette[0]),
    parseRgb(palette[3] ?? palette[2] ?? palette[0]),
    parseRgb(ripple),
    parseRgb(highlight),
  ];

  const TAU = Math.PI * 2;
  const phase = (seed % 17) * 0.37;
  const frames: ImageData[] = [];

  for (let f = 0; f < frameCount; f++) {
    const t = (f / frameCount) * TAU;
    const frame16 = new Uint8ClampedArray(size * size * 4);

    for (let y = 0; y < size; y++) {
      const ny = (y / size) * TAU;
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * TAU;

        // Smooth toroidal interference field: wraps seamlessly across X, Y, and Time
        const w1 = Math.sin(nx * 1 + ny * 2 - t + phase);
        const w2 = Math.cos(nx * 2 - ny * 1 + t + phase * 1.3);
        const w3 = Math.sin(nx * 1 - ny * 1 - t * 2 + phase * 0.7);
        const w4 = Math.cos(ny * 2 + t + Math.sin(nx + t) * 0.65);

        // Combine into [0, 1] with gentle cellular/caustic contrast
        const val = (w1 * 0.28 + w2 * 0.26 + w3 * 0.2 + w4 * 0.26) * 0.5 + 0.5;

        // Subtle deterministic grain so each block feels textured like Minecraft pixels
        const grain = ((x * 37 + y * 91 + seed * 13) & 15) / 15;
        const v = val + (grain - 0.5) * 0.08;

        let idx = 1;
        if (v < 0.28) idx = 0;
        else if (v < 0.53) idx = 1;
        else if (v < 0.72) idx = 2;
        else if (v < 0.87) idx = 3;
        else idx = 4;

        const [r, g, b] = ramp[idx];
        const di = (y * size + x) * 4;
        frame16[di] = r;
        frame16[di + 1] = g;
        frame16[di + 2] = b;
        frame16[di + 3] = 255;
      }
    }

    // Nearest-neighbor 4× upscale to unified 64×64 Minecraft block scale
    const out = new Uint8ClampedArray(targetSize * targetSize * 4);
    for (let y = 0; y < targetSize; y++) {
      const sy = Math.floor(y / scale);
      for (let x = 0; x < targetSize; x++) {
        const sx = Math.floor(x / scale);
        const si = (sy * size + sx) * 4;
        const di = (y * targetSize + x) * 4;
        out[di] = frame16[si];
        out[di + 1] = frame16[si + 1];
        out[di + 2] = frame16[si + 2];
        out[di + 3] = frame16[si + 3];
      }
    }

    frames.push(new ImageData(out, targetSize, targetSize));
  }

  return frames;
}

/** Generates a 4-frame softly pulsing Sea Lantern / Beacon roof animation */
function makeBeaconFrames(
  outer: string,
  mid: string,
  core: string,
  center: string,
): ImageData[] {
  const steps: Array<[string, string, string, string]> = [
    [outer, mid, core, center],
    [outer, mid, mid, core],
    [outer, core, core, center],
    [outer, mid, core, center],
  ];
  return steps.map(([o, m, c, ct]) => {
    const g = new PixelGrid(16);
    drawBeaconBlock(g, o, m, c, ct);
    return g.toImageData(64);
  });
}

interface ModularStyleConfig {
  seed: number;
  baseCobble: string[];
  baseMortar: string;
  // Wood cottage
  woodPlanks: string[];
  woodSeam: string;
  woodHighlight: string;
  woodPilaster: string;
  woodPilasterShade: string;
  // Brick villa
  brickColors: string[];
  brickMortar: string;
  brickHighlight: string;
  brickPilaster: string;
  brickPilasterShade: string;
  // Civic / Palace hall
  hallColors: string[];
  hallMortar: string;
  hallHighlight: string;
  hallPilaster: string;
  hallPilasterShade: string;
  // Korean Apartment
  aptColors: string[];
  aptMortar: string;
  aptHighlight: string;
  aptPilaster: string;
  aptPilasterShade: string;
  // Skyscraper Tower
  towerWall: string;
  towerSlab: string;
  towerHighlight: string;
  towerPilaster: string;
  towerPilasterShade: string;
  // Crown / penthouse
  crownColors: string[];
  crownMortar: string;
  // Glass & Night lighting
  frameColor: string;
  sillColor: string;
  glassColors: string[];
  glintColor: string;
  glassDark: string;
  litChance?: number;
  litColors?: string[];
  // Windowless roofs
  roofWoodColors: string[];
  roofWoodSeam: string;
  roofWoodHi: string;
  roofTerraColors: string[];
  roofTerraSeam: string;
  roofTerraHi: string;
  roofGiwaBase: string;
  roofGiwaRidge: string;
  roofGiwaValley: string;
  roofGiwaHi: string;
  roofStoneColors: string[];
  roofStoneSeam: string;
  roofStoneHi: string;
  roofConcColors: string[];
  roofConcSeam: string;
  roofConcHi: string;
  roofQuartzColors: string[];
  roofQuartzSeam: string;
  roofQuartzHi: string;
  beaconOuter: string;
  beaconMid: string;
  beaconCore: string;
  beaconCenter: string;
}

function buildModularBuildingTextures(cfg: ModularStyleConfig) {
  const s = cfg.seed;

  // Ground foundation (windowless cobblestone/stone plinth)
  const bldgBase = new PixelGrid(16);
  bldgBase.cobblestone(cfg.baseCobble, cfg.baseMortar, s + 1);

  // Small House: Oak/spruce planks + timber corner beams + small framed windows
  const wallWood = new PixelGrid(32);
  wallWood.planks(cfg.woodPlanks, cfg.woodSeam, cfg.woodHighlight, s + 2);
  drawModularWall(wallWood, {
    slabColor: cfg.woodPilasterShade,
    slabHighlight: cfg.woodPilaster,
    pilasterColor: cfg.woodPilaster,
    pilasterShade: cfg.woodPilasterShade,
    frameColor: cfg.woodPilasterShade,
    sillColor: cfg.sillColor,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 2,
    cols: 2,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: cfg.litChance,
    litColors: cfg.litColors,
    seed: s + 3,
  });

  // Townhouse / Villa: Red brick masonry + stone sills + neat 2×2 square windows
  const wallBrick = new PixelGrid(32);
  wallBrick.bricks(cfg.brickColors, cfg.brickMortar, s + 4, 8, 4, cfg.brickHighlight);
  drawModularWall(wallBrick, {
    slabColor: cfg.brickPilaster,
    slabHighlight: cfg.sillColor,
    pilasterColor: cfg.brickPilaster,
    pilasterShade: cfg.brickPilasterShade,
    frameColor: cfg.frameColor,
    sillColor: cfg.sillColor,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 2,
    cols: 2,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: cfg.litChance,
    litColors: cfg.litColors,
    seed: s + 5,
  });

  // Civic / Palace Hall: Stone/plaster walls + classical column pilasters (2×2 square grid)
  const wallHall = new PixelGrid(32);
  wallHall.bricks(cfg.hallColors, cfg.hallMortar, s + 6, 8, 8, cfg.hallHighlight);
  drawModularWall(wallHall, {
    slabColor: cfg.hallPilaster,
    slabHighlight: cfg.hallHighlight,
    pilasterColor: cfg.hallPilaster,
    pilasterShade: cfg.hallPilasterShade,
    frameColor: cfg.frameColor,
    sillColor: cfg.hallHighlight,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 2,
    cols: 2,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: cfg.litChance,
    litColors: cfg.litColors,
    seed: s + 7,
  });

  // Korean Apartment: Smooth stone/diorite courses + tidy rhythmic windows
  const wallApartment = new PixelGrid(32);
  wallApartment.bricks(cfg.aptColors, cfg.aptMortar, s + 8, 8, 4, cfg.aptHighlight);
  drawModularWall(wallApartment, {
    slabColor: cfg.aptPilaster,
    slabHighlight: cfg.aptHighlight,
    pilasterColor: cfg.aptPilaster,
    pilasterShade: cfg.aptPilasterShade,
    frameColor: cfg.frameColor,
    sillColor: cfg.aptHighlight,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 4,
    cols: 4,
    winW: 3,
    winH: 3,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: cfg.litChance,
    litColors: cfg.litColors,
    seed: s + 9,
  });

  // Skyscraper Tower: Quartz/steel mullions + crisp framed glass bays
  const wallTower = new PixelGrid(32);
  wallTower.fill(cfg.towerWall);
  drawModularWall(wallTower, {
    slabColor: cfg.towerSlab,
    slabHighlight: cfg.towerHighlight,
    pilasterColor: cfg.towerPilaster,
    pilasterShade: cfg.towerPilasterShade,
    frameColor: cfg.towerPilasterShade,
    sillColor: cfg.towerHighlight,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 4,
    cols: 4,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: cfg.litChance,
    litColors: cfg.litColors,
    seed: s + 10,
  });

  // Rooftop mechanical / stairwell crown block (windowless!)
  const wallCrown = new PixelGrid(16);
  wallCrown.bricks(cfg.crownColors, cfg.crownMortar, s + 11, 8, 4);
  // Subtle louver vent stripes
  wallCrown.rect(3, 5, 10, 1, cfg.crownMortar);
  wallCrown.rect(3, 7, 10, 1, cfg.crownMortar);
  wallCrown.rect(3, 9, 10, 1, cfg.crownMortar);

  // --- PURPOSE-SPECIFIC & LANDMARK WALLS ---
  const isNight = cfg.seed >= 200 && cfg.seed < 300;
  const isNether = cfg.seed >= 300 && cfg.seed < 400;

  // Retail / Restaurant Shopfront: warm lower display windows + striped awning
  const wallShop = new PixelGrid(32);
  wallShop.bricks(cfg.woodPlanks, cfg.woodSeam, s + 21, 8, 4, cfg.woodHighlight);
  drawModularWall(wallShop, {
    slabColor: cfg.sillColor,
    slabHighlight: cfg.towerHighlight,
    pilasterColor: cfg.woodPilaster,
    pilasterShade: cfg.woodPilasterShade,
    frameColor: cfg.woodPilasterShade,
    sillColor: cfg.sillColor,
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 2,
    cols: 2,
    winW: 6,
    winH: 6,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: isNight ? 0.72 : isNether ? 0.65 : 0.0,
    litColors: cfg.litColors,
    seed: s + 22,
  });
  // Striped retail awning banner across the middle
  for (let x = 0; x < 32; x++) {
    const stripe = Math.floor(x / 4) % 2 === 0;
    const c1 = isNether ? '#d9531e' : isNight ? '#8c2d25' : '#d6453a';
    const c2 = isNether ? '#3b1c14' : isNight ? '#c2b9ad' : '#f7f4ec';
    wallShop.rect(x, 14, 1, 3, stripe ? c1 : c2);
    wallShop.rect(x, 17, 1, 1, stripe ? '#751f19' : '#c4bdb0');
  }

  // Hospital: bright crisp clinical white quartz/plaster facade (4×4 square grid)
  const wallHospital = new PixelGrid(32);
  wallHospital.fill(isNight ? '#384354' : isNether ? '#473d40' : '#f2f5f7');
  drawModularWall(wallHospital, {
    slabColor: isNight ? '#273140' : isNether ? '#332b2e' : '#d4dde3',
    slabHighlight: isNight ? '#4d5c73' : isNether ? '#615257' : '#ffffff',
    pilasterColor: isNight ? '#2f3a4a' : isNether ? '#3d3336' : '#dfe7ec',
    pilasterShade: isNight ? '#1f2633' : isNether ? '#292124' : '#b8c6cf',
    frameColor: isNight ? '#1b222e' : '#53778f',
    sillColor: isNight ? '#4b596e' : '#ffffff',
    glassColors: isNight ? ['#1d2d42', '#263a54'] : isNether ? ['#45251a', '#592f1e'] : ['#7bd0eb', '#62b8d4'],
    glintColor: '#e6faff',
    glassDark: '#2c7794',
    rows: 4,
    cols: 4,
    winW: 3,
    winH: 3,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: isNight ? 0.65 : isNether ? 0.55 : 0.0,
    litColors: ['#fff4b8', '#99ecff'],
    seed: s + 23,
  });

  // School: warm classic red/ochre academic brick facade (2×2 square grid)
  const wallSchool = new PixelGrid(32);
  wallSchool.bricks(
    isNight
      ? ['#5c3828', '#523123', '#663f2d']
      : isNether
        ? ['#5c2824', '#4f221e', '#692f2a']
        : ['#b8643c', '#ab5a35', '#c46f45'],
    isNight ? '#33241d' : '#dfd7c8',
    s + 24,
    8,
    4,
  );
  drawModularWall(wallSchool, {
    slabColor: isNight ? '#3c3631' : '#e8e0cf',
    slabHighlight: isNight ? '#595048' : '#faf6ed',
    pilasterColor: isNight ? '#423b35' : '#dfd7c5',
    pilasterShade: isNight ? '#2b2622' : '#b5aa96',
    frameColor: '#4f3a2e',
    sillColor: isNight ? '#635b52' : '#f5efe4',
    glassColors: cfg.glassColors,
    glintColor: cfg.glintColor,
    glassDark: cfg.glassDark,
    rows: 2,
    cols: 2,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: isNight ? 0.35 : 0.0,
    litColors: ['#ffe48a'],
    seed: s + 25,
  });

  // Industrial / Factory: dark corrugated steel + high clerestory vents
  const wallIndustrial = new PixelGrid(32);
  for (let x = 0; x < 32; x++) {
    const col = x % 4 === 0
      ? isNight ? '#22262e' : '#4a5059'
      : x % 4 === 1
        ? isNight ? '#3b414d' : '#7b828c'
        : isNight ? '#2e333d' : '#656c75';
    wallIndustrial.rect(x, 0, 1, 32, col);
  }
  // Caution hazard stripe near foundation
  for (let x = 0; x < 32; x++) {
    wallIndustrial.rect(x, 28, 1, 3, Math.floor(x / 4) % 2 === 0 ? '#e8b62c' : '#26292e');
  }
  // High clerestory narrow windows
  for (let x = 2; x < 30; x += 6) {
    wallIndustrial.rect(x, 5, 4, 4, isNight ? '#222e3d' : '#3a4a54');
    wallIndustrial.rect(x + 1, 6, 2, 2, isNight ? '#ffe07a' : '#85bfd4');
  }

  // Iconic 63-Building Golden Reflective Glass Tower
  const wallGoldTower = new PixelGrid(32);
  wallGoldTower.fill(isNight ? '#594218' : '#b88a28');
  drawModularWall(wallGoldTower, {
    slabColor: isNight ? '#75561c' : '#d9a938',
    slabHighlight: isNight ? '#ad832d' : '#ffe27a',
    pilasterColor: isNight ? '#8c6821' : '#e0b341',
    pilasterShade: isNight ? '#42300e' : '#876214',
    frameColor: '#593e0c',
    sillColor: '#ffd966',
    glassColors: isNight
      ? ['#6b4c14', '#855f19', '#4f380e']
      : ['#f2c249', '#e3ad30', '#ffd666'],
    glintColor: '#fff8cf',
    glassDark: '#9e7016',
    rows: 4,
    cols: 4,
    winW: 4,
    winH: 4,
    pilasterWidth: 2,
    slabHeight: 2,
    litChance: isNight ? 0.58 : 0.0,
    litColors: ['#fff2a6', '#ffcb47'],
    seed: s + 26,
  });

  // --- ADDITIONAL WINDOWLESS ROOFS ---
  // Hospital red-cross helipad roof
  const roofHospital = new PixelGrid(16);
  drawSlabRoof(
    roofHospital,
    isNight ? ['#3b424f', '#333a45'] : isNether ? ['#4d3d40', '#423437'] : ['#e6edf2', '#dbe4eb'],
    isNight ? '#21262e' : '#b5c2cc',
    isNight ? '#4f596b' : '#ffffff',
    s + 27,
    16,
  );
  // Crisp red-cross emblem centered on rooftop pad
  roofHospital.rect(6, 3, 4, 10, '#e53935');
  roofHospital.rect(3, 6, 10, 4, '#e53935');
  roofHospital.rect(7, 4, 2, 8, '#ff5c57');
  roofHospital.rect(4, 7, 8, 2, '#ff5c57');

  // Corrugated ribbed metal factory roof
  const roofMetal = new PixelGrid(16);
  for (let x = 0; x < 16; x++) {
    const shade = x % 4 === 0
      ? isNight ? '#1e2229' : '#4f565e'
      : x % 4 === 1
        ? isNight ? '#3d4452' : '#969ea8'
        : isNight ? '#2e3440' : '#737b85';
    roofMetal.rect(x, 0, 1, 16, shade);
  }
  roofMetal.rect(0, 7, 16, 1, isNight ? '#171a21' : '#42474f');

  // Minecraft oxidized weathered copper turquoise roof
  const roofCopper = new PixelGrid(16);
  drawShingleRoof(
    roofCopper,
    isNight
      ? ['#24524d', '#1e4540', '#2b615b']
      : isNether
        ? ['#226b68', '#1b5754', '#2b827d']
        : ['#49a395', '#3e9184', '#56b5a6'],
    isNight ? '#122b28' : '#266158',
    isNight ? '#397d75' : '#75d4c5',
    s + 28,
  );

  // --- WINDOWLESS ROOFS ---
  const roofWood = new PixelGrid(16);
  drawShingleRoof(roofWood, cfg.roofWoodColors, cfg.roofWoodSeam, cfg.roofWoodHi, s + 12);

  const roofTerracotta = new PixelGrid(16);
  drawShingleRoof(roofTerracotta, cfg.roofTerraColors, cfg.roofTerraSeam, cfg.roofTerraHi, s + 13);

  const roofGiwa = new PixelGrid(16);
  drawGiwaRoof(roofGiwa, cfg.roofGiwaBase, cfg.roofGiwaRidge, cfg.roofGiwaValley, cfg.roofGiwaHi, s + 14);

  const roofStone = new PixelGrid(16);
  drawSlabRoof(roofStone, cfg.roofStoneColors, cfg.roofStoneSeam, cfg.roofStoneHi, s + 15, 8);

  const roofConcrete = new PixelGrid(16);
  drawSlabRoof(roofConcrete, cfg.roofConcColors, cfg.roofConcSeam, cfg.roofConcHi, s + 16, 8);

  const roofQuartz = new PixelGrid(16);
  drawSlabRoof(roofQuartz, cfg.roofQuartzColors, cfg.roofQuartzSeam, cfg.roofQuartzHi, s + 17, 8);

  const roofBeacon = new PixelGrid(16);
  drawBeaconBlock(roofBeacon, cfg.beaconOuter, cfg.beaconMid, cfg.beaconCore, cfg.beaconCenter);

  // --- AUTHENTIC MINECRAFT VILLAGER VILLAGE TEXTURES ---
  const drawOakLogPillar = (g: PixelGrid, xStart: number, w: number) => {
    const barkLight = isNight ? '#4f3a21' : isNether ? '#5c2632' : '#7d5f38';
    const barkMid = isNight ? '#3d2c19' : isNether ? '#471b25' : '#664b2a';
    const barkDark = isNight ? '#261b0f' : isNether ? '#2e1017' : '#4a351c';
    for (let y = 0; y < 32; y++) {
      for (let dx = 0; dx < w; dx++) {
        const stripe = (dx + (y >> 2)) % 3;
        g.set(xStart + dx, y, stripe === 0 ? barkDark : stripe === 1 ? barkLight : barkMid);
      }
    }
  };

  const drawGlassPaneWindow = (g: PixelGrid, x: number, y: number, w: number, h: number, lit: boolean) => {
    const frame = isNight ? '#2b1e12' : isNether ? '#2e1218' : '#573d22';
    g.rect(x - 1, y - 1, w + 2, h + 2, frame);
    if (lit) {
      g.rect(x, y, w, h, '#ffe285');
      g.rect(x, y, Math.max(1, w - 1), Math.max(1, h - 2), '#fff5c2');
      g.set(x + w - 1, y + h - 1, '#f5b841');
    } else {
      g.rect(x, y, w, h, isNight ? '#273a4f' : '#8ecae6');
      g.rect(x, y, Math.max(1, w - 1), 1, isNight ? '#3e5c7a' : '#d6f2ff');
      g.set(x, y + 1, isNight ? '#3e5c7a' : '#d6f2ff');
      g.set(x + w - 1, y + h - 1, isNight ? '#1b2838' : '#5aa3c4');
    }
  };

  // Plains Village House Wall: Oak planks + oak log corner posts + cobblestone base strip + oak-framed glass panes
  const villageWallPlains = new PixelGrid(32);
  villageWallPlains.planks(
    isNight ? ['#664e2e', '#594327', '#735834'] : isNether ? ['#6e2c3a', '#5e2431', '#7d3444'] : ['#b8945c', '#ab864f', '#c4a068'],
    isNight ? '#3d2d1a' : isNether ? '#38131c' : '#7a5c32',
    isNight ? '#82643d' : isNether ? '#944354' : '#d1ae75',
    s + 41,
  );
  // Bottom cobblestone foundation course (authentic Plains house plinth)
  const cobbleFill = new PixelGrid(32);
  cobbleFill.cobblestone(
    isNight ? ['#47494d', '#3b3d40', '#545659'] : isNether ? ['#403235', '#33272a', '#4d3d40'] : ['#87898c', '#737578', '#999b9e', '#636569'],
    isNight ? '#212224' : isNether ? '#1f1618' : '#4a4c4f',
    s + 42,
  );
  const cobbleSrc = cobbleFill.toImageData(32);
  for (let y = 24; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const hex = `#${cobbleSrc.data[i].toString(16).padStart(2, '0')}${cobbleSrc.data[i + 1].toString(16).padStart(2, '0')}${cobbleSrc.data[i + 2].toString(16).padStart(2, '0')}`;
      villageWallPlains.set(x, y, hex);
    }
  }
  drawOakLogPillar(villageWallPlains, 0, 3);
  drawOakLogPillar(villageWallPlains, 29, 3);
  // Horizontal oak beam divider
  villageWallPlains.rect(0, 12, 32, 2, isNight ? '#3d2c19' : '#6b4e2b');
  drawGlassPaneWindow(villageWallPlains, 7, 4, 5, 5, isNight);
  drawGlassPaneWindow(villageWallPlains, 20, 4, 5, 5, false);
  drawGlassPaneWindow(villageWallPlains, 7, 16, 5, 5, isNight);
  drawGlassPaneWindow(villageWallPlains, 20, 16, 5, 5, isNight);

  // Library / Cartographer / Butcher Wall: Warm white terracotta plaster + dark oak timber frame
  const villageWallWhite = new PixelGrid(32);
  villageWallWhite.scatter(
    isNight ? ['#5c564c', '#524c43', '#665f54'] : isNether ? ['#5e4548', '#523b3e', '#6b4f52'] : ['#e0d8c8', '#d6cebe', '#e8e1d3'],
    s + 43,
  );
  drawOakLogPillar(villageWallWhite, 0, 3);
  drawOakLogPillar(villageWallWhite, 15, 2);
  drawOakLogPillar(villageWallWhite, 29, 3);
  villageWallWhite.rect(0, 15, 32, 2, isNight ? '#3b2b18' : '#694d29');
  villageWallWhite.rect(0, 29, 32, 3, isNight ? '#424447' : '#85878a');
  drawGlassPaneWindow(villageWallWhite, 6, 6, 5, 6, isNight);
  drawGlassPaneWindow(villageWallWhite, 21, 6, 5, 6, false);
  drawGlassPaneWindow(villageWallWhite, 6, 20, 5, 6, false);
  drawGlassPaneWindow(villageWallWhite, 21, 20, 5, 6, isNight);

  // Blacksmith / Church Wall: Chunky authentic Minecraft cobblestone + slit windows
  const villageWallCobble = new PixelGrid(32);
  villageWallCobble.cobblestone(
    isNight ? ['#47494d', '#3c3e42', '#525559', '#313336'] : isNether ? ['#453136', '#38272b', '#523b40', '#2b1e21'] : ['#8c8e91', '#787a7d', '#9e9fa3', '#636569'],
    isNight ? '#212224' : isNether ? '#1f1518' : '#4a4c4f',
    s + 44,
  );
  villageWallCobble.rect(0, 15, 32, 1, isNight ? '#26282b' : '#525457');
  drawGlassPaneWindow(villageWallCobble, 7, 5, 3, 6, isNight);
  drawGlassPaneWindow(villageWallCobble, 22, 5, 3, 6, isNight);
  drawGlassPaneWindow(villageWallCobble, 14, 19, 4, 6, false);

  // Desert Village Wall: Smooth sandstone blocks + cut orange terracotta band
  const villageWallSand = new PixelGrid(32);
  villageWallSand.bricks(
    isNight ? ['#7a6e4e', '#706547', '#857856'] : ['#e0d2a2', '#d6c796', '#e8dbb0'],
    isNight ? '#524933' : '#b8a876',
    s + 45,
    16,
    8,
  );
  villageWallSand.rect(0, 12, 32, 2, isNight ? '#824626' : '#c96f3b');
  villageWallSand.rect(0, 29, 32, 3, isNight ? '#5c523a' : '#c4b47e');
  drawGlassPaneWindow(villageWallSand, 7, 4, 4, 5, isNight);
  drawGlassPaneWindow(villageWallSand, 21, 4, 4, 5, false);
  drawGlassPaneWindow(villageWallSand, 7, 19, 4, 5, false);
  drawGlassPaneWindow(villageWallSand, 21, 19, 4, 5, isNight);

  // Stepped Minecraft Stair Roof helper (authentic alternating lit step / dark riser shadow!)
  const drawStairRoof = (g: PixelGrid, colors: string[], hi: string, shadow: string, seam: string, seedOffset: number) => {
    g.planks(colors, seam, hi, s + seedOffset);
    for (let y = 0; y < 16; y += 4) {
      g.rect(0, y, 16, 1, hi);
      g.rect(0, y + 3, 16, 1, shadow);
    }
  };

  const villageRoofOak = new PixelGrid(16);
  drawStairRoof(
    villageRoofOak,
    isNight ? ['#6b502d', '#5e4527', '#785a33'] : isNether ? ['#732b3b', '#632432', '#823344'] : ['#ba945c', '#ab864f', '#c7a269'],
    isNight ? '#8c693d' : isNether ? '#9c4054' : '#d6b37a',
    isNight ? '#332413' : isNether ? '#331018' : '#6b4e27',
    isNight ? '#42301a' : isNether ? '#451722' : '#856233',
    46,
  );

  const villageRoofSpruce = new PixelGrid(16);
  drawStairRoof(
    villageRoofSpruce,
    isNight ? ['#402e1c', '#362617', '#4a3520'] : ['#785533', '#69492b', '#87613c'],
    isNight ? '#5c4228' : '#966d45',
    isNight ? '#1f150c' : '#3d2916',
    isNight ? '#2b1e12' : '#4f361e',
    47,
  );

  const villageRoofCobble = new PixelGrid(16);
  villageRoofCobble.cobblestone(
    isNight ? ['#47494d', '#3c3e42', '#525559', '#313336'] : ['#87898c', '#737578', '#999b9e', '#616366'],
    isNight ? '#1f2022' : '#47494c',
    s + 48,
  );

  // Authentic Minecraft Hay Bale roof (golden wheat + woven red twine bands!)
  const villageRoofHay = new PixelGrid(16);
  for (let x = 0; x < 16; x++) {
    const shade = x % 3 === 0 ? (isNight ? '#6e5f1e' : '#b89f28') : x % 3 === 1 ? (isNight ? '#877526' : '#d6bc3c') : (isNight ? '#7a6922' : '#c7ad32');
    villageRoofHay.rect(x, 0, 1, 16, shade);
  }
  villageRoofHay.speckle(isNight ? ['#9e892e', '#524615'] : ['#e8d151', '#99821d'], 24, s + 49);
  villageRoofHay.rect(0, 4, 16, 1, isNight ? '#691b14' : '#ab2f24');
  villageRoofHay.rect(0, 11, 16, 1, isNight ? '#691b14' : '#ab2f24');

  const villageRoofSand = new PixelGrid(16);
  villageRoofSand.bricks(
    isNight ? ['#756a4b', '#6b6044', '#807452'] : ['#dfd09c', '#d4c48e', '#e8daa8'],
    isNight ? '#4f4630' : '#b5a571',
    s + 50,
    8,
    8,
  );

  const villageRoofSnow = new PixelGrid(16);
  villageRoofSnow.scatter(
    isNight ? ['#8da0b8', '#7e91a8', '#9cb0c7'] : ['#f2f7fc', '#e6eff7', '#ffffff', '#dce7f2'],
    s + 51,
  );

  return {
    bldgBase: bldgBase.toImageData(64),
    wallWood: wallWood.toImageData(128),
    wallBrick: wallBrick.toImageData(128),
    wallHall: wallHall.toImageData(128),
    wallApartment: wallApartment.toImageData(128),
    wallTower: wallTower.toImageData(128),
    wallCrown: wallCrown.toImageData(64),
    wallShop: wallShop.toImageData(128),
    wallHospital: wallHospital.toImageData(128),
    wallSchool: wallSchool.toImageData(128),
    wallIndustrial: wallIndustrial.toImageData(128),
    wallGoldTower: wallGoldTower.toImageData(128),
    roofWood: roofWood.toImageData(64),
    roofTerracotta: roofTerracotta.toImageData(64),
    roofGiwa: roofGiwa.toImageData(64),
    roofStone: roofStone.toImageData(64),
    roofConcrete: roofConcrete.toImageData(64),
    roofQuartz: roofQuartz.toImageData(64),
    roofBeacon: roofBeacon.toImageData(64),
    roofHospital: roofHospital.toImageData(64),
    roofMetal: roofMetal.toImageData(64),
    roofCopper: roofCopper.toImageData(64),
    villageWallPlains: villageWallPlains.toImageData(128),
    villageWallWhite: villageWallWhite.toImageData(128),
    villageWallCobble: villageWallCobble.toImageData(128),
    villageWallSand: villageWallSand.toImageData(128),
    villageRoofOak: villageRoofOak.toImageData(64),
    villageRoofSpruce: villageRoofSpruce.toImageData(64),
    villageRoofCobble: villageRoofCobble.toImageData(64),
    villageRoofHay: villageRoofHay.toImageData(64),
    villageRoofSand: villageRoofSand.toImageData(64),
    villageRoofSnow: villageRoofSnow.toImageData(64),
  };
}

function makeMinecraftOverworld(): GameThemePack {
  const grass = new PixelGrid(16);
  grass.scatter(['#6ca83b', '#79b546', '#619832', '#82bd50', '#5b8f2e'], 101);
  grass.speckle(['#8fc95b', '#528029'], 18, 102);

  const grassWild = new PixelGrid(16);
  grassWild.scatter(['#6ea83d', '#7ab548', '#629834', '#84be52'], 103);
  grassWild.speckle(['#f8e448', '#f6f7fa', '#e55c4d', '#8fd159'], 16, 104);

  const forest = new PixelGrid(16);
  forest.scatter(['#2f6c23', '#397c29', '#255a1b', '#418c2f', '#1f4916'], 105);
  forest.speckle(['#4ea138', '#1a3d12', '#523b26'], 20, 106);

  const park = new PixelGrid(16);
  park.scatter(['#59a93c', '#69ba48', '#4d9633', '#74c451'], 107);
  park.speckle(['#ffd94a', '#93dc63', '#f5f5f5'], 14, 108);

  const waterFrames = makeLiquidFrames(
    ['#2e6bd6', '#3374e0', '#2a62c9', '#3b7ef0'],
    '#4c94ff',
    109,
    '#8cc2ff',
  );
  const beaconFrames = makeBeaconFrames('#6b858a', '#8ef0f7', '#d9ffff', '#ffffff');

  const sand = new PixelGrid(16);
  sand.scatter(['#e3d59c', '#dbd096', '#ebdfa8', '#d4c385'], 111);
  sand.speckle(['#f2e8bc', '#c9b778'], 16, 112);

  const farmland = new PixelGrid(16);
  for (let y = 0; y < 16; y++) {
    const furrow = y % 4 === 0;
    for (let x = 0; x < 16; x++) {
      farmland.set(x, y, furrow ? '#593d25' : (x + y) % 3 === 0 ? '#7a5534' : '#6b492c');
    }
  }
  farmland.speckle(['#8a6340', '#4f351e', '#659936'], 10, 113);

  const residential = new PixelGrid(16);
  residential.scatter(['#7c9e64', '#86a66e', '#72945a', '#94948a'], 114);
  residential.speckle(['#a3a39b', '#6a8a52'], 16, 115);

  const commercial = new PixelGrid(16);
  commercial.bricks(['#a8a8a4', '#9e9e9a', '#b3b2ad'], '#82827d', 116, 8, 8, '#bcbcb6');

  const industrial = new PixelGrid(16);
  industrial.scatter(['#7f8387', '#75797d', '#8c9094', '#6d7175'], 118);
  industrial.speckle(['#989da1', '#5f6367'], 20, 119);

  const roadHighway = new PixelGrid(16);
  roadHighway.scatter(['#3d4047', '#444850', '#363940', '#4b4f58'], 120);
  roadHighway.speckle(['#525660', '#2d3036'], 18, 121);

  const roadPrimary = new PixelGrid(16);
  roadPrimary.scatter(['#6b6e73', '#73767b', '#62656a', '#7c7f84'], 122);
  roadPrimary.speckle(['#888b90', '#54575c'], 18, 123);

  const roadMinor = new PixelGrid(16);
  roadMinor.cobblestone(['#8e8e8e', '#7e7e7e', '#9c9c9c', '#747474'], '#595959', 124);

  // Authentic Minecraft dirt_path_top (shovel/hoe-pressed village footpath!)
  const roadPath = new PixelGrid(16);
  roadPath.scatter(['#b8954f', '#c2a058', '#aa8642', '#b3904a'], 126);
  // Subtle compacted earth grain & tiny dry grass flecks along the path
  roadPath.speckle(['#cfb26e', '#947236', '#d6bc7c', '#82632b'], 28, 127);
  roadPath.speckle(['#8aa34a'], 5, 128);

  const bridgeDeck = new PixelGrid(16);
  bridgeDeck.planks(['#a37b4b', '#967042', '#ad8452'], '#694d2c', '#bd9560', 128);

  const bldg = buildModularBuildingTextures({
    seed: 130,
    baseCobble: ['#8c8f91', '#7d8082', '#9b9ea0', '#707375'],
    baseMortar: '#525457',
    woodPlanks: ['#c49d68', '#b8905c', '#cca672'],
    woodSeam: '#8a693f',
    woodHighlight: '#d9b580',
    woodPilaster: '#694a2b',
    woodPilasterShade: '#4a331d',
    brickColors: ['#ab5541', '#9e4b38', '#b85e49', '#944332'],
    brickMortar: '#cfc6ba',
    brickHighlight: '#c9715b',
    brickPilaster: '#96928b',
    brickPilasterShade: '#6e6a64',
    hallColors: ['#d6cec0', '#ccc3b4', '#dfd8cc'],
    hallMortar: '#aba396',
    hallHighlight: '#ebe4d8',
    hallPilaster: '#9e3e33', // Traditional Dancheong red-wood pillar accent
    hallPilasterShade: '#6e2820',
    aptColors: ['#dbd8d0', '#d1cec6', '#e3e0d8'],
    aptMortar: '#b0ada6',
    aptHighlight: '#f0ede6',
    aptPilaster: '#b5b2aa',
    aptPilasterShade: '#8c8982',
    towerWall: '#dfddd7',
    towerSlab: '#c7c4bc',
    towerHighlight: '#f2f0eb',
    towerPilaster: '#a8a6a0',
    towerPilasterShade: '#7d7b76',
    crownColors: ['#8c9296', '#80868a', '#989ea3'],
    crownMortar: '#5a6063',
    frameColor: '#4c5359',
    sillColor: '#e8e4dc',
    glassColors: ['#6bc4e3', '#56b3d4', '#7ed0eb'],
    glintColor: '#d9f8ff',
    glassDark: '#36829e',
    roofWoodColors: ['#704c2c', '#634225', '#7d5632'],
    roofWoodSeam: '#422c18',
    roofWoodHi: '#8f653d',
    roofTerraColors: ['#b5593c', '#a64e33', '#c46445'],
    roofTerraSeam: '#753420',
    roofTerraHi: '#d47959',
    roofGiwaBase: '#3d4752',
    roofGiwaRidge: '#525f6d',
    roofGiwaValley: '#242b33',
    roofGiwaHi: '#6b7b8c',
    roofStoneColors: ['#a3a6a8', '#999c9e', '#adb0b3'],
    roofStoneSeam: '#6f7275',
    roofStoneHi: '#c4c7c9',
    roofConcColors: ['#8f9396', '#868a8d', '#999da1'],
    roofConcSeam: '#63676b',
    roofConcHi: '#b0b4b8',
    roofQuartzColors: ['#dcd9d2', '#d1cec7', '#e6e3dc'],
    roofQuartzSeam: '#a8a59e',
    roofQuartzHi: '#f5f2eb',
    beaconOuter: '#6b858a',
    beaconMid: '#8ef0f7',
    beaconCore: '#d9ffff',
    beaconCenter: '#ffffff',
  });

  const textures: Record<keyof TextureMap, ImageData> = {
    grass: grass.toImageData(64),
    grassWild: grassWild.toImageData(64),
    forest: forest.toImageData(64),
    park: park.toImageData(64),
    water: waterFrames[0],
    sand: sand.toImageData(64),
    farmland: farmland.toImageData(64),
    residential: residential.toImageData(64),
    commercial: commercial.toImageData(64),
    industrial: industrial.toImageData(64),
    roadHighway: roadHighway.toImageData(64),
    roadPrimary: roadPrimary.toImageData(64),
    roadMinor: roadMinor.toImageData(64),
    roadPath: roadPath.toImageData(64),
    rail: makeRailTexture(['#787a7d', '#86888b', '#6d6f72'], '#6e4e2d', '#4f371e', '#6f7780', '#d0d7de', 129),
    bridgeDeck: bridgeDeck.toImageData(64),
    ...bldg,
    roofBeacon: beaconFrames[0],
  };

  return {
    id: 'minecraft-overworld',
    name: '마크 오버월드',
    shortName: '오버월드',
    slotNumber: 1,
    description: '잔디·벽돌·기와·석영 블록 모듈러 건축 테마',
    isDark: false,
    swatchColors: ['#79b546', '#a4523d', '#3374e0'],
    palette: {
      bgFallback: '#6ca83b',
      waterLine: '#3b7ef0',
      roadCasing: '#23262b',
      bridgeCasing: '#593e22',
      highwayLineMark: '#ffd54a',
      primaryLineMark: '#f5f5f5',
      routeCasing: '#0d262b',
      routeCore: '#32f5e6',
      routeGlow: '#7ffff5',
      routePassed: '#6b7e82',
      labelText: '#ffffff',
      labelHalo: '#1e1b18',
      labelSubText: '#f5f2eb',
      poiText: '#fff3a8',
      poiHalo: '#241e17',
      boundary: '#ffffff',
      lightColor: '#fff5d6',
      lightIntensity: 0.45,
      lightPosition: [1.3, 180, 35],
      skyAtmosphere: '#b8dcf7',
      uiAccent: '#4fa330',
      uiAccentDark: '#2e6a1a',
      uiAccentText: '#ffffff',
    },
    textures,
    animatedTextures: {
      roofBeacon: beaconFrames,
    },
  };
}

function makeMinecraftNight(): GameThemePack {
  const grass = new PixelGrid(16);
  grass.scatter(['#1d3420', '#233d27', '#182b1b', '#28452c'], 201);
  grass.speckle(['#2f5235', '#132415'], 16, 202);

  const grassWild = new PixelGrid(16);
  grassWild.scatter(['#203824', '#26422b', '#1b301f'], 203);
  grassWild.speckle(['#466e4a', '#a89f4e', '#4fd4c6'], 10, 204);

  const forest = new PixelGrid(16);
  forest.scatter(['#122416', '#162d1b', '#0d1c10', '#1c3622'], 205);

  const park = new PixelGrid(16);
  park.scatter(['#1a3822', '#204529', '#152e1b'], 207);
  park.speckle(['#e8b84a', '#2d5c37'], 10, 208);

  const waterFrames = makeLiquidFrames(
    ['#0e224d', '#11295c', '#0b1b3e', '#15326d'],
    '#234a8f',
    209,
    '#497ad1',
  );
  const beaconFrames = makeBeaconFrames('#3d5e70', '#6beeff', '#fff3a8', '#ffffff');

  const sand = new PixelGrid(16);
  sand.scatter(['#5c543f', '#524b38', '#665e47'], 211);

  const farmland = new PixelGrid(16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      farmland.set(x, y, y % 4 === 0 ? '#231912' : '#33251a');
    }
  }

  const residential = new PixelGrid(16);
  residential.scatter(['#2b332f', '#323b37', '#252c29'], 214);
  residential.speckle(['#ffbe55', '#424d47'], 6, 215);

  const commercial = new PixelGrid(16);
  commercial.bricks(['#313640', '#2b3038', '#383e4a'], '#1c2026', 216, 8, 8);

  const industrial = new PixelGrid(16);
  industrial.scatter(['#282c33', '#22262c', '#30343c'], 218);

  const roadHighway = new PixelGrid(16);
  roadHighway.scatter(['#1c1e24', '#22252c', '#16181d'], 220);

  const roadPrimary = new PixelGrid(16);
  roadPrimary.scatter(['#2d3138', '#343840', '#262930'], 222);

  const roadMinor = new PixelGrid(16);
  roadMinor.cobblestone(['#3a3e45', '#32363c', '#43474f'], '#1b1d21', 224);

  const roadPath = new PixelGrid(16);
  roadPath.scatter(['#4d3d29', '#453624', '#57452e'], 226);

  const bridgeDeck = new PixelGrid(16);
  bridgeDeck.planks(['#4d3927', '#423021', '#57412d'], '#261b12', '#664c34', 228);

  const bldg = buildModularBuildingTextures({
    seed: 230,
    baseCobble: ['#363b45', '#2e333c', '#404652'],
    baseMortar: '#1b1f26',
    woodPlanks: ['#59432f', '#4f3a29', '#634b35'],
    woodSeam: '#36271b',
    woodHighlight: '#70563c',
    woodPilaster: '#38281c',
    woodPilasterShade: '#211710',
    brickColors: ['#57322d', '#4d2b27', '#633933'],
    brickMortar: '#2f2826',
    brickHighlight: '#70423b',
    brickPilaster: '#3d4047',
    brickPilasterShade: '#26282e',
    hallColors: ['#4d4a47', '#45423f', '#57534f'],
    hallMortar: '#2d2b29',
    hallHighlight: '#66625d',
    hallPilaster: '#662c27',
    hallPilasterShade: '#3d1916',
    aptColors: ['#434954', '#3b414b', '#4d5461'],
    aptMortar: '#262a33',
    aptHighlight: '#5c6473',
    aptPilaster: '#353a45',
    aptPilasterShade: '#21252e',
    towerWall: '#2d3645',
    towerSlab: '#202633',
    towerHighlight: '#414c61',
    towerPilaster: '#252c38',
    towerPilasterShade: '#171c26',
    crownColors: ['#313640', '#2a2e38', '#3a404d'],
    crownMortar: '#1a1d24',
    frameColor: '#191d26',
    sillColor: '#484f5e',
    glassColors: ['#1b2738', '#213045', '#162130'],
    glintColor: '#fff9d6',
    glassDark: '#0f1621',
    litChance: 0.56,
    litColors: ['#ffe07a', '#ffbe4a', '#7fe3f5'],
    // Windowless dark night roofs!
    roofWoodColors: ['#302218', '#291c14', '#38271c'],
    roofWoodSeam: '#1a120d',
    roofWoodHi: '#423022',
    roofTerraColors: ['#4f2a22', '#45241d', '#593027'],
    roofTerraSeam: '#2e1612',
    roofTerraHi: '#69392e',
    roofGiwaBase: '#1d242e',
    roofGiwaRidge: '#2c3645',
    roofGiwaValley: '#11161c',
    roofGiwaHi: '#3d4b5e',
    roofStoneColors: ['#363b45', '#2f343d', '#3e4450'],
    roofStoneSeam: '#1e2229',
    roofStoneHi: '#4c5261',
    roofConcColors: ['#2c3038', '#262930', '#333842'],
    roofConcSeam: '#181b21',
    roofConcHi: '#404652',
    roofQuartzColors: ['#424a59', '#3b424f', '#4b5466'],
    roofQuartzSeam: '#252a33',
    roofQuartzHi: '#5e697d',
    beaconOuter: '#3d5e70',
    beaconMid: '#6beeff',
    beaconCore: '#fff3a8',
    beaconCenter: '#ffffff',
  });

  return {
    id: 'minecraft-night',
    name: '마크 야간',
    shortName: '야간',
    slotNumber: 2,
    description: '달빛과 불 켜진 창문이 빛나는 밤 모듈러 모드',
    isDark: true,
    swatchColors: ['#1e3823', '#2e3645', '#ffe07a'],
    palette: {
      bgFallback: '#182b1b',
      waterLine: '#15326d',
      roadCasing: '#0c0e12',
      bridgeCasing: '#211810',
      highwayLineMark: '#ffbe44',
      primaryLineMark: '#a8b5cc',
      routeCasing: '#09151c',
      routeCore: '#38f5e6',
      routeGlow: '#9efff7',
      routePassed: '#42515c',
      labelText: '#f5f8ff',
      labelHalo: '#0d111a',
      labelSubText: '#c5cfe0',
      poiText: '#ffe282',
      poiHalo: '#0c1018',
      boundary: '#7e90ad',
      lightColor: '#8aaeff',
      lightIntensity: 0.35,
      lightPosition: [1.5, 220, 40],
      skyAtmosphere: '#131d36',
      uiAccent: '#e0a526',
      uiAccentDark: '#9e6d0d',
      uiAccentText: '#14110b',
    },
    textures: {
      grass: grass.toImageData(64),
      grassWild: grassWild.toImageData(64),
      forest: forest.toImageData(64),
      park: park.toImageData(64),
      water: waterFrames[0],
      sand: sand.toImageData(64),
      farmland: farmland.toImageData(64),
      residential: residential.toImageData(64),
      commercial: commercial.toImageData(64),
      industrial: industrial.toImageData(64),
      roadHighway: roadHighway.toImageData(64),
      roadPrimary: roadPrimary.toImageData(64),
      roadMinor: roadMinor.toImageData(64),
      roadPath: roadPath.toImageData(64),
      rail: makeRailTexture(['#2c2e33', '#36383e'], '#3d2b1b', '#261a10', '#5b6370', '#a6b0bf', 229),
      bridgeDeck: bridgeDeck.toImageData(64),
      ...bldg,
      roofBeacon: beaconFrames[0],
    },
    animatedTextures: {
      roofBeacon: beaconFrames,
    },
  };
}

function makeMinecraftNether(): GameThemePack {
  const grass = new PixelGrid(16);
  grass.scatter(['#6b2727', '#5e2020', '#782d2d', '#4f1b1b'], 301);
  grass.speckle(['#8a3636', '#3e1414'], 18, 302);

  const grassWild = new PixelGrid(16);
  grassWild.scatter(['#7c2222', '#8f2929', '#6b1c1c'], 303);
  grassWild.speckle(['#ff823a', '#4a1212', '#d9483b'], 14, 304);

  const forest = new PixelGrid(16);
  forest.scatter(['#226b68', '#1b5754', '#2b827d', '#154240'], 305);
  forest.speckle(['#38b0a8', '#143836'], 16, 306);

  const park = new PixelGrid(16);
  park.scatter(['#99262c', '#821f25', '#ad2d34'], 307);
  park.speckle(['#ff9f43', '#c73a42'], 12, 308);

  const waterFrames = makeLiquidFrames(
    ['#cf5513', '#e06616', '#bf450f', '#f07c18'],
    '#ffb830',
    309,
    '#fff099',
  );
  const beaconFrames = makeBeaconFrames('#946214', '#ffae2b', '#ffe57f', '#ffffff');

  const sand = new PixelGrid(16);
  sand.scatter(['#4d392d', '#423026', '#594235'], 311);

  const farmland = new PixelGrid(16);
  farmland.scatter(['#3b2a22', '#30221c', '#453229'], 313);

  const residential = new PixelGrid(16);
  residential.scatter(['#522224', '#451c1e', '#5e282b'], 314);

  const commercial = new PixelGrid(16);
  commercial.bricks(['#473c3c', '#3d3333', '#524646'], '#292020', 316, 8, 8);

  const industrial = new PixelGrid(16);
  industrial.scatter(['#383333', '#2e2929', '#423c3c'], 318);

  const roadHighway = new PixelGrid(16);
  roadHighway.scatter(['#211d24', '#2a252e', '#1a171c'], 320);

  const roadPrimary = new PixelGrid(16);
  roadPrimary.scatter(['#3c3640', '#453e4a', '#322d36'], 322);

  const roadMinor = new PixelGrid(16);
  roadMinor.cobblestone(['#4f4444', '#423838', '#5c5050'], '#241e1e', 324);

  const roadPath = new PixelGrid(16);
  roadPath.scatter(['#784830', '#6b3e29', '#855138'], 326);

  const bridgeDeck = new PixelGrid(16);
  bridgeDeck.planks(['#6b2f3f', '#5c2735', '#783647'], '#36161f', '#8c4255', 328);

  const bldg = buildModularBuildingTextures({
    seed: 330,
    baseCobble: ['#3b3036', '#31282d', '#453940'],
    baseMortar: '#1d161a',
    woodPlanks: ['#783242', '#692a38', '#85394b'],
    woodSeam: '#421923',
    woodHighlight: '#964257',
    woodPilaster: '#4f1e29',
    woodPilasterShade: '#2e1017',
    brickColors: ['#4d2228', '#421c22', '#59282f'],
    brickMortar: '#260f13',
    brickHighlight: '#693038',
    brickPilaster: '#382a30',
    brickPilasterShade: '#21181c',
    hallColors: ['#473138', '#3c292f', '#543a42'],
    hallMortar: '#26181c',
    hallHighlight: '#63464f',
    hallPilaster: '#d9a432',
    hallPilasterShade: '#8c6619',
    aptColors: ['#362d38', '#2e2630', '#403542'],
    aptMortar: '#1d171f',
    aptHighlight: '#524554',
    aptPilaster: '#4f4052',
    aptPilasterShade: '#2b222e',
    towerWall: '#2b2130',
    towerSlab: '#d9a432',
    towerHighlight: '#ffd566',
    towerPilaster: '#45354d',
    towerPilasterShade: '#211926',
    crownColors: ['#3b2a33', '#302229', '#47333d'],
    crownMortar: '#1c1217',
    frameColor: '#1a1116',
    sillColor: '#7a5838',
    glassColors: ['#45251a', '#592f1e', '#361b12'],
    glintColor: '#fff0ad',
    glassDark: '#24110b',
    litChance: 0.58,
    litColors: ['#ffae2b', '#ff7726', '#ffe066'],
    roofWoodColors: ['#592330', '#4d1e29', '#692a39'],
    roofWoodSeam: '#301119',
    roofWoodHi: '#7d3445',
    roofTerraColors: ['#6e2b20', '#5e241b', '#7d3225'],
    roofTerraSeam: '#3b1510',
    roofTerraHi: '#943c2d',
    roofGiwaBase: '#2a222e',
    roofGiwaRidge: '#3f3245',
    roofGiwaValley: '#17121a',
    roofGiwaHi: '#5c4966',
    roofStoneColors: ['#403238', '#362a2f', '#4a3a41'],
    roofStoneSeam: '#21191d',
    roofStoneHi: '#5e4a52',
    roofConcColors: ['#302830', '#292229', '#3b313b'],
    roofConcSeam: '#1a151a',
    roofConcHi: '#4f424f',
    roofQuartzColors: ['#473440', '#3d2c37', '#543e4c'],
    roofQuartzSeam: '#261b22',
    roofQuartzHi: '#d9a432',
    beaconOuter: '#946214',
    beaconMid: '#ffae2b',
    beaconCore: '#ffe57f',
    beaconCenter: '#ffffff',
  });

  return {
    id: 'minecraft-nether',
    name: '마크 네더',
    shortName: '네더',
    slotNumber: 3,
    description: '용암 강과 네더 벽돌·흑요석 요새 테마',
    isDark: true,
    swatchColors: ['#782d2d', '#f07c18', '#226b68'],
    palette: {
      bgFallback: '#5e2020',
      waterLine: '#f07c18',
      roadCasing: '#120e14',
      bridgeCasing: '#36161f',
      highwayLineMark: '#ffbe3b',
      primaryLineMark: '#e3a59e',
      routeCasing: '#122120',
      routeCore: '#3cf2d7',
      routeGlow: '#9efff0',
      routePassed: '#574c4c',
      labelText: '#fff3d6',
      labelHalo: '#240f12',
      labelSubText: '#f0c7b4',
      poiText: '#ffd257',
      poiHalo: '#210d10',
      boundary: '#ff9f43',
      lightColor: '#ffae66',
      lightIntensity: 0.48,
      lightPosition: [1.3, 190, 35],
      skyAtmosphere: '#421614',
      uiAccent: '#d9531e',
      uiAccentDark: '#94320d',
      uiAccentText: '#fff7e8',
    },
    textures: {
      grass: grass.toImageData(64),
      grassWild: grassWild.toImageData(64),
      forest: forest.toImageData(64),
      park: park.toImageData(64),
      water: waterFrames[0],
      sand: sand.toImageData(64),
      farmland: farmland.toImageData(64),
      residential: residential.toImageData(64),
      commercial: commercial.toImageData(64),
      industrial: industrial.toImageData(64),
      roadHighway: roadHighway.toImageData(64),
      roadPrimary: roadPrimary.toImageData(64),
      roadMinor: roadMinor.toImageData(64),
      roadPath: roadPath.toImageData(64),
      rail: makeRailTexture(['#382d2d', '#453838'], '#542430', '#38161f', '#876a4a', '#e8be66', 329),
      bridgeDeck: bridgeDeck.toImageData(64),
      ...bldg,
      roofBeacon: beaconFrames[0],
    },
    animatedTextures: {
      roofBeacon: beaconFrames,
    },
  };
}

let cachedThemes: Record<ThemeId, GameThemePack> | null = null;

export function getThemePacks(): Record<ThemeId, GameThemePack> {
  if (!cachedThemes) {
    cachedThemes = {
      'minecraft-overworld': makeMinecraftOverworld(),
      'minecraft-night': makeMinecraftNight(),
      'minecraft-nether': makeMinecraftNether(),
    };
  }
  return cachedThemes;
}

export function getThemeList(): GameThemePack[] {
  const packs = getThemePacks();
  return [
    packs['minecraft-overworld'],
    packs['minecraft-night'],
    packs['minecraft-nether'],
  ];
}

export function getThemePack(id: ThemeId): GameThemePack {
  return getThemePacks()[id];
}
