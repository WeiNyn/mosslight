import {
  CROPS, CROP_ORDER, GRID_DEFAULT, GRID_SIZES, GRID_MAX, LAND_EXPAND_COSTS, MAX_HEIGHT,
  MAX_ISLAND_CELLS, SEA_MIN, SEA_MAX, CARVE_COST, landCellCost,
  MAX_FLOORS, FLOOR_STACK_COST, REPAIR_COST, SEED_PACK_QTY, FEED_PACK_QTY,
  STACKABLE_TOWN_TYPES, ROAD_TYPES,
  UPGRADES, SEASON_DAYS, DAY_MS, WATER_MS, RAIN_PER_DAY,
  COMPOST_COST, COMPOST_GAIN, SCULPT_COST, HARVEST_FERT_COST, MIN_FERT, START_COINS, SEASONS,
  SLOTS, BUILDINGS, BUILDING_MAX_LEVEL, TOWN_BUILDINGS, townUpgradeCost,
  SETTLEMENT_TIERS, COMBOS, DECORS, FEED_COST, FEED_DURATION_MS,
  PRESETS, LETTERS, upgradeCost, tileHeight, slotHeight,
  BLUEPRINTS, BLUEPRINT_STEP_MS, EVENTS,
} from './content.js';

const SAVE_KEY = 'chill-farm-save-v9';
const OLD_SAVE_KEYS = ['chill-farm-save-v8', 'chill-farm-save-v7', 'chill-farm-save-v6', 'chill-farm-save-v5', 'chill-farm-save-v4', 'chill-farm-save-v3'];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function gridOf(state) {
  const n = state && Number(state.gridSize);
  return GRID_SIZES.includes(n) ? n : GRID_DEFAULT;
}

function townMaxFloors(type) {
  return Math.max(1, Math.min(MAX_FLOORS, TOWN_BUILDINGS[type]?.maxFloors || MAX_FLOORS));
}

export function newTile(x = 0, y = 0, gridSize = GRID_DEFAULT, tilled = false) {
  return {
    x,
    y,
    crop: null,
    decor: null,
    building: null,
    water: 0,
    fert: 1,
    h: tileHeight(x, y, gridSize),
    tilled: Boolean(tilled),
  };
}

function syncTilesArray(state) {
  const N = gridOf(state);
  const cells = state.cells || {};
  const seen = new Set();
  const ordered = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = cellKey(x, y);
      const t = cells[k];
      if (t) {
        t.x = x;
        t.y = y;
        ordered.push(t);
        seen.add(k);
      }
    }
  }
  const extra = [];
  for (const [k, t] of Object.entries(cells)) {
    if (!t || seen.has(k)) continue;
    extra.push(t);
  }
  extra.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  state.tiles = ordered.concat(extra);
  return state.tiles;
}

function ensureCells(state) {
  if (!state) return state;
  const N = gridOf(state);
  let dirty = false;
  if (!state.cells || typeof state.cells !== 'object' || Object.keys(state.cells).length === 0) {
    const cells = {};
    const list = Array.isArray(state.tiles) ? state.tiles : [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t) continue;
      const x = Number.isInteger(t.x) ? t.x : (i % N);
      const y = Number.isInteger(t.y) ? t.y : Math.floor(i / N);
      t.x = x;
      t.y = y;
      cells[cellKey(x, y)] = t;
    }
    state.cells = cells;
    dirty = true;
  } else {
    let count = 0;
    for (const [k, t] of Object.entries(state.cells)) {
      if (!t) continue;
      count += 1;
      if (!Number.isInteger(t.x) || !Number.isInteger(t.y)) {
        const [kx, ky] = k.split(',').map(Number);
        t.x = kx;
        t.y = ky;
        dirty = true;
      }
    }
    if (!Array.isArray(state.tiles) || state.tiles.length !== count) dirty = true;
  }
  if (dirty) syncTilesArray(state);
  if (!Number.isInteger(state.islandRev)) state.islandRev = 1;
  return state;
}

export function createState() {
  const N = GRID_DEFAULT;
  const cells = {};
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      cells[cellKey(x, y)] = newTile(x, y, N, false);
    }
  }
  const starters = [
    [3, 3, 'carrot', 0.62], [4, 3, 'carrot', 0.34], [6, 4, 'wheat', 0.5],
    [5, 5, 'berry', 0.28], [2, 6, 'pumpkin', 0.16], [7, 6, 'sun', 0.06],
    [4, 7, 'wheat', 0.12],
  ];
  for (const [x, y, key, growth] of starters) {
    const t = cells[cellKey(x, y)];
    t.crop = { key, growth, plantedAt: Date.now(), rnd: (x * 7919 + y * 104729) | 0 };
    t.water = 1;
    t.tilled = true;
  }
  const starterDecors = [
    [0, 2, 'path'], [1, 2, 'path'], [1, 3, 'path'], [2, 3, 'path'],
    [2, 4, 'path'], [3, 4, 'path'], [3, 5, 'path'],
    [0, 3, 'flowerbed'], [1, 4, 'flowerbed'], [4, 4, 'flowerbed'],
    [0, 4, 'hedge'], [0, 5, 'bench'], [1, 5, 'haystack'],
    [0, 0, 'tree'], [1, 0, 'tree'], [0, 6, 'pine'],
    [7, 0, 'lantern'], [8, 0, 'boulder'], [8, 7, 'path'], [9, 7, 'path'],
  ];
  for (const [x, y, key] of starterDecors) {
    const t = cells[cellKey(x, y)];
    t.decor = key;
    t.tilled = false;
  }
  const st = {
    v: 9,
    gridSize: N,
    islandRev: 1,
    coins: START_COINS,
    clock: DAY_MS * 0.3,
    day: 1,
    seed: 'carrot',
    tool: 'seed',
    tab: 'farm',
    cells,
    tiles: [],
    upgrades: {},
    buildings: {},
    harvested: 0,
    lastIncome: 0,
    sandbox: false,
    timeMode: 'auto',
    weatherOverride: null,
    speed: 1,
    brush: false,
    fedUntil: 0,
    fedAnimals: {},
    greetedAnimals: {},
    totalFed: 0,
    discoveries: {},
    claimedLetters: {},
    postcardsTaken: 0,
    seedStorage: {
      seeds: { carrot: 0, wheat: 0, berry: 0, pumpkin: 0, sun: 0 },
      preferred: 'carrot',
      autoPlant: true,
      autoHarvest: true,
    },
    feedStorage: {
      stock: 0,
      autoRefill: false,
    },
    dynamicEvent: null,
    lastEventResult: null,
    hazardsEnabled: true,
    lastEventClock: 0,
    autoFeedTimer: 0,
    buildScript: null,
    buildEventSeq: 0,
  };
  syncTilesArray(st);
  return st;
}

export function seasonOf(state) {
  return Math.floor((state.day - 1) / SEASON_DAYS) % SEASONS.length;
}

const TIME_PRESETS = {
  dawn: 0.19,
  day: 0.44,
  sunset: 0.78,
  night: 0.96,
};

export function timeOfDay(state) {
  if (state.timeMode && TIME_PRESETS[state.timeMode] !== undefined) {
    return TIME_PRESETS[state.timeMode];
  }
  return (state.clock % DAY_MS) / DAY_MS;
}

export function weatherOf(state) {
  if (state.weatherOverride === 0 || state.weatherOverride === 1 || state.weatherOverride === 2) {
    return state.weatherOverride;
  }
  if (state.dynamicEvent?.type === 'storm') return 2;
  const day = state.day;
  if (day <= 1) return 0;
  let h = Math.imul(day ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  const r = (h >>> 0) / 4294967296;
  return r < 0.3 ? 2 : r < 0.55 ? 1 : 0;
}

export function tileAt(state, x, y) {
  if (!state || !Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (state.cells) return state.cells[cellKey(x, y)] || null;
  const N = gridOf(state);
  if (x < 0 || y < 0 || x >= N || y >= N) return null;
  return state.tiles[y * N + x] || null;
}

export function tileElev(state, x, y) {
  const N = gridOf(state);
  const t = tileAt(state, x, y);
  if (t && Number.isInteger(t.h)) return Math.max(0, Math.min(MAX_HEIGHT, t.h));
  return tileHeight(x, y, N);
}

export function landCellCount(state) {
  if (!state) return 0;
  if (Array.isArray(state.tiles)) return state.tiles.length;
  return state.cells ? Object.keys(state.cells).length : 0;
}

export function landBounds(state) {
  const tiles = state?.tiles || [];
  if (!tiles.length) {
    const N = gridOf(state);
    return { minX: 0, maxX: N - 1, minY: 0, maxY: N - 1, count: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const t of tiles) {
    if (!t) continue;
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  return { minX, maxX, minY, maxY, count: tiles.length };
}

export function isReservedLandmarkCell(state, x, y) {
  if (x >= -2 && x <= -1 && y >= -2 && y <= -1) return true;
  const N = gridOf(state);
  return x >= N && x <= N + 1 && y >= -1 && y <= 0;
}

export function canExtendAt(state, x, y) {
  if (!state || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (x < SEA_MIN || x > SEA_MAX || y < SEA_MIN || y > SEA_MAX) return false;
  if (isReservedLandmarkCell(state, x, y)) return false;
  if (landCellCount(state) >= MAX_ISLAND_CELLS) return false;
  if (tileAt(state, x, y)) return false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (tileAt(state, x + dx, y + dy)) return true;
  }
  return false;
}

export function frontierCells(state) {
  if (!state || landCellCount(state) >= MAX_ISLAND_CELLS) return [];
  ensureCells(state);
  const seen = new Set();
  const out = [];
  for (const t of state.tiles) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = t.x + dx;
      const ny = t.y + dy;
      const k = cellKey(nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      if (canExtendAt(state, nx, ny)) out.push({ x: nx, y: ny });
    }
  }
  out.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  return out;
}

export function canCarveAt(state, x, y) {
  const t = tileAt(state, x, y);
  if (!t || landCellCount(state) <= 1) return false;
  return !t.crop && !t.decor && !t.building;
}

export function nextExtendCost(state) {
  const count = landCellCount(state);
  if (count >= MAX_ISLAND_CELLS) return null;
  return state?.sandbox ? 0 : landCellCost(count);
}

export function harvestYield(fert) {
  return 1 + Math.floor(fert * 2 + 1e-6);
}

function allFarmBuildings(state) {
  const out = [];
  for (const t of state?.tiles || []) {
    if (t?.building && BUILDINGS[t.building.type]) {
      out.push({ kind: 'tile', x: t.x, y: t.y, b: t.building });
    }
  }
  for (const [slotStr, b] of Object.entries(state?.buildings || {})) {
    if (b && BUILDINGS[b.type]) {
      out.push({ kind: 'slot', slot: Number(slotStr), b });
    }
  }
  return out;
}

export function hasBuilding(state, type) {
  return allFarmBuildings(state).some((e) => e.b.type === type);
}

export function countBuildings(state, type) {
  return allFarmBuildings(state).filter((e) => e.b.type === type).length;
}

export function hasTownBuilding(state, type) {
  return (state.tiles || []).some((t) => t && t.building && TOWN_BUILDINGS[t.building.type] && t.building.type === type);
}

export function maxTownBuildingLevel(state, type) {
  let max = 0;
  for (const t of state.tiles || []) {
    if (t?.building && TOWN_BUILDINGS[t.building.type] && t.building.type === type) {
      max = Math.max(max, t.building.level || 1);
    }
  }
  return max;
}

export function totalBuildingCount(state) {
  let count = Object.values(state.buildings || {}).filter(Boolean).length;
  for (const t of state.tiles || []) {
    if (t && t.building) count += 1;
  }
  return count;
}

export function settlementTier(state) {
  const count = totalBuildingCount(state);
  let cur = SETTLEMENT_TIERS[0];
  let nextAt = null;
  for (let i = 0; i < SETTLEMENT_TIERS.length; i++) {
    if (count >= SETTLEMENT_TIERS[i].min) {
      cur = SETTLEMENT_TIERS[i];
      nextAt = SETTLEMENT_TIERS[i + 1] ? SETTLEMENT_TIERS[i + 1].min : null;
    }
  }
  return { name: cur.name, count, nextAt };
}

export function buildingAuraMult(state, target) {
  if (target && typeof target === 'object') {
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      if (tileAt(state, target.x + dx, target.y + dy)?.building?.type === 'belltower') return 1.25;
    }
    return 1;
  }
  const n = SLOTS.length;
  const prev = state.buildings[(target - 1 + n) % n];
  const next = state.buildings[(target + 1) % n];
  const hasBell = (prev && prev.type === 'belltower') || (next && next.type === 'belltower');
  return hasBell ? 1.25 : 1;
}

function levelMult(lvl) {
  const l = Math.max(1, Math.min(BUILDING_MAX_LEVEL, lvl || 1));
  return l === 1 ? 1 : l === 2 ? 1.75 : 2.75;
}

export function buildingEffMult(state, target, b) {
  if (!b) return 0;
  const dmg = b.damaged ? 0.5 : 1;
  return levelMult(b.level) * buildingAuraMult(state, target) * dmg;
}

export function mergedPairs(state) {
  const n = SLOTS.length;
  const used = new Set();
  const out = [];
  const isSame = (i, j) => {
    const a = state.buildings[i];
    const b = state.buildings[j];
    return Boolean(a && b && a.type === b.type);
  };
  let start = 0;
  for (let i = 0; i < n; i++) {
    if (!isSame(i, (i - 1 + n) % n)) {
      start = i;
      break;
    }
  }
  for (let off = 0; off < n; off++) {
    const i = (start + off) % n;
    const j = (i + 1) % n;
    if (used.has(i) || used.has(j)) continue;
    if (isSame(i, j)) {
      used.add(i);
      used.add(j);
      out.push({ kind: 'slot', type: state.buildings[i].type, a: i, b: j });
    }
  }
  const usedTiles = new Set();
  const farmTiles = (state.tiles || [])
    .filter((t) => t?.building && BUILDINGS[t.building.type])
    .sort((a, b) => (a.y - b.y) || (a.x - b.x));
  for (const t of farmTiles) {
    const k = cellKey(t.x, t.y);
    if (usedTiles.has(k)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = t.x + dx;
      const ny = t.y + dy;
      const nk = cellKey(nx, ny);
      if (usedTiles.has(nk)) continue;
      const nt = tileAt(state, nx, ny);
      if (nt?.building && nt.building.type === t.building.type) {
        usedTiles.add(k);
        usedTiles.add(nk);
        const key = k < nk ? `${k}|${nk}` : `${nk}|${k}`;
        out.push({ kind: 'tile', type: t.building.type, a: { x: t.x, y: t.y }, b: { x: nx, y: ny }, key });
        break;
      }
    }
  }
  return out;
}

export function isSlotMerged(state, slotId) {
  return mergedPairs(state).some((p) => p.kind !== 'tile' && (p.a === slotId || p.b === slotId));
}

export function previewMerges(state, slot, type, ignoreSlot = -1) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS.length) return [];
  if ((state.buildings[slot] && slot !== ignoreSlot) || !BUILDINGS[type]) return [];
  const n = SLOTS.length;
  const existing = mergedPairs(state);
  const busy = new Set();
  for (const p of existing) {
    if (p.kind === 'tile' || p.a === ignoreSlot || p.b === ignoreSlot) continue;
    busy.add(p.a);
    busy.add(p.b);
  }
  const out = [];
  for (const neighbor of [(slot + 1) % n, (slot - 1 + n) % n]) {
    if (neighbor === ignoreSlot) continue;
    const b = state.buildings[neighbor];
    if (b && b.type === type && !busy.has(neighbor)) {
      out.push({ type, neighbor });
    }
  }
  return out;
}

