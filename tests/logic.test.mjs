import './setup.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance, advanceBuildScript, applyPreset, autoHarvestAt, blueprintPreview, buildScriptInfo, builtCombos, carveSeaCell,
  comboPairs, createState, cropPatches, dailyIncome, decodeShareState, demolishTileBuilding, dynamicEventInfo, encodeShareState,
  extendLandCell, isReservedLandmarkCell, joinedClusterForTile, landCellCount, landmarkClusters, loadState, mergedPairs, moveSlotBuildingToTile, moveTileBuilding, nextExtendCost,
  restoreSnapshot, rotateBuilding, saveState, snapshotState, stackTileBuilding, startBuildScript, tapSlot, tapTile,
  tileAt, triggerDynamicEvent, upgradeTileBuilding,
} from '../src/game.js';
import { BLUEPRINT_ORDER, BUILDINGS, DECORS, MAX_ISLAND_CELLS, PRESET_ORDER, PRESETS, ROAD_TYPES, SEA_MAX, SEA_MIN, TOWN_BUILDINGS } from '../src/content.js';
import { pointInLoop, signedArea, smoothAndOffsetLoop, traceIslandLoops } from '../src/coastline.js';
import { malformedSaveFixture, v3SaveFixture, v8SaveFixture } from './fixtures.mjs';

test('building rotation persists through saves, shares, and inspector changes', () => {
  const s = createState();
  s.sandbox = true;
  s.tool = 'town:cottage';
  const i = s.tiles.findIndex((t) => !t.crop && !t.decor && !t.building);
  const x = i % s.gridSize;
  const y = Math.floor(i / s.gridSize);
  tapTile(s, x, y, 90);
  assert.equal(tileAt(s, x, y).building.rotation, 90);

  localStorage.clear();
  saveState(s);
  const loaded = loadState();
  assert.equal(loaded.tiles[i].building.rotation, 90);
  const shared = createState();
  assert.equal(decodeShareState(shared, encodeShareState(s)), true);
  assert.equal(shared.tiles[i].building.rotation, 90);

  assert.equal(rotateBuilding(loaded, { kind: 'tile', x, y }).rotation, 180);
  assert.equal(loaded.tiles[i].building.rotation, 180);
  loaded.tool = 'build:barn';
  tapSlot(loaded, 0, 270);
  assert.equal(loaded.buildings[0].rotation, 270);
});

test('city demo is a dense flat market district', () => {
  const s = createState();
  assert.equal(applyPreset(s, 'city_demo'), true);
  assert.equal(s.gridSize, 12);
  assert.ok(s.tiles.every((t) => t.h === 1));
  assert.ok(s.tiles.filter((t) => t.building).length >= 50);
  assert.ok(s.tiles.filter((t) => t.decor === 'road_cobble' || t.decor === 'road_brick').length >= 50);
  assert.equal(s.tiles.filter((t) => t.crop).length, 8);
  assert.ok(s.tiles.every((t) => !(t.building && t.decor)));
});

test('starter farm has a composed approach and garden without blocking crops', () => {
  const s = createState();
  const crops = s.tiles.filter((t) => t.crop);
  const decors = s.tiles.filter((t) => t.decor);
  assert.equal(crops.length, 7);
  assert.ok(decors.length >= 15);
  assert.equal(tileAt(s, 0, 2).decor, 'path');
  assert.equal(tileAt(s, 9, 7).decor, 'path');
  assert.ok(decors.filter((t) => t.decor === 'path').length >= 8);
  assert.ok(decors.filter((t) => t.decor === 'flowerbed').length >= 3);
  assert.ok(decors.every((t) => DECORS[t.decor]));
  assert.ok(s.tiles.every((t) => !(t.crop && t.decor)));
  assert.ok(s.tiles.some((t) => !t.crop && !t.decor && !t.building));
});

test('plant, water, harvest flow', () => {
  const s = createState();
  s.coins = 100;
  s.tool = 'seed';
  s.seed = 'carrot';
  const i = s.tiles.findIndex((t) => !t.crop && !t.decor && !t.building);
  const x = i % s.gridSize;
  const y = Math.floor(i / s.gridSize);

  assert.equal(tapTile(s, x, y).kind, 'plant');
  assert.equal(tileAt(s, x, y).crop.key, 'carrot');
  assert.equal(tapTile(s, x, y).kind, 'water');
  assert.equal(tileAt(s, x, y).water, 1);

  tileAt(s, x, y).crop.growth = 1;
  const before = s.coins;
  const res = tapTile(s, x, y);
  assert.equal(res.kind, 'harvest');
  assert.ok(res.coins > 0);
  assert.ok(s.coins > before);
  assert.equal(tileAt(s, x, y).crop, null);
});

