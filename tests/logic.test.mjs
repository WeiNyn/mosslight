import './setup.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance, advanceBuildScript, applyPreset, autoHarvestAt, blueprintPreview, buildScriptInfo, createState,
  dailyIncome, decodeShareState, dynamicEventInfo, encodeShareState, landmarkClusters, loadState, restoreSnapshot, saveState,
  snapshotState, stackTileBuilding, startBuildScript, tapSlot, tapTile, tileAt, triggerDynamicEvent, rotateBuilding,
} from '../src/game.js';
import { BLUEPRINT_ORDER, DECORS, PRESET_ORDER } from '../src/content.js';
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
  for (const id of PRESET_ORDER) {
    const s = createState();
    assert.equal(applyPreset(s, id), true, id);
    assert.equal(s.tiles.length, s.gridSize * s.gridSize, id);
    assert.ok(s.gridSize >= 10 && s.gridSize <= 16, id);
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
  assert.equal(s.v, 8);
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
  const raw = JSON.parse(localStorage.getItem('chill-farm-save-v8'));
  assert.equal(raw.v, 8);
  assert.equal(raw.coins, 456);
});