export function previewMergesAtTile(state, x, y, type) {
  if (!BUILDINGS[type] || !tileAt(state, x, y)) return [];
  const busy = new Set();
  for (const p of mergedPairs(state)) {
    if (p.kind !== 'tile') continue;
    busy.add(cellKey(p.a.x, p.a.y));
    busy.add(cellKey(p.b.x, p.b.y));
  }
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    const nt = tileAt(state, nx, ny);
    if (nt?.building?.type === type && !busy.has(cellKey(nx, ny))) {
      out.push({ type, neighbor: { x: nx, y: ny } });
    }
  }
  return out;
}

export function comboPairs(state) {
  const n = SLOTS.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = state.buildings[i];
    if (!a) continue;
    const j = (i + 1) % n;
    const b = state.buildings[j];
    if (!b) continue;
    for (const id of Object.keys(COMBOS)) {
      const [p, q] = COMBOS[id].needs;
      if ((a.type === p && b.type === q) || (a.type === q && b.type === p)) {
        out.push({ kind: 'slot', id, a: i, b: j });
      }
    }
  }
  for (const t of state.tiles || []) {
    const a = t?.building;
    if (!a || !BUILDINGS[a.type]) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nt = tileAt(state, t.x + dx, t.y + dy);
      const b = nt?.building;
      if (!b || !BUILDINGS[b.type]) continue;
      for (const id of Object.keys(COMBOS)) {
        const [p, q] = COMBOS[id].needs;
        if ((a.type === p && b.type === q) || (a.type === q && b.type === p)) {
          out.push({ kind: 'tile', id, a: { x: t.x, y: t.y }, b: { x: nt.x, y: nt.y } });
        }
      }
    }
  }
  return out;
}

export function builtCombos(state) {
  const seen = new Set();
  for (const pair of comboPairs(state)) seen.add(pair.id);
  return [...seen];
}

export function previewCombos(state, slot, type, ignoreSlot = -1) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS.length) return [];
  if ((state.buildings[slot] && slot !== ignoreSlot) || !BUILDINGS[type]) return [];
  const n = SLOTS.length;
  const out = [];
  for (const neighbor of [(slot + 1) % n, (slot - 1 + n) % n]) {
    if (neighbor === ignoreSlot) continue;
    const b = state.buildings[neighbor];
    if (!b) continue;
    for (const id of Object.keys(COMBOS)) {
      const [p, q] = COMBOS[id].needs;
      if ((type === p && b.type === q) || (type === q && b.type === p)) {
        out.push({ id, neighbor });
      }
    }
  }
  return out;
}

export function previewCombosAtTile(state, x, y, type) {
  if (!BUILDINGS[type] || !tileAt(state, x, y)) return [];
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nt = tileAt(state, x + dx, y + dy);
    const b = nt?.building;
    if (!b || !BUILDINGS[b.type]) continue;
    for (const id of Object.keys(COMBOS)) {
      const [p, q] = COMBOS[id].needs;
      if ((type === p && b.type === q) || (type === q && b.type === p)) {
        out.push({ id, neighbor: { x: nt.x, y: nt.y } });
      }
    }
  }
  return out;
}

export function homesteadClusters(state) {
  const n = SLOTS.length;
  const occ = Array.from({ length: n }, (_, i) => Boolean(state.buildings[i]));
  if (occ.every(Boolean)) return [{ a: 0, b: 1 }, { a: 8, b: 9 }];
  const start = occ.findIndex((v, i) => v && !occ[(i - 1 + n) % n]);
  if (start < 0) return [];
  const runs = [];
  let cur = [];
  for (let off = 0; off < n; off++) {
    const i = (start + off) % n;
    if (occ[i]) {
      cur.push(i);
    } else if (cur.length) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  const out = [];
  for (const r of runs) {
    if (r.length >= 3) {
      const mid = Math.floor((r.length - 1) / 2);
      out.push({ a: r[mid], b: r[mid + 1] });
    }
  }
  return out;
}

export function cropPatches(state) {
  const used = new Set();
  const out = [];
  for (const t of state.tiles || []) {
    if (!t?.crop) continue;
    const x = t.x;
    const y = t.y;
    const coords = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (coords.some(([cx, cy]) => used.has(cellKey(cx, cy)))) continue;
    const crops = coords.map(([cx, cy]) => tileAt(state, cx, cy)?.crop);
    if (crops.some((c) => !c)) continue;
    const k = crops[0].key;
    if (crops.every((c) => c.key === k)) {
      coords.forEach(([cx, cy]) => used.add(cellKey(cx, cy)));
      out.push({ x, y, key: k });
    }
  }
  return out;
}

export function isRoadDecor(dk) {
  return Boolean(dk && (ROAD_TYPES.includes(dk) || dk === 'bridge'));
}

export function decorClusters(state) {
  const out = [];
  for (const kind of ['brook', 'path', 'tree']) {
    const used = new Set();
    for (const base of state.tiles || []) {
      const x = base.x;
      const y = base.y;
      const coords = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
      if (coords.some(([cx, cy]) => used.has(cellKey(cx, cy)))) continue;
      const match = coords.every(([cx, cy]) => {
        const t = tileAt(state, cx, cy);
        if (!t) return false;
        if (kind === 'path') return (isRoadDecor(t.decor) && t.decor !== 'bridge') || t.building?.type === 'fountain';
        return t.decor === kind;
      });
      if (match) {
        coords.forEach(([cx, cy]) => used.add(cellKey(cx, cy)));
        out.push({
          kind: kind === 'brook' ? 'pond' : kind === 'path' ? 'square' : 'grove',
          x,
          y,
        });
      }
    }
  }
  return out;
}

function isPathLike(tile) {
  return Boolean(tile && (isRoadDecor(tile.decor) || tile.building?.type === 'fountain'));
}

function isBrookLike(tile) {
  return Boolean(tile && (tile.decor === 'brook' || tile.decor === 'bridge'));
}

export function decorNeighbors(state, x, y, decorKey) {
  const match = (nx, ny) => {
    const t = tileAt(state, nx, ny);
    if (!t) return false;
    if (isRoadDecor(decorKey) && decorKey !== 'bridge') return isPathLike(t);
    if (decorKey === 'brook') return isBrookLike(t);
    if (decorKey === 'bridge') return isPathLike(t) || isBrookLike(t);
    return t.decor === decorKey;
  };
  const n = match(x, y - 1);
  const s = match(x, y + 1);
  const w = match(x - 1, y);
  const e = match(x + 1, y);

  let brookMask = 0;
  let pathMask = 0;
  if (decorKey === 'bridge') {
    const dirs = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
    for (const [dx, dy, bit] of dirs) {
      const nt = tileAt(state, x + dx, y + dy);
      if (isBrookLike(nt)) brookMask |= bit;
      if (isPathLike(nt) && !isBrookLike(nt)) pathMask |= bit;
    }
  }

  return {
    n, s, e, w,
    mask: (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0),
    count: (n ? 1 : 0) + (s ? 1 : 0) + (e ? 1 : 0) + (w ? 1 : 0),
    brookMask,
    pathMask,
  };
}

export function brookDrops(state, x, y) {
  const t = tileAt(state, x, y);
  if (!isBrookLike(t)) return { n: 0, e: 0, s: 0, w: 0, any: false };
  const h = tileElev(state, x, y);
  const drops = { n: 0, e: 0, s: 0, w: 0, any: false };
  const dirs = [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]];
  let hasLowerBrook = false;
  for (const [, dx, dy] of dirs) {
    const nt = tileAt(state, x + dx, y + dy);
    if (nt && isBrookLike(nt) && tileElev(state, x + dx, y + dy) < h) {
      hasLowerBrook = true;
      break;
    }
  }
  for (const [key, dx, dy] of dirs) {
    const nt = tileAt(state, x + dx, y + dy);
    if (!nt) continue;
    const nh = tileElev(state, x + dx, y + dy);
    if (nh >= h) continue;
    const isBrookDest = isBrookLike(nt);
    if (isBrookDest || (!hasLowerBrook && !nt.building && !nt.crop)) {
      drops[key] = h - nh;
      drops.any = true;
    }
  }
  return drops;
}

export function pathStairs(state, x, y) {
  const t = tileAt(state, x, y);
  const isRoad = Boolean(t && ((isRoadDecor(t.decor) && t.decor !== 'bridge') || t.building?.type === 'fountain'));
  if (!isRoad) {
    return { n: false, e: false, s: false, w: false, any: false, roadType: 'path' };
  }
  const h = tileElev(state, x, y);
  const stairs = { n: false, e: false, s: false, w: false, any: false, roadType: t.decor || 'path' };
  for (const [key, dx, dy] of [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]]) {
    const nt = tileAt(state, x + dx, y + dy);
    if (!nt || !isPathLike(nt)) continue;
    if (tileElev(state, x + dx, y + dy) === h - 1) {
      stairs[key] = true;
      stairs.any = true;
    }
  }
  return stairs;
}

export function townContext(state, x, y) {
  const t = tileAt(state, x, y);
  const b = t?.building;
  const h = tileElev(state, x, y);
  if (!b) {
    return {
      rowhouse: false, adjacentSame: 0, nearPath: false, nearSquare: false,
      nearChapel: false, h, pathMask: 0, stackMask: 0, skybridgeMask: 0,
      joinedMask: 0, marketMask: 0, floors: 1, palette: 0,
    };
  }

  let adjacentSame = 0;
  let nearPath = false;
  let nearChapel = false;
  let pathMask = 0;
  let stackMask = 0;
  let skybridgeMask = 0;
  let joinedMask = 0;
  let marketMask = 0;
  const joinable = ['cottage', 'block', 'stall', 'cafe', 'shop', 'inn'];
  const marketTypes = ['stall', 'cafe', 'shop', 'inn'];
  const floors = Math.max(1, Math.min(townMaxFloors(b.type), b.floors || 1));
  const isStackable = STACKABLE_TOWN_TYPES.includes(b.type);
  const dirs = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
  for (const [dx, dy, bit] of dirs) {
    const nt = tileAt(state, x + dx, y + dy);
    if (!nt) continue;
    if (nt.building?.type === b.type) adjacentSame += 1;
    if (joinable.includes(b.type) && nt.building && joinable.includes(nt.building.type)) {
      joinedMask |= bit;
      if (marketTypes.includes(b.type) && marketTypes.includes(nt.building.type)) marketMask |= bit;
    }
    if (isStackable && STACKABLE_TOWN_TYPES.includes(nt.building?.type)) {
      stackMask |= bit;
    }
    if (nt.building?.type === 'chapel' || nt.building?.type === 'church') nearChapel = true;
    if (isPathLike(nt)) {
      nearPath = true;
      pathMask |= bit;
    }
    // LittleCity skybridge across a 1-tile lane/empty gap to another multi-floor stackable building
    if (isStackable && floors >= 2 && (dx > 0 || dy > 0) && !nt.building) {
      const nt2 = tileAt(state, x + dx * 2, y + dy * 2);
      if (
        nt2?.building &&
        STACKABLE_TOWN_TYPES.includes(nt2.building.type) &&
        (nt2.building.floors || 1) >= 2 &&
        tileElev(state, x + dx * 2, y + dy * 2) === h
      ) {
        skybridgeMask |= bit;
      }
    }
  }

  let nearSquare = false;
  if (b.type === 'stall') {
    const squares = decorClusters(state).filter((c) => c.kind === 'square');
    nearSquare = squares.some((sq) => x >= sq.x - 1 && x <= sq.x + 2 && y >= sq.y - 1 && y <= sq.y + 2);
  }

  return {
    rowhouse: (b.type === 'cottage' || b.type === 'block') && (adjacentSame > 0 || stackMask > 0),
    adjacentSame,
    nearPath,
    nearSquare,
    nearChapel,
    h,
    pathMask,
    stackMask,
    skybridgeMask,
    joinedMask,
    marketMask,
    floors,
    palette: Number.isInteger(b.palette) ? b.palette : (x * 3 + y * 5) % 6,
  };
}

const ROW_HOUSE_TYPES = ['cottage', 'block'];
const MARKET_ROW_TYPES = ['stall', 'cafe', 'shop', 'inn'];
const LANDMARK_TYPES = ['chapel', 'church', 'tower', 'townhall'];