test('timed harvest rush rewards completion once', () => {
  const s = createState();
  s.coins = 100;
  triggerDynamicEvent(s, 'harvest_rush');
  const tiles = s.tiles.filter((t) => !t.crop && !t.decor && !t.building).slice(0, 7);
  for (const tile of tiles) tile.crop = { key: 'carrot', growth: 1, plantedAt: 0, rnd: 1 };

  let result = null;
  for (const tile of tiles.slice(0, 6)) {
    const i = s.tiles.indexOf(tile);
    result = tapTile(s, i % s.gridSize, Math.floor(i / s.gridSize)).eventResult;
  }
  assert.equal(result.success, true);
  assert.equal(result.amount, 45);
  assert.equal(s.dynamicEvent, null);
  const resultAt = s.lastEventResult;
  const extra = s.tiles.indexOf(tiles[6]);
  tapTile(s, extra % s.gridSize, Math.floor(extra / s.gridSize));
  assert.equal(s.lastEventResult, resultAt);
});

test('market order only counts the requested crop', () => {
  const s = createState();
  triggerDynamicEvent(s, 'market_order');
  const info = dynamicEventInfo(s);
  assert.equal(info.goal, 3);
  assert.ok(info.crop);
  const empty = s.tiles.map((tile, i) => ({ tile, i })).filter(({ tile }) => !tile.crop && !tile.decor && !tile.building);
  const wrongKey = info.crop === 'wheat' ? 'carrot' : 'wheat';
  empty[0].tile.crop = { key: wrongKey, growth: 1, plantedAt: 0, rnd: 1 };
  empty[1].tile.crop = { key: info.crop, growth: 1, plantedAt: 0, rnd: 2 };
  const pos = (i) => ({ x: i % s.gridSize, y: Math.floor(i / s.gridSize) });

  tapTile(s, pos(empty[0].i).x, pos(empty[0].i).y);
  assert.equal(dynamicEventInfo(s).progress, 0);
  autoHarvestAt(s, pos(empty[1].i).x, pos(empty[1].i).y);
  assert.equal(dynamicEventInfo(s).progress, 1);
});

test('missed challenge applies one small penalty and sandbox stays safe', () => {
  const s = createState();
  s.coins = 50;
  triggerDynamicEvent(s, 'harvest_rush');
  s.clock = s.dynamicEvent.endsAt;
  advance(s, 1);
  assert.equal(s.coins, 40);
  assert.equal(s.lastEventResult.success, false);
  assert.equal(s.lastEventResult.amount, 10);
  advance(s, 1000);
  assert.equal(s.coins, 40);

  const sandbox = createState();
  sandbox.sandbox = true;
  sandbox.coins = 50;
  triggerDynamicEvent(sandbox, 'market_order');
  sandbox.clock = sandbox.dynamicEvent.endsAt;
  advance(sandbox, 1);
  assert.equal(sandbox.coins, 50);
  assert.equal(sandbox.lastEventResult.success, false);
});

test('challenge becomes urgent during final fifteen seconds', () => {
  const s = createState();
  triggerDynamicEvent(s, 'harvest_rush');
  assert.equal(dynamicEventInfo(s).urgent, false);
  s.clock = s.dynamicEvent.endsAt - 15000;
  assert.equal(dynamicEventInfo(s).urgent, true);
  s.clock = s.dynamicEvent.endsAt - 15001;
  assert.equal(dynamicEventInfo(s).urgent, false);
});

