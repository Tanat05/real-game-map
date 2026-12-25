/**
 * Deterministic procedural pixel-art texture generator.
 * Draws onto a crisp 16×16 grid and upscales 4× nearest-neighbor to 64×64
 * (power-of-2 RGBA ImageData) for sharp Minecraft-style tiling in MapLibre GL.
 */

export type RGBA = [number, number, number, number];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, alpha];
}

export class PixelGrid {
  readonly size: number;
  private readonly data: Uint8ClampedArray;

  constructor(size = 16, fillHex?: string) {
    this.size = size;
    this.data = new Uint8ClampedArray(size * size * 4);
    if (fillHex) {
      this.fill(fillHex);
    }
  }

  private idx(x: number, y: number): number {
    const wx = ((x % this.size) + this.size) % this.size;
    const wy = ((y % this.size) + this.size) % this.size;
    return (wy * this.size + wx) * 4;
  }

  set(x: number, y: number, color: string | RGBA): void {
    const [r, g, b, a] = typeof color === 'string' ? hexToRgba(color) : color;
    const i = this.idx(x, y);
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = a;
  }

  fill(color: string | RGBA): void {
    const [r, g, b, a] = typeof color === 'string' ? hexToRgba(color) : color;
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = a;
    }
  }

  rect(x: number, y: number, w: number, h: number, color: string | RGBA): void {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, color);
      }
    }
  }

  scatter(palette: string[], seed: number, density = 1): void {
    const rng = mulberry32(seed);
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (rng() <= density) {
          this.set(x, y, palette[Math.floor(rng() * palette.length)]);
        }
      }
    }
  }

  speckle(colors: string[], count: number, seed: number): void {
    const rng = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rng() * this.size);
      const y = Math.floor(rng() * this.size);
      this.set(x, y, colors[Math.floor(rng() * colors.length)]);
    }
  }

  /** Draw a seam-free brick masonry pattern */
  bricks(
    baseColors: string[],
    mortar: string,
    seed: number,
    brickW = 8,
    brickH = 4,
    highlight?: string,
  ): void {
    const rng = mulberry32(seed);
    this.fill(mortar);
    for (let row = 0; row < Math.ceil(this.size / brickH); row++) {
      const y0 = row * brickH;
      const offset = row % 2 === 1 ? Math.floor(brickW / 2) : 0;
      for (let col = 0; col < Math.ceil(this.size / brickW) + 1; col++) {
        const x0 = col * brickW - offset;
        const c = baseColors[Math.floor(rng() * baseColors.length)];
        for (let dy = 1; dy < brickH; dy++) {
          for (let dx = 1; dx < brickW; dx++) {
            const px = x0 + dx;
            const py = y0 + dy;
            if (highlight && dy === 1 && rng() > 0.45) {
              this.set(px, py, highlight);
            } else {
              const jitter = rng();
              this.set(
                px,
                py,
                jitter > 0.72
                  ? baseColors[Math.floor(rng() * baseColors.length)]
                  : c,
              );
            }
          }
        }
      }
    }
  }

  /** Draw Minecraft-style horizontal wooden planks */
  planks(baseColors: string[], seam: string, highlight: string, seed: number): void {
    const rng = mulberry32(seed);
    for (let y = 0; y < this.size; y++) {
      const isSeam = y % 4 === 0;
      const plankRow = Math.floor(y / 4);
      const jointX = (plankRow * 7 + 3) % this.size;
      for (let x = 0; x < this.size; x++) {
        if (isSeam || (x === jointX && y % 4 !== 0)) {
          this.set(x, y, seam);
        } else if (y % 4 === 1 && rng() > 0.35) {
          this.set(x, y, highlight);
        } else {
          this.set(x, y, baseColors[Math.floor(rng() * baseColors.length)]);
        }
      }
    }
  }

  /** Draw cobblestone rounded-stone cluster cells */
  cobblestone(palette: string[], mortar: string, seed: number): void {
    const rng = mulberry32(seed);
    const stones: Array<[number, number, number, number]> = [
      [0, 0, 5, 4],
      [6, 0, 5, 3],
      [12, 0, 4, 4],
      [0, 5, 4, 4],
      [5, 4, 6, 4],
      [12, 5, 4, 5],
      [0, 10, 6, 4],
      [7, 9, 4, 5],
      [12, 11, 4, 4],
      [0, 15, 7, 1],
      [8, 15, 8, 1],
    ];
    this.fill(mortar);
    for (const [sx, sy, sw, sh] of stones) {
      const main = palette[Math.floor(rng() * palette.length)];
      const shade = palette[Math.floor(rng() * palette.length)];
      for (let dy = 0; dy < sh; dy++) {
        for (let dx = 0; dx < sw; dx++) {
          this.set(sx + dx, sy + dy, rng() > 0.65 ? shade : main);
        }
      }
    }
  }

  /** Draw repeating rippled Minecraft water or lava */
  liquid(palette: string[], ripple: string, seed: number, highlight?: string): void {
    this.scatter(palette, seed, 1);
    const rng = mulberry32(seed + 91);
    for (let y = 0; y < this.size; y += 2) {
      const shift = Math.floor(rng() * this.size);
      const len = 3 + Math.floor(rng() * 4);
      for (let dx = 0; dx < len; dx++) {
        this.set(shift + dx, y, ripple);
      }
      if (highlight && rng() > 0.55) {
        this.set(shift + 1, y, highlight);
      }
    }
  }

  /** Upscale nearest-neighbor to targetSize (default 64×64) RGBA ImageData */
  toImageData(targetSize = 64): ImageData {
    const scale = targetSize / this.size;
    const out = new Uint8ClampedArray(targetSize * targetSize * 4);
    for (let y = 0; y < targetSize; y++) {
      const sy = Math.floor(y / scale);
      for (let x = 0; x < targetSize; x++) {
        const sx = Math.floor(x / scale);
        const si = (sy * this.size + sx) * 4;
        const di = (y * targetSize + x) * 4;
        out[di] = this.data[si];
        out[di + 1] = this.data[si + 1];
        out[di + 2] = this.data[si + 2];
        out[di + 3] = this.data[si + 3];
      }
    }
    return new ImageData(out, targetSize, targetSize);
  }
}