function joinedClusters(state, kinds, kind, sameType = false) {
  const seen = new Set();
  const out = [];
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const t of state.tiles || []) {
    if (!t?.building || !kinds.includes(t.building.type)) continue;
    const k = cellKey(t.x, t.y);
    if (seen.has(k)) continue;
    const h = tileElev(state, t.x, t.y);
    const type = t.building.type;
    const queue = [{ x: t.x, y: t.y }];
    seen.add(k);
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      for (const [dx, dy] of dirs) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        const nk = cellKey(nx, ny);
        if (seen.has(nk)) continue;
        const nt = tileAt(state, nx, ny);
        if (!nt?.building || !kinds.includes(nt.building.type)) continue;
        if (sameType && nt.building.type !== type) continue;
        if (tileElev(state, nx, ny) !== h) continue;
        seen.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
    if (queue.length < 2) continue;
    const cells = queue.map((c) => {
      const b = tileAt(state, c.x, c.y).building;
      return {
        x: c.x,
        y: c.y,
        type: b.type,
        level: b.level || 1,
        floors: Math.max(1, Math.min(townMaxFloors(b.type), b.floors || 1)),
        palette: Number.isInteger(b.palette) ? b.palette : (((c.x * 3 + c.y * 5) % 6) + 6) % 6,
        rotation: normalizeRotation(b.rotation),
        damaged: Boolean(b.damaged),
      };
    }).sort((a, b) => a.y - b.y || a.x - b.x);
    const lead = cells[0];
    const sig = cells.map((c) => `${c.x},${c.y}:${c.type}:${c.level}:${c.floors}:${c.palette}:${c.rotation}:${c.damaged ? 1 : 0}`).join('|');
    out.push({ kind, id: `${kind}:${lead.x},${lead.y}:${sig}`, lead, cells, h });
  }
  return out;
}

export function rowHouseClusters(state) {
  return joinedClusters(state, ROW_HOUSE_TYPES, 'row');
}

export function marketRowClusters(state) {
  return joinedClusters(state, MARKET_ROW_TYPES, 'market');
}

export function landmarkClusters(state) {
  return joinedClusters(state, LANDMARK_TYPES, 'landmark', true);
}

export function joinedClusterForTile(state, x, y) {
  if (!state || !Number.isInteger(x) || !Number.isInteger(y)) return null;
  const all = [
    ...rowHouseClusters(state),
    ...marketRowClusters(state),
    ...landmarkClusters(state),
  ];
  for (const cluster of all) {
    if (cluster.cells.some((c) => c.x === x && c.y === y)) return cluster;
  }
  return null;
}

export function adjacentDecorCount(state, x, y, decorKey) {
  let c = 0;
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const nt = tileAt(state, x + dx, y + dy);
    if (nt?.decor === decorKey) c += 1;
    else if (decorKey === 'brook' && nt?.decor === 'bridge') c += 1;
  }
  return c;
}

export function countDecors(state, decorKey) {
  return state.tiles.filter((t) => t.decor === decorKey).length;
}

export function isAnimalsFed(state) {
  return Boolean(state.fedUntil && state.clock < state.fedUntil);
}

export function eventOf(state) {
  if (state.dynamicEvent && state.clock < state.dynamicEvent.endsAt) {
    return state.dynamicEvent.type;
  }
  const d = state.day;
  if (d > 1 && d % 7 === 0) return 'festival';
  if (d > 1 && d % 6 === 0) return 'market';
  return null;
}

export function dynamicEventInfo(state) {
  const ev = state.dynamicEvent;
  if (!ev || state.clock >= ev.endsAt) return null;
  const def = EVENTS[ev.type];
  if (!def) return null;
  const challenge = def.kind === 'challenge';
  return {
    type: ev.type,
    name: def.name,
    desc: def.desc,
    kind: def.kind || 'event',
    remainingMs: Math.max(0, ev.endsAt - state.clock),
    urgent: challenge && ev.endsAt - state.clock <= 15000,
    progress: challenge ? Math.min(def.goal, ev.progress || 0) : null,
    goal: challenge ? def.goal : null,
    crop: ev.crop || null,
    cropName: ev.crop ? CROPS[ev.crop]?.name : null,
    reward: def.reward || 0,
    penalty: def.penalty || 0,
  };
}

function settleChallenge(state, success) {
  const ev = state.dynamicEvent;
  const def = ev && EVENTS[ev.type];
  if (!def || def.kind !== 'challenge') return null;
  const amount = success ? def.reward : def.penalty;
  if (!state.sandbox) state.coins = Math.max(0, state.coins + (success ? amount : -amount));
  state.lastEventResult = {
    type: ev.type,
    success,
    amount,
    crop: ev.crop || null,
    x: ev.x,
    y: ev.y,
    at: state.clock,
  };
  state.dynamicEvent = null;
  state.lastEventClock = state.clock;
  return state.lastEventResult;
}

export function recordEventHarvest(state, key) {
  const ev = state.dynamicEvent;
  const def = ev && EVENTS[ev.type];
  if (!ev || state.clock >= ev.endsAt || !def || def.kind !== 'challenge') return null;
  if (ev.crop && ev.crop !== key) return null;
  ev.progress = Math.min(def.goal, (ev.progress || 0) + 1);
  if (ev.progress >= def.goal) return settleChallenge(state, true);
  return null;
}

function stackSum(state, type, baseVal) {
  let total = 0;
  let seen = 0;
  for (const e of allFarmBuildings(state)) {
    if (e.b.type !== type) continue;
    const weight = seen === 0 ? 1 : 0.4;
    seen += 1;
    const target = e.kind === 'tile' ? { x: e.x, y: e.y } : e.slot;
    total += baseVal * weight * buildingEffMult(state, target, e.b);
  }
  return total;
}

function townStackSum(state, type, baseVal) {
  let total = 0;
  let seen = 0;
  for (const t of state.tiles || []) {
    if (!t?.building || t.building.type !== type) continue;
    const weight = seen === 0 ? 1 : 0.4;
    seen += 1;
    const dmg = t.building.damaged ? 0.5 : 1;
    total += baseVal * weight * levelMult(t.building.level) * dmg;
  }
  return total;
}

function growthBonus(state) {
  const combos = builtCombos(state);
  const merges = mergedPairs(state);
  let total = 0;
  total += stackSum(state, 'mill', 0.15);
  total += townStackSum(state, 'tower', 0.10);
  if (combos.includes('grain')) total += 0.10;
  if (combos.includes('chime')) total += 0.12;
  for (const e of allFarmBuildings(state)) {
    if (e.b.type !== 'mill') continue;
    const h = e.kind === 'tile' ? tileElev(state, e.x, e.y) : slotHeight(e.slot);
    if (h >= 2) total += 0.05;
  }
  const ghActive = seasonOf(state) === 3 || weatherOf(state) === 2;
  if (ghActive) {
    total += stackSum(state, 'greenhouse', 0.15);
  }
  for (const m of merges) {
    if (m.type === 'barn') total += 0.05;
    if (m.type === 'mill') total += 0.12;
    if (m.type === 'greenhouse') total += 0.12;
  }
  return total;
}

function coinBonus(state) {
  const combos = builtCombos(state);
  const merges = mergedPairs(state);
  let total = 0;
  total += stackSum(state, 'bakery', 0.20);
  total += stackSum(state, 'apiary', 0.10);
  total += stackSum(state, 'orchard', 0.15);
  total += stackSum(state, 'belltower', 0.10);
  total += townStackSum(state, 'stall', 0.05);
  total += townStackSum(state, 'shop', 0.08);
  total += townStackSum(state, 'port', 0.10);
  if (combos.includes('flour')) total += 0.15;
  if (combos.includes('nectar')) total += 0.05;
  if (combos.includes('butter')) total += 0.15;
  if (combos.includes('cider')) total += 0.15;
  for (const m of merges) {
    if (m.type === 'bakery') total += 0.18;
    if (m.type === 'apiary') total += 0.08;
    if (m.type === 'orchard') total += 0.15;
    if (m.type === 'belltower') total += 0.15;
  }
  return total;
}

function eventBonus(state) {
  const e = eventOf(state);
  if (e === 'festival') return 0.5;
  if (e === 'wedding') return 0.35;
  if (e === 'market') return 0.25;
  if (e === 'party') return 0.2;
  return 0;
}

export function dailyIncome(state) {
  const combos = builtCombos(state);
  const merges = mergedPairs(state);
  const rates = {
    barn: 3, coop: 6, apiary: 4, dairy: 7, orchard: 5, boathouse: 4,
  };
  let coins = 0;
  for (const e of allFarmBuildings(state)) {
    if (!rates[e.b.type]) continue;
    const target = e.kind === 'tile' ? { x: e.x, y: e.y } : e.slot;
    coins += Math.round(rates[e.b.type] * buildingEffMult(state, target, e.b));
  }
  if (combos.includes('flock')) coins += 6 * countBuildings(state, 'coop');
  if (combos.includes('nectar')) coins += 4 * countBuildings(state, 'apiary');
  if (combos.includes('orchard')) coins += 8 * Math.max(1, countBuildings(state, 'bakery'));
  if (combos.includes('pasture')) coins += 8 * countBuildings(state, 'dairy');
  if (combos.includes('butter')) coins += 5;
  if (combos.includes('cider')) coins += 6;
  for (const m of merges) {
    if (m.type === 'barn') coins += 8;
    if (m.type === 'coop') coins += 10;
    if (m.type === 'apiary') coins += 10;
    if (m.type === 'dairy') coins += 12;
    if (m.type === 'orchard') coins += 6;
    if (m.type === 'belltower') coins += 10;
  }

  let townCoins = 0;
  for (const t of state.tiles || []) {
    if (!t?.building) continue;
    const def = TOWN_BUILDINGS[t.building.type];
    if (!def || !def.income) continue;
    const floors = Math.max(1, Math.min(townMaxFloors(t.building.type), t.building.floors || 1));
    const dmg = t.building.damaged ? 0.5 : 1;
    let amt = Math.round(def.income * floors * levelMult(t.building.level) * dmg);
    const ctx = townContext(state, t.x, t.y);
    if (ctx.rowhouse) amt += 2;
    if ((t.building.type === 'cottage' || t.building.type === 'block') && ctx.nearChapel) amt += 2;
    if ((t.building.type === 'chapel' || t.building.type === 'tower') && ctx.h >= 6) amt += 3;
    townCoins += amt;
  }

  const hallLvl = maxTownBuildingLevel(state, 'townhall');
  if (hallLvl > 0) {
    const hallBonus = hallLvl === 1 ? 1.15 : hallLvl === 2 ? 1.25 : 1.35;
    townCoins = Math.round(townCoins * hallBonus);
  }
  coins += townCoins;

  if (isAnimalsFed(state)) {
    coins = Math.round(coins * 1.3);
  }
  return coins;
}

function findBuildingTargets(state) {
  const targets = [];
  for (const t of state.tiles || []) {
    const b = t?.building;
    if (b && !b.damaged) targets.push({ kind: 'tile', x: t.x, y: t.y, b });
  }
  for (const [slotStr, b] of Object.entries(state.buildings || {})) {
    if (b && !b.damaged) targets.push({ kind: 'slot', slot: Number(slotStr), b });
  }
  return targets;
}

export function triggerDynamicEvent(state, forcedType = null) {
  const N = gridOf(state);
  const hasChurch = hasTownBuilding(state, 'church') || hasTownBuilding(state, 'chapel');
  const hasCelebrationSpot = hasChurch || hasTownBuilding(state, 'playground') || hasTownBuilding(state, 'fountain') || hasTownBuilding(state, 'cafe');
  const targets = findBuildingTargets(state);

  let type = forcedType;
  if (!type) {
    const pool = ['party', 'harvest_rush'];
    if (state.tiles.some((t) => t.crop)) pool.push('market_order');
    if (hasChurch || hasCelebrationSpot) pool.push('wedding');
    if (state.hazardsEnabled !== false) {
      pool.push('storm');
      if (targets.length) pool.push('fire');
    }
    type = pool[Math.floor(Math.random() * pool.length)];
  }

  const findTileOf = (types) => {
    for (let i = 0; i < state.tiles.length; i++) {
      const t = state.tiles[i];
      if (t?.building && types.includes(t.building.type)) {
        return { x: i % N, y: Math.floor(i / N) };
      }
      if (t?.decor && types.includes(t.decor)) {
        return { x: i % N, y: Math.floor(i / N) };
      }
    }
    return { x: Math.floor(N / 2), y: Math.floor(N / 2) };
  };

  if (type === 'wedding') {
    const anchor = findTileOf(['church', 'chapel', 'fountain', 'gazebo']);
    state.dynamicEvent = {
      type: 'wedding',
      startedAt: state.clock,
      endsAt: state.clock + 38000,
      x: anchor.x,
      y: anchor.y,
      slot: -1,
      giftGiven: true,
    };
    if (!state.sandbox) state.coins += 20;
    return state.dynamicEvent;
  }
  if (type === 'party') {
    const anchor = findTileOf(['playground', 'fountain', 'cafe', 'campfire', 'picnic']);
    state.dynamicEvent = {
      type: 'party',
      startedAt: state.clock,
      endsAt: state.clock + 34000,
      x: anchor.x,
      y: anchor.y,
      slot: -1,
    };
    return state.dynamicEvent;
  }
  if (type === 'harvest_rush' || type === 'market_order') {
    const def = EVENTS[type];
    const readyCrops = state.tiles
      .filter((t) => t.crop && t.crop.growth >= 0.75)
      .map((t) => t.crop.key);
    const crop = type === 'market_order'
      ? (readyCrops.length ? readyCrops[Math.floor(Math.random() * readyCrops.length)] : 'carrot')
      : null;
    const anchor = findTileOf(['stall', 'cafe', 'shop', 'fountain']);
    state.dynamicEvent = {
      type,
      startedAt: state.clock,
      endsAt: state.clock + def.duration,
      x: anchor.x,
      y: anchor.y,
      slot: -1,
      crop,
      progress: 0,
    };
    return state.dynamicEvent;
  }
  if (type === 'storm') {
    state.dynamicEvent = {
      type: 'storm',
      startedAt: state.clock,
      endsAt: state.clock + 32000,
      x: Math.floor(N / 2),
      y: Math.floor(N / 2),
      slot: -1,
      struck: false,
    };
    return state.dynamicEvent;
  }
  if (type === 'fire') {
    const pick = targets.length
      ? targets[Math.floor(Math.random() * targets.length)]
      : { kind: 'tile', x: Math.floor(N / 2), y: Math.floor(N / 2) };
    state.dynamicEvent = {
      type: 'fire',
      startedAt: state.clock,
      endsAt: state.clock + 26000,
      x: pick.kind === 'tile' ? pick.x : -1,
      y: pick.kind === 'tile' ? pick.y : -1,
      slot: pick.kind === 'slot' ? pick.slot : -1,
    };
    return state.dynamicEvent;
  }
  return null;
}