test('all presets apply with valid grids', () => {
  assert.ok(PRESET_ORDER.includes('atoll'));
  for (const id of PRESET_ORDER) {
    const s = createState();
    assert.equal(applyPreset(s, id), true, id);
    assert.ok(s.tiles.length >= 60 && s.tiles.length <= MAX_ISLAND_CELLS, id);
    assert.ok(s.gridSize >= 10 && s.gridSize <= 16, id);
    const hasOutOfSquare = s.tiles.some((t) => t.x < 0 || t.y < 0 || t.x >= s.gridSize || t.y >= s.gridSize);
    assert.ok(hasOutOfSquare || s.tiles.length !== s.gridSize * s.gridSize, `${id} should be non-square`);
    for (const t of s.tiles) {
      assert.ok(t.x >= SEA_MIN && t.x <= SEA_MAX && t.y >= SEA_MIN && t.y <= SEA_MAX, id);
      assert.equal(isReservedLandmarkCell(s, t.x, t.y), false, `${id} overlaps landmark at ${t.x},${t.y}`);
      assert.equal(Boolean(t.building && t.decor), false, `${id} building+decor overlap at ${t.x},${t.y}`);
      assert.equal(Boolean(t.building && t.crop), false, `${id} building+crop overlap at ${t.x},${t.y}`);
      assert.equal(Boolean(t.decor && t.crop), false, `${id} decor+crop overlap at ${t.x},${t.y}`);
    }
    const p = PRESETS[id];
    assert.equal(s.tiles.filter((t) => t.building && BUILDINGS[t.building.type]).length, (p.farmBuildings || []).length, `${id} farmBuildings mismatch`);
    assert.equal(s.tiles.filter((t) => t.building && TOWN_BUILDINGS[t.building.type]).length, (p.townBuildings || []).length, `${id} townBuildings mismatch`);
    assert.equal(s.tiles.filter((t) => t.decor).length, (p.decors || []).length, `${id} decors mismatch`);
    assert.equal(s.tiles.filter((t) => t.crop).length, (p.crops || []).length, `${id} crops mismatch`);
    const emptyCount = s.tiles.filter((t) => !t.building && !t.decor && !t.crop).length;
    assert.ok((s.tiles.length - emptyCount) / s.tiles.length >= 0.48, `${id} fill ratio too low`);
    const roadCount = s.tiles.filter((t) => ROAD_TYPES.includes(t.decor) || t.decor === 'bridge').length;
    assert.ok(roadCount >= 10, `${id} road network too sparse (${roadCount})`);
    const lightCount = s.tiles.filter((t) => t.decor === 'lantern' || t.decor === 'campfire').length;
    assert.ok(lightCount >= 5, `${id} lighting too sparse (${lightCount})`);
    assert.ok(builtCombos(s).length + mergedPairs(s).length >= 2, `${id} should have >= 2 active combos/merges`);
    assert.ok(cropPatches(s).length >= 2, `${id} should have >= 2 2x2 crop patches`);
    if (['town', 'island', 'winter', 'lakeside', 'atoll'].includes(id)) {
      assert.ok(landmarkClusters(s).length >= 1, `${id} should showcase an expanded landmark`);
    }
    const loops = traceIslandLoops(s.tiles);
    assert.equal(loops.outer.length, 1, `${id} should have 1 connected outer loop`);
    if (id === 'blossom' || id === 'atoll') {
      assert.ok(loops.holes.length >= 1, `${id} should have an inland sea lagoon hole`);
    }
  }
});

test('all blueprint scripts finish and produce complex layouts', () => {
  for (const id of BLUEPRINT_ORDER) {
    const s = createState();
    s.sandbox = true;
    assert.equal(startBuildScript(s, id), true, id);
    for (let i = 0; i < 120; i++) advanceBuildScript(s, 1200);
    const info = buildScriptInfo(s);
    assert.equal(info.done, true, id);
    assert.ok(info.total >= 25, id);
    assert.ok(s.tiles.filter((t) => t.building).length >= 2, id);
    assert.ok(s.tiles.filter((t) => t.decor).length >= 10, id);
    assert.ok(s.tiles.filter((t) => t.crop).length >= 8, id);
  }
});

test('adjacent landmark buildings auto-expand into blocks', () => {
  const s = createState();
  const i = 8 * s.gridSize + 8;
  const j = 8 * s.gridSize + 9;
  s.tiles[i].building = { type: 'church', level: 1, floors: 1 };
  s.tiles[j].building = { type: 'church', level: 1, floors: 1 };
  const clusters = landmarkClusters(s).filter((c) => c.cells.length > 1);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].kind, 'landmark');
  assert.equal(clusters[0].cells.length, 2);

  s.tiles[j].building.type = 'chapel';
  assert.equal(landmarkClusters(s).filter((c) => c.cells.length > 1).length, 0);
});

