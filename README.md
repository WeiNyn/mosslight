# Mosslight

A cozy, hand-drawn farm and hillside town diorama that runs entirely in the browser. Plant terraced fields, shape the island, build a little town, tend animals, and watch the seasons turn.

Inspired by the compact, satisfying town-building feel of [LittleCity.io](https://littlecity.io/). Mosslight is an independent project and is not affiliated with LittleCity.

## Status

**Play online:** https://weinyn.github.io/mosslight/

Playable prototype. No account, backend, package install, or build step required.

The current version includes:

- A 10×10 island that expands to 12×12, 14×14, and 16×16.
- Five crops, watering, soil fertility, harvest bonuses, and automated planting.
- Ten ring buildings with upgrades, twin merges, and neighbour combos.
- Seventeen town building types, floor stacking, LittleCity-style auto-expanding landmark blocks, settlement tiers, and town income.
- Rotatable buildings with live placement previews for buildings, decorations, and terrain.
- Terrain sculpting from Lowland to Summit, roads, brooks, bridges, and waterfalls.
- Discoverable Wonders, letters, rewards, nine farm presets, six phased blueprint scripts, and sandbox mode.
- Farm animals, wildlife, villagers, boats, cargo-ship visits, and grid-based pathfinding around obstacles.
- Four seasons, day/night lighting, weather, celebrations, storms, and fires.
- Photo mode with downloadable postcards and shareable farm links/codes.
- Responsive paper HUD for phones and tablets, with touch camera controls.
- Procedural Web Audio music and sound effects.

## Run locally

From this directory:

```sh
make serve
```

Open <http://localhost:8123>.

Choose another port if needed:

```sh
PORT=3000 make serve
```

Without Make, use Python directly:

```sh
python3 -m http.server 8123
```

Use a modern browser with WebGL 2 support. Serve the project over HTTP; opening `index.html` through `file://` does not work reliably with ES modules.

## Controls

| Input | Action |
| --- | --- |
| Drag | Rotate and tilt the camera |
| Touch drag | Rotate and tilt the camera |
| Two-finger pinch or drag | Zoom and pan |
| Right-drag or middle-drag | Pan |
| Touch long-press then drag | Pan |
| Mouse wheel or two-finger pinch | Zoom |
| Click a plot or object | Use the selected tool or interact |
| `Q` / `E` or left / right arrows | Rotate camera |
| `R` | Reset camera |
| `T` | Rotate building placement 90° |
| `B` | Toggle brush mode |
| Hold `Shift` while brushing | Temporarily use the brush |
| `Tab` | Cycle Farm, Roads, Decor, Town, Terrain tabs |
| `1`–`9` | Select a tool in the current dock |
| `Space` | Pause or resume simulation |
| `J` | Open Farm Almanac |
| `G` | Open Farm Studio |
| `P` | Enter or exit Photo Mode |
| `M` | Mute or unmute all audio |
| `N` | Toggle music |
| `Ctrl`/`Cmd` + `Z` | Undo |
| `Ctrl`/`Cmd` + `Shift` + `Z` or `Ctrl` + `Y` | Redo |
| `Escape` | Close a panel, exit Photo Mode, or cancel placement |

## First minutes

1. Select a seed, click an empty plot, then click the crop to water it.
2. Harvest ripe crops for coins and compost to improve future yields.
3. Open **Shop** to place production buildings around the field.
4. Try **Farm Studio → Grow a farm** to explore a prepared island, or queue a blueprint script to build one set piece by piece.
5. Place adjacent twin buildings or useful neighbours to discover merges and combos.
6. Open **Farm Almanac** to follow discoveries, recipes, critters, and letters.
7. Use **Photo Mode** to choose lighting and weather, then download a postcard.

## Saves and sharing

- Farm state autosaves to `localStorage` about every four seconds and when the page hides.
- Audio preferences use separate `localStorage` keys.
- Share links and codes contain a compact farm snapshot. They are not encrypted or server-hosted.
- Clearing browser site data removes the local save. Export a share code before resetting browser storage if you want to keep a layout.

## Documentation

- [Gameplay and design](docs/GAMEPLAY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development and deployment](docs/DEVELOPMENT.md)
- [Roadmap and known gaps](docs/ROADMAP.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## Checks

```sh
make check
```

Runs Node logic tests plus a browser smoke test. The browser smoke test needs the `agent-browser` CLI available on `PATH`.

## Tech stack

Vanilla JavaScript ES modules, HTML, CSS, Three.js r170, Web Audio, and `localStorage`. Geometry, materials, music, and effects are generated in code. The only vendored runtime dependency is `vendor/three.module.min.js`.

## License

No project-wide license has been selected yet. The vendored Three.js code is MIT-licensed; see [Third-party notices](THIRD_PARTY_NOTICES.md).
