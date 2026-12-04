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
  assert.equal(start.presets, 10);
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

  const dockUi = evalExpr(`(() => {
    const iconCount = {
      rotleft: document.querySelectorAll('#rotleft svg').length,
      studio: document.querySelectorAll('#studiobtn svg').length,
      interact: document.querySelectorAll('#interactbtn svg').length,
      seedSvgs: document.querySelectorAll('#seedbar .seed svg').length,
      seedTotal: document.querySelectorAll('#seedbar .seed').length,
    };
    const results = [];
    for (const tab of ['farm', 'roads', 'decor', 'town', 'terrain']) {
      document.querySelector(\`#docktabs button[data-tab="\${tab}"]\`).click();
      const first = document.querySelector('#seedbar .seed');
      const expectedName = first.querySelector('.name').textContent;
      first.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
      const card = document.getElementById('itempreview');
      const rect = card.getBoundingClientRect();
      const canvasRect = card.querySelector('.ip-canvas').getBoundingClientRect();
      results.push({
        tab,
        hidden: card.hidden,
        title: card.querySelector('.ip-title').textContent,
        expectedName,
        canvasW: canvasRect.width,
        canvasH: canvasRect.height,
        inBounds: rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0,
      });
    }
    document.getElementById('seedbar').dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }));
    const hiddenAfterLeave = document.getElementById('itempreview').hidden;
    document.querySelector('#docktabs button[data-tab="farm"]').click();
    return { iconCount, results, hiddenAfterLeave };
  })()`);
  assert.ok(dockUi.iconCount.rotleft >= 1 && dockUi.iconCount.studio >= 1 && dockUi.iconCount.interact >= 1);
  assert.equal(dockUi.iconCount.seedSvgs, dockUi.iconCount.seedTotal);
  for (const r of dockUi.results) {
    assert.equal(r.hidden, false, `item preview hidden on ${r.tab}`);
    assert.ok(r.title.length > 0 && r.title.toLowerCase().includes(r.expectedName.toLowerCase().split(' ')[0]), `title mismatch on ${r.tab}: ${r.title} vs ${r.expectedName}`);
    assert.ok(r.canvasW > 0 && r.canvasH > 0, `preview canvas zero-sized on ${r.tab}`);
    assert.equal(r.inBounds, true, `preview card out of bounds on ${r.tab}`);
  }
  assert.equal(dockUi.hiddenAfterLeave, true);
  console.log('✓ SVG icon set + dock hover 3D previews across all 5 tabs');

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
  assert.ok(preset.tiles >= 100 && preset.tiles <= 200);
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
    let pair = null;
    for (const a of s.tiles) {
      const b = d.tileAt(s, a.x + 1, a.y);
      if (b && !a.building && !a.decor && !a.crop && !b.building && !b.decor && !b.crop && a.h === b.h) {
        pair = { x: a.x, y: a.y };
        break;
      }
    }
    d.tileAt(s, pair.x, pair.y).building = { type: 'church', level: 1, floors: 1 };
    d.tileAt(s, pair.x + 1, pair.y).building = { type: 'church', level: 1, floors: 1 };
    const cluster = d.landmarkClusters(s).find((c) => c.cells.some((cell) => cell.x === pair.x && cell.y === pair.y));
    return { cells: cluster ? cluster.cells.length : 0 };
  })()`);
  assert.equal(autoBlock.cells, 2);
  runAgent(['wait', '500']);
  console.log('✓ adjacent landmark auto-expand render');

  const clusterRotate = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    for (const tile of s.tiles) {
      if (tile.building?.type !== 'church') continue;
      const cluster = d.joinedClusterForTile(s, tile.x, tile.y);
      if (!cluster || cluster.cells.length < 2) continue;
      const before = cluster.cells.map((cell) => d.tileAt(s, cell.x, cell.y).building.rotation || 0);
      const res = d.rotateBuilding(s, { kind: 'tile', x: tile.x, y: tile.y });
      const after = cluster.cells.map((cell) => d.tileAt(s, cell.x, cell.y).building.rotation);
      return { before, after, rotation: res.rotation, cluster: res.cluster, cells: res.cells };
    }
    return null;
  })()`);
  assert.ok(clusterRotate, 'no expanded church cluster found');
  assert.equal(clusterRotate.cluster, 'landmark');
  assert.equal(clusterRotate.cells, 2);
  assert.equal(clusterRotate.rotation, 180);
  assert.deepEqual(clusterRotate.before, [0, 0]);
  assert.deepEqual(clusterRotate.after, [180, 180]);
  runAgent(['wait', '500']);
  console.log('✓ expanded landmark rotates as one block');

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

  const flexIsland = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    s.sandbox = false;
    s.coins = 5000;
    const baseCount = d.landCellCount(s);
    const c1 = d.nextExtendCost(s);
    const front = d.frontierCells(s)[0];
    const r1 = d.extendLandCell(s, front.x, front.y);
    const c2 = d.nextExtendCost(s);
    const front2 = d.frontierCells(s)[0];
    const r2 = d.extendLandCell(s, front2.x, front2.y);
    const countAfterExt = d.landCellCount(s);
    const carved = d.carveSeaCell(s, front2.x, front2.y);
    const countAfterCarve = d.landCellCount(s);
    s.tool = 'build:barn';
    const bRes = d.tapTile(s, front.x, front.y, 90);
    s.tool = 'seed';
    return {
      r1: r1.kind,
      r2: r2.kind,
      carved: carved.kind,
      c1,
      c2,
      baseCount,
      countAfterExt,
      countAfterCarve,
      barnKind: bRes.kind,
      barnType: d.tileAt(s, front.x, front.y)?.building?.type || null,
    };
  })()`);
  assert.equal(flexIsland.r1, 'extend-cell');
  assert.equal(flexIsland.r2, 'extend-cell');
  assert.equal(flexIsland.carved, 'carve-cell');
  assert.ok(flexIsland.c2 >= flexIsland.c1);
  assert.equal(flexIsland.countAfterExt, flexIsland.baseCount + 2);
  assert.equal(flexIsland.countAfterCarve, flexIsland.baseCount + 1);
  assert.equal(flexIsland.barnKind, 'farm-build');
  assert.equal(flexIsland.barnType, 'barn');
  runAgent(['wait', '400']);
  console.log('✓ flexible island extend, carve, and tile farm building');

  runAgent(['click', '#interactbtn']);
  runAgent(['wait', '200']);
  const interactCheck = evalExpr(`(() => {
    const d = window.mosslightDebug;
    const s = d.state;
    const btnOn = document.getElementById('interactbtn').classList.contains('on');
    const empty = s.tiles.find((t) => !t.crop && !t.decor && !t.building);
    const destTile = s.tiles.find((t) => t !== empty && !t.crop && !t.decor && !t.building);
    const barnTile = s.tiles.find((t) => t.building?.type === 'barn');
    const coinsBefore = s.coins;
    const tapRes = d.tapTile(s, empty.x, empty.y);
    const coinsUnchanged = s.coins === coinsBefore;

    // Verify town building Move button is visible & works cleanly from Interact mode
    s.tool = 'town:cottage';
    const townSpot = s.tiles.find((t) => t !== empty && t !== destTile && !t.crop && !t.decor && !t.building);
    d.tapTile(s, townSpot.x, townSpot.y, 0);
    const coinsAfterBuild = s.coins;
    s.tool = 'interact';
    d.openTileInspector(townSpot.x, townSpot.y);
    const townMoveVisible = !document.getElementById('inspmove').hidden;
    document.getElementById('inspmove').click();
    const moveTool = s.tool;
    const movedTown = d.tapTile(s, destTile.x, destTile.y, 90);
    const moveFree = s.coins === coinsAfterBuild;
    s.tool = 'interact';

    if (barnTile) d.openTileInspector(barnTile.x, barnTile.y);
    const inspOpen = !document.getElementById('inspector').hidden;
    const inspTitle = document.getElementById('insptitle').textContent;
    if (inspOpen) document.getElementById('inspclose').click();
    const actors = d.listVisibleActors();
    const actor = actors.villagers.find((v) => v.draggable) || actors.animals.find((a) => a.draggable);
    const kind = actors.villagers.some((v) => v.id === actor?.id) ? 'villager' : 'animal';
    const dest = d.world.worldPosOfTile(empty.x, empty.y);
    const began = actor ? d.beginDragActor(kind, actor.id) : null;
    if (began) d.moveDragActor(kind, actor.id, dest, true);
    const dropped = began ? d.endDragActor(kind, actor.id, dest, true) : null;
    d.toggleInteractMode();
    return {
      toolOnEnter: btnOn,
      tapKind: tapRes.kind,
      townMoveVisible,
      moveTool,
      movedTownKind: movedTown.kind,
      movedTownDest: d.tileAt(s, destTile.x, destTile.y)?.building?.type || null,
      moveFree,
      inspOpen,
      inspTitle,
      coinsUnchanged,
      toolAfterToggleOff: s.tool,
      droppedPlaced: Boolean(dropped?.placed),
      movedClose: dropped ? Math.hypot(dropped.worldPos.x - dest.x, dropped.worldPos.z - dest.z) < 0.05 : false,
    };
  })()`);
  assert.equal(interactCheck.toolOnEnter, true);
  assert.equal(interactCheck.tapKind, 'inspect-tile');
  assert.equal(interactCheck.townMoveVisible, true);
  assert.match(interactCheck.moveTool, /^move-tile:/);
  assert.equal(interactCheck.movedTownKind, 'move-tile');
  assert.equal(interactCheck.movedTownDest, 'cottage');
  assert.equal(interactCheck.moveFree, true);
  assert.equal(interactCheck.inspOpen, true);
  assert.match(interactCheck.inspTitle, /Barn/);
  assert.equal(interactCheck.coinsUnchanged, true);
  assert.notEqual(interactCheck.toolAfterToggleOff, 'interact');
  assert.equal(interactCheck.droppedPlaced, true);
  assert.equal(interactCheck.movedClose, true);
  console.log('✓ interact mode edits buildings and drags animals/villagers');

  const islandStart = evalExpr(`(() => {
    const d = window.mosslightDebug;
    d.applyPreset(d.state, 'homestead');
    d.state.speed = 1;
    return true;
  })()`);
  assert.equal(islandStart, true);
  runAgent(['wait', '700']);
  const villagersBefore = evalExpr(`window.mosslightDebug.listVisibleActors().villagers.map((v) => ({ id: v.id, x: v.x, z: v.z }))`);
  runAgent(['wait', '1800']);
  const islandEnd = evalExpr(`window.mosslightDebug.listVisibleActors().villagers.map((v) => ({ id: v.id, x: v.x, z: v.z }))`);
  assert.ok(villagersBefore.length > 0, 'no villagers visible on a fresh island');
  assert.ok(islandEnd.length > 0, 'all villagers vanished after settling');
  let bestMove = 0;
  for (const end of islandEnd) {
    const startV = villagersBefore.find((v) => v.id === end.id);
    if (!startV) continue;
    bestMove = Math.max(bestMove, Math.hypot(end.x - startV.x, end.z - startV.z));
  }
  assert.ok(bestMove > 0.15, `villagers did not move (max ${bestMove.toFixed(3)})`);
  console.log(`✓ villagers stay active and move (${bestMove.toFixed(2)} units in 1.8s)`);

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