test('important buildings stack and increase size', () => {
  const s = createState();
  s.sandbox = true;
  const i = 8 * s.gridSize + 8;
  s.tiles[i].building = { type: 'church', level: 2, floors: 1 };
  const baseIncome = dailyIncome(s);
  for (let n = 0; n < 5; n++) stackTileBuilding(s, 8, 8);
  assert.equal(s.tiles[i].building.floors, 4);
  assert.ok(dailyIncome(s) > baseIncome);

  s.tiles[i].building = { type: 'tower', level: 1, floors: 1 };
  for (let n = 0; n < 8; n++) stackTileBuilding(s, 8, 8);
  assert.equal(s.tiles[i].building.floors, 5);
});

test('blueprint preview reports phases and cost', () => {
  const s = createState();
  const p = blueprintPreview(s, 'civic_square');
  assert.ok(p.total >= 40);
  assert.ok(p.cost > 0);
  assert.ok(p.phases.length >= 4);
  assert.equal(p.counts.town > 5, true);
});

test('blueprint state survives snapshot and restore', () => {
  const s = createState();
  s.sandbox = true;
  startBuildScript(s, 'market_row');
  advanceBuildScript(s, 1200);
  advanceBuildScript(s, 1200);
  const snap = snapshotState(s);
  const other = createState();
  restoreSnapshot(other, snap);
  assert.equal(other.buildScript.id, 'market_row');
  assert.equal(other.buildScript.index, 2);
});

test('v8 save fixture loads script state and layout', () => {
  localStorage.clear();
  localStorage.setItem('chill-farm-save-v8', JSON.stringify(v8SaveFixture()));
  const s = loadState();
  assert.equal(s.coins, 777);
  assert.equal(s.day, 5);
  assert.equal(s.tiles.length, 100);
  assert.equal(s.tiles[11].building.type, 'cottage');
  assert.equal(s.tiles[11].building.floors, 3);
  assert.equal(s.tiles[22].decor, 'brook');
  assert.equal(s.tiles[33].crop.key, 'pumpkin');
  assert.equal(s.buildings[0].type, 'barn');
  assert.equal(s.buildScript.id, 'cottage_lane');
  assert.equal(s.buildScript.index, 7);
  assert.equal(s.seedStorage.seeds.wheat, 9);
});

test('v3 save fixture migrates to current schema', () => {
  localStorage.clear();
  localStorage.setItem('chill-farm-save-v3', JSON.stringify(v3SaveFixture()));
  const s = loadState();
  assert.equal(s.v, 9);
  assert.equal(s.coins, 120);
  assert.equal(s.tiles[15].crop.key, 'carrot');
  assert.ok(s.tiles[15].water > 0);
  assert.equal(s.tiles[26].decor, 'tree');
  assert.equal(s.buildings[2].type, 'coop');
  assert.equal(s.upgrades.well, true);
});

test('malformed save falls back to a fresh farm', () => {
  localStorage.clear();
  localStorage.setItem('chill-farm-save-v8', JSON.stringify(malformedSaveFixture()));
  const s = loadState();
  assert.equal(s.tiles.length, 100);
  assert.equal(s.coins, 40);
  assert.equal(s.buildScript, null);
});

test('share code round trip', () => {
  const s = createState();
  s.coins = 321;
  s.tiles[11].building = { type: 'cottage', level: 2, floors: 3, palette: 1 };
  const code = encodeShareState(s);
  const other = createState();
  assert.equal(decodeShareState(other, code), true);
  assert.equal(other.coins, 321);
  assert.equal(other.tiles[11].building.type, 'cottage');
  assert.equal(other.tiles[11].building.floors, 3);
  assert.equal(other.buildScript, null);
});

test('saveState writes current schema', () => {
  localStorage.clear();
  const s = createState();
  s.coins = 456;
  saveState(s);
  const raw = JSON.parse(localStorage.getItem('chill-farm-save-v9'));
  assert.equal(raw.v, 9);
  assert.equal(raw.coins, 456);
});