export function douseFire(state, byFirefighter = false) {
  const ev = state.dynamicEvent;
  if (!ev || ev.type !== 'fire') return { kind: 'none' };
  state.dynamicEvent = null;
  state.lastEventClock = state.clock;
  const bonus = byFirefighter || state.sandbox ? 0 : 15;
  state.coins += bonus;
  return { kind: 'doused', bonus, byFirefighter };
}

export function repairTarget(state, target) {
  let b = null;
  if (target?.kind === 'tile') {
    b = tileAt(state, target.x, target.y)?.building;
  } else if (target?.kind === 'slot') {
    b = state.buildings?.[target.slot];
  }
  if (!b || !b.damaged) return { kind: 'none' };
  const baseCost = hasTownBuilding(state, 'firehouse') ? Math.round(REPAIR_COST * 0.5) : REPAIR_COST;
  const cost = state.sandbox ? 0 : baseCost;
  if (state.coins < cost) return { kind: 'poor-repair', cost: baseCost };
  state.coins -= cost;
  b.damaged = false;
  return { kind: 'repaired', cost };
}

export function advance(state, dtMs) {
  if (state.speed === 0) return;
  const effDt = dtMs * (state.speed === 2 ? 2 : 1);
  const oldDay = state.day;
  state.clock += effDt;
  state.day = 1 + Math.floor(state.clock / DAY_MS);
  if (state.day > oldDay) {
    state.lastIncome = dailyIncome(state);
    state.coins += state.lastIncome;
  }

  advanceBuildScript(state, effDt);

  // Dynamic event lifecycle (weddings, parties, storms, fires)
  if (state.dynamicEvent) {
    const ev = state.dynamicEvent;
    if (ev.type === 'storm' && !ev.struck && state.clock >= ev.startedAt + 11000) {
      ev.struck = true;
      if (state.hazardsEnabled !== false && !state.sandbox) {
        const targets = findBuildingTargets(state);
        const safeRoll = hasTownBuilding(state, 'firehouse') ? 0.35 : 0.65;
        if (targets.length && Math.random() < safeRoll) {
          const hit = targets[Math.floor(Math.random() * targets.length)];
          hit.b.damaged = true;
          ev.damagedName = hit.b.type;
        }
      }
    }
    if (state.clock >= ev.endsAt) {
      if (EVENTS[ev.type]?.kind === 'challenge') {
        settleChallenge(state, false);
      } else {
        if (ev.type === 'fire' && state.hazardsEnabled !== false && !state.sandbox) {
          const b = ev.slot >= 0 ? state.buildings?.[ev.slot] : tileAt(state, ev.x, ev.y)?.building;
          if (b) b.damaged = true;
        }
        state.dynamicEvent = null;
        state.lastEventClock = state.clock;
      }
    }
  } else if (effDt > 0 && state.clock - (state.lastEventClock || 0) > 95000) {
    state.lastEventClock = state.clock;
    if (totalBuildingCount(state) >= 3 && Math.random() < 0.65) {
      triggerDynamicEvent(state, null);
    }
  }

  // Feed Barn automation: keep animals fed automatically when stocked
  if (effDt > 0 && hasTownBuilding(state, 'feeder') && !isAnimalsFed(state)) {
    state.autoFeedTimer = (state.autoFeedTimer || 0) - effDt;
    if (state.autoFeedTimer <= 0) {
      state.autoFeedTimer = 5000;
      const fs = state.feedStorage || (state.feedStorage = { stock: 0, autoRefill: false });
      if (state.sandbox || fs.stock > 0) {
        if (!state.sandbox) fs.stock -= 1;
        state.fedUntil = state.clock + FEED_DURATION_MS;
        state.totalFed = (state.totalFed || 0) + 1;
      } else if (fs.autoRefill && state.coins >= FEED_COST) {
        state.coins -= FEED_COST;
        state.fedUntil = state.clock + FEED_DURATION_MS;
        state.totalFed = (state.totalFed || 0) + 1;
      }
    }
  }

  const N = gridOf(state);
  const rain = weatherOf(state) === 2 ? (effDt / DAY_MS) * RAIN_PER_DAY * (state.upgrades.barrel ? 2 : 1) : 0;
  const hasBoat = hasBuilding(state, 'boathouse');
  const boatMerged = mergedPairs(state).some((m) => m.type === 'boathouse');
  const drain = (effDt / WATER_MS) * (state.upgrades.sprinkler ? 0.5 : 1) * (boatMerged ? 0.85 : 1);
  const winter = seasonOf(state) === 3 && !state.upgrades.scarecrow ? 0.55 : 1;
  const growth = 1 + growthBonus(state);
  const brookSoak = (effDt / WATER_MS) * 1.35;

  for (const tile of state.tiles || []) {
    const x = tile.x;
    const y = tile.y;
    const h = tileElev(state, x, y);
    let tileDrain = h === 0 ? drain * (hasBoat ? 0.6 : 0.75) : drain;
    const brooks = adjacentDecorCount(state, x, y, 'brook') + adjacentDecorCount(state, x, y, 'well_decor');
    let fountains = 0;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      if (tileAt(state, x + dx, y + dy)?.building?.type === 'fountain') fountains += 1;
    }
    const moistureNeighbors = brooks + fountains;
    const brookBonus = moistureNeighbors > 0 ? brookSoak * Math.min(2, moistureNeighbors) : 0;
    if (isBrookLike(tile)) {
      tile.water = 1;
      continue;
    }
    tile.water = Math.max(0, Math.min(1, tile.water + rain + brookBonus - tileDrain));
    const crop = tile.crop;
    if (!crop || crop.growth >= 1 || tile.water <= 0) continue;
    const elevMult = h >= 6 ? 1.15 : h >= 2 ? 1.1 : 1;
    const tileGrowth = growth * elevMult;
    const rate = winter * (0.7 + 0.3 * tile.fert) * tileGrowth;
    crop.growth = Math.min(1, crop.growth + (effDt / CROPS[crop.key].growMs) * rate);
  }
}

function soak(state, x, y) {
  tileAt(state, x, y).water = 1;
  let extra = 0;
  if (state.upgrades.well) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const n = tileAt(state, x + dx, y + dy);
        if (n) { n.water = 1; extra += 1; }
      }
    }
  }
  return extra;
}

export function feedAnimals(state, species = null) {
  const cost = state.sandbox ? 0 : FEED_COST;
  if (state.coins < cost) return { kind: 'poor-feed', cost: FEED_COST };
  state.coins -= cost;
  state.fedUntil = Math.max(state.fedUntil || 0, state.clock) + FEED_DURATION_MS;
  if (species) {
    state.fedAnimals[species] = (state.fedAnimals[species] || 0) + 1;
  }
  state.totalFed = (state.totalFed || 0) + 1;
  return { kind: 'feed', species, cost };
}

export function greetAnimal(state, species) {
  if (!species) return;
  if (!state.greetedAnimals) state.greetedAnimals = {};
  state.greetedAnimals[species] = (state.greetedAnimals[species] || 0) + 1;
}

function investedTileBuilding(b) {
  const townDef = TOWN_BUILDINGS[b.type];
  const farmDef = BUILDINGS[b.type];
  const def = townDef || farmDef;
  const lvl = b.level || 1;
  let invested = def ? def.cost : 0;
  if (townDef) {
    const floors = Math.max(1, Math.min(townMaxFloors(b.type), b.floors || 1));
    if (lvl >= 2) invested += townUpgradeCost(b.type, 1);
    if (lvl >= 3) invested += townUpgradeCost(b.type, 2);
    if (floors > 1) invested += FLOOR_STACK_COST * (floors - 1);
  } else if (farmDef) {
    if (lvl >= 2) invested += upgradeCost(b.type, 1);
    if (lvl >= 3) invested += upgradeCost(b.type, 2);
  }
  return invested;
}

export function stackTileBuilding(state, x, y) {
  const tile = tileAt(state, x, y);
  const b = tile?.building;
  if (!b) return { kind: 'none' };
  const def = TOWN_BUILDINGS[b.type];
  if (!def || !def.stackable) return { kind: 'not-stackable', key: b.type };
  const floors = Math.max(1, b.floors || 1);
  const maxF = def.maxFloors || MAX_FLOORS;
  if (floors >= maxF) return { kind: 'max-floors', key: b.type, floors };
  const cost = state.sandbox ? 0 : FLOOR_STACK_COST;
  if (state.coins < cost) return { kind: 'poor-stack', key: b.type, cost: FLOOR_STACK_COST };
  state.coins -= cost;
  b.floors = floors + 1;
  return { kind: 'stack', key: b.type, floors: b.floors, cost };
}

export function depositSeeds(state, cropKey, qty = SEED_PACK_QTY) {
  const def = CROPS[cropKey];
  if (!def || qty <= 0) return { kind: 'none' };
  const cost = state.sandbox ? 0 : def.cost * qty;
  if (state.coins < cost) return { kind: 'poor-seed', key: cropKey, cost: def.cost * qty };
  state.coins -= cost;
  if (!state.seedStorage) {
    state.seedStorage = { seeds: { carrot: 0, wheat: 0, berry: 0, pumpkin: 0, sun: 0 }, preferred: cropKey, autoPlant: true, autoHarvest: true };
  }
  state.seedStorage.seeds[cropKey] = (state.seedStorage.seeds[cropKey] || 0) + qty;
  state.seedStorage.preferred = cropKey;
  return { kind: 'deposit-seed', key: cropKey, qty, cost, total: state.seedStorage.seeds[cropKey] };
}

export function depositFeed(state, qty = FEED_PACK_QTY) {
  if (qty <= 0) return { kind: 'none' };
  const cost = state.sandbox ? 0 : FEED_COST * qty;
  if (state.coins < cost) return { kind: 'poor-feed', cost: FEED_COST * qty };
  state.coins -= cost;
  if (!state.feedStorage) state.feedStorage = { stock: 0, autoRefill: false };
  state.feedStorage.stock = (state.feedStorage.stock || 0) + qty;
  return { kind: 'deposit-feed', qty, cost, total: state.feedStorage.stock };
}

export function totalStoredSeeds(state) {
  const seeds = state.seedStorage?.seeds || {};
  return Object.values(seeds).reduce((s, n) => s + (Number(n) || 0), 0);
}

export function pickStoredSeed(state) {
  const seeds = state.seedStorage?.seeds || {};
  const pref = state.seedStorage?.preferred || 'carrot';
  if (state.sandbox) return CROPS[pref] ? pref : 'carrot';
  if ((seeds[pref] || 0) > 0) return pref;
  for (const k of CROP_ORDER) {
    if ((seeds[k] || 0) > 0) return k;
  }
  return null;
}

export function autoPlantAt(state, x, y) {
  const tile = tileAt(state, x, y);
  if (!tile || tile.decor || tile.building || tile.crop) return null;
  const key = pickStoredSeed(state);
  if (!key) return null;
  if (!state.sandbox) {
    state.seedStorage.seeds[key] = Math.max(0, (state.seedStorage.seeds[key] || 0) - 1);
  }
  tile.tilled = true;
  tile.water = Math.max(tile.water, 0.75);
  tile.crop = {
    key,
    growth: 0,
    plantedAt: Date.now(),
    rnd: (Math.random() * 1e9) | 0,
  };
  return { kind: 'auto-plant', key, x, y };
}

export function autoHarvestAt(state, x, y) {
  const tile = tileAt(state, x, y);
  const crop = tile?.crop;
  if (!crop || crop.growth < 1) return null;
  const def = CROPS[crop.key];
  if (!def) return null;
  const yieldN = harvestYield(tile.fert);
  const flowerBonus = Math.min(0.3, adjacentDecorCount(state, x, y, 'flowerbed') * 0.08 + adjacentDecorCount(state, x, y, 'gazebo') * 0.06);
  const coins = Math.round(def.value * yieldN * (1 + coinBonus(state) + eventBonus(state) + flowerBonus));
  tile.crop = null;
  tile.fert = Math.max(MIN_FERT, tile.fert - HARVEST_FERT_COST);
  state.coins += coins;
  state.harvested += 1;
  const eventResult = recordEventHarvest(state, crop.key);
  return { kind: 'auto-harvest', key: crop.key, coins, yield: yieldN, x, y, eventResult };
}

export function upgradeTileBuilding(state, x, y) {
  const tile = tileAt(state, x, y);
  const b = tile?.building;
  if (!b) return { kind: 'none' };
  const level = b.level || 1;
  if (level >= BUILDING_MAX_LEVEL) return { kind: 'max-level', key: b.type, level };
  const baseCost = BUILDINGS[b.type] ? upgradeCost(b.type, level) : townUpgradeCost(b.type, level);
  const cost = state.sandbox ? 0 : baseCost;
  if (state.coins < cost) return { kind: 'poor-upgrade', key: b.type, cost: baseCost };
  state.coins -= cost;
  b.level = level + 1;
  return { kind: 'upgrade', key: b.type, level: b.level, cost };
}

export function demolishTileBuilding(state, x, y) {
  const tile = tileAt(state, x, y);
  const b = tile?.building;
  if (!b) return { kind: 'none' };
  const refund = state.sandbox ? 0 : Math.round(investedTileBuilding(b) * 0.5);
  state.coins += refund;
  tile.building = null;
  return { kind: 'demolish', key: b.type, refund };
}

