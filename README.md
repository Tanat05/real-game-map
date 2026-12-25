<div align="center">

# CraftNavi (`real-game-map`)

**Turn the real world into a playable Minecraft-style 3D & 2D voxel map with live turn-by-turn navigation.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-03C75A?style=for-the-badge&logo=github)](https://tanat05.github.io/real-game-map/)
[![Latest Release](https://img.shields.io/github/v/release/Tanat05/real-game-map?style=for-the-badge&color=1677FF)](https://github.com/Tanat05/real-game-map/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)

</div>

---

## Overview

**CraftNavi** transforms OpenStreetMap vector data into a procedural pixel-art voxel world right in your browser and on Android. Explore cities anywhere on Earth with purpose-built modular 3D buildings, custom voxel landmarks, pixel-art POI icons, and real-time voice-guided navigation wrapped in a clean, modern map UI.

## Key Features

- **Modular Purpose-Built 3D Voxel Architecture**
  - Dynamically analyzes each building's footprint area, aspect ratio, height, and nearby POIs to generate distinct Minecraft-inspired structures with windowless roofs:
    - **Hospitals**: Crisp clinical white facades with red-cross helipad rooftops
    - **Schools & Libraries**: Warm academic brick with rooftop bell/clock towers
    - **Shops & Restaurants**: Striped retail awnings and storefront display windows
    - **Industrial**: Corrugated steel walls, hazard stripes, metal roofs, and smokestacks
    - **Palaces & Cultural Sites**: Traditional stepped Giwa (기와) roofs and Dancheong-inspired columns
    - **Residential & Skyscrapers**: Stepped pitched roofs, apartment rooftop cores, and glowing beacon spires
- **10 Hand-Crafted Voxel Landmarks**
  - **Global**: Eiffel Tower (Paris), Tokyo Tower (Tokyo), Empire State Building (NYC), Big Ben (London)
  - **Korea**: Lotte World Tower, N Seoul Tower, Gyeongbokgung Geunjeongjeon, Gwanghwamun Gate, Sungnyemun, 63 Building
- **Pixel-Art POI Icons & Classic Map Pointer**
  - Custom `16×16` pixel sprites for restaurants (cooked steak on a plate), cafés, bakeries, pubs, monuments, subway minecarts, hospitals, shops, schools, parks, hotels, and banks
  - Authentic white Minecraft in-game map directional pointer for your live GPS location
- **4 Procedural Game Texture Packs (Dedicated Settings Page)**
  - **Overworld** (daylight grass, brick, Giwa, and quartz)
  - **Night** (moonlit terrain with glowing lit windows)
  - **Nether** (lava rivers and nether brick fortresses)
  - **Pixel RPG** (16-bit classic JRPG world map)
- **Dedicated 3D & 2D Modes**
  - Switch seamlessly between 3D voxel extrusions and a crisp top-down 2D pixel roof map with drop shadows
- **Worldwide Search, Navigation & CarPlay Mode**
  - Global place search via Nominatim + Photon fallback
  - Turn-by-turn routing via Valhalla (`driving`, `walking`, `cycling`) with OSRM automatic fallback
  - Driving simulation (`1x` / `2x` / `4x`), live GPS tracking, and multi-language TTS voice guidance
  - **CarPlay / Vehicle Mode**: High-contrast widescreen driving HUD with a left dock, large turn card, and speedometer
- **Multi-Language Support**
  - Instant switching across **English (`EN`)**, **Korean (`KO`)**, **Japanese (`JA`)**, and **Chinese (`ZH`)** for UI, map labels, search, routing, and voice guidance

## Quick Shortcuts

| Key | Action |
| :---: | --- |
| `1` – `4` | Switch texture pack (Overworld / Night / Nether / Pixel RPG) |
| `5` | Toggle 3D Voxel View / 2D Top-Down Map |
| `Esc` | Close Settings modal |

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Vanilla CSS
- **Mapping**: MapLibre GL JS v5 + OpenFreeMap (OpenMapTiles vector tiles & multilingual glyphs)
- **Routing & Geocoding**: Valhalla, OSRM, Nominatim, Photon
- **Mobile**: Capacitor (Android APK automatically built and published on every tagged release)

## Getting Started

```bash
npm install
npm run dev
```

### Production Build

```bash
npm run build
```

### Android / iOS Native Packaging (Capacitor)

Pre-built Android APKs are available on the [Releases](https://github.com/Tanat05/real-game-map/releases) page. To build locally:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/geolocation
npx cap add android
npm run build && npx cap sync android
```

## License

Licensed under the [MIT License](LICENSE).