test('cell-by-cell extend scales cost, caps at 500, and carve sea reclaims empty cells', () => {
  const s = createState();
  s.coins = 50000;
  assert.equal(landCellCount(s), 100);
  const firstCost = nextExtendCost(s);
  assert.equal(firstCost, 12);

  // Reserved cottage headland (-1,-1) and pond cove (10,0) cannot be extended onto.
  assert.equal(extendLandCell(s, -1, -1).kind, 'none');
  assert.equal(extendLandCell(s, 10, 0).kind, 'none');

  // Extend into open sea south of (0,9) -> (0,10)
  const ext1 = extendLandCell(s, 0, 10);
  assert.equal(ext1.kind, 'extend-cell');
  assert.equal(ext1.cost, 12);
  assert.equal(landCellCount(s), 101);
  assert.ok(tileAt(s, 0, 10));
  assert.ok(nextExtendCost(s) >= firstCost);

  // Carve occupied starter crop tile (3,3) is rejected, while empty (0,10) succeeds
  assert.equal(carveSeaCell(s, 3, 3).kind, 'occupied');
  const carved = carveSeaCell(s, 0, 10);
  assert.equal(carved.kind, 'carve-cell');
  assert.equal(tileAt(s, 0, 10), null);
  assert.equal(landCellCount(s), 100);

  // Fill up to MAX_ISLAND_CELLS (500) in sandbox and verify cap enforcement
  s.sandbox = true;
  let step = 0;
  while (landCellCount(s) < MAX_ISLAND_CELLS && step++ < 600) {
    let added = false;
    for (let y = -10; y <= 25 && !added; y++) {
      for (let x = -10; x <= 25 && !added; x++) {
        if (extendLandCell(s, x, y).kind === 'extend-cell') added = true;
      }
    }
    if (!added) break;
  }
  assert.equal(landCellCount(s), MAX_ISLAND_CELLS);
  assert.equal(nextExtendCost(s), null);
  assert.equal(extendLandCell(s, -10, 0).kind, 'max-land');
});

test('farm buildings place on any land tile with 4-adjacent twin merges and combos', () => {
  const s = createState();
  s.sandbox = true;
  const baseIncome = dailyIncome(s);
  s.tool = 'build:coop';
  const r1 = tapTile(s, 5, 2, 90);
  assert.equal(r1.kind, 'farm-build');
  assert.equal(tileAt(s, 5, 2).building.type, 'coop');
  assert.equal(tileAt(s, 5, 2).building.rotation, 90);

  // Twin coop adjacent at (6,2) -> triggers twin merge
  const r2 = tapTile(s, 6, 2, 0);
  assert.equal(r2.kind, 'farm-build');
  assert.equal(r2.merge, 'coop');
  assert.ok(mergedPairs(s).some((m) => m.kind === 'tile' && m.type === 'coop'));

  // Place barn adjacent at (5,3) -> triggers Barn+Coop combo ('flock')
  s.tool = 'build:barn';
  const r3 = tapTile(s, 5, 3, 0);
  assert.equal(r3.kind, 'farm-build');
  assert.ok(comboPairs(s).some((c) => c.kind === 'tile' && c.id === 'flock'));
  assert.ok(dailyIncome(s) > baseIncome);

  // Upgrade, move, and demolish tile-placed farm building
  assert.equal(upgradeTileBuilding(s, 5, 2).level, 2);
  assert.equal(moveTileBuilding(s, 5, 2, 7, 2).kind, 'move-tile');
  assert.equal(tileAt(s, 5, 2).building, null);
  assert.equal(tileAt(s, 7, 2).building.level, 2);
  assert.equal(demolishTileBuilding(s, 7, 2).kind, 'demolish');
  assert.equal(tileAt(s, 7, 2).building, null);
});

test('non-square island shape persists through v9 save and v4 share round trip', () => {
  const s = createState();
  s.sandbox = true;
  extendLandCell(s, 0, 10);
  extendLandCell(s, 0, 11);
  extendLandCell(s, -1, 5);
  carveSeaCell(s, 9, 9);
  s.tool = 'build:mill';
  tapTile(s, 0, 11, 180);

  localStorage.clear();
  saveState(s);
  const loaded = loadState();
  assert.equal(loaded.v, 9);
  assert.equal(landCellCount(loaded), 102);
  assert.equal(tileAt(loaded, 9, 9), null);
  assert.equal(tileAt(loaded, 0, 11).building.type, 'mill');
  assert.equal(tileAt(loaded, 0, 11).building.rotation, 180);

  const code = encodeShareState(loaded);
  const shared = createState();
  assert.equal(decodeShareState(shared, code), true);
  assert.equal(landCellCount(shared), 102);
  assert.equal(tileAt(shared, 9, 9), null);
  assert.equal(tileAt(shared, -1, 5) !== null, true);
  assert.equal(tileAt(shared, 0, 11).building.type, 'mill');
});