export function extendLandCell(state, x, y) {
  ensureCells(state);
  const count = landCellCount(state);
  if (count >= MAX_ISLAND_CELLS) return { kind: 'max-land', count };
  if (!canExtendAt(state, x, y)) return { kind: 'none' };
  const cost = state.sandbox ? 0 : landCellCost(count);
  if (state.coins < cost) return { kind: 'poor-land', cost, count };

  let hSum = 0;
  let hN = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nt = tileAt(state, x + dx, y + dy);
    if (nt) {
      hSum += tileElev(state, x + dx, y + dy);
      hN += 1;
    }
  }
  const h = hN ? Math.max(1, Math.min(MAX_HEIGHT, Math.round(hSum / hN))) : 1;
  state.coins -= cost;
  const tile = newTile(x, y, gridOf(state), false);
  tile.h = h;
  state.cells[cellKey(x, y)] = tile;
  syncTilesArray(state);
  state.islandRev = (state.islandRev || 1) + 1;
  return { kind: 'extend-cell', x, y, cost, count: state.tiles.length, nextCost: nextExtendCost(state) };
}

export function carveSeaCell(state, x, y) {
  ensureCells(state);
  const tile = tileAt(state, x, y);
  if (!tile) return { kind: 'none' };
  if (landCellCount(state) <= 1) return { kind: 'last-land' };
  if (!canCarveAt(state, x, y)) return { kind: 'occupied' };
  const cost = state.sandbox ? 0 : CARVE_COST;
  if (state.coins < cost) return { kind: 'poor', cost };
  state.coins -= cost;
  delete state.cells[cellKey(x, y)];
  syncTilesArray(state);
  state.islandRev = (state.islandRev || 1) + 1;
  return { kind: 'carve-cell', x, y, cost, count: state.tiles.length };
}

export function moveTileBuilding(state, fromX, fromY, toX, toY, rotation) {
  const from = tileAt(state, fromX, fromY);
  const to = tileAt(state, toX, toY);
  if (!from?.building || !to) return { kind: 'none' };
  if (fromX === toX && fromY === toY) return { kind: 'same-tile' };
  if (to.crop || to.decor || to.building) return { kind: 'built' };
  const b = from.building;
  if (rotation !== undefined && rotation !== null) b.rotation = normalizeRotation(rotation);
  const isFarm = Boolean(BUILDINGS[b.type]);
  const beforeCombos = isFarm ? builtCombos(state) : [];
  const beforeMerges = isFarm ? mergedPairs(state).filter((m) => m.kind === 'tile').map((m) => `${m.type}:${m.key}`) : [];
  from.building = null;
  to.building = b;
  to.tilled = false;
  const combo = isFarm ? (builtCombos(state).find((id) => !beforeCombos.includes(id)) || null) : null;
  const mergePair = isFarm ? mergedPairs(state).find((m) => m.kind === 'tile' && !beforeMerges.includes(`${m.type}:${m.key}`)) : null;
  return { kind: 'move-tile', fromX, fromY, toX, toY, key: b.type, combo, merge: mergePair ? mergePair.type : null };
}

export function moveSlotBuildingToTile(state, slot, toX, toY, rotation) {
  const b = state.buildings?.[slot];
  const to = tileAt(state, toX, toY);
  if (!b || !to) return { kind: 'none' };
  if (to.crop || to.decor || to.building) return { kind: 'built' };
  if (rotation !== undefined && rotation !== null) b.rotation = normalizeRotation(rotation);
  const isFarm = Boolean(BUILDINGS[b.type]);
  const beforeCombos = isFarm ? builtCombos(state) : [];
  const beforeMerges = isFarm ? mergedPairs(state).filter((m) => m.kind === 'tile').map((m) => `${m.type}:${m.key}`) : [];
  delete state.buildings[slot];
  to.building = b;
  to.tilled = false;
  state.islandRev = (state.islandRev || 1) + 1;
  const combo = isFarm ? (builtCombos(state).find((id) => !beforeCombos.includes(id)) || null) : null;
  const mergePair = isFarm ? mergedPairs(state).find((m) => m.kind === 'tile' && !beforeMerges.includes(`${m.type}:${m.key}`)) : null;
  return { kind: 'move-tile', fromSlot: slot, toX, toY, key: b.type, combo, merge: mergePair ? mergePair.type : null };
}

export function expandLand(state) {
  ensureCells(state);
  const count = landCellCount(state);
  if (count >= MAX_ISLAND_CELLS) return { kind: 'max-land', count, gridSize: gridOf(state) };
  const ring = frontierCells(state);
  if (!ring.length) return { kind: 'max-land', count, gridSize: gridOf(state) };
  let added = 0;
  let totalCost = 0;
  for (const pos of ring) {
    if (landCellCount(state) >= MAX_ISLAND_CELLS) break;
    const c = state.sandbox ? 0 : landCellCost(landCellCount(state));
    if (state.coins < c) {
      if (added === 0) return { kind: 'poor-land', cost: c, count, gridSize: gridOf(state) };
      break;
    }
    const res = extendLandCell(state, pos.x, pos.y);
    if (res.kind === 'extend-cell') {
      added += 1;
      totalCost += res.cost;
    }
  }
  return { kind: 'expand', added, cost: totalCost, count: landCellCount(state), gridSize: gridOf(state) };
}

export function tapTile(state, x, y, rotation = 0) {
  if (state.tool === 'extend') {
    return extendLandCell(state, x, y);
  }
  if (state.tool === 'carve') {
    return carveSeaCell(state, x, y);
  }

  const tile = tileAt(state, x, y);
  if (!tile) return { kind: 'none' };

  if (String(state.tool).startsWith('move-tile:')) {
    const [fx, fy] = String(state.tool).slice(10).split(',').map(Number);
    return moveTileBuilding(state, fx, fy, x, y, rotation);
  }
  if (String(state.tool).startsWith('move-slot:')) {
    const sid = Number(String(state.tool).slice(10));
    return moveSlotBuildingToTile(state, sid, x, y, rotation);
  }

  if (state.tool === 'feed') {
    return feedAnimals(state, null);
  }

  if (String(state.tool).startsWith('build:')) {
    const key = state.tool.slice(6);
    const def = BUILDINGS[key];
    if (!def) return { kind: 'none' };
    if (tile.crop) return { kind: 'occupied-crop' };
    if (tile.decor) return { kind: 'occupied-decor' };
    if (tile.building) return { kind: 'occupied-building', key: tile.building.type };
    const cost = state.sandbox ? 0 : def.cost;
    if (state.coins < cost) return { kind: 'poor-build', key, cost: def.cost };
    state.coins -= cost;
    const beforeCombos = builtCombos(state);
    const beforeMerges = mergedPairs(state).filter((m) => m.kind === 'tile').map((m) => `${m.type}:${m.key}`);
    tile.building = {
      type: key,
      level: 1,
      rotation: normalizeRotation(rotation),
      builtAt: Date.now(),
    };
    tile.tilled = false;
    const combo = builtCombos(state).find((id) => !beforeCombos.includes(id)) || null;
    const mergePair = mergedPairs(state).find((m) => m.kind === 'tile' && !beforeMerges.includes(`${m.type}:${m.key}`));
    return { kind: 'farm-build', key, x, y, cost, combo, merge: mergePair ? mergePair.type : null };
  }

  if (state.tool === 'clear') {
    if (tile.building) {
      const res = demolishTileBuilding(state, x, y);
      return { kind: 'clear-building', key: res.key, refund: res.refund };
    }
    if (tile.decor) {
      const removed = tile.decor;
      tile.decor = null;
      return { kind: 'clear-decor', key: removed };
    }
    if (tile.crop) {
      const removed = tile.crop.key;
      tile.crop = null;
      return { kind: 'clear-crop', key: removed };
    }
    if (tile.tilled) {
      tile.tilled = false;
      return { kind: 'clear-soil' };
    }
    return { kind: 'empty' };
  }

  if (state.tool === 'grass') {
    if (tile.building) return { kind: 'occupied-building' };
    if (tile.decor) return { kind: 'occupied-decor' };
    if (tile.crop) return { kind: 'occupied-crop' };
    if (!tile.tilled) return { kind: 'already-grass' };
    tile.tilled = false;
    return { kind: 'grass' };
  }

  if (String(state.tool).startsWith('town:')) {
    const tk = state.tool.slice(5);
    const def = TOWN_BUILDINGS[tk];
    if (!def) return { kind: 'none' };
    if (tile.crop) return { kind: 'occupied-crop' };
    if (tile.decor) return { kind: 'occupied-decor' };
    if (tile.building) {
      if (tile.building.type === tk && def.stackable) {
        return stackTileBuilding(state, x, y);
      }
      return { kind: 'occupied-building', key: tile.building.type };
    }
    const cost = state.sandbox ? 0 : def.cost;
    if (state.coins < cost) return { kind: 'poor-town', key: tk, cost: def.cost };
    state.coins -= cost;
    tile.building = {
      type: tk,
      level: 1,
      floors: 1,
      palette: (x * 3 + y * 5) % 6,
      rotation: normalizeRotation(rotation),
      builtAt: Date.now(),
    };
    tile.tilled = false;
    return { kind: 'town-build', key: tk, cost };
  }

  if (String(state.tool).startsWith('decor:')) {
    const dk = state.tool.slice(6);
    const def = DECORS[dk];
    if (!def) return { kind: 'none' };
    if (tile.crop) return { kind: 'occupied-crop' };
    if (tile.building) return { kind: 'occupied-building' };

    // Bridge auto-morph when any road crosses brook or brook crosses any road
    if ((isRoadDecor(dk) && dk !== 'bridge' && tile.decor === 'brook') || (dk === 'brook' && isRoadDecor(tile.decor) && tile.decor !== 'bridge')) {
      const cost = state.sandbox ? 0 : def.cost;
      if (state.coins < cost) return { kind: 'poor-decor', key: dk, cost: def.cost };
      state.coins -= cost;
      tile.decor = 'bridge';
      tile.water = 1;
      tile.tilled = false;
      return { kind: 'decor', key: 'bridge', morphed: true, cost };
    }

    if (tile.decor === dk) return { kind: 'same-decor', key: dk };
    const cost = state.sandbox ? 0 : def.cost;
    if (state.coins < cost) return { kind: 'poor-decor', key: dk, cost: def.cost };
    state.coins -= cost;
    tile.decor = dk;
    tile.tilled = false;
    if (dk === 'brook') tile.water = 1;
    return { kind: 'decor', key: dk, cost };
  }

  if (state.tool === 'raise' || state.tool === 'lower' || state.tool === 'level') {
    const h = tileElev(state, x, y);
    const cost = state.sandbox ? 0 : SCULPT_COST;
    if (state.tool === 'raise') {
      if (h >= MAX_HEIGHT) return { kind: 'max-height' };
      if (state.coins < cost) return { kind: 'poor-sculpt' };
      state.coins -= cost;
      tile.h = h + 1;
      return { kind: 'sculpt', dir: 1, h: tile.h, cost };
    }
    if (state.tool === 'lower') {
      if (h <= 0) return { kind: 'min-height' };
      if (state.coins < cost) return { kind: 'poor-sculpt' };
      state.coins -= cost;
      tile.h = h - 1;
      return { kind: 'sculpt', dir: -1, h: tile.h, cost };
    }
    if (h === 1) return { kind: 'same-height', h: 1 };
    if (state.coins < cost) return { kind: 'poor-sculpt' };
    state.coins -= cost;
    tile.h = 1;
    return { kind: 'sculpt', dir: h > 1 ? -1 : 1, h: 1, cost };
  }

  if (state.tool === 'compost') {
    if (tile.building) return { kind: 'occupied-building' };
    if (tile.decor) return { kind: 'occupied-decor' };
    if (tile.crop) return { kind: 'occupied' };
    if (tile.fert >= 0.999) return { kind: 'rich' };
    const cost = state.sandbox ? 0 : COMPOST_COST;
    if (state.coins < cost) return { kind: 'poor-compost' };
    state.coins -= cost;
    tile.tilled = true;
    tile.fert = Math.min(1, tile.fert + COMPOST_GAIN);
    return { kind: 'compost', cost, fert: tile.fert };
  }

  if (tile.building) {
    return { kind: 'inspect-building', x, y, key: tile.building.type };
  }

  if (tile.decor) {
    return { kind: 'decor-info', key: tile.decor };
  }

  if (state.tool === 'interact') {
    if (tile.crop) {
      // Fall through so ripe/dry crops can still be watered/harvested in interact mode.
    } else {
      return { kind: 'inspect-tile', x, y };
    }
  }

  if (tile.crop) {
    const crop = tile.crop;
    const def = CROPS[crop.key];
    if (crop.growth >= 1) {
      const yieldN = harvestYield(tile.fert);
      const flowerBonus = Math.min(0.3, adjacentDecorCount(state, x, y, 'flowerbed') * 0.08 + adjacentDecorCount(state, x, y, 'gazebo') * 0.06);
      const coins = Math.round(def.value * yieldN * (1 + coinBonus(state) + eventBonus(state) + flowerBonus));
      tile.crop = null;
      tile.fert = Math.max(MIN_FERT, tile.fert - HARVEST_FERT_COST);
      state.coins += coins;
      state.harvested += 1;
      const eventResult = recordEventHarvest(state, crop.key);
      return { kind: 'harvest', key: crop.key, coins, yield: yieldN, fert: tile.fert, eventResult };
    }
    if (tile.water > 0.9) return { kind: 'wet', key: crop.key };
    const extra = soak(state, x, y);
    return { kind: 'water', key: crop.key, extra };
  }

  const def = CROPS[state.seed];
  if (!def) return { kind: 'none' };
  const cost = state.sandbox ? 0 : def.cost;
  if (state.coins < cost) return { kind: 'poor', key: state.seed };
  state.coins -= cost;
  tile.tilled = true;
  tile.crop = {
    key: state.seed,
    growth: 0,
    plantedAt: Date.now(),
    rnd: (Math.random() * 1e9) | 0,
  };
  return { kind: 'plant', key: state.seed };
}

