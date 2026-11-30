# Development and deployment

## Requirements

- Python 3 for the provided local server
- Git
- A modern browser with WebGL 2 support
- Optional: Node.js if adding future JavaScript tooling

No dependency installation is required. The vendored Three.js file is already present.

## Local server

```sh
make serve
```

Default address: <http://localhost:8123>.

Custom port:

```sh
PORT=3000 make serve
```

Equivalent Python command:

```sh
python3 -m http.server 8123
```

Stop the server with `Ctrl+C`.

Do not use `file://` for normal development. ES module imports and browser security behaviour are more reliable over HTTP.

## Working conventions

- Use ES modules; do not introduce a framework or bundler without an explicit decision.
- Keep the static-host model unless a concrete requirement justifies build tooling.
- Follow existing two-space indentation, semicolons, and single-quoted JavaScript strings.
- Put gameplay data and balance values in `src/content.js` before hard-coding them elsewhere.
- Keep rules in `src/game.js`; `src/main.js` should mainly translate input into rules and feedback.
- Mesh builders should own geometry and materials they create. Respect shared-material disposal flags.
- Update docs when controls, persistence, architecture, or public project structure changes.

## Validation

Automated checks live in `tests/`:

```sh
make test
make smoke
make check
```

`make test` uses Node's built-in test runner. It covers the farming loop, presets, blueprint previews and scripts, snapshot/restore, save fixtures, malformed saves, and share round trips.

`make smoke` starts a temporary static server and drives a browser through startup, mobile HUD, blueprint preview/queue/undo, script progress, timed Harvest Rush, requested-crop markers, plant → water → harvest, navigation counters, water blocking, placement previews, keyboard rotation, a 12×12 preset, a full 50-step script, and a 320px viewport. It needs the `agent-browser` CLI on `PATH`.

The browser smoke test uses `window.mosslightDebug`, exposed by `src/main.js`, to inspect and drive deterministic state changes.

## Manual smoke checklist

### Startup and camera

- Fresh browser profile loads without console errors.
- Island, HUD, dock, and crops render.
- Drag rotates and tilts.
- Right-drag or middle-drag pans.
- Wheel zooms.
- Two-finger pinch works on a touch device or emulator.
- Long-press then drag pans on a touch device.
- `Q`, `E`, and `R` work.

### Farming

- Plant each crop type.
- Water a crop and confirm moisture feedback.
- Let a crop ripen; 2× speed can shorten the wait.
- Harvest and receive coins.
- Compost a bare plot and confirm fertility feedback.
- Confirm undo and redo restore a changed plot.
- Use Brush or hold `Shift` to paint a supported tool across plots.

### Buildings and town

- Buy and place a ring building.
- Upgrade it through the inspector.
- Place matching twins and trigger a merge.
- Place a known neighbour pair and trigger a combo.
- Build a town house and add floors.
- Build a Seed Silo and Feed Barn, stock them, and observe automation.
- Repair or extinguish a damaged/fire target.

### Terrain and discoveries

- Raise, lower, and level terrain.
- Place a road and brook to create a bridge.
- Lead a brook over a terrace to create a waterfall.
- Confirm new Wonders and letters appear in the Almanac.

### Studio and media

- Load each of the nine presets.
- Expand land to a larger grid.
- Toggle sandbox and hazards.
- Trigger a celebration and a hazard.
- Override time and weather.
- Enter Photo Mode, change lighting, and capture a postcard.
- Download the postcard PNG.
- Export a share code, reload, import it, and compare the layout.

### Persistence and resilience

- Wait at least five seconds, reload, and confirm the farm persists.
- Confirm audio preferences persist.
- Test with storage blocked or unavailable; the running game should continue.
- Test an invalid share code; the current farm should remain usable.
- Resize to a narrow mobile viewport and check controls and panels.

## Testing save states safely

Prefer a separate browser profile or incognito window. Do not clear storage in a profile that contains a farm you want to keep.

For a disposable local test, this console snippet removes current saves and audio preferences:

```js
localStorage.removeItem('chill-farm-save-v8');
localStorage.removeItem('chill-farm-mute');
localStorage.removeItem('chill-farm-music');
location.reload();
```

Older save keys are `chill-farm-save-v3` through `chill-farm-save-v7`.

Export a share code before intentionally replacing a farm. Share codes are compact snapshots, not full backups.

## Git workflow

The repository uses `main` as its default branch. Create a short-lived branch for each change:

```sh
git checkout -b docs/gameplay-baseline
```

Review before committing:

```sh
git status --short
git diff --check
git diff
```

Suggested commit style:

```text
docs: clarify share format
fix: preserve water when expanding island
feat: add new town building
```

No remote is configured yet. Add one when the hosting location is decided:

```sh
git remote add origin <repository-url>
git push -u origin main
```

## GitHub Pages

The repository deploys automatically from `main` through `.github/workflows/deploy.yml`. In GitHub, open **Settings → Pages** and choose **GitHub Actions** as the source. No build step or generated files are required.

## Static deployment

Mosslight can be served by any static host that supports:

- HTTPS
- Correct `Content-Type` for `.js` files
- Normal asset paths for `index.html`, `style.css`, `src/`, and `vendor/`
- WebGL 2 in the visitor's browser

No routing rewrites are required. Share state uses the URL hash, so the server only needs to serve the application shell.

HTTPS is recommended for clipboard access. When clipboard APIs are unavailable, the UI falls back to showing a generated link or code.

## Persistence versioning

- Local save schema: `v8`
- Share payload schema: `v3`, with decoding support for `v1`–`v3`

When a change makes old state incompatible:

1. Add or update migration/normalisation logic.
2. Bump the relevant schema version.
3. Preserve older key or payload support where practical.
4. Test fresh, current, and oldest supported saves.
5. Update this document and the architecture notes.

## Next tooling decision

Do not add npm scripts, a framework, or a build pipeline solely for convention. If automated browser coverage is added, first choose a minimal smoke-test setup that can launch the existing static server and verify startup plus one plant/harvest flow.