/** Build a crisp 32×32 pixel-art icon from an ASCII matrix */
export function buildSpriteFromAscii(
  rows: string[],
  colorMap: Record<string, string>,
  scale = 2,
): ImageData {
  const h = rows.length;
  const w = rows[0].length;
  const tw = w * scale;
  const th = h * scale;
  const out = new Uint8ClampedArray(tw * th * 4);

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const hex = colorMap[ch];
      if (!hex) continue;
      const [r, g, b, a] = hexToRgba(hex);
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const di = ((y * scale + sy) * tw + (x * scale + sx)) * 4;
          out[di] = r;
          out[di + 1] = g;
          out[di + 2] = b;
          out[di + 3] = a;
        }
      }
    }
  }
  return new ImageData(out, tw, th);
}

/** Generate pixel-art directional arrow for live player navigation marker */
export function createPlayerArrowSprite(fill = '#38f5e6', outline = '#0f2326', accent = '#ffffff'): ImageData {
  const rows = [
    '.......OO.......',
    '......OAAO......',
    '.....OAFFAO.....',
    '....OAFWWFAO....',
    '...OAFWWWWFAO...',
    '...OAFFWWFFAO...',
    '..OAFFFFFFFFAO..',
    '..OFFFFFFFFFFO..',
    '.OFFFFFFFFFFFFO.',
    '.OFFFFOOOOFFFFO.',
    'OFFFFO....OFFFFO',
    'OFFFO......OFFFO',
    'OFFO........OFFO',
    '.OO..........OO.',
    '................',
    '................',
  ];
  return buildSpriteFromAscii(
    rows,
    {
      O: outline,
      F: fill,
      A: accent,
      W: '#d8ffff',
    },
    3,
  );
}

