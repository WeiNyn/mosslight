import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function runAgent(args) {
  const res = spawnSync('agent-browser', args, { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`agent-browser ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  }
  return res.stdout.trim();
}

function evalExpr(expr) {
  const out = runAgent(['eval', expr]);
  try {
    return JSON.parse(out);
  } catch {
    return out;
  }
}

async function waitForServer(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not ready */
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`static server did not start: ${url}`);
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  stdio: 'ignore',
});

try {
  await waitForServer(base);
  runAgent(['close', '--all']);
  if (process.platform === 'darwin' || process.platform === 'linux') {
    runAgent(['set', 'viewport', '390', '844']);
  }
  runAgent(['open', `${base}/?debug=1`]);
  runAgent(['wait', '1000']);

  const start = evalExpr(`({
    w: innerWidth,
    scrollW: document.documentElement.scrollWidth,
    presets: document.querySelectorAll('#presetlist li').length,
    blueprints: document.querySelectorAll('#blueprintlist li').length,
    canvas: Boolean(document.getElementById('world'))
  })`);
  assert.equal(start.canvas, true);
  assert.equal(start.presets, 9);
  assert.equal(start.blueprints, 6);
  assert.ok(start.scrollW <= start.w, 'mobile viewport has horizontal overflow');
  console.log('✓ startup + mobile HUD');

  const previewShown = evalExpr(`(() => {
    document.querySelector('#blueprintlist button[data-preview]').click();
    return !document.getElementById('blueprintpreview').hidden;
  })()`);
  assert.equal(previewShown, true);
  console.log('✓ blueprint preview');

  const queued = evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.state.sandbox = true;
    d.state.speed = 2;
    document.querySelector('#blueprintlist li button:not([data-preview])').click();
    const info = d.buildScriptInfo(d.state);
    return { total: info.total, undo: !document.getElementById('undobtn').disabled };
  })()`);
  assert.ok(queued.total >= 25);
  assert.equal(queued.undo, true);
  console.log('✓ blueprint queue + undo');

  runAgent(['wait', '2000']);
  const status = evalExpr(`document.getElementById('statusbadge').textContent`);
  assert.match(status, /\d+\/\d+/);
  assert.doesNotMatch(status, /Sandbox/);
  console.log(`✓ script status badge (${status})`);

  const cropFlow = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const i = s.tiles.findIndex((t) => !t.crop && !t.decor && !t.building);
    const x = i % s.gridSize;
    const y = Math.floor(i / s.gridSize);
    s.tool = 'seed';
    s.seed = 'carrot';
    const before = s.coins;
    const a = d.tapTile(s, x, y).kind;
    const b = d.tapTile(s, x, y).kind;
    s.tiles[i].crop.growth = 1;
    const c = d.tapTile(s, x, y).kind;
    return { a, b, c, earned: s.coins - before };
  })()`);
  assert.equal(cropFlow.a, 'plant');
  assert.equal(cropFlow.b, 'water');
  assert.equal(cropFlow.c, 'harvest');
  assert.ok(cropFlow.earned > 0);
  console.log('✓ plant → water → harvest');

  const rush = evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.triggerDynamicEvent(d.state, 'harvest_rush');
    return d.dynamicEventInfo(d.state);
  })()`);
  assert.equal(rush.type, 'harvest_rush');
  assert.equal(rush.progress, 0);
  runAgent(['wait', '300']);
  const rushTag = evalExpr(`document.getElementById('eventtag').textContent`);
  assert.match(rushTag, /Harvest Rush/);
  assert.match(rushTag, /0\/6/);
  evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.state.clock = d.state.dynamicEvent.endsAt - 10000;
    return true;
  })()`);
  runAgent(['wait', '300']);
  assert.equal(evalExpr(`document.getElementById('eventtag').classList.contains('urgent')`), true);
  const rushDone = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const empty = s.tiles.map((tile, i) => ({ tile, i })).filter(({ tile }) => !tile.crop && !tile.decor && !tile.building).slice(0, 6);
    for (const { tile, i } of empty) {
      tile.crop = { key: 'carrot', growth: 1, plantedAt: 0, rnd: i };
      d.tapTile(s, i % s.gridSize, Math.floor(i / s.gridSize));
    }
    return s.lastEventResult;
  })()`);
  assert.equal(rushDone.success, true);
  assert.equal(rushDone.amount, 45);
  runAgent(['wait', '300']);
  assert.equal(evalExpr(`document.getElementById('eventtag').hidden`), true);
  console.log('✓ timed Harvest Rush event');

  const markers = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    d.triggerDynamicEvent(s, 'market_order');
    const crop = d.dynamicEventInfo(s).crop;
    for (const tile of s.tiles) tile.crop = null;
    const empty = s.tiles.map((tile, i) => ({ tile, i })).filter(({ tile }) => !tile.decor && !tile.building).slice(0, 3);
    empty[0].tile.crop = { key: crop, growth: 1, plantedAt: 0, rnd: 1 };
    empty[1].tile.crop = { key: crop, growth: 0.5, plantedAt: 0, rnd: 2 };
    empty[2].tile.crop = { key: crop === 'wheat' ? 'carrot' : 'wheat', growth: 1, plantedAt: 0, rnd: 3 };
    return { crop, first: empty[0].i };
  })()`);
  runAgent(['wait', '400']);
  assert.equal(evalExpr(`window.mosslightDebug.world.eventVisualStats().orderMarkers`), 2);
  evalExpr(`(() => {
    const d = window.mosslightDebug;
    const i = ${markers.first};
    d.tapTile(d.state, i % d.state.gridSize, Math.floor(i / d.state.gridSize));
    return true;
  })()`);
  runAgent(['wait', '350']);
  assert.equal(evalExpr(`window.mosslightDebug.world.eventVisualStats().orderMarkers`), 1);
  evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.triggerDynamicEvent(d.state, 'harvest_rush');
    return true;
  })()`);
  runAgent(['wait', '350']);
  assert.equal(evalExpr(`window.mosslightDebug.world.eventVisualStats().orderMarkers`), 0);
  console.log('✓ requested-crop markers');

  evalExpr(`(window.mosslightDebug.world.resetLivingStats(), true)`);
  runAgent(['wait', '1500']);
  const nav = evalExpr(`window.mosslightDebug.world.livingStats()`);
  assert.ok(nav.pathFinds > 0 || nav.replans > 0, 'no navigation work recorded');
  console.log(`✓ navigation profiling (${nav.pathFinds} paths, ${nav.replans} replans)`);

  const waterNav = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const N = s.gridSize;
    const i = 5 * N + 4;
    const tile = s.tiles[i];
    const old = { decor: tile.decor, crop: tile.crop, building: tile.building };
    tile.crop = null;
    tile.building = null;
    tile.decor = 'brook';
    const p = d.world.worldPosOfTile(4, 5);
    const brookBlocked = !d.world.isWalkableAt(s, p.x, p.z) && d.world.isWaterAt(s, p.x, p.z);
    tile.decor = 'bridge';
    const bridgeOpen = d.world.isWalkableAt(s, p.x, p.z);
    tile.decor = old.decor;
    tile.crop = old.crop;
    tile.building = old.building;
    const shore = d.world.worldPosOfTile(N - 1, 0);
    const pondBlocked = !d.world.isWalkableAt(s, shore.x + 1.5, shore.z - 0.5);
    return { brookBlocked, bridgeOpen, pondBlocked };
  })()`);
  assert.equal(waterNav.brookBlocked, true);
  assert.equal(waterNav.bridgeOpen, true);
  assert.equal(waterNav.pondBlocked, true);
  console.log('✓ water navigation blocked; bridges passable');

  const previews = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const i = s.tiles.findIndex((t) => !t.crop && !t.decor && !t.building);
    const hover = { x: i % s.gridSize, y: Math.floor(i / s.gridSize) };
    s.sandbox = true;
    s.tool = 'town:cottage';
    d.world.render(s, d.cam, performance.now(), { hover, placementRotation: 90 });
    const town = d.world.eventVisualStats().placementPreview;
    s.tool = 'decor:tree';
    d.world.render(s, d.cam, performance.now(), { hover, placementRotation: 90 });
    const decor = d.world.eventVisualStats().placementPreview;
    s.tool = 'raise';
    d.world.render(s, d.cam, performance.now(), { hover, placementRotation: 90 });
    const terrain = d.world.eventVisualStats().placementPreview;
    s.tool = 'seed';
    d.world.render(s, d.cam, performance.now(), { hover: { x: -1, y: -1 }, placementRotation: 90 });
    const hidden = d.world.eventVisualStats().placementPreview;
    return { town, decor, terrain, hidden };
  })()`);
  assert.equal(previews.town, 'town');
  assert.equal(previews.decor, 'decor');
  assert.equal(previews.terrain, 'terrain');
  assert.equal(previews.hidden, '');
  console.log('✓ building, decor, and terrain hover previews');

  evalExpr(`(window.mosslightDebug.state.tool = 'town:cottage', true)`);
  runAgent(['wait', '250']);
  assert.equal(evalExpr(`document.getElementById('rotatebuild').hidden`), false);
  assert.equal(evalExpr(`document.getElementById('rotatebuild').textContent`), '↻ 0°');
  runAgent(['press', 't']);
  runAgent(['wait', '250']);
  assert.equal(evalExpr(`document.getElementById('rotatebuild').textContent`), '↻ 90°');
  evalExpr(`(window.mosslightDebug.state.tool = 'seed', true)`);
  console.log('✓ keyboard placement rotation');

  const preset = evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.applyPreset(d.state, 'winter');
    return { grid: d.state.gridSize, tiles: d.state.tiles.length };
  })()`);
  assert.equal(preset.grid, 12);
  assert.equal(preset.tiles, 144);
  console.log('✓ preset build');

  const stacked = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const t = d.state.tiles.find((tile) => tile.building?.type === 'chapel' || tile.building?.type === 'church');
    t.building.floors = 3;
    return { type: t.building.type, floors: t.building.floors };
  })()`);
  assert.equal(stacked.floors, 3);
  runAgent(['wait', '500']);
  console.log(`✓ stacked landmark render (${stacked.type} 3F)`);

  const autoBlock = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const N = s.gridSize;
    let pair = null;
    for (let y = 0; y < N && !pair; y++) {
      for (let x = 0; x < N - 1; x++) {
        const a = s.tiles[y * N + x];
        const b = s.tiles[y * N + x + 1];
        if (!a.building && !a.decor && !a.crop && !b.building && !b.decor && !b.crop && a.h === b.h) {
          pair = { x, y };
          break;
        }
      }
    }
    s.tiles[pair.y * N + pair.x].building = { type: 'church', level: 1, floors: 1 };
    s.tiles[pair.y * N + pair.x + 1].building = { type: 'church', level: 1, floors: 1 };
    const cluster = d.landmarkClusters(s).find((c) => c.cells.some((cell) => cell.x === pair.x && cell.y === pair.y));
    return { cells: cluster ? cluster.cells.length : 0 };
  })()`);
  assert.equal(autoBlock.cells, 2);
  runAgent(['wait', '500']);
  console.log('✓ adjacent landmark auto-expand render');

  const scriptRun = evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.state.sandbox = true;
    d.startBuildScript(d.state, 'civic_square');
    for (let i = 0; i < 120; i++) d.advanceBuildScript(d.state, 1200);
    const info = d.buildScriptInfo(d.state);
    return { done: info.done, total: info.total };
  })()`);
  assert.equal(scriptRun.done, true);
  assert.ok(scriptRun.total >= 40);
  console.log(`✓ full script run (${scriptRun.total} steps)`);

  runAgent(['set', 'viewport', '320', '640']);
  runAgent(['wait', '500']);
  const narrow = evalExpr(`({ w: innerWidth, scrollW: document.documentElement.scrollWidth })`);
  assert.ok(narrow.scrollW <= narrow.w, '320px viewport has horizontal overflow');
  console.log('✓ 320px viewport');

  const errors = runAgent(['errors']);
  if (/uncaught|fatal|error:/i.test(errors)) throw new Error(errors);
  console.log('✓ no browser errors');
} finally {
  runAgent(['close', '--all']);
  server.kill();
}
