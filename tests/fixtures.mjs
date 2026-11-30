export function v8SaveFixture() {
  const tiles = Array.from({ length: 100 }, () => ({}));
  tiles[11] = { building: { type: 'cottage', level: 2, floors: 3, palette: 1 } };
  tiles[22] = { decor: 'brook', water: 1 };
  tiles[33] = { crop: { key: 'pumpkin', growth: 0.42 } };
  return {
    v: 8,
    gridSize: 10,
    coins: 777,
    clock: 1290000,
    day: 5,
    tiles,
    buildings: { 0: { type: 'barn', level: 3 } },
    upgrades: { well: true, sprinkler: true },
    seedStorage: { seeds: { wheat: 9 } },
    feedStorage: { stock: 4 },
    harvested: 12,
    buildScript: {
      id: 'cottage_lane',
      index: 7,
      timer: 600,
      paused: false,
      done: false,
      log: [{ id: 1, text: 'queued' }],
    },
    buildEventSeq: 1,
  };
}

export function v3SaveFixture() {
  const tiles = Array.from({ length: 100 }, () => ({ h: 1, water: 0, fert: 1, tilled: false }));
  tiles[15] = { crop: { key: 'carrot', growth: 0.2, wateredUntil: Date.now() + 60000 }, h: 1, fert: 0.8 };
  tiles[26] = { decor: 'tree', h: 2 };
  return {
    v: 3,
    gridSize: 10,
    coins: 120,
    clock: 40000,
    day: 1,
    tiles,
    buildings: { 2: { type: 'coop', level: 1 } },
    upgrades: { well: true },
    seed: 'wheat',
    tool: 'seed',
  };
}

export function malformedSaveFixture() {
  return { v: 8, gridSize: 10, tiles: [{}, {}, {}] };
}