export function moveBuilding(state, fromSlot, toSlot) {
  if (!Number.isInteger(fromSlot) || !Number.isInteger(toSlot)) return { kind: 'none' };
  if (fromSlot < 0 || fromSlot >= SLOTS.length || toSlot < 0 || toSlot >= SLOTS.length) return { kind: 'none' };
  const b = state.buildings[fromSlot];
  if (!b) return { kind: 'none' };
  if (fromSlot === toSlot) return { kind: 'same-slot' };
  if (state.buildings[toSlot]) return { kind: 'built' };
  const beforeCombos = builtCombos(state);
  const beforeMerges = mergedPairs(state).map((m) => `${m.type}:${m.a}-${m.b}`);
  delete state.buildings[fromSlot];
  state.buildings[toSlot] = b;
  const combo = builtCombos(state).find((id) => !beforeCombos.includes(id)) || null;
  const mergePair = mergedPairs(state).find((m) => !beforeMerges.includes(`${m.type}:${m.a}-${m.b}`));
  return { kind: 'move', key: b.type, combo, merge: mergePair ? mergePair.type : null };
}

export function tapSlot(state, slot, rotation = 0) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS.length) return { kind: 'none' };
  if (String(state.tool).startsWith('move:')) {
    const fromSlot = Number(state.tool.slice(5));
    return moveBuilding(state, fromSlot, slot);
  }
  if (state.buildings[slot]) return { kind: 'built' };
  const key = String(state.tool).startsWith('build:') ? state.tool.slice(6) : null;
  const def = BUILDINGS[key];
  if (!def) return { kind: 'none' };
  const cost = state.sandbox ? 0 : def.cost;
  if (state.coins < cost) return { kind: 'poor-build', key };
  state.coins -= cost;
  const beforeCombos = builtCombos(state);
  const beforeMerges = mergedPairs(state).map((m) => `${m.type}:${m.a}-${m.b}`);
  state.buildings[slot] = { type: key, level: 1, rotation: normalizeRotation(rotation), builtAt: Date.now() };
  const combo = builtCombos(state).find((id) => !beforeCombos.includes(id)) || null;
  const mergePair = mergedPairs(state).find((m) => !beforeMerges.includes(`${m.type}:${m.a}-${m.b}`));
  return { kind: 'build', key, combo, merge: mergePair ? mergePair.type : null };
}

export function rotateBuilding(state, target) {
  const b = target?.kind === 'tile'
    ? tileAt(state, target.x, target.y)?.building
    : target?.kind === 'slot'
      ? state.buildings?.[target.slot]
      : null;
  if (!b) return { kind: 'none' };
  const cluster = target?.kind === 'tile' ? joinedClusterForTile(state, target.x, target.y) : null;
  if (cluster) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of cluster.cells) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;
    const isSingleRect = cluster.cells.length === cols * rows;
    const swap180 = (cluster.kind === 'landmark' && isSingleRect && cols !== rows)
      || (cluster.kind === 'market' && cluster.cells.every((c) => c.type === 'stall') && isSingleRect && cols !== rows);
    const step = swap180 ? 180 : 90;
    const nextRot = normalizeRotation((b.rotation || 0) + step);
    for (const cell of cluster.cells) {
      const t = tileAt(state, cell.x, cell.y);
      if (t?.building) t.building.rotation = nextRot;
    }
    return { kind: 'rotate', rotation: nextRot, cluster: cluster.kind, cells: cluster.cells.length };
  }
  b.rotation = normalizeRotation((b.rotation || 0) + 90);
  return { kind: 'rotate', rotation: b.rotation };
}

export function upgradeBuilding(state, slot) {
  const b = state.buildings[slot];
  if (!b) return { kind: 'none' };
  const level = b.level || 1;
  if (level >= BUILDING_MAX_LEVEL) return { kind: 'max-level', key: b.type, level };
  const baseCost = upgradeCost(b.type, level);
  const cost = state.sandbox ? 0 : baseCost;
  if (state.coins < cost) return { kind: 'poor-upgrade', key: b.type, cost: baseCost };
  state.coins -= cost;
  b.level = level + 1;
  return { kind: 'upgrade', key: b.type, level: b.level, cost };
}

export function demolishBuilding(state, slot) {
  const b = state.buildings[slot];
  if (!b) return { kind: 'none' };
  const def = BUILDINGS[b.type];
  const level = b.level || 1;
  let invested = def ? def.cost : 0;
  if (level >= 2) invested += upgradeCost(b.type, 1);
  if (level >= 3) invested += upgradeCost(b.type, 2);
  const refund = state.sandbox ? 0 : Math.round(invested * 0.5);
  state.coins += refund;
  delete state.buildings[slot];
  return { kind: 'demolish', key: b.type, refund };
}

export function buyUpgrade(state, id) {
  const up = UPGRADES[id];
  if (!up || state.upgrades[id]) return false;
  const cost = state.sandbox ? 0 : up.cost;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.upgrades[id] = true;
  return true;
}

export function evaluateDiscoveries(state) {
  if (!state.discoveries) state.discoveries = {};
  const clusters = decorClusters(state);
  const si = seasonOf(state);
  const t = timeOfDay(state);
  const isDuskNight = t > 0.7 || t < 0.16;

  let hasWaterfall = false;
  let hasBridge = false;
  let hasGate = false;
  let hasRowhouse = false;
  let hasBazaar = false;
  let hasSanctuary = false;
  let hasLighthouse = false;
  let hasSummit = false;
  let hasSkyline = false;
  let hasCathedral = false;

  for (const tile of state.tiles || []) {
    const x = tile.x;
    const y = tile.y;
    const h = tileElev(state, x, y);
    if (h >= 9) hasSummit = true;
    if (tile.decor === 'bridge') hasBridge = true;
    if (!hasWaterfall && brookDrops(state, x, y).any) hasWaterfall = true;
    if (!hasGate && isPathLike(tile)) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!tileAt(state, x + dx, y + dy)) {
          hasGate = true;
          break;
        }
      }
    }
    if (tile.building) {
      const ctx = townContext(state, x, y);
      if (ctx.rowhouse) hasRowhouse = true;
      if ((tile.building.floors || 1) >= 4) hasSkyline = true;
      if (tile.building.type === 'stall' && (ctx.adjacentSame > 0 || ctx.nearSquare)) hasBazaar = true;
      if (tile.building.type === 'chapel' && h >= 6) hasSanctuary = true;
      if (tile.building.type === 'tower' && h >= 6) hasLighthouse = true;
      if ((tile.building.type === 'church' || tile.building.type === 'chapel') && (tile.building.level || 1) >= 3) hasCathedral = true;
    }
  }

  const found = {
    waterfall: hasWaterfall,
    bridge: hasBridge,
    pond: clusters.some((c) => c.kind === 'pond'),
    square: clusters.some((c) => c.kind === 'square'),
    grove: clusters.some((c) => c.kind === 'grove'),
    gate: hasGate,
    rowhouse: hasRowhouse,
    bazaar: hasBazaar,
    sanctuary: hasSanctuary,
    lighthouse: hasLighthouse,
    jackolantern: si === 2 && isDuskNight && cropPatches(state).some((p) => p.key === 'pumpkin'),
    summit: hasSummit,
    skyline: hasSkyline,
    seaport: hasTownBuilding(state, 'harbor') && hasTownBuilding(state, 'port'),
    cathedral: hasCathedral,
    autofarm: hasTownBuilding(state, 'seedstore') && hasTownBuilding(state, 'feeder'),
  };

  const newly = [];
  for (const [id, ok] of Object.entries(found)) {
    if (ok && !state.discoveries[id]) {
      state.discoveries[id] = true;
      newly.push(id);
    }
  }
  return newly;
}

export function evaluateLetters(state) {
  if (!state.claimedLetters) state.claimedLetters = {};
  const N = gridOf(state);
  let hasHighOverlook = false;
  let hasTallStack = false;
  for (const t of state.tiles || []) {
    const h = tileElev(state, t.x, t.y);
    if (h >= 6 && (t.building || isPathLike(t))) {
      hasHighOverlook = true;
    }
    if (t.building && (t.building.floors || 1) >= 3) {
      hasTallStack = true;
    }
  }
  const speciesSet = new Set([
    ...Object.keys(state.fedAnimals || {}),
    ...Object.keys(state.greetedAnimals || {}),
  ]);

  const checks = {
    first_bridge: Boolean(state.discoveries?.bridge || state.tiles.some((t) => t.decor === 'bridge')),
    first_waterfall: Boolean(state.discoveries?.waterfall),
    build_village: totalBuildingCount(state) >= 7,
    high_overlook: hasHighOverlook,
    expand_island: landCellCount(state) >= 120 || N >= 12,
    combo_craft: builtCombos(state).length > 0 || mergedPairs(state).length > 0,
    critter_friend: speciesSet.size >= 4,
    sunset_card: (state.postcardsTaken || 0) >= 1,
    harbor_master: hasTownBuilding(state, 'harbor') || hasTownBuilding(state, 'port'),
    sky_builder: hasTallStack,
    auto_steward: hasTownBuilding(state, 'seedstore') || hasTownBuilding(state, 'feeder'),
  };

  const newly = [];
  for (const [id, ok] of Object.entries(checks)) {
    if (ok && !state.claimedLetters[id]) {
      state.claimedLetters[id] = true;
      const reward = state.sandbox ? 0 : (LETTERS[id]?.reward || 0);
      state.coins += reward;
      newly.push(id);
    }
  }
  return newly;
}

export function applyPreset(state, presetId) {
  const p = PRESETS[presetId];
  if (!p) return false;
  const N = GRID_SIZES.includes(p.gridSize) ? p.gridSize : GRID_DEFAULT;
  state.gridSize = N;
  state.cells = {};
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      state.cells[cellKey(x, y)] = newTile(x, y, N, false);
    }
  }
  for (const [x, y] of p.extend || []) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
    if (x < SEA_MIN || x > SEA_MAX || y < SEA_MIN || y > SEA_MAX) continue;
    if (isReservedLandmarkCell(state, x, y)) continue;
    const k = cellKey(x, y);
    if (!state.cells[k] && Object.keys(state.cells).length < MAX_ISLAND_CELLS) {
      const t = newTile(x, y, N, false);
      t.h = 1;
      state.cells[k] = t;
    }
  }
  for (const [x, y] of p.carve || []) {
    if (Object.keys(state.cells).length <= 1) break;
    delete state.cells[cellKey(x, y)];
  }
  syncTilesArray(state);
  if (p.flat) {
    for (const tile of state.tiles) tile.h = 1;
  }
  for (const [x, y, h] of p.heights || []) {
    const t = tileAt(state, x, y);
    if (t) t.h = Math.max(0, Math.min(MAX_HEIGHT, h));
  }
  for (const [x, y, dk] of p.decors || []) {
    const t = tileAt(state, x, y);
    if (t && DECORS[dk]) {
      t.decor = dk;
      t.tilled = false;
      if (dk === 'brook' || dk === 'bridge') t.water = 1;
    }
  }
  for (const [x, y, fk, lvl, rot] of p.farmBuildings || []) {
    const t = tileAt(state, x, y);
    if (t && BUILDINGS[fk] && !t.decor && !t.building) {
      t.building = {
        type: fk,
        level: Math.max(1, Math.min(BUILDING_MAX_LEVEL, lvl || 1)),
        rotation: normalizeRotation(rot || 0),
        builtAt: Date.now(),
      };
      t.tilled = false;
    }
  }
  for (const [x, y, tk, lvl, floors, rot] of p.townBuildings || []) {
    const t = tileAt(state, x, y);
    const def = TOWN_BUILDINGS[tk];
    if (t && def && !t.decor && !t.building) {
      const maxF = def.maxFloors || MAX_FLOORS;
      t.building = {
        type: tk,
        level: Math.max(1, Math.min(BUILDING_MAX_LEVEL, lvl || 1)),
        floors: def.stackable ? Math.max(1, Math.min(maxF, floors || 1)) : 1,
        palette: (((x * 3 + y * 5) % 6) + 6) % 6,
        rotation: normalizeRotation(rot || 0),
        builtAt: Date.now(),
      };
      t.tilled = false;
    }
  }
  for (const [x, y, key, growth] of p.crops || []) {
    const t = tileAt(state, x, y);
    if (t && CROPS[key] && !t.decor && !t.building) {
      t.crop = { key, growth, plantedAt: Date.now(), rnd: (x * 7919 + y * 104729) | 0 };
      t.water = 1;
      t.tilled = true;
    }
  }
  state.buildings = {};
  for (const [slotStr, b] of Object.entries(p.buildings || {})) {
    const slot = Number(slotStr);
    if (slot >= 0 && slot < SLOTS.length && BUILDINGS[b.type]) {
      state.buildings[slot] = { type: b.type, level: b.level || 1, rotation: normalizeRotation(b.rotation || 0), builtAt: Date.now() };
    }
  }
  state.upgrades = { ...(p.upgrades || {}) };
  state.day = p.day || 1;
  state.clock = (state.day - 1) * DAY_MS + DAY_MS * 0.35;
  state.timeMode = p.timeMode || 'auto';
  state.weatherOverride = p.weatherOverride ?? null;
  state.coins = Math.max(state.coins, 250);
  state.tool = 'seed';
  state.dynamicEvent = null;
  state.buildScript = null;
  if (hasTownBuilding(state, 'seedstore')) {
    state.seedStorage = {
      seeds: { carrot: 6, wheat: 6, berry: 4, pumpkin: 3, sun: 3 },
      preferred: 'carrot',
      autoPlant: true,
      autoHarvest: true,
    };
  }
  if (hasTownBuilding(state, 'feeder')) {
    state.feedStorage = { stock: 6, autoRefill: false };
  }
  evaluateDiscoveries(state);
  state.islandRev = (state.islandRev || 1) + 1;
  return true;
}

function blueprintPos(state, step) {
  const N = gridOf(state);
  const c = Math.floor(N / 2);
  const x = c + (Number(step.dx) || 0);
  const y = c + (Number(step.dy) || 0);
  if (x < 0 || y < 0 || x >= N || y >= N) return null;
  return { x, y };
}

function logBuildEvent(state, text, at = null) {
  const script = state.buildScript;
  if (!script) return;
  state.buildEventSeq = (state.buildEventSeq || 0) + 1;
  script.log.push({ id: state.buildEventSeq, text, ...(at || {}) });
  if (script.log.length > 8) script.log.shift();
}