test('coastline tracer handles 1x1 islet, L-shape, diagonal pinch, and carved inland lagoon hole', () => {
  const one = traceIslandLoops([{ x: 0, y: 0 }]);
  assert.equal(one.outer.length, 1);
  assert.equal(one.holes.length, 0);
  assert.equal(signedArea(one.outer[0]), 1);

  const lShape = traceIslandLoops([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]);
  assert.equal(lShape.outer.length, 1);
  assert.equal(signedArea(lShape.outer[0]), 3);

  const pinch = traceIslandLoops([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  assert.equal(pinch.outer.length, 2);
  assert.equal(pinch.holes.length, 0);

  const ring = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      if (x !== 1 || y !== 1) ring.push({ x, y });
    }
  }
  const lagoon = traceIslandLoops(ring);
  assert.equal(lagoon.outer.length, 1);
  assert.equal(lagoon.holes.length, 1);
  assert.ok(signedArea(lagoon.holes[0]) < 0);
  assert.equal(pointInLoop([1, 1], lagoon.outer[0]), true);
  const shrunkHole = smoothAndOffsetLoop(lagoon.holes[0], { offset: 0.25 });
  assert.ok(shrunkHole.length >= 3);
  assert.ok(Math.abs(signedArea(shrunkHole)) < Math.abs(signedArea(lagoon.holes[0])));
});

test('interact mode inspects buildings without planting seeds on empty tiles', () => {
  const s = createState();
  s.coins = 120;
  const empty = s.tiles.find((t) => !t.crop && !t.decor && !t.building);
  s.tool = 'build:coop';
  const built = s.tiles.find((t) => t !== empty && !t.crop && !t.decor && !t.building);
  assert.equal(tapTile(s, built.x, built.y).kind, 'farm-build');

  const coinsBefore = s.coins;
  s.tool = 'interact';
  const emptyRes = tapTile(s, empty.x, empty.y);
  assert.equal(emptyRes.kind, 'inspect-tile');
  assert.equal(empty.crop, null);
  assert.equal(s.coins, coinsBefore);

  const bRes = tapTile(s, built.x, built.y);
  assert.equal(bRes.kind, 'inspect-building');
  assert.equal(bRes.key, 'coop');
});

test('all buildings (farm tiles, stacked town tiles, and legacy slots) are moveable', () => {
  const s = createState();
  s.sandbox = true;
  const free = s.tiles.filter((t) => !t.crop && !t.decor && !t.building);
  const t1 = free[0];
  const t2 = free[1];
  const t3 = free[2];

  s.tool = 'town:chapel';
  tapTile(s, t1.x, t1.y, 90);
  tapTile(s, t1.x, t1.y, 90);
  assert.equal(t1.building.floors, 2);

  s.tool = `move-tile:${t1.x},${t1.y}`;
  const mTown = tapTile(s, t2.x, t2.y, 180);
  assert.equal(mTown.kind, 'move-tile');
  assert.equal(t1.building, null);
  assert.equal(t2.building.type, 'chapel');
  assert.equal(t2.building.floors, 2);
  assert.equal(t2.building.rotation, 180);

  s.buildings[0] = { type: 'barn', level: 2, rotation: 90 };
  s.tool = 'move-slot:0';
  const mSlot = tapTile(s, t3.x, t3.y, 270);
  assert.equal(mSlot.kind, 'move-tile');
  assert.equal(s.buildings[0], undefined);
  assert.equal(t3.building.type, 'barn');
  assert.equal(t3.building.level, 2);
  assert.equal(t3.building.rotation, 270);
});

function openBlock(s, w, h) {
  const n = s.gridSize;
  for (let y = 0; y + h <= n; y++) {
    for (let x = 0; x + w <= n; x++) {
      const cells = [];
      let ok = true;
      for (let dy = 0; dy < h && ok; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const tile = tileAt(s, x + dx, y + dy);
          if (!tile) {
            ok = false;
            break;
          }
          cells.push([x + dx, y + dy]);
        }
      }
      if (ok) return cells;
    }
  }
  return null;
}

