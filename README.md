<div align="center">
  <img src="docs/media/logo.png" alt="CraftNavi Logo" width="128" />

  <h1>CraftNavi</h1>

  <p><strong>Minecraft-Style 3D/2D Voxel World Map &amp; Turn-by-Turn Navigation</strong></p>

  <p>
    <a href="https://tanat05.github.io/real-game-map/">
      <img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-03c75a?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live Demo" />
    </a>
    <a href="https://github.com/Tanat05/real-game-map/releases">
      <img src="https://img.shields.io/badge/Release-v1.3.2-32f5e6?style=for-the-badge&logo=github&logoColor=141210" alt="Latest Release" />
    </a>
    <a href="https://github.com/Tanat05/real-game-map/releases/latest">
      <img src="https://img.shields.io/badge/Android-APK%20Download-3ddc84?style=for-the-badge&logo=android&logoColor=white" alt="Android APK" />
    </a>
    <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License" />
  </p>

  <p>
    <a href="https://tanat05.github.io/real-game-map/">Explore Live Map</a> ·
    <a href="docs/media/craftnavi-promo.mp4">Watch HD Promo Video (MP4)</a> ·
    <a href="https://github.com/Tanat05/real-game-map/releases">Download Android APK</a>
  </p>
</div>

---

## Promo Preview

<div align="center">
  <img src="docs/media/craftnavi-promo.gif" alt="CraftNavi Promotional Preview" width="720" />
  <br />
  <sub>
    Click <a href="docs/media/craftnavi-promo.mp4"><strong>here</strong></a> to watch or download the full 1280×720 HD promotional video (<code>craftnavi-promo.mp4</code>).
  </sub>
</div>

---

## Screenshots

| 3D Modular Voxel City (Overworld) | Live Turn-by-Turn Navigation |
| :---: | :---: |
| <img src="docs/media/screenshot-3d-overworld.png" alt="CraftNavi 3D Overworld View" width="440" /> | <img src="docs/media/screenshot-navigation.png" alt="CraftNavi Turn-by-Turn Navigation" width="440" /> |
| **Instant 2D Top-Down Roof Map** | **Nether Theme (Animated Lava)** |
| <img src="docs/media/screenshot-2d-mode.png" alt="CraftNavi 2D Top-Down Mode" width="440" /> | <img src="docs/media/screenshot-nether.png" alt="CraftNavi Nether Theme" width="440" /> |

<div align="center">
  <img src="docs/media/screenshot-settings.png" alt="CraftNavi Settings & Resource Pack Loader" width="600" />
  <br />
  <sub>Clean Settings panel — switch themes, import your own Minecraft Resource Pack (<code>.zip</code>), toggle 3D/2D, languages, TTS, CarPlay mode, and GPS permissions.</sub>
</div>

---

## Key Features

- **3D &amp; 2D Modular Voxel World Map** — Real-world OpenStreetMap / OpenFreeMap vector tiles transformed into axis-aligned, Minecraft-inspired voxel cities with unified pixel scale (`64×64` blocks).
- **Purpose-Driven Architecture &amp; Global Landmarks** — Hospitals, schools, shops, worship halls, industrial stacks, palaces, and custom multi-tier voxel landmarks (Lotte World Tower, N Seoul Tower, Gyeongbokgung, Gwanghwamun, Sungnyemun, 63 Building, Eiffel Tower, Tokyo Tower, Empire State Building, Big Ben).
- **Pixel-Art POI Icons** — Recognizable voxel icons for restaurants (cooked steak on a plate), cafés, bakeries, drinks, transit stations, clinics, shops, monuments, and more.
- **Worldwide Turn-by-Turn Navigation** — Powered by Valhalla (with OSRM fallback) and Nominatim/Photon geocoding across Driving, Walking, and Cycling modes, complete with live simulation (`1× / 2× / 4×`), TTS voice guidance, and the classic white Minecraft directional player pointer.
- **Selective Route Occlusion Transparency** — Only buildings that actually block the camera's line of sight to the active route or player arrow fade cleanly into ghost view; every other building stays 100% solid.
- **Authentic Animated Liquids &amp; Themes** — Seamless breathing caustic animations for water and lava across **Overworld**, **Night**, and **Nether** themes, plus pulsing Sea Lantern beacon roofs.
- **Custom Minecraft Resource Pack (`.zip`) Loader** — Drop any Java/legacy Minecraft resource pack `.zip` (Default, Faithful, Bare Bones, Dokucraft, etc.) locally in Settings to apply real block PNG textures — including vertical animation strips (`water_still.png`, `lava_still.png`, `sea_lantern.png`) — without redistributing copyrighted assets.
- **CarPlay / Vehicle Mode &amp; Multilingual UI** — Dedicated widescreen driving HUD with dock, full **EN / KO / JA / ZH** localization, and **true Capacitor native GPS** support for Android APK builds.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Vanilla CSS (Naver Map-inspired light/dark UI)
- **Mapping:** MapLibre GL JS v5 + OpenFreeMap vector tiles
- **Routing &amp; Geocoding:** Valhalla, OSRM, Nominatim, Photon
- **Resource Packs:** JSZip (client-side PNG &amp; animation-strip decoding)
- **Mobile Shell:** Capacitor-ready (auto-builds `craftnavi-android.apk` with native `@capacitor/geolocation` permissions on every GitHub tag release)

---

## Quick Start

```bash
git clone https://github.com/Tanat05/real-game-map.git
cd real-game-map
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Keyboard Shortcuts

| Key | Action |
| :---: | --- |
| `1` | Overworld theme |
| `2` | Night theme |
| `3` | Nether theme |
| `5` | Toggle 3D / 2D view |
| `Esc` | Close Settings modal |

---

## Disclaimer

CraftNavi is an independent, fan-made open-source project and is **not** affiliated with, endorsed by, or associated with Mojang AB or Microsoft. Official Minecraft textures are **not** bundled in this repository; users can optionally load their own `.zip` resource packs locally in the browser/app.

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors · Vector tiles by [OpenFreeMap](https://openfreemap.org/) / [OpenMapTiles](https://www.openmaptiles.org/).

## License

Licensed under the [MIT License](LICENSE).