function finishBlueprintStep(state, res, name, at, phase) {
  const kind = String(res?.kind || 'none');
  const prefix = phase ? `[${phase}] ` : '';
  if (kind.startsWith('poor-') || kind === 'poor') {
    return { wait: true };
  }
  if (['town-build', 'decor', 'stack', 'plant', 'water', 'wet', 'build', 'upgrade'].includes(kind)) {
    logBuildEvent(state, `${prefix}${name} built.`, at);
    return { done: true };
  }
  if (kind === 'same-decor') {
    logBuildEvent(state, `${prefix}${name} already laid — skipped.`, at);
    return { done: true };
  }
  logBuildEvent(state, `${prefix}${name} skipped: spot in use.`, at);
  return { done: true };
}

function clearSite(state, pos) {
  const t = tileAt(state, pos.x, pos.y);
  if (!t || (!t.crop && !t.decor)) return;
  const oldTool = state.tool;
  state.tool = 'clear';
  tapTile(state, pos.x, pos.y);
  state.tool = oldTool;
}

function shapeTo(state, pos, target, phase) {
  let guard = 0;
  while (tileElev(state, pos.x, pos.y) !== target && guard <= MAX_HEIGHT) {
    const h = tileElev(state, pos.x, pos.y);
    state.tool = target > h ? 'raise' : 'lower';
    const res = tapTile(state, pos.x, pos.y);
    if (res.kind.startsWith('poor-')) return { wait: true };
    if (res.kind !== 'sculpt') break;
    guard += 1;
  }
  logBuildEvent(state, `[${phase}] Terrace shaped to ${target}.`, pos);
  return { done: true };
}

function upgradeTo(state, pos, target, phase) {
  let guard = 0;
  while (guard < BUILDING_MAX_LEVEL) {
    const b = tileAt(state, pos.x, pos.y)?.building;
    if (!b || (b.level || 1) >= target) break;
    const res = upgradeTileBuilding(state, pos.x, pos.y);
    if (res.kind.startsWith('poor-')) return { wait: true };
    if (res.kind !== 'upgrade') break;
    guard += 1;
  }
  logBuildEvent(state, `[${phase}] Building upgraded.`, pos);
  return { done: true };
}

function stackTo(state, pos, target, phase) {
  let guard = 0;
  while (guard < MAX_FLOORS) {
    const b = tileAt(state, pos.x, pos.y)?.building;
    if (!b || (b.floors || 1) >= target) break;
    const res = stackTileBuilding(state, pos.x, pos.y);
    if (res.kind.startsWith('poor-')) return { wait: true };
    if (res.kind !== 'stack') break;
    guard += 1;
  }
  logBuildEvent(state, `[${phase}] Floors stacked.`, pos);
  return { done: true };
}

function slotTo(state, step) {
  const phase = step.phase || 'Ring';
  if (!Number.isInteger(step.slot) || step.slot < 0 || step.slot >= SLOTS.length || !BUILDINGS[step.key]) {
    return { done: true };
  }
  const existing = state.buildings[step.slot];
  if (!existing) {
    state.tool = `build:${step.key}`;
    const res = tapSlot(state, step.slot);
    if (res.kind.startsWith('poor-')) return { wait: true };
    if (res.kind !== 'build') {
      logBuildEvent(state, `[${phase}] Ring slot skipped: spot in use.`, { slot: step.slot });
      return { done: true };
    }
  } else if (existing.type !== step.key) {
    logBuildEvent(state, `[${phase}] Ring slot skipped: ${BUILDINGS[existing.type]?.name || 'occupied'}.`, { slot: step.slot });
    return { done: true };
  }
  const target = Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(step.level) || 1));
  let guard = 0;
  while (guard < BUILDING_MAX_LEVEL && (state.buildings[step.slot]?.level || 1) < target) {
    const res = upgradeBuilding(state, step.slot);
    if (res.kind.startsWith('poor-')) return { wait: true };
    if (res.kind !== 'upgrade') break;
    guard += 1;
  }
  logBuildEvent(state, `[${phase}] ${BUILDINGS[step.key].name} ready at Lv ${state.buildings[step.slot]?.level || 1}.`, { slot: step.slot });
  return { done: true };
}

function applyBlueprintStep(state, step) {
  const oldTool = state.tool;
  const oldSeed = state.seed;
  const phase = step.phase || 'Building';
  try {
    if (step.kind === 'slot') return slotTo(state, step);

    const pos = blueprintPos(state, step);
    if (!pos) {
      logBuildEvent(state, `[${phase}] Blueprint step fell outside the island — skipped.`);
      return { done: true };
    }
    if (step.kind === 'height' && Number.isInteger(step.h)) {
      return shapeTo(state, pos, Math.max(0, Math.min(MAX_HEIGHT, step.h)), phase);
    }
    if (step.kind === 'town' && TOWN_BUILDINGS[step.key]) {
      const def = TOWN_BUILDINGS[step.key];
      clearSite(state, pos);
      const existing = tileAt(state, pos.x, pos.y)?.building;
      if (!existing) {
        state.tool = `town:${step.key}`;
        const res = tapTile(state, pos.x, pos.y);
        if (res.kind.startsWith('poor-')) return { wait: true };
        if (res.kind !== 'town-build') return finishBlueprintStep(state, res, def.name, pos, phase);
      } else if (existing.type !== step.key) {
        logBuildEvent(state, `[${phase}] ${def.name} skipped: spot in use.`, pos);
        return { done: true };
      }
      if (Number(step.level) > 1) {
        const up = upgradeTo(state, pos, Math.min(BUILDING_MAX_LEVEL, step.level), phase);
        if (up.wait) return up;
      }
      if (Number(step.floors) > 1 && def.stackable) {
        const stacked = stackTo(state, pos, Math.min(def.maxFloors || MAX_FLOORS, step.floors), phase);
        if (stacked.wait) return stacked;
      }
      logBuildEvent(state, `[${phase}] ${def.name} ready.`, pos);
      return { done: true };
    }
    if (step.kind === 'decor' && DECORS[step.key]) {
      state.tool = `decor:${step.key}`;
      return finishBlueprintStep(state, tapTile(state, pos.x, pos.y), DECORS[step.key].name, pos, phase);
    }
    if (step.kind === 'upgrade') {
      return upgradeTo(state, pos, Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(step.level) || 2)), phase);
    }
    if (step.kind === 'stack') {
      return stackTo(state, pos, Math.max(1, Math.min(MAX_FLOORS, Number(step.floors) || 2)), phase);
    }
    if (step.kind === 'crop' && CROPS[step.key]) {
      state.tool = 'seed';
      state.seed = step.key;
      return finishBlueprintStep(state, tapTile(state, pos.x, pos.y), CROPS[step.key].name, pos, phase);
    }
    return { done: true };
  } finally {
    state.tool = oldTool;
    state.seed = oldSeed;
  }
}

export function startBuildScript(state, id) {
  const plan = BLUEPRINTS[id];
  if (!plan || !Array.isArray(plan.steps) || !plan.steps.length) return false;
  state.buildScript = {
    id,
    index: 0,
    timer: BLUEPRINT_STEP_MS,
    paused: false,
    done: false,
    log: [],
  };
  logBuildEvent(state, `${plan.name} script queued.`);
  return true;
}

export function stopBuildScript(state) {
  state.buildScript = null;
}

export function toggleBuildScript(state) {
  if (!state.buildScript || state.buildScript.done) return false;
  state.buildScript.paused = !state.buildScript.paused;
  return true;
}

export function blueprintPreview(state, id) {
  const plan = BLUEPRINTS[id];
  if (!plan || !Array.isArray(plan.steps)) return null;
  const phases = [];
  const counts = {};
  let cost = 0;
  for (const step of plan.steps) {
    if (step.phase && !phases.includes(step.phase)) phases.push(step.phase);
    counts[step.kind] = (counts[step.kind] || 0) + 1;
    const pos = step.kind === 'slot' ? null : blueprintPos(state, step);
    if (step.kind === 'height' && pos && Number.isInteger(step.h)) {
      cost += SCULPT_COST * Math.abs(tileElev(state, pos.x, pos.y) - Math.max(0, Math.min(MAX_HEIGHT, step.h)));
    } else if (step.kind === 'decor' && DECORS[step.key]) {
      cost += DECORS[step.key].cost;
    } else if (step.kind === 'crop' && CROPS[step.key]) {
      cost += CROPS[step.key].cost;
    } else if (step.kind === 'town' && TOWN_BUILDINGS[step.key]) {
      const def = TOWN_BUILDINGS[step.key];
      cost += def.cost;
      for (let lv = 1; lv < (Number(step.level) || 1); lv++) cost += townUpgradeCost(step.key, lv);
      cost += FLOOR_STACK_COST * Math.max(0, (Number(step.floors) || 1) - 1);
    } else if (step.kind === 'slot' && BUILDINGS[step.key]) {
      cost += BUILDINGS[step.key].cost;
      for (let lv = 1; lv < (Number(step.level) || 1); lv++) cost += upgradeCost(step.key, lv);
    } else if ((step.kind === 'upgrade' || step.kind === 'stack') && pos) {
      const b = tileAt(state, pos.x, pos.y)?.building;
      if (step.kind === 'upgrade' && b) cost += townUpgradeCost(b.type, b.level || 1);
      if (step.kind === 'stack') {
        const b = tileAt(state, pos.x, pos.y)?.building;
        const target = Math.max(1, Math.min(b ? (TOWN_BUILDINGS[b.type]?.maxFloors || MAX_FLOORS) : MAX_FLOORS, Number(step.floors) || 2));
        cost += FLOOR_STACK_COST * Math.max(1, target - (b?.floors || 1));
      }
    }
  }
  return {
    id,
    name: plan.name,
    desc: plan.desc,
    total: plan.steps.length,
    cost,
    phases,
    counts,
  };
}

export function buildScriptInfo(state) {
  const script = state.buildScript;
  if (!script) return null;
  const plan = BLUEPRINTS[script.id];
  if (!plan) return null;
  const total = plan.steps.length;
  const index = Math.min(total, script.index + (script.done ? 0 : 1));
  const current = plan.steps[Math.min(script.index, total - 1)];
  return {
    id: script.id,
    name: plan.name,
    phase: script.done ? 'Done' : (current?.phase || 'Building'),
    index,
    total,
    paused: Boolean(script.paused),
    done: Boolean(script.done),
    waiting: script.timer <= 0 && !script.done && !script.paused,
  };
}

export function advanceBuildScript(state, dtMs) {
  const script = state.buildScript;
  if (!script || script.paused || script.done || dtMs <= 0) return;
  const plan = BLUEPRINTS[script.id];
  if (!plan) {
    state.buildScript = null;
    return;
  }
  script.timer -= dtMs;
  if (script.timer > 0) return;

  const step = plan.steps[script.index];
  if (!step) {
    script.done = true;
    logBuildEvent(state, `${plan.name} script finished.`);
    return;
  }
  const out = applyBlueprintStep(state, step);
  if (out.wait) {
    script.timer = 900;
    return;
  }
  script.index += 1;
  script.timer = BLUEPRINT_STEP_MS;
  if (script.index >= plan.steps.length) {
    script.done = true;
    logBuildEvent(state, `${plan.name} script finished.`);
  }
  evaluateDiscoveries(state);
}

export function resetFarm(state) {
  const fresh = createState();
  Object.assign(state, fresh);
}

export function snapshotState(state) {
  ensureCells(state);
  return JSON.stringify({
    gridSize: gridOf(state),
    islandRev: state.islandRev || 1,
    coins: state.coins,
    day: state.day,
    clock: state.clock,
    tiles: state.tiles,
    buildings: state.buildings,
    upgrades: state.upgrades,
    discoveries: state.discoveries || {},
    claimedLetters: state.claimedLetters || {},
    timeMode: state.timeMode,
    weatherOverride: state.weatherOverride,
    sandbox: state.sandbox,
    harvested: state.harvested,
    seedStorage: state.seedStorage,
    feedStorage: state.feedStorage,
    buildScript: state.buildScript,
    buildEventSeq: state.buildEventSeq || 0,
    hazardsEnabled: state.hazardsEnabled,
  });
}

export function restoreSnapshot(state, snapJson) {
  const s = JSON.parse(snapJson);
  state.gridSize = gridOf(s);
  state.coins = s.coins;
  state.day = s.day;
  state.clock = s.clock;
  state.cells = null;
  state.tiles = s.tiles;
  ensureCells(state);
  state.islandRev = (state.islandRev || 1) + 1;
  state.buildings = s.buildings;
  state.upgrades = s.upgrades;
  state.discoveries = s.discoveries || {};
  state.claimedLetters = s.claimedLetters || {};
  state.timeMode = s.timeMode;
  state.weatherOverride = s.weatherOverride;
  state.sandbox = Boolean(s.sandbox);
  state.harvested = Number(s.harvested) || 0;
  if (s.seedStorage) state.seedStorage = s.seedStorage;
  if (s.feedStorage) state.feedStorage = s.feedStorage;
  state.buildScript = s.buildScript && BLUEPRINTS[s.buildScript.id] ? s.buildScript : null;
  state.buildEventSeq = Number.isFinite(s.buildEventSeq) ? s.buildEventSeq : 0;
  if (typeof s.hazardsEnabled === 'boolean') state.hazardsEnabled = s.hazardsEnabled;
}

function encodeTileTuple(t) {
  return [
    t.h,
    t.decor || '',
    t.crop ? t.crop.key : '',
    t.crop ? Math.round(t.crop.growth * 100) : 0,
    t.tilled ? 1 : 0,
    t.building ? t.building.type : '',
    t.building ? (t.building.level || 1) : 0,
    t.building ? (t.building.floors || 1) : 1,
    t.building ? (t.building.palette || 0) : 0,
    t.building ? (t.building.rotation || 0) : 0,
  ];
}