function paintBlock(s, cells, types) {
  cells.forEach(([x, y], i) => {
    const tile = tileAt(s, x, y);
    tile.h = 1;
    tile.decor = null;
    tile.crop = null;
    tile.building = { type: Array.isArray(types) ? types[i] : types, level: 1, floors: 1, rotation: 0 };
  });
}

function rotationsOf(s, cells) {
  return cells.map(([x, y]) => tileAt(s, x, y).building.rotation);
}

test('joined row houses rotate as one block by 90 degrees', () => {
  const s = createState();
  const cells = openBlock(s, 2, 1);
  paintBlock(s, cells, 'cottage');
  const cluster = joinedClusterForTile(s, cells[0][0], cells[0][1]);
  assert.equal(cluster.kind, 'row');
  assert.equal(cluster.cells.length, 2);

  const res = rotateBuilding(s, { kind: 'tile', x: cells[0][0], y: cells[0][1] });
  assert.equal(res.cluster, 'row');
  assert.equal(res.cells, 2);
  assert.equal(res.rotation, 90);
  assert.deepEqual(rotationsOf(s, cells), [90, 90]);

  const again = rotateBuilding(s, { kind: 'tile', x: cells[1][0], y: cells[1][1] });
  assert.equal(again.rotation, 180);
  assert.deepEqual(rotationsOf(s, cells), [180, 180]);
});

test('joined market rows rotate by 90 degrees, stall-only rows by 180', () => {
  const s = createState();
  const mixed = openBlock(s, 2, 1);
  paintBlock(s, mixed, ['shop', 'cafe']);
  const mixedRes = rotateBuilding(s, { kind: 'tile', x: mixed[0][0], y: mixed[0][1] });
  assert.equal(mixedRes.cluster, 'market');
  assert.equal(mixedRes.rotation, 90);
  assert.deepEqual(rotationsOf(s, mixed), [90, 90]);

  const other = createState();
  const stalls = openBlock(other, 2, 1);
  paintBlock(other, stalls, 'stall');
  const stallRes = rotateBuilding(other, { kind: 'tile', x: stalls[0][0], y: stalls[0][1] });
  assert.equal(stallRes.cluster, 'market');
  assert.equal(stallRes.rotation, 180);
  assert.deepEqual(rotationsOf(other, stalls), [180, 180]);
});

test('joined landmarks rotate by 180 when rectangular and 90 when square', () => {
  const s = createState();
  const rect = openBlock(s, 2, 1);
  paintBlock(s, rect, 'church');
  const rectRes = rotateBuilding(s, { kind: 'tile', x: rect[0][0], y: rect[0][1] });
  assert.equal(rectRes.cluster, 'landmark');
  assert.equal(rectRes.cells, 2);
  assert.equal(rectRes.rotation, 180);
  assert.deepEqual(rotationsOf(s, rect), [180, 180]);

  const other = createState();
  const square = openBlock(other, 2, 2);
  paintBlock(other, square, 'townhall');
  assert.equal(joinedClusterForTile(other, square[0][0], square[0][1]).cells.length, 4);
  const squareRes = rotateBuilding(other, { kind: 'tile', x: square[3][0], y: square[3][1] });
  assert.equal(squareRes.cluster, 'landmark');
  assert.equal(squareRes.cells, 4);
  assert.equal(squareRes.rotation, 90);
  assert.deepEqual(rotationsOf(other, square), [90, 90, 90, 90]);
});

test('standalone tiles have no joined cluster and step by 90 degrees', () => {
  const s = createState();
  const cells = openBlock(s, 2, 1);
  paintBlock(s, [[cells[0][0], cells[0][1]]], 'cottage');
  assert.equal(joinedClusterForTile(s, cells[0][0], cells[0][1]), null);
  const res = rotateBuilding(s, { kind: 'tile', x: cells[0][0], y: cells[0][1] });
  assert.equal(res.kind, 'rotate');
  assert.equal(res.cluster, undefined);
  assert.equal(res.rotation, 90);
  assert.equal(tileAt(s, cells[0][0], cells[0][1]).building.rotation, 90);
  assert.equal(joinedClusterForTile(s, 999, 999), null);
});