/** Generate pixel-art beacon pin sprites for origin (emerald) / destination (redstone) */
export function createBeaconPinSprite(primary: string, bright: string, dark: string): ImageData {
  const rows = [
    '....OOOOOOOO....',
    '..OOBBBBBBBBOO..',
    '.OBBPPPPPPPPBBO.',
    '.OBPPPPWWPPPPBO.',
    'OBPPPWWWWWPPPBB.',
    'OBPPPPWWWWPPPDBO',
    'OBPPPPPPPPPPDDBO',
    '.OBPPPPPPPPDDDO.',
    '.OBBPPPPPPDDDBO.',
    '..OOBPPPPDDDDO..',
    '...OOBPPPDDDO...',
    '....OOBPDDOO....',
    '.....OOBDOO.....',
    '......OOOO......',
    '.......OO.......',
    '................',
  ];
  return buildSpriteFromAscii(
    rows,
    {
      O: '#141414',
      B: bright,
      P: primary,
      D: dark,
      W: '#ffffff',
    },
    2,
  );
}

/** Helper to draw window grids onto a building facade */
export function drawFacadeWindows(
  grid: PixelGrid,
  winColors: string[],
  frameColor: string,
  sillColor?: string,
  startX = 2,
  startY = 2,
  winW = 3,
  winH = 4,
  stepX = 6,
  stepY = 8,
  seed = 101,
): void {
  const rng = mulberry32(seed);
  for (let y = startY; y + winH <= grid.size; y += stepY) {
    for (let x = startX; x + winW <= grid.size; x += stepX) {
      grid.rect(x - 1, y - 1, winW + 2, winH + 2, frameColor);
      const color = winColors[Math.floor(rng() * winColors.length)];
      grid.rect(x, y, winW, winH, color);
      // Subtle pixel glint on top-left corner of window
      grid.set(x, y, winColors[0]);
      if (sillColor) {
        grid.rect(x - 1, y + winH, winW + 2, 1, sillColor);
      }
    }
  }
}

/**
 * Draw crisp horizontal architectural course lines (floor slab bands) + vertical
 * pilasters + recessed framed Minecraft glass panes onto a 32×32 modular wall grid.
 */
export function drawModularWall(
  grid: PixelGrid,
  opts: {
    slabColor: string;
    slabHighlight: string;
    pilasterColor: string;
    pilasterShade: string;
    frameColor: string;
    sillColor: string;
    glassColors: string[];
    glintColor: string;
    glassDark: string;
    rows: number; // e.g. 2 or 4 floors per 32px tile
    cols: number; // e.g. 2 or 4 bays per 32px tile
    winW: number;
    winH: number;
    pilasterWidth?: number;
    slabHeight?: number;
    litChance?: number;
    litColors?: string[];
    seed: number;
  },
): void {
  const size = grid.size;
  const rng = mulberry32(opts.seed);
  const floorH = Math.floor(size / opts.rows);
  const bayW = Math.floor(size / opts.cols);
  const pW = opts.pilasterWidth ?? 2;
  const sH = opts.slabHeight ?? 2;

  // Vertical corner/bay pilasters
  for (let c = 0; c < opts.cols; c++) {
    const px = c * bayW;
    grid.rect(px, 0, pW, size, opts.pilasterColor);
    grid.rect(px + pW - 1, 0, 1, size, opts.pilasterShade);
  }

  // Horizontal floor slab separators
  for (let r = 0; r < opts.rows; r++) {
    const py = r * floorH;
    grid.rect(0, py, size, sH, opts.slabColor);
    grid.rect(0, py, size, 1, opts.slabHighlight);
  }

  // Centered recessed Minecraft glass panes inside each bay
  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      const bx = c * bayW + pW;
      const by = r * floorH + sH;
      const availW = bayW - pW;
      const availH = floorH - sH;
      const wx = bx + Math.max(0, Math.floor((availW - opts.winW) / 2));
      const wy = by + Math.max(0, Math.floor((availH - opts.winH) / 2));

      // Outer recess frame
      grid.rect(wx - 1, wy - 1, opts.winW + 2, opts.winH + 2, opts.frameColor);

      const useLit =
        opts.litChance &&
        opts.litColors &&
        opts.litColors.length > 0 &&
        rng() < opts.litChance;

      const pane = useLit
        ? opts.litColors![Math.floor(rng() * opts.litColors!.length)]
        : opts.glassColors[Math.floor(rng() * opts.glassColors.length)];

      grid.rect(wx, wy, opts.winW, opts.winH, pane);

      // Subtle diagonal pixel glint & bottom-right shadow
      if (useLit) {
        grid.set(wx + Math.floor(opts.winW / 2), wy + Math.floor(opts.winH / 2), opts.glintColor);
      } else {
        grid.set(wx, wy, opts.glintColor);
        if (opts.winW >= 3 && opts.winH >= 3) {
          grid.set(wx + 1, wy, opts.glintColor);
          grid.set(wx, wy + 1, opts.glintColor);
          grid.set(wx + opts.winW - 1, wy + opts.winH - 1, opts.glassDark);
        }
      }

      // Window sill ledge
      grid.rect(wx - 1, wy + opts.winH, opts.winW + 2, 1, opts.sillColor);
    }
  }
}