function decodeTileTuple(x, y, N, entry) {
  const t = newTile(x, y, N, false);
  if (!Array.isArray(entry)) return t;
  if (Number.isInteger(entry[0])) t.h = Math.max(0, Math.min(MAX_HEIGHT, entry[0]));
  if (entry[1] && DECORS[entry[1]]) {
    t.decor = entry[1];
    if (t.decor === 'brook' || t.decor === 'bridge') t.water = 1;
  }
  const bType = entry[5];
  const townDef = bType && TOWN_BUILDINGS[bType];
  const farmDef = bType && BUILDINGS[bType];
  if (!t.decor && (townDef || farmDef)) {
    const maxF = townDef ? (townDef.maxFloors || MAX_FLOORS) : 1;
    t.building = {
      type: bType,
      level: Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(entry[6]) || 1)),
      floors: townDef?.stackable ? Math.max(1, Math.min(maxF, Number(entry[7]) || 1)) : 1,
      palette: Number.isInteger(entry[8]) ? (((entry[8] % 6) + 6) % 6) : ((((x * 3 + y * 5) % 6) + 6) % 6),
      rotation: normalizeRotation(entry[9]),
      builtAt: Date.now(),
    };
  }
  if (!t.decor && !t.building && entry[2] && CROPS[entry[2]]) {
    t.crop = {
      key: entry[2],
      growth: clamp01((Number(entry[3]) || 0) / 100),
      plantedAt: Date.now(),
      rnd: (x * 7919 + y * 104729) | 0,
    };
    t.water = 1;
    t.tilled = true;
  } else if (entry[4]) {
    t.tilled = Boolean(entry[4]);
  }
  return t;
}

export function encodeShareState(state) {
  ensureCells(state);
  const N = gridOf(state);
  const payload = {
    v: 4,
    g: N,
    d: state.day,
    c: state.coins,
    tm: state.timeMode,
    w: state.weatherOverride,
    sb: state.sandbox ? 1 : 0,
    u: Object.keys(state.upgrades).filter((k) => state.upgrades[k]),
    b: Object.entries(state.buildings).map(([s, b]) => [Number(s), b.type, b.level || 1, b.rotation || 0]),
    cells: state.tiles.map((t) => [t.x, t.y, ...encodeTileTuple(t)]),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareState(state, code) {
  let clean = String(code || '').trim();
  if (!clean) return false;
  if (clean.includes('#farm=')) {
    clean = clean.split('#farm=').pop().split('&')[0].trim();
  }
  let b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data) return false;

  let N = GRID_DEFAULT;
  const cells = {};

  if (data.v === 4) {
    if (!Array.isArray(data.cells) || data.cells.length < 1 || data.cells.length > MAX_ISLAND_CELLS) return false;
    N = GRID_SIZES.includes(data.g) ? data.g : GRID_DEFAULT;
    for (const row of data.cells) {
      if (!Array.isArray(row) || row.length < 2) return false;
      const [x, y, ...rest] = row;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < SEA_MIN || x > SEA_MAX || y < SEA_MIN || y > SEA_MAX) {
        return false;
      }
      cells[cellKey(x, y)] = decodeTileTuple(x, y, N, rest);
    }
  } else {
    if ((data.v !== 1 && data.v !== 2 && data.v !== 3) || !Array.isArray(data.t)) return false;
    N = data.v >= 2 && GRID_SIZES.includes(data.g) ? data.g : GRID_DEFAULT;
    if (data.t.length !== N * N) return false;
    for (let i = 0; i < data.t.length; i++) {
      const x = i % N;
      const y = Math.floor(i / N);
      cells[cellKey(x, y)] = decodeTileTuple(x, y, N, data.t[i]);
    }
  }

  const buildings = {};
  for (const item of data.b || []) {
    if (!Array.isArray(item)) continue;
    const [slot, type, lvl, rotation] = item;
    if (Number.isInteger(slot) && slot >= 0 && slot < SLOTS.length && BUILDINGS[type]) {
      buildings[slot] = { type, level: Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(lvl) || 1)), rotation: normalizeRotation(rotation), builtAt: Date.now() };
    }
  }

  const upgrades = {};
  for (const k of data.u || []) {
    if (UPGRADES[k]) upgrades[k] = true;
  }

  state.gridSize = N;
  state.cells = cells;
  syncTilesArray(state);
  state.islandRev = (state.islandRev || 1) + 1;
  state.buildings = buildings;
  state.upgrades = upgrades;
  state.day = Math.max(1, Number(data.d) || 1);
  state.clock = (state.day - 1) * DAY_MS + DAY_MS * 0.35;
  state.coins = Math.max(0, Number(data.c) || START_COINS);
  state.timeMode = TIME_PRESETS[data.tm] !== undefined || data.tm === 'auto' ? data.tm : 'auto';
  state.weatherOverride = data.w === 0 || data.w === 1 || data.w === 2 ? data.w : null;
  state.sandbox = Boolean(data.sb);
  state.tool = 'seed';
  state.dynamicEvent = null;
  state.buildScript = null;
  evaluateDiscoveries(state);
  return true;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function normalizeRotation(value) {
  const quarterTurns = Math.round((Number(value) || 0) / 90);
  return ((quarterTurns * 90) % 360 + 360) % 360;
}

function normalizeTileObject(t, x, y, N, dataV) {
  if (!t || typeof t !== 'object') return newTile(x, y, N, false);
  const decor = t.decor && DECORS[t.decor] ? t.decor : null;
  const bType = t.building?.type;
  const townDef = bType && TOWN_BUILDINGS[bType];
  const farmDef = bType && BUILDINGS[bType];
  const def = townDef || farmDef;
  const building = !decor && def
    ? {
        type: bType,
        level: Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(t.building.level) || 1)),
        floors: townDef?.stackable ? Math.max(1, Math.min(townDef.maxFloors || MAX_FLOORS, Number(t.building.floors) || 1)) : 1,
        palette: Number.isInteger(t.building.palette) ? (((t.building.palette % 6) + 6) % 6) : ((((x * 3 + y * 5) % 6) + 6) % 6),
        rotation: normalizeRotation(t.building.rotation),
        damaged: Boolean(t.building.damaged),
        builtAt: Number(t.building.builtAt) || Date.now(),
      }
    : null;
  let crop = null;
  if (!decor && !building && t.crop && CROPS[t.crop.key] && typeof t.crop.growth === 'number') {
    crop = {
      key: t.crop.key,
      growth: clamp01(t.crop.growth),
      plantedAt: typeof t.crop.plantedAt === 'number' ? t.crop.plantedAt : Date.now(),
      rnd: typeof t.crop.rnd === 'number' ? t.crop.rnd : 1,
    };
  }
  const oldWater = t.crop && typeof t.crop.wateredUntil === 'number'
    ? (t.crop.wateredUntil - Date.now()) / WATER_MS : 0;
  const tilled = Boolean(crop || (typeof t.tilled === 'boolean' ? t.tilled : (!decor && !building && dataV < 7)));
  return {
    x,
    y,
    crop,
    decor,
    building,
    water: isBrookLike({ decor }) ? 1 : (typeof t.water === 'number' ? clamp01(t.water) : clamp01(oldWater)),
    fert: typeof t.fert === 'number' ? Math.max(MIN_FERT, clamp01(t.fert)) : 1,
    h: Number.isInteger(t.h) ? Math.max(0, Math.min(MAX_HEIGHT, t.h)) : tileHeight(x, y, N),
    tilled,
  };
}

function loadCells(data, N) {
  const cells = {};
  if (data.v >= 9 && data.cells && typeof data.cells === 'object' && !Array.isArray(data.cells)) {
    const entries = Object.entries(data.cells);
    if (entries.length < 1 || entries.length > MAX_ISLAND_CELLS) return null;
    for (const [k, raw] of entries) {
      const [kx, ky] = k.split(',').map(Number);
      const x = Number.isInteger(raw?.x) ? raw.x : kx;
      const y = Number.isInteger(raw?.y) ? raw.y : ky;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < SEA_MIN || x > SEA_MAX || y < SEA_MIN || y > SEA_MAX) {
        return null;
      }
      cells[cellKey(x, y)] = normalizeTileObject(raw, x, y, N, data.v);
    }
    return cells;
  }
  if (!Array.isArray(data.tiles)) return null;
  if (data.v >= 9 && data.tiles.length >= 1 && data.tiles.length <= MAX_ISLAND_CELLS && data.tiles.every((t) => Number.isInteger(t?.x) && Number.isInteger(t?.y))) {
    for (const raw of data.tiles) {
      if (raw.x < SEA_MIN || raw.x > SEA_MAX || raw.y < SEA_MIN || raw.y > SEA_MAX) return null;
      cells[cellKey(raw.x, raw.y)] = normalizeTileObject(raw, raw.x, raw.y, N, data.v);
    }
    return cells;
  }
  if (data.tiles.length !== N * N) return null;
  for (let i = 0; i < data.tiles.length; i++) {
    const x = i % N;
    const y = Math.floor(i / N);
    cells[cellKey(x, y)] = normalizeTileObject(data.tiles[i], x, y, N, data.v);
  }
  return cells;
}

export function saveState(state) {
  try {
    ensureCells(state);
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota — game keeps running in memory */
  }
}

export function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY) || OLD_SAVE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean) || null;
  } catch {
    return createState();
  }
  if (!raw) return createState();
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return createState();
    const N = GRID_SIZES.includes(Number(data.gridSize)) ? Number(data.gridSize) : GRID_DEFAULT;
    const cells = loadCells(data, N);
    if (!cells) return createState();
    const buildings = {};
    for (const [k, b] of Object.entries(data.buildings || {})) {
      const slot = Number(k);
      if (Number.isInteger(slot) && slot >= 0 && slot < SLOTS.length && b && BUILDINGS[b.type]) {
        const lvl = Math.max(1, Math.min(BUILDING_MAX_LEVEL, Number(b.level) || 1));
        buildings[slot] = {
          type: b.type,
          level: lvl,
          rotation: normalizeRotation(b.rotation),
          damaged: Boolean(b.damaged),
          builtAt: Number(b.builtAt) || Date.now(),
        };
      }
    }
    const fresh = createState();
    const validTool = ['seed', 'compost', 'raise', 'lower', 'level', 'grass', 'clear', 'feed', 'extend', 'carve'].includes(data.tool)
      || (String(data.tool).startsWith('decor:') && DECORS[String(data.tool).slice(6)])
      || (String(data.tool).startsWith('town:') && TOWN_BUILDINGS[String(data.tool).slice(5)])
      || (String(data.tool).startsWith('build:') && BUILDINGS[String(data.tool).slice(6)]);
    const seedStorage = {
      seeds: { ...fresh.seedStorage.seeds, ...(data.seedStorage?.seeds || {}) },
      preferred: CROPS[data.seedStorage?.preferred] ? data.seedStorage.preferred : 'carrot',
      autoPlant: data.seedStorage?.autoPlant !== undefined ? Boolean(data.seedStorage.autoPlant) : true,
      autoHarvest: data.seedStorage?.autoHarvest !== undefined ? Boolean(data.seedStorage.autoHarvest) : true,
    };
    const feedStorage = {
      stock: Number.isFinite(data.feedStorage?.stock) ? Math.max(0, data.feedStorage.stock) : 0,
      autoRefill: Boolean(data.feedStorage?.autoRefill),
    };
    const loaded = {
      ...fresh,
      ...data,
      v: 9,
      gridSize: N,
      islandRev: 1,
      cells,
      tiles: [],
      buildings,
      tool: validTool ? data.tool : 'seed',
      tab: ['farm', 'roads', 'decor', 'town', 'terrain'].includes(data.tab) ? data.tab : 'farm',
      upgrades: data.upgrades || {},
      coins: Number.isFinite(data.coins) ? data.coins : fresh.coins,
      clock: Number.isFinite(data.clock) ? data.clock : fresh.clock,
      day: Number.isFinite(data.day) ? data.day : fresh.day,
      harvested: Number.isFinite(data.harvested) ? data.harvested : 0,
      lastIncome: Number.isFinite(data.lastIncome) ? data.lastIncome : 0,
      sandbox: Boolean(data.sandbox),
      timeMode: TIME_PRESETS[data.timeMode] !== undefined || data.timeMode === 'auto' ? data.timeMode : 'auto',
      weatherOverride: data.weatherOverride === 0 || data.weatherOverride === 1 || data.weatherOverride === 2 ? data.weatherOverride : null,
      speed: data.speed === 0 || data.speed === 2 ? data.speed : 1,
      brush: Boolean(data.brush),
      fedUntil: Number.isFinite(data.fedUntil) ? data.fedUntil : 0,
      fedAnimals: data.fedAnimals && typeof data.fedAnimals === 'object' ? data.fedAnimals : {},
      greetedAnimals: data.greetedAnimals && typeof data.greetedAnimals === 'object' ? data.greetedAnimals : {},
      totalFed: Number.isFinite(data.totalFed) ? data.totalFed : 0,
      discoveries: data.discoveries && typeof data.discoveries === 'object' ? data.discoveries : {},
      claimedLetters: data.claimedLetters && typeof data.claimedLetters === 'object' ? data.claimedLetters : {},
      postcardsTaken: Number.isFinite(data.postcardsTaken) ? data.postcardsTaken : 0,
      seedStorage,
      feedStorage,
      dynamicEvent: data.dynamicEvent && data.clock < data.dynamicEvent.endsAt ? data.dynamicEvent : null,
      hazardsEnabled: data.hazardsEnabled !== undefined ? Boolean(data.hazardsEnabled) : true,
      lastEventClock: Number.isFinite(data.lastEventClock) ? data.lastEventClock : 0,
      autoFeedTimer: Number.isFinite(data.autoFeedTimer) ? data.autoFeedTimer : 0,
      buildScript: data.buildScript && BLUEPRINTS[data.buildScript.id] ? {
        id: data.buildScript.id,
        index: Number.isFinite(data.buildScript.index) ? Math.max(0, data.buildScript.index) : 0,
        timer: Number.isFinite(data.buildScript.timer) ? Math.max(0, data.buildScript.timer) : BLUEPRINT_STEP_MS,
        paused: Boolean(data.buildScript.paused),
        done: Boolean(data.buildScript.done),
        log: Array.isArray(data.buildScript.log) ? data.buildScript.log.slice(-8) : [],
      } : null,
      buildEventSeq: Number.isFinite(data.buildEventSeq) ? data.buildEventSeq : 0,
    };
    syncTilesArray(loaded);
    evaluateDiscoveries(loaded);
    return loaded;
  } catch {
    return createState();
  }
}
