# Architecture

## Overview

Mosslight is a static, framework-free browser application. `index.html` loads `src/main.js` as an ES module. The game owns one mutable state object, advances it on each animation frame, and renders it through Three.js.

```text
index.html
  ├── style.css
  └── src/main.js
        ├── content.js      game data and tuning values
        ├── game.js         state, rules, persistence, sharing
        ├── render.js       scene, camera, picking, frame rendering
        │     ├── meshes.js
        │     ├── town_meshes.js
        │     └── animals.js
        └── audio.js        procedural music and effects
```

`vendor/three.module.min.js` supplies Three.js r170. There is no bundler, package manager, backend, or generated asset pipeline.

## Module responsibilities

| File | Responsibility |
| --- | --- |
| `index.html` | HUD, tool dock, dialogs, Studio, Almanac, Photo Mode, and module entry point |
| `style.css` | Paper-like visual system, responsive HUD, panels, controls, and overlays |
| `src/main.js` | DOM bindings, tool selection, camera input, tile actions, undo/redo, UI refresh, and main loop |
| `src/content.js` | Crops, buildings, upgrades, decorations, animals, events, presets, blueprint scripts, balance constants, and grid helpers |
| `src/game.js` | State creation, simulation rules, economy, placement, blueprint scripts, discoveries, events, saves, and share encoding |
| `src/render.js` | Three.js scene lifecycle, island construction, camera, lighting, hit-testing, animation, and visual state synchronization |
| `src/meshes.js` | Reusable farm, crop, decor, ring-building, prop, villager, and animal mesh builders |
| `src/town_meshes.js` | Town buildings, hazards, wedding arch, bridges, waterfalls, stairs, and maritime meshes |
| `src/animals.js` | Animal and villager registries, A* navigation, movement, reactions, encounters, and living-world animation |
| `src/audio.js` | Web Audio setup, generative seasonal music, ambience, and interaction effects |
| `src/sketch.js` | Seeded random and colour-mixing helpers |
| `Makefile` | Local Python static-server command |

## State model

`createState()` returns the initial schema, currently version `8`.

Key groups:

- **World:** `gridSize`, row-major `tiles`
- **Economy:** `coins`, `lastIncome`, `harvested`, `sandbox`
- **Time:** `clock`, `day`, `speed`, `timeMode`, `weatherOverride`
- **Tools:** `tool`, `tab`, `seed`, `brush`
- **Farm:** upgrades, ring buildings, seed storage, feed storage
- **Progress:** discoveries, claimed letters, postcard count
- **Animals:** feeding timestamps and greeted-species records
- **Events:** dynamic event, hazard setting, event and automation timers
- **Blueprints:** active build script with step index, timer, pause state, and event log

### Tile layout

A tile represents one island cell:

```js
{
  crop: null,
  decor: null,
  building: null,
  water: 0,
  fert: 1,
  h: 1,
  tilled: false,
}
```

Tile index is `y * gridSize + x`. `gridSize` supports 10, 12, 14, and 16.

Ring buildings use a separate object keyed by slot ID. Town buildings live on tiles. A tile normally contains a crop, decoration, or town building rather than several at once.

## Runtime flow

1. `main.js` loads local state and optionally decodes a `#farm=` share hash.
2. `advance(state, 0)` initializes derived state.
3. Audio and the Three.js world are created.
4. DOM controls, canvas input, keyboard input, and resize handling are registered.
5. `requestAnimationFrame(frame)` starts the loop.

Each frame:

1. Clamp elapsed time and call `advance(state, dt)`.
2. Update camera smoothing and event announcements.
3. Call `world.render(state, cam, now, interactionState)`.
4. Refresh UI at a throttled interval and update audio ambience.
5. Save state about every four seconds.

`pagehide` also triggers a save.

## Input and interaction

`main.js` owns pointer and keyboard state. `render.js` exposes picking through `world.pick()`.

Interaction flow:

```text
pointer input
  → main.js gesture handling
  → world.pick()
  → tile / slot / animal / fire / boat selection
  → game.js mutation
  → feedback, undo snapshot, UI refresh
  → next render reads updated state
```

Camera controls are independent of tile tools:

- Normal drag rotates and tilts.
- Middle/right drag pans.
- Wheel zooms.
- Two-finger pinch zooms and pans.
- Touch long-press then drag pans without zooming.
- Brush mode turns supported tools into drag painting.

Undo and redo serialize selected state into in-memory JSON snapshots. The stack holds up to 30 entries. Snapshots are not full exports; some transient animal, event, and interface state is excluded.

## Rendering

The renderer uses:

- Orthographic camera
- Toon materials and ink-style edge lines
- Procedural low-poly geometry
- Shared materials for common surfaces
- Dynamic directional light, hemisphere light, and warm night point lights
- Soft shadows
- Seasonal colour and terrain palettes
- Animated water, plants, animals, boats, weather, and effects

No external models, texture images, or fonts are fetched. Mesh builders create objects in code. `disposeObject3D()` and `clearGroup()` handle non-shared geometry/material disposal when visual groups are rebuilt.

## Persistence and sharing

### Local save

- Key: `chill-farm-save-v8`
- Storage: browser `localStorage`
- Contents: full serializable game state
- Frequency: roughly every four seconds plus `pagehide`
- Failure behaviour: storage errors are caught; the game continues in memory

Older keys from versions 3–7 are checked if the current key is absent. Invalid data falls back to a fresh farm.

### Share payload

- URL form: `#farm=<base64url-json>`
- Current payload version: `3`
- Decoder accepts payload versions 1–3
- Payload: compact layout, terrain, buildings, crops, coins, day, and Studio settings

The share format is intentionally smaller than a local save. It is not encrypted and should not be treated as a secure backup. Decoding validates grid length and clamps many values, but malformed input can still throw before validation; callers catch that failure.

Building rotation is stored in local saves, undo snapshots, and share payloads. Older saves and share codes without rotation default to 0°.

## Audio

`audio.js` uses the Web Audio API directly. Audio starts only after a user gesture unlocks the context.

- Four seasonal pentatonic scales
- Generative melody and accompaniment
- Rain ambience
- Interaction sounds and event effects
- Separate mute and music preferences

Audio automatically quiets when the document is hidden.

## Current constraints

- No lint command, type checking, or CI.
- No package manifest or build step.
- `main.js`, `game.js`, and `render.js` are large and hold broad responsibilities.
- State mutation is spread across game rules, UI actions, and world callbacks.
- Rebuilding procedural scene groups can be expensive at larger grid sizes.
- Local saves are single-browser and vulnerable to site-data clearing.
- Share payloads do not preserve every full-save field.
- No visible WebGL-unavailable fallback or initialization error screen.
- `Tab` is captured for dock cycling when no panel is open; keyboard focus behaviour needs an accessibility review.
- ES modules require an HTTP(S) static host rather than direct `file://` loading.

## Safe change map

| Change | Start here |
| --- | --- |
| Crop, cost, building, or event values | `src/content.js` |
| Growth, income, placement, save, or share rules | `src/game.js` |
| HUD markup or panel structure | `index.html`, then `src/main.js` |
| Tool behaviour or keyboard controls | `src/main.js` |
| Lighting, camera, terrain, or scene animation | `src/render.js` |
| Existing mesh appearance | `src/meshes.js` or `src/town_meshes.js` |
| Animal or villager behaviour | `src/animals.js` |
| Music or sound effects | `src/audio.js` |
| Responsive layout and visual styling | `style.css` |

When changing save or share structure, update the relevant version and test both fresh and existing farms.