/** Draw ribbed Korean traditional Giwa (기와) roof tiles — zero windows */
export function drawGiwaRoof(
  grid: PixelGrid,
  base: string,
  ridge: string,
  valley: string,
  highlight: string,
  seed: number,
): void {
  const rng = mulberry32(seed);
  grid.fill(base);
  for (let x = 0; x < grid.size; x++) {
    const colMod = x % 4;
    for (let y = 0; y < grid.size; y++) {
      if (colMod === 0) {
        grid.set(x, y, valley);
      } else if (colMod === 1) {
        grid.set(x, y, y % 4 === 0 ? highlight : ridge);
      } else if (colMod === 2) {
        grid.set(x, y, y % 4 === 3 ? valley : rng() > 0.7 ? ridge : base);
      } else {
        grid.set(x, y, y % 4 === 2 ? valley : base);
      }
    }
  }
}

/** Draw clean Minecraft smooth stone / concrete rooftop double-slab grid — zero windows */
export function drawSlabRoof(
  grid: PixelGrid,
  baseColors: string[],
  seam: string,
  highlight: string,
  seed: number,
  tileStep = 8,
): void {
  grid.scatter(baseColors, seed, 1);
  for (let i = 0; i < grid.size; i += tileStep) {
    grid.rect(i, 0, 1, grid.size, seam);
    grid.rect(0, i, grid.size, 1, seam);
    grid.rect(i + 1, 1, tileStep - 2, 1, highlight);
  }
}

/** Draw stepped wood/terracotta shingle roof — zero windows */
export function drawShingleRoof(
  grid: PixelGrid,
  colors: string[],
  seam: string,
  highlight: string,
  seed: number,
): void {
  const rng = mulberry32(seed);
  for (let y = 0; y < grid.size; y++) {
    const isRowSeam = y % 4 === 0;
    const offset = Math.floor(y / 4) % 2 === 1 ? 2 : 0;
    for (let x = 0; x < grid.size; x++) {
      if (isRowSeam) {
        grid.set(x, y, seam);
      } else if ((x + offset) % 4 === 0) {
        grid.set(x, y, seam);
      } else if (y % 4 === 1 && rng() > 0.45) {
        grid.set(x, y, highlight);
      } else {
        grid.set(x, y, colors[Math.floor(rng() * colors.length)]);
      }
    }
  }
}

/** Draw a glowing sea-lantern / gold spire beacon block — zero windows */
export function drawBeaconBlock(
  grid: PixelGrid,
  outer: string,
  mid: string,
  core: string,
  center: string,
): void {
  grid.fill(outer);
  grid.rect(1, 1, grid.size - 2, grid.size - 2, mid);
  grid.rect(3, 3, grid.size - 6, grid.size - 6, core);
  grid.rect(5, 5, grid.size - 10, grid.size - 10, center);
}
