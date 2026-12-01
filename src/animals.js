import * as THREE from '../vendor/three.module.min.js';
import {
  gridOf, hasBuilding, hasTownBuilding, maxTownBuildingLevel, tileAt, tileElev,
  totalBuildingCount, totalStoredSeeds,
} from './game.js';
import { SEA_MIN, SEA_MAX } from './content.js';
import { makeAnimalMesh, makeBirdMesh, makeVillagerMesh } from './meshes.js';

function lerpExp(a, b, rate, dtSec) {
  return a + (b - a) * (1 - Math.exp(-dtSec * rate));
}

function poseAnimal(a, moving, now, dtSec, speed) {
  const p = a.parts;
  if (!p) return;
  if (moving && dtSec > 0) a.gait = (a.gait || 0) + dtSec * speed * 9;
  const gait = a.gait || 0;
  const amp = moving ? 0.5 : 0.06;
  if (p.legs) {
    p.legs.forEach((leg, i) => {
      const phase = i === 0 || i === 3 ? gait : gait + Math.PI;
      leg.rotation.x = Math.sin(phase) * amp;
      leg.rotation.z = Math.sin(phase + Math.PI * 0.5) * amp * 0.18;
    });
  }
  if (p.tail) {
    const wag = now < a.hopUntil || a.feedTarget ? 16 : 6;
    p.tail.rotation.z = Math.sin((now / 1000) * wag) * 0.35;
    p.tail.rotation.x += (Math.sin(now / 640) * 0.08 - p.tail.rotation.x) * Math.min(1, dtSec * 5);
  }
  if (p.head) {
    p.head.rotation.x = (moving ? Math.sin(gait * 0.5) * 0.08 : Math.max(0, Math.sin(now / 900 + a.x)) * 0.16);
    p.head.rotation.y = Math.sin(now / 1700 + a.x * 2) * (moving ? 0.06 : 0.18);
  }
  if (p.ears) p.ears.forEach((ear, i) => { ear.rotation.z = Math.sin(now / 520 + i) * 0.12; });
  if (p.flippers) p.flippers.forEach((f, i) => { f.rotation.y = Math.sin(now / 500 + i * Math.PI) * 0.25; });
}

function poseVillager(v, mode, now, dtSec) {
  const p = v.parts;
  if (!p) return;
  if (mode === 'walk' && dtSec > 0) v.gait = (v.gait || 0) + dtSec * (v.speed || 1) * 8;
  const gait = v.gait || 0;
  const moving = mode === 'walk';
  const swing = moving ? Math.sin(gait) : Math.sin(now / 1100 + (v.x || 0)) * 0.12;
  if (p.armL) {
    p.armL.rotation.x = mode === 'fish' ? -1.05 : mode === 'chat' ? -1.35 + Math.sin(now / 160) * 0.35 : swing * 0.7;
    p.armL.rotation.z = mode === 'chat' ? -0.2 : 0.08;
  }
  if (p.armR) {
    p.armR.rotation.x = mode === 'fish' ? -0.8 : mode === 'carry' ? -0.55 : -swing * 0.7;
    p.armR.rotation.z = -0.08;
  }
  if (p.legL) {
    p.legL.rotation.x = mode === 'sit' ? -1.15 : swing * 0.62;
    p.legL.rotation.z = 0;
  }
  if (p.legR) {
    p.legR.rotation.x = mode === 'sit' ? -1.05 : -swing * 0.62;
    p.legR.rotation.z = 0;
  }
  if (p.head) {
    p.head.rotation.x = moving ? Math.sin(gait * 0.5) * 0.05 : Math.sin(now / 1300) * 0.04;
    p.head.rotation.y = mode === 'chat' ? Math.sin(now / 240) * 0.28 : Math.sin(now / 1900 + (v.z || 0)) * 0.12;
  }
  if (p.torso) p.torso.rotation.x = moving ? 0.06 : 0;
}

function emoteIconFor(kind) {
  if (!kind) return null;
  const key = String(kind);
  if (key === 'bakery') return '🍞';
  if (key === 'cafe') return '☕';
  if (key === 'fountain' || key === 'well_decor') return '◎';
  if (key === 'flowerbed' || key === 'greenhouse') return '✿';
  if (key === 'harbor' || key === 'port' || key === 'boathouse') return '⚓';
  if (key === 'church' || key === 'chapel' || key === 'belltower') return '🔔';
  if (key === 'playground' || key === 'gazebo' || key === 'campfire') return '♪';
  return null;
}

export function initLivingWorld({
  worldGroup,
  pondCenter,
  fencePerches,
  slotVisuals,
  gridToWorld,
  surfaceY,
  spawnFx,
  doors = () => [],
  openDoor = () => {},
  onAutoWater,
  onAutoPlant,
  onAutoHarvest,
  onAutoFeed,
  onFireExtinguished,
  onEncounterTip,
  gridSize = 10,
}) {
  const livingGroup = new THREE.Group();
  worldGroup.add(livingGroup);

  const bounds = {
    gridSize,
    pondCenter: pondCenter.clone(),
    fencePerches: [...fencePerches],
    slotVisuals,
  };

  const BLOCK_DECOR = new Set([
    'tree', 'pine', 'palm', 'hedge', 'boulder', 'campfire', 'well_decor',
    'statue', 'gazebo', 'fence_wood', 'haystack', 'signpost',
  ]);

  const FRIENDLY_PETS = new Set(['dog', 'cat', 'cow', 'sheep', 'pig', 'horse', 'alpaca', 'goat']);

  function isCottageHeadland(gx, gy) {
    return gx >= -2 && gx <= -1 && gy >= -2 && gy <= -1;
  }

  function waterAt(state, x, z) {
    const N = gridOf(state);
    const half = (N - 1) * 0.5;
    const gx = Math.round(x + half);
    const gy = Math.round(z + half);
    if (Math.abs(x - bounds.pondCenter.x) < 0.96 && Math.abs(z - bounds.pondCenter.z) < 0.96) return true;
    const tile = tileAt(state, gx, gy);
    if (tile) return tile.decor === 'brook';
    if (isCottageHeadland(gx, gy)) return false;
    return true;
  }

  function blockedAt(state, x, z) {
    if (waterAt(state, x, z)) return true;
    const N = gridOf(state);
    const half = (N - 1) * 0.5;
    const gx = Math.round(x + half);
    const gy = Math.round(z + half);
    const tile = tileAt(state, gx, gy);
    if (tile) {
      if (tile.building && tile.building.type !== 'playground') return true;
      if (BLOCK_DECOR.has(tile.decor)) return true;
    }
    for (const sv of bounds.slotVisuals) {
      if (state.buildings?.[sv.id] && Math.hypot(x - sv.pos.x, z - sv.pos.z) < 0.52) return true;
    }
    return false;
  }

  const NAV_CLIMB = 0.42;
  const NAV_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let navSig = '';
  let lastNavSigAt = -Infinity;
  const navStats = { pathFinds: 0, pathMs: 0, blockedSteps: 0, replans: 0 };

  function resetNavStats() {
    navStats.pathFinds = 0;
    navStats.pathMs = 0;
    navStats.blockedSteps = 0;
    navStats.replans = 0;
  }

  function navStatsNow() {
    return {
      ...navStats,
      avgPathMs: navStats.pathFinds ? navStats.pathMs / navStats.pathFinds : 0,
    };
  }

  function cellWorld(cx, cy, n) {
    const half = (n - 1) * 0.5;
    return { x: cx - half, z: cy - half };
  }

  function walkableCell(state, cx, cy) {
    if (cx < SEA_MIN || cy < SEA_MIN || cx > SEA_MAX || cy > SEA_MAX) return false;
    const p = cellWorld(cx, cy, gridOf(state));
    return !blockedAt(state, p.x, p.z);
  }

  function nearestWalkable(state, gx, gy) {
    const clamp = (v) => Math.max(SEA_MIN, Math.min(SEA_MAX, v));
    const sx = clamp(Math.round(gx));
    const sy = clamp(Math.round(gy));
    for (let r = 0; r <= 5; r++) {
      let best = null;
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = clamp(sx + dx);
          const y = clamp(sy + dy);
          if (!walkableCell(state, x, y)) continue;
          const d = dx * dx + dy * dy;
          if (!best || d < best.d) best = { x, y, d };
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return null;
  }

  function adjacentWalkable(state, gx, gy) {
    const n = gridOf(state);
    if (walkableCell(state, gx, gy)) return cellWorld(gx, gy, n);
    const around = [
      [0, -1], [1, 0], [0, 1], [-1, 0],
      [-1, -1], [1, -1], [1, 1], [-1, 1],
    ];
    for (const [dx, dy] of around) {
      if (walkableCell(state, gx + dx, gy + dy)) return cellWorld(gx + dx, gy + dy, n);
    }
    return null;
  }

  function snapActorToWalkableLand(actor, state, preferredPos, meadowSpots) {
    if (!actor || actor.dragging || !meadowSpots.length) return false;
    const n = gridOf(state);
    const half = (n - 1) * 0.5;
    const gx = Math.round(actor.x + half);
    const gy = Math.round(actor.z + half);
    const stranded = waterAt(state, actor.x, actor.z) || isCottageHeadland(gx, gy);
    if (actor.placedOnLand && !stranded) return false;
    let best = null;
    let bestD = Infinity;
    for (const spot of meadowSpots) {
      const d = (spot.x - preferredPos.x) ** 2 + (spot.z - preferredPos.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = spot;
      }
    }
    if (!best) return false;
    actor.x = best.x;
    actor.z = best.z;
    actor.tx = actor.x;
    actor.tz = actor.z;
    actor.y = surfaceY(state, actor.x, actor.z);
    actor.nav = null;
    actor.wait = 0.3;
    actor.placedOnLand = true;
    actor.group.position.set(actor.x, actor.y, actor.z);
    return true;
  }

  function canTraverse(state, from, to, n) {
    if (!walkableCell(state, to.x, to.y)) return false;
    const a = cellWorld(from.x, from.y, n);
    const b = cellWorld(to.x, to.y, n);
    if (Math.abs(surfaceY(state, a.x, a.z) - surfaceY(state, b.x, b.z)) > NAV_CLIMB) return false;
    if (!blockedAt(state, a.x, a.z) && blockedAt(state, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5)) return false;
    return true;
  }

  function findGridPath(state, start, goal, n) {
    const t0 = performance.now();
    navStats.pathFinds += 1;
    const keyOf = (x, y) => `${x},${y}`;
    const heuristic = (x, y) => Math.abs(x - goal.x) + Math.abs(y - goal.y);
    const startKey = keyOf(start.x, start.y);
    const goalKey = keyOf(goal.x, goal.y);
    const open = [{ x: start.x, y: start.y, g: 0, f: heuristic(start.x, start.y), key: startKey }];
    const best = new Map([[startKey, 0]]);
    const parent = new Map();
    const closed = new Set();

    let steps = 0;
    while (open.length && steps++ < 900) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (closed.has(cur.key)) continue;
      closed.add(cur.key);
      if (cur.key === goalKey) {
        const path = [];
        let key = cur.key;
        while (key) {
          const [x, y] = key.split(',').map(Number);
          path.push({ x, y });
          key = parent.get(key);
        }
        navStats.pathMs += performance.now() - t0;
        return path.reverse();
      }
      for (const [dx, dy] of NAV_DIRS) {
        const to = { x: cur.x + dx, y: cur.y + dy };
        if (!canTraverse(state, cur, to, n)) continue;
        const key = keyOf(to.x, to.y);
        if (closed.has(key)) continue;
        const g = cur.g + 1;
        if (g >= (best.get(key) ?? Infinity)) continue;
        best.set(key, g);
        parent.set(key, cur.key);
        open.push({ x: to.x, y: to.y, g, f: g + heuristic(to.x, to.y), key });
      }
    }
    navStats.pathMs += performance.now() - t0;
    return [];
  }

  function navSignature(state) {
    const parts = [String(gridOf(state)), String(state.islandRev || 1)];
    for (const t of state.tiles) parts.push(`${t.x},${t.y}:${t.h}:${t.decor || ''}:${t.building?.type || ''}`);
    for (const [slot, b] of Object.entries(state.buildings || {})) {
      if (b) parts.push(`s${slot}:${b.type}`);
    }
    return parts.join('|');
  }

  function ensureNav(actor, state, tx, tz, now) {
    let nav = actor.nav;
    if (!nav) nav = actor.nav = { path: [], index: 0, tx: 0, tz: 0, signature: '', retryAt: 0 };
    const targetMoved = !nav.tx && !nav.tz ? true : Math.hypot(tx - nav.tx, tz - nav.tz) > 0.3;
    if (!targetMoved && nav.signature === navSig && nav.path.length && now < nav.retryAt) return true;
    if (!targetMoved && nav.signature === navSig && !nav.path.length && now < nav.retryAt) return false;

    navStats.replans += 1;
    const n = gridOf(state);
    const half = (n - 1) * 0.5;
    const start = nearestWalkable(state, actor.x + half, actor.z + half);
    const goal = nearestWalkable(state, tx + half, tz + half);
    nav.tx = tx;
    nav.tz = tz;
    nav.signature = navSig;
    nav.retryAt = now + 3500;
    nav.path = [];
    nav.index = 0;
    if (!start || !goal) {
      nav.retryAt = now + 700;
      return false;
    }
    const path = findGridPath(state, start, goal, n);
    if (!path.length) {
      nav.retryAt = now + 900;
      return false;
    }
    nav.path = path;
    nav.index = path.length > 1 ? 1 : 0;
    return true;
  }

  function walkActor(actor, state, tx, tz, now, dtSec, speed) {
    if (!ensureNav(actor, state, tx, tz, now)) return 'blocked';
    const nav = actor.nav;
    if (nav.index >= nav.path.length) return 'arrived';
    const cell = nav.path[nav.index];
    const n = gridOf(state);
    const wp = cellWorld(cell.x, cell.y, n);
    const dx = wp.x - actor.x;
    const dz = wp.z - actor.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.07) {
      nav.index += 1;
      return nav.index >= nav.path.length ? 'arrived' : 'moving';
    }
    const step = Math.min(dist, speed * dtSec);
    if (step <= 0) return 'moving';
    const nx = actor.x + (dx / dist) * step;
    const nz = actor.z + (dz / dist) * step;
    const startBlocked = blockedAt(state, actor.x, actor.z);
    const midClear = startBlocked || !blockedAt(state, (actor.x + nx) * 0.5, (actor.z + nz) * 0.5);
    const obstructed = startBlocked ? false : (blockedAt(state, nx, nz) || !midClear);
    const climb = Math.abs(surfaceY(state, nx, nz) - surfaceY(state, actor.x, actor.z));
    if (obstructed || climb > NAV_CLIMB) {
      navStats.blockedSteps += 1;
      nav.retryAt = now;
      return 'blocked';
    }
    actor.x = nx;
    actor.z = nz;
    actor.group.rotation.y = Math.atan2(dx, dz);
    return 'moving';
  }

  function navArrived(actor) {
    return Boolean(actor.nav && actor.nav.path.length && actor.nav.index >= actor.nav.path.length);
  }

  const pickables = [];
  const villagerPickables = [];
  const animalRegistry = new Map();
  const villagerRegistry = new Map();
  let nextAnimalId = 1;
  let nextVillagerId = 1;

  function registerAnimal(entry) {
    const id = `a${nextAnimalId++}`;
    entry.id = id;
    entry.hitbox.userData = {
      kind: 'animal',
      id,
      species: entry.species,
      isWild: entry.isWild,
    };
    pickables.push(entry.hitbox);
    animalRegistry.set(id, entry);
    return entry;
  }

  function registerVillager(entry) {
    const id = `v${nextVillagerId++}`;
    entry.id = id;
    if (entry.hitbox) {
      entry.hitbox.userData = {
        kind: 'villager',
        id,
        name: entry.name,
        role: entry.role,
        outfit: entry.outfit,
      };
      villagerPickables.push(entry.hitbox);
    }
    villagerRegistry.set(id, entry);
    return entry;
  }

  function makePastureSpots(n) {
    return [
      [-1.4, n * 0.32], [-1.4, n * 0.62],
      [n + 0.4, n * 0.32], [n + 0.4, n * 0.65],
      [n * 0.35, n + 0.3], [n * 0.65, n + 0.3],
    ];
  }

  let pastureSpots = makePastureSpots(bounds.gridSize);
  let cottageHome = gridToWorld(-1.2, -1.1, 2.5, bounds.gridSize);

  /* --------------------------------------------------------------- duck */
  const duckMesh = makeAnimalMesh('duck');
  duckMesh.group.position.set(bounds.pondCenter.x, -0.055, bounds.pondCenter.z);
  livingGroup.add(duckMesh.group);
  const duck = registerAnimal({
    ...duckMesh,
    species: 'duck',
    isWild: false,
    hopUntil: 0,
  });

  /* -------------------------------------------------------------- frogs */
  function makeFrogPads(pc) {
    return [
      new THREE.Vector3(pc.x - 0.36, -0.03, pc.z + 0.34),
      new THREE.Vector3(pc.x + 0.35, -0.03, pc.z - 0.38),
    ];
  }
  const frogs = makeFrogPads(bounds.pondCenter).map((padPos, i) => {
    const m = makeAnimalMesh('frog');
    m.group.position.copy(padPos);
    m.group.rotation.y = i * 2.2;
    livingGroup.add(m.group);
    return registerAnimal({
      ...m,
      species: 'frog',
      isWild: true,
      basePos: padPos.clone(),
      hopUntil: 0,
    });
  });

  /* ------------------------------------------------------- roaming animals */
  function makeRoamer(species, isWild, startX, startZ, speed) {
    const m = makeAnimalMesh(species);
    m.group.position.set(startX, 0, startZ);
    livingGroup.add(m.group);
    return registerAnimal({
      ...m,
      species,
      isWild,
      x: startX,
      z: startZ,
      y: 0,
      tx: startX,
      tz: startZ,
      wait: 0.5 + Math.random() * 1.5,
      speed,
      hopUntil: 0,
      feedTarget: null,
      feedUntil: 0,
    });
  }

  const dog = makeRoamer('dog', false, cottageHome.x + 0.6, cottageHome.z + 0.4, 1.35);
  const cat = makeRoamer('cat', false, cottageHome.x - 0.4, cottageHome.z + 0.5, 0.85);

  const cows = [0, 1, 2].map((i) => {
    const [gx, gy] = pastureSpots[i % pastureSpots.length];
    const p = gridToWorld(gx, gy, 1, bounds.gridSize);
    const c = makeRoamer('cow', false, p.x, p.z, 0.55);
    c.group.visible = false;
    return c;
  });

  const sheep = [0, 1, 2].map((i) => {
    const [gx, gy] = pastureSpots[(i + 2) % pastureSpots.length];
    const p = gridToWorld(gx, gy, 1, bounds.gridSize);
    const s = makeRoamer('sheep', false, p.x, p.z, 0.65);
    s.group.visible = false;
    return s;
  });

  const pigs = [0, 1].map((i) => {
    const [gx, gy] = pastureSpots[(i + 1) % pastureSpots.length];
    const p = gridToWorld(gx, gy, 1, bounds.gridSize);
    const pg = makeRoamer('pig', false, p.x, p.z, 0.72);
    pg.group.visible = false;
    return pg;
  });

  const horses = [0, 1].map((i) => {
    const [gx, gy] = pastureSpots[(i + 3) % pastureSpots.length];
    const p = gridToWorld(gx, gy, 1, bounds.gridSize);
    const h = makeRoamer('horse', false, p.x, p.z, 1.05);
    h.group.visible = false;
    return h;
  });

  const goats = [0, 1].map((i) => {
    const p = gridToWorld(i, 1, 2, bounds.gridSize);
    const gt = makeRoamer('goat', false, p.x, p.z, 0.78);
    gt.group.visible = false;
    return gt;
  });

  const geese = [0, 1].map((i) => {
    const p = gridToWorld(bounds.gridSize - 0.4, i * 1.4, 0, bounds.gridSize);
    const gs = makeRoamer('goose', false, p.x, p.z, 0.68);
    gs.group.visible = false;
    return gs;
  });

  const alpacas = [0, 1].map((i) => {
    const [gx, gy] = pastureSpots[(i + 4) % pastureSpots.length];
    const p = gridToWorld(gx, gy, 1, bounds.gridSize);
    const al = makeRoamer('alpaca', false, p.x, p.z, 0.62);
    al.group.visible = false;
    return al;
  });

  const turtles = [0, 1].map((i) => {
    const p = gridToWorld(bounds.gridSize - 0.5, 0.4 + i * 0.8, 0, bounds.gridSize);
    const tu = makeRoamer('turtle', true, p.x, p.z, 0.25);
    tu.group.visible = false;
    return tu;
  });

  const rabbits = [0, 1].map((i) => {
    const n = bounds.gridSize;
    const p = gridToWorld(i === 0 ? 1.5 : n - 1.5, i === 0 ? n + 0.2 : 1.5, 1, n);
    return makeRoamer('rabbit', true, p.x, p.z, 1.1);
  });

  const deerStart = gridToWorld(-1.5, bounds.gridSize - 1.2, 1, bounds.gridSize);
  const deer = makeRoamer('deer', true, deerStart.x, deerStart.z, 0.78);
  deer.group.visible = false;

  const foxStart = gridToWorld(bounds.gridSize - 0.2, bounds.gridSize - 0.2, 1, bounds.gridSize);
  const fox = makeRoamer('fox', true, foxStart.x, foxStart.z, 1.18);
  fox.group.visible = false;

  /* ---------------------------------------------------------- seagulls */
  const seagulls = [0, 1, 2].map((i) => {
    const m = makeAnimalMesh('seagull');
    livingGroup.add(m.group);
    return registerAnimal({
      ...m,
      species: 'seagull',
      isWild: true,
      angle: i * 2.1,
      radiusOff: 1.4 + i * 1.3,
      alt: 2.6 + i * 0.45,
      speed: 0.42 + i * 0.08,
      hopUntil: 0,
    });
  });

  /* -------------------------------------------------------- fence birds */
  const birdColors = ['#d4535f', '#7da8c9', '#e6be53', '#a87d52'];
  const birds = birdColors.map((col, idx) => {
    const mesh = makeBirdMesh(col);
    const postIdx = (idx * 7) % Math.max(1, bounds.fencePerches.length);
    const p = bounds.fencePerches[postIdx] || new THREE.Vector3();
    mesh.group.position.copy(p);
    const hitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 6, 5),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.position.y = 0.08;
    mesh.group.add(hitbox);
    livingGroup.add(mesh.group);
    return registerAnimal({
      ...mesh,
      hitbox,
      species: 'bird',
      isWild: true,
      postIdx,
      flying: false,
      from: p.clone(),
      to: p.clone(),
      flightT0: 0,
      flightDur: 900,
      nextHop: 3000 + idx * 1700,
    });
  });

  function sendBirdFlying(bird, now) {
    if (!bounds.fencePerches.length) return;
    let nextIdx = Math.floor(Math.random() * bounds.fencePerches.length);
    if (nextIdx === bird.postIdx) nextIdx = (nextIdx + 3) % bounds.fencePerches.length;
    bird.from.copy(bird.group.position);
    bird.to.copy(bounds.fencePerches[nextIdx]);
    bird.postIdx = nextIdx;
    bird.flying = true;
    bird.flightT0 = now;
    bird.flightDur = 750 + Math.random() * 450;
  }

  function disturbBirds(worldPos) {
    const now = performance.now();
    for (const bird of birds) {
      if (bird.flying) continue;
      if (bird.group.position.distanceTo(worldPos) < 2.6) {
        sendBirdFlying(bird, now);
      }
    }
  }

  /* ---------------------------------------------------------- villagers */
  function makeVillager(spec) {
    const mesh = makeVillagerMesh(spec.color, spec);
    const v = registerVillager({
      ...mesh,
      ...spec,
      y: spec.y ?? 0.36,
      tx: spec.x,
      tz: spec.z,
      wait: spec.wait ?? 0.8,
      speed: spec.speed ?? 0.9,
      seated: false,
      fishing: false,
      carryingSeeds: false,
      hopUntil: 0,
      chatUntil: 0,
      chatCooldown: 0,
      chatPartner: null,
      autoTimer: spec.autoTimer ?? 5,
      pendingTask: null,
    });
    v.group.position.set(v.x, v.y, v.z);
    if (spec.hiddenInitially) v.group.visible = false;
    livingGroup.add(v.group);
    return v;
  }

  const villagers = [
    makeVillager({
      name: 'Fern', role: 'gardener', outfit: 'gardener', color: '#6f9658',
      hatColor: '#dfc074', accentColor: '#e9a8b8', lantern: true, rod: true,
      x: cottageHome.x, z: cottageHome.z, y: cottageHome.y, speed: 0.95,
    }),
    makeVillager({
      name: 'Oat', role: 'farmer', outfit: 'farmer', color: '#6f8ea3',
      hatColor: '#d9b568', accentColor: '#7d9c53', lantern: true,
      x: 0, z: -5.2, speed: 1.08, autoTimer: 4, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Pip', role: 'farmhand', outfit: 'farmer', color: '#b57b52',
      hatColor: '#cfa75c', accentColor: '#d4535f', lantern: true,
      x: -2, z: -5.2, speed: 1.12, autoTimer: 6, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Clara', role: 'townsfolk', outfit: 'noble', color: '#d88464',
      accentColor: '#9f4e5d', minBuildings: 2, lantern: true,
      x: -1, z: 0, speed: 0.84, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Baker Brioche', role: 'townsfolk', outfit: 'baker', color: '#fbf6ea',
      accentColor: '#d4535f', minBuildings: 4, unlockTypes: ['bakery', 'cafe'], lantern: true,
      x: 2, z: 1, speed: 0.88, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Sailor Sam', role: 'townsfolk', outfit: 'sailor', color: '#f6f3ea',
      accentColor: '#466b91', minBuildings: 6, unlockTypes: ['harbor', 'port', 'boathouse'], lantern: true,
      x: 3, z: -2, speed: 0.92, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Milo', role: 'child', outfit: 'child', color: '#e59d4a',
      accentColor: '#5b82a6', minBuildings: 5, unlockTypes: ['playground'], lantern: true,
      x: 1, z: 2, speed: 1.15, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Lina', role: 'child', outfit: 'child', color: '#e9a8b8',
      accentColor: '#7d9c53', minBuildings: 9, unlockTypes: ['playground'], lantern: true,
      x: 2, z: 2, speed: 1.12, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Mayor Alder', role: 'townsfolk', outfit: 'noble', color: '#5d6d7e',
      accentColor: '#d79b3f', minBuildings: 10, unlockTypes: ['townhall'], lantern: true,
      x: 0, z: 1, speed: 0.82, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Nora', role: 'townsfolk', outfit: 'casual', color: '#84a98c',
      hatColor: '#b98c65', accentColor: '#e2823c', minBuildings: 12, lantern: true,
      x: -2, z: 2, speed: 0.86, hiddenInitially: true,
    }),
    makeVillager({
      name: 'Theo', role: 'townsfolk', outfit: 'casual', color: '#8f8ba8',
      hatColor: '#a67b52', accentColor: '#e9c34a', minBuildings: 16, lantern: true,
      x: 2, z: -1, speed: 0.9, hiddenInitially: true,
    }),
  ];

  const firefighter = makeVillager({
    name: 'Chief Blaze', role: 'firefighter', outfit: 'firefighter', color: '#c94a3f',
    accentColor: '#f2c84b', x: 0, z: 0, speed: 1.75, hiddenInitially: true,
  });
  const bride = makeVillager({
    name: 'Rose', role: 'wedding', outfit: 'bride', color: '#fbf7f2',
    accentColor: '#e9a8b8', x: 0, z: 0, speed: 0.78, hiddenInitially: true,
  });
  const groom = makeVillager({
    name: 'Leo', role: 'wedding', outfit: 'groom', color: '#3a4252',
    accentColor: '#d4535f', x: 0.4, z: 0, speed: 0.78, hiddenInitially: true,
  });

  const courier = {
    ...makeVillagerMesh('#d49a58', { outfit: 'casual', sack: true }),
    t: 0,
    dir: 1,
  };
  courier.group.visible = false;
  livingGroup.add(courier.group);

  function syncBounds(next) {
    bounds.gridSize = next.gridSize;
    bounds.pondCenter.copy(next.pondCenter);
    bounds.fencePerches = [...next.fencePerches];
    bounds.slotVisuals = next.slotVisuals;
    pastureSpots = makePastureSpots(bounds.gridSize);
    animalRegistry.forEach((a) => { a.nav = null; a.placedOnLand = false; });
    villagerRegistry.forEach((v) => { v.nav = null; v.placedOnLand = false; });
    lastNavSigAt = -Infinity;
    cottageHome = gridToWorld(-1.2, -1.1, 2.5, bounds.gridSize);

    const newPads = makeFrogPads(bounds.pondCenter);
    frogs.forEach((f, i) => {
      f.basePos.copy(newPads[i]);
    });
    birds.forEach((bird, idx) => {
      const pIdx = (idx * 7) % Math.max(1, bounds.fencePerches.length);
      bird.postIdx = pIdx;
      bird.flying = false;
      if (bounds.fencePerches[pIdx]) bird.group.position.copy(bounds.fencePerches[pIdx]);
    });
  }

  /* ------------------------------------------------------- interactions */
  function tossFeed(worldPos, now) {
    spawnFx('puff', worldPos, { color: '#ecd07a' });
    const list = [dog, cat, ...cows, ...sheep, ...pigs, ...horses, ...goats, ...geese, ...alpacas, ...rabbits];
    for (const a of list) {
      if (!a.group.visible) continue;
      a.feedTarget = { x: worldPos.x + (Math.random() - 0.5) * 0.7, z: worldPos.z + (Math.random() - 0.5) * 0.7 };
      a.feedUntil = now + 5500;
      a.hopUntil = now + 1200;
    }
    duck.hopUntil = now + 1200;
    spawnFx('text', worldPos, { text: '♥' });
  }

  function interactAnimal(id, now) {
    const a = animalRegistry.get(id);
    if (!a) return null;
    if (a.species === 'bird') {
      sendBirdFlying(a, now);
    } else if (a.species === 'frog' || a.species === 'duck' || a.species === 'turtle' || a.species === 'seagull') {
      a.hopUntil = now + 750;
      spawnFx('ring', a.group.position);
    } else {
      a.hopUntil = now + 800;
      if (a.isWild && a.species === 'rabbit') {
        const half = (bounds.gridSize - 1) / 2 + 0.8;
        const ang = Math.random() * Math.PI * 2;
        a.tx = Math.max(-half, Math.min(half, a.x + Math.cos(ang) * 1.4));
        a.tz = Math.max(-half, Math.min(half, a.z + Math.sin(ang) * 1.4));
      }
    }
    spawnFx('text', a.group.position, { text: a.isWild ? '♪' : '♥' });
    return {
      species: a.species,
      isWild: a.isWild,
      worldPos: a.group.position.clone(),
    };
  }

  function interactVillager(id, now) {
    const v = villagerRegistry.get(id);
    if (!v) return null;
    v.hopUntil = now + 800;
    const greetings = ['☀', '♥', '♪', '✦'];
    spawnFx('text', v.group.position, { text: greetings[Math.floor(Math.random() * greetings.length)] });
    return {
      name: v.name,
      role: v.role,
      outfit: v.outfit,
      worldPos: v.group.position.clone(),
    };
  }

  function lookupActor(kind, id) {
    if (kind === 'villager') return villagerRegistry.get(id) || null;
    if (kind === 'animal') return animalRegistry.get(id) || null;
    return null;
  }

  function canDragActor(kind, id) {
    const actor = lookupActor(kind, id);
    if (!actor || !actor.group.visible) return false;
    if (kind === 'animal' && ['bird', 'seagull', 'duck'].includes(actor.species)) return false;
    return true;
  }

  function beginDragActor(kind, id) {
    if (!canDragActor(kind, id)) return null;
    const actor = lookupActor(kind, id);
    actor.dragging = true;
    const pos = actor.group.position;
    actor.dragOrigin = {
      x: actor.x ?? actor.basePos?.x ?? pos.x,
      y: actor.y ?? actor.basePos?.y ?? pos.y,
      z: actor.z ?? actor.basePos?.z ?? pos.z,
    };
    actor.nav = null;
    actor.pendingTask = null;
    actor.chatUntil = 0;
    actor.seated = false;
    actor.fishing = false;
    actor.feedTarget = null;
    actor.doorVisit = null;
    if (actor.rodMesh) actor.rodMesh.visible = false;
    return {
      kind,
      id,
      species: actor.species || null,
      name: actor.name || null,
      role: actor.role || null,
      outfit: actor.outfit || null,
    };
  }

  function moveDragActor(kind, id, worldPos) {
    const actor = lookupActor(kind, id);
    if (!actor || !actor.dragging || !worldPos) return false;
    const liftY = worldPos.y + 0.52;
    actor.group.position.set(worldPos.x, liftY, worldPos.z);
    if (actor.species !== 'frog') {
      actor.x = worldPos.x;
      actor.y = liftY;
      actor.z = worldPos.z;
    }
    return true;
  }

  function endDragActor(kind, id, worldPos, valid, state, now) {
    const actor = lookupActor(kind, id);
    if (!actor) return null;
    actor.dragging = false;
    if (valid && worldPos) {
      const gy = surfaceY(state, worldPos.x, worldPos.z);
      if (actor.species === 'frog' && actor.basePos) {
        actor.basePos.set(worldPos.x, gy + 0.04, worldPos.z);
        actor.group.position.copy(actor.basePos);
      } else {
        actor.x = worldPos.x;
        actor.z = worldPos.z;
        actor.y = gy;
        actor.tx = worldPos.x;
        actor.tz = worldPos.z;
        actor.nav = null;
        actor.wait = 2.4;
        actor.hopUntil = now + 700;
        actor.placedOnLand = true;
        actor.group.position.set(actor.x, actor.y, actor.z);
      }
      spawnFx('puff', actor.group.position, { color: '#ecd07a' });
      spawnFx('text', actor.group.position, { text: kind === 'animal' ? '♥' : '✦' });
      return {
        placed: true,
        kind,
        id,
        species: actor.species || null,
        name: actor.name || null,
        worldPos: actor.group.position.clone(),
      };
    }

    const orig = actor.dragOrigin;
    if (orig) {
      if (actor.species === 'frog' && actor.basePos) {
        actor.basePos.set(orig.x, orig.y, orig.z);
        actor.group.position.copy(actor.basePos);
      } else {
        actor.x = orig.x;
        actor.y = orig.y;
        actor.z = orig.z;
        actor.tx = orig.x;
        actor.tz = orig.z;
        actor.nav = null;
        actor.group.position.set(orig.x, orig.y, orig.z);
      }
    }
    actor.dragOrigin = null;
    return {
      placed: false,
      kind,
      id,
      species: actor.species || null,
      name: actor.name || null,
      worldPos: actor.group.position.clone(),
    };
  }

  function listVisibleActors() {
    const animals = [];
    for (const [id, a] of animalRegistry.entries()) {
      if (!a.group.visible) continue;
      animals.push({
        id,
        species: a.species,
        isWild: Boolean(a.isWild),
        x: a.group.position.x,
        z: a.group.position.z,
        draggable: canDragActor('animal', id),
      });
    }
    const visVillagers = [];
    for (const [id, v] of villagerRegistry.entries()) {
      if (!v.group.visible) continue;
      visVillagers.push({
        id,
        name: v.name,
        role: v.role,
        x: v.group.position.x,
        z: v.group.position.z,
        draggable: canDragActor('villager', id),
      });
    }
    return { animals, villagers: visVillagers };
  }

  function updateRoamer(a, state, now, dtSec, pickTarget) {
    if (!a.group.visible) return;
    if (a.dragging) {
      poseAnimal(a, true, now, Math.max(dtSec, 0.016), (a.speed || 0.7) * 1.4);
      return;
    }
    if (a.feedTarget && now < a.feedUntil) {
      a.tx = a.feedTarget.x;
      a.tz = a.feedTarget.z;
    } else {
      a.feedTarget = null;
    }

    const sp = a.feedTarget ? a.speed * 1.35 : a.speed;
    const navState = walkActor(a, state, a.tx, a.tz, now, dtSec, sp);
    let bob = 0;

    if (navState === 'moving') {
      bob = Math.abs(Math.sin(now / 150 + a.x)) * (a.species === 'rabbit' ? 0.09 : 0.03);
    } else if (navState === 'arrived' && dtSec > 0) {
      a.wait -= dtSec;
      if (a.wait <= 0) {
        a.wait = 1.8 + Math.random() * 2.6;
        const next = pickTarget();
        a.tx = next.x;
        a.tz = next.z;
      }
    } else if (navState === 'blocked' && dtSec > 0) {
      a.wait -= dtSec;
      if (a.wait <= 0) {
        a.nav = null;
        a.wait = 1.8 + Math.random() * 2.6;
        const next = pickTarget();
        a.tx = next.x;
        a.tz = next.z;
      }
    }

    if (now < a.hopUntil) {
      bob += Math.abs(Math.sin((a.hopUntil - now) / 110)) * 0.14;
    }

    const ty = surfaceY(state, a.x, a.z);
    a.y = dtSec > 0 ? lerpExp(a.y, ty, 12, dtSec) : ty;
    a.group.position.set(a.x, a.y + bob, a.z);

    poseAnimal(a, navState === 'moving', now, dtSec, sp);
  }

  /* -------------------------------------------------------------- update */
  function nearestDoor(doors, x, z) {
    let best = null;
    let bestD = 3.2;
    for (const d of doors) {
      const dist = Math.hypot(d.pos.x - x, d.pos.z - z);
      if (dist < bestD) { best = d; bestD = dist; }
    }
    return best;
  }

  function update(state, now, rawDtSec, { t, night, season, rainy, pairs, evObj, doors = [] }) {
    const effSpeed = state.speed === 0 ? 0 : state.speed === 2 ? 2 : 1;
    const dtSec = rawDtSec * effSpeed;
    const N = gridOf(state);
    const half = (N - 1) * 0.5;
    if (now - lastNavSigAt > 250) {
      navSig = navSignature(state);
      lastNavSigAt = now;
    }

    const bList = Object.entries(state.buildings || {});
    const everyBuilding = [
      ...Object.values(state.buildings || {}).filter(Boolean),
      ...(state.tiles || []).map((tile) => tile.building).filter(Boolean),
    ];
    const hasBarn = everyBuilding.some((b) => b.type === 'barn');
    const barnMaxLvl = everyBuilding.filter((b) => b.type === 'barn').reduce((m, b) => Math.max(m, b.level || 1), 0);
    const dairyCount = everyBuilding.filter((b) => b.type === 'dairy').length;
    const dairyLvls = everyBuilding.filter((b) => b.type === 'dairy').reduce((s, b) => s + (b.level || 1), 0);
    const hasSeedStore = hasTownBuilding(state, 'seedstore');
    const seedStoreLvl = maxTownBuildingLevel(state, 'seedstore');
    const hasFeeder = hasTownBuilding(state, 'feeder');
    const feederLvl = maxTownBuildingLevel(state, 'feeder');
    const hasHarbor = hasTownBuilding(state, 'harbor') || hasTownBuilding(state, 'port');
    const totalB = totalBuildingCount(state);

    const cowCount = Math.min(3, dairyCount > 0 ? Math.max(1, Math.floor((dairyLvls + 1) / 2)) : 0);
    const sheepCount = Math.min(3, (hasBarn ? 1 : 0) + dairyCount);
    const pigCount = Math.min(2, (hasBarn ? 1 : 0) + (hasFeeder ? 1 : 0));
    const horseCount = Math.min(2, (barnMaxLvl >= 2 || hasFeeder || totalB >= 6) ? (hasFeeder && barnMaxLvl >= 2 ? 2 : 1) : 0);
    const hasHighland = state.tiles.some((ti) => tileElev(state, ti.x, ti.y) >= 2);
    const goatCount = Math.min(2, hasHighland && (hasBarn || hasFeeder || totalB >= 4) ? (hasFeeder ? 2 : 1) : 0);
    const brookCount = state.tiles.filter((ti) => ti.decor === 'brook' || ti.decor === 'bridge').length;
    const gooseCount = Math.min(2, (brookCount >= 2 || hasHarbor || hasBuilding(state, 'boathouse')) ? 2 : 0);
    const alpacaCount = Math.min(2, feederLvl >= 2 ? 2 : (hasFeeder || dairyCount >= 2 ? 1 : 0));
    const turtleCount = Math.min(2, (brookCount >= 1 || hasBuilding(state, 'boathouse')) ? 2 : 0);

    cows.forEach((c, i) => { c.group.visible = i < cowCount; });
    sheep.forEach((s, i) => { s.group.visible = i < sheepCount; });
    pigs.forEach((pg, i) => { pg.group.visible = i < pigCount; });
    horses.forEach((h, i) => { h.group.visible = i < horseCount; });
    goats.forEach((gt, i) => { gt.group.visible = i < goatCount; });
    geese.forEach((gs, i) => { gs.group.visible = i < gooseCount; });
    alpacas.forEach((al, i) => { al.group.visible = i < alpacaCount; });
    turtles.forEach((tu, i) => { tu.group.visible = !rainy && i < turtleCount; });

    const treeDecorCount = state.tiles.filter((tile) => tile.decor === 'tree' || tile.decor === 'pine').length;
    const flowerCount = state.tiles.filter((tile) => tile.decor === 'flowerbed').length;
    const isDawnOrDusk = (t >= 0.14 && t <= 0.28) || (t >= 0.68 && t <= 0.86);
    deer.group.visible = !rainy && (isDawnOrDusk || treeDecorCount >= 2);
    fox.group.visible = !rainy && (season === 2 || t >= 0.68 || t <= 0.2);

    // Seagulls circling the island
    for (const gull of seagulls) {
      gull.group.visible = !rainy;
      if (!gull.group.visible) continue;
      gull.angle += dtSec * gull.speed;
      const rad = N * 0.5 + gull.radiusOff;
      const gx = Math.cos(gull.angle) * rad;
      const gz = Math.sin(gull.angle) * rad;
      const nx = Math.cos(gull.angle + 0.05) * rad;
      const nz = Math.sin(gull.angle + 0.05) * rad;
      const hop = now < gull.hopUntil ? Math.sin((gull.hopUntil - now) / 100) * 0.25 : 0;
      gull.group.position.set(gx, gull.alt + Math.sin(now / 700 + gull.angle) * 0.18 + hop, gz);
      gull.group.rotation.y = Math.atan2(nx - gx, nz - gz);
      const flap = Math.sin(now / 140 + gull.angle * 3) * 0.35;
      if (gull.parts.lw) gull.parts.lw.rotation.z = flap;
      if (gull.parts.rw) gull.parts.rw.rotation.z = -flap;
    }

    // Duck
    const dtDuck = now / 2200;
    const duckX = bounds.pondCenter.x + Math.sin(dtDuck) * 0.42;
    const duckZ = bounds.pondCenter.z + Math.sin(dtDuck * 2) * 0.24;
    const ddx = Math.cos(dtDuck) * 0.42;
    const ddz = Math.cos(dtDuck * 2) * 0.48;
    const duckHop = now < duck.hopUntil ? Math.abs(Math.sin((duck.hopUntil - now) / 110)) * 0.14 : 0;
    duck.group.position.set(duckX, -0.055 + Math.sin(now / 450) * 0.008 + duckHop, duckZ);
    duck.group.rotation.y = Math.atan2(-ddz, ddx);

    // Frogs
    frogs.forEach((f, i) => {
      if (f.dragging) return;
      const hop = now < f.hopUntil ? Math.sin(((f.hopUntil - now) / 700) * Math.PI) * 0.22 : 0;
      f.group.position.set(f.basePos.x, f.basePos.y + hop + Math.sin(now / 650 + i) * 0.006, f.basePos.z);
    });

    // Gather points of interest across the island
    const benches = [];
    const townLanes = [];
    const feederSpots = [];
    const playgroundSpots = [];
    const highSpots = [];
    const socialSpots = [];
    const buildingSpots = [];
    const scenicSpots = [];
    const brookSpots = [];
    const cropRipe = [];
    const cropDry = [];
    const cropPlanted = [];

    const meadowSpots = [];
    for (const tile of state.tiles) {
      const gx = tile.x;
      const gy = tile.y;
      const wp = gridToWorld(gx, gy, 0, N);
      const h = tileElev(state, gx, gy);
      const openLand = !tile.building && tile.decor !== 'brook' && walkableCell(state, gx, gy);
      if (h >= 2 && !tile.building && !tile.crop) highSpots.push(wp);
      if (openLand) meadowSpots.push(wp);
      if (tile.decor === 'bench' || tile.decor === 'picnic') {
        const spot = adjacentWalkable(state, gx, gy) || { x: wp.x, z: wp.z };
        benches.push({ x: spot.x, z: spot.z, lookAt: wp, kind: tile.decor });
      }
      if (tile.decor === 'campfire' || tile.decor === 'picnic' || tile.decor === 'gazebo'
        || tile.decor === 'well_decor' || tile.decor === 'statue'
        || tile.building?.type === 'fountain' || tile.building?.type === 'cafe') {
        const spot = adjacentWalkable(state, gx, gy);
        if (spot) {
          socialSpots.push({ x: spot.x, z: spot.z, lookAt: wp, kind: tile.decor || tile.building.type });
        }
      }
      if (tile.decor === 'brook' || tile.decor === 'bridge') brookSpots.push(wp);
      if (tile.crop) {
        const spot = { x: wp.x, z: wp.z, lookAt: wp, kind: tile.crop.growth >= 1 ? 'ripe' : tile.water < 0.35 ? 'dry' : 'planted' };
        if (spot.kind === 'ripe') cropRipe.push(spot);
        else if (spot.kind === 'dry') cropDry.push(spot);
        else cropPlanted.push(spot);
      }
      if (tile.building) {
        const spot = adjacentWalkable(state, gx, gy);
        if (spot) buildingSpots.push({ x: spot.x, z: spot.z, lookAt: wp, kind: tile.building.type });
      }
      if (tile.decor === 'flowerbed' || tile.decor === 'tree' || tile.decor === 'pine' || tile.decor === 'palm'
        || tile.decor === 'lantern' || tile.decor === 'brook' || tile.decor === 'bridge'
        || tile.decor === 'haystack' || tile.decor === 'signpost') {
        const spot = adjacentWalkable(state, gx, gy);
        if (spot) scenicSpots.push({ x: spot.x, z: spot.z, lookAt: wp, kind: tile.decor });
      }
      if (
        tile.decor === 'path' || tile.decor === 'road_cobble' || tile.decor === 'road_dirt'
        || tile.decor === 'road_boardwalk' || tile.decor === 'road_brick' || tile.decor === 'bridge'
      ) {
        if (walkableCell(state, gx, gy)) townLanes.push({ x: wp.x, z: wp.z, lookAt: wp, kind: tile.decor });
      } else if (tile.building && ['fountain', 'cafe', 'stall', 'inn', 'shop', 'townhall', 'church'].includes(tile.building.type)) {
        const spot = adjacentWalkable(state, gx, gy);
        if (spot) townLanes.push({ x: spot.x, z: spot.z, lookAt: wp, kind: tile.building.type });
      }
      if (tile.building?.type === 'feeder') feederSpots.push(wp);
      if (tile.building?.type === 'playground') {
        const spot = adjacentWalkable(state, gx, gy) || { x: wp.x, z: wp.z };
        playgroundSpots.push({ x: spot.x, z: spot.z, lookAt: wp, kind: 'playground' });
      }
    }
    const cropSpots = cropRipe.concat(cropDry, cropPlanted);

    const pickPastureOrFeeder = (spread = 0.7) => {
      if (feederSpots.length && Math.random() < 0.4) {
        const fp = feederSpots[Math.floor(Math.random() * feederSpots.length)];
        return { x: fp.x + (Math.random() - 0.5) * 0.7, z: fp.z + 0.45 + (Math.random() - 0.5) * 0.4 };
      }
      if (meadowSpots.length) {
        const wp = meadowSpots[Math.floor(Math.random() * meadowSpots.length)];
        return { x: wp.x + (Math.random() - 0.5) * spread, z: wp.z + (Math.random() - 0.5) * spread };
      }
      const [gx, gy] = pastureSpots[Math.floor(Math.random() * pastureSpots.length)];
      const wp = gridToWorld(gx, gy, 0, N);
      return { x: wp.x + (Math.random() - 0.5) * spread, z: wp.z + (Math.random() - 0.5) * spread };
    };

    snapActorToWalkableLand(dog, state, cottageHome, meadowSpots);
    snapActorToWalkableLand(cat, state, cottageHome, meadowSpots);

    updateRoamer(dog, state, now, dtSec, () => {
      const f = villagers.find((v) => v.role === 'farmer' && v.group.visible) || villagers[0];
      return { x: f.x + (Math.random() - 0.5) * 1.1, z: f.z + (Math.random() - 0.5) * 1.1 };
    });

    updateRoamer(cat, state, now, dtSec, () => {
      if (benches.length && Math.random() < 0.55) {
        const b = benches[Math.floor(Math.random() * benches.length)];
        return { x: b.x + (Math.random() - 0.5) * 0.35, z: b.z + 0.16 };
      }
      const f = villagers.find((v) => v.role === 'gardener' && v.group.visible) || villagers[0];
      return { x: f.x + (Math.random() - 0.5) * 1.4, z: f.z + (Math.random() - 0.5) * 1.2 };
    });

    for (const c of cows) updateRoamer(c, state, now, dtSec, () => pickPastureOrFeeder(0.8));
    for (const s of sheep) updateRoamer(s, state, now, dtSec, () => pickPastureOrFeeder(0.9));
    for (const pg of pigs) updateRoamer(pg, state, now, dtSec, () => pickPastureOrFeeder(0.7));
    for (const al of alpacas) updateRoamer(al, state, now, dtSec, () => pickPastureOrFeeder(0.75));
    for (const h of horses) {
      updateRoamer(h, state, now, dtSec, () => {
        if (townLanes.length && Math.random() < 0.45) {
          const pt = townLanes[Math.floor(Math.random() * townLanes.length)];
          return { x: pt.x + (Math.random() - 0.5) * 0.4, z: pt.z + (Math.random() - 0.5) * 0.4 };
        }
        return pickPastureOrFeeder(1.0);
      });
    }
    for (const gt of goats) {
      updateRoamer(gt, state, now, dtSec, () => {
        if (highSpots.length && Math.random() < 0.7) {
          const hp = highSpots[Math.floor(Math.random() * highSpots.length)];
          return { x: hp.x + (Math.random() - 0.5) * 0.5, z: hp.z + (Math.random() - 0.5) * 0.5 };
        }
        return pickPastureOrFeeder(0.7);
      });
    }
    for (const gs of geese) {
      updateRoamer(gs, state, now, dtSec, () => {
        if (brookSpots.length && Math.random() < 0.6) {
          const bp = brookSpots[Math.floor(Math.random() * brookSpots.length)];
          return { x: bp.x + (Math.random() - 0.5) * 0.4, z: bp.z + (Math.random() - 0.5) * 0.4 };
        }
        return { x: bounds.pondCenter.x - 0.9 + (Math.random() - 0.5) * 0.6, z: bounds.pondCenter.z + (Math.random() - 0.5) * 0.8 };
      });
    }
    for (const tu of turtles) {
      updateRoamer(tu, state, now, dtSec, () => {
        if (brookSpots.length && Math.random() < 0.5) {
          const bp = brookSpots[Math.floor(Math.random() * brookSpots.length)];
          return { x: bp.x + (Math.random() - 0.5) * 0.3, z: bp.z + (Math.random() - 0.5) * 0.3 };
        }
        return { x: bounds.pondCenter.x - 1.15 + Math.random() * 0.4, z: bounds.pondCenter.z + (Math.random() - 0.5) * 1.1 };
      });
    }

    for (const r of rabbits) {
      updateRoamer(r, state, now, dtSec, () => pickPastureOrFeeder(0.5));
      r.group.visible = !rainy && (flowerCount > 0 || state.tiles.some((ti) => ti.crop?.key === 'berry' || ti.crop?.key === 'carrot') || Math.sin(now / 15000) > -0.3);
    }

    updateRoamer(deer, state, now, dtSec, () => pickPastureOrFeeder(0.6));

    updateRoamer(fox, state, now, dtSec, () => pickPastureOrFeeder(0.6));

    /* ------------------------------------------- villagers & automation AI */
    const dockPos = gridToWorld(N - 0.5, -0.5, 0, N);
    const isSunset = t >= 0.7 && t <= 0.86;
    const isEvening = t >= 0.68 && t <= 0.92;

    const autoCycleSec = seedStoreLvl >= 3 ? 3 : seedStoreLvl === 2 ? 5 : 8;
    const storedSeeds = totalStoredSeeds(state);

    const petSpots = [];
    for (const [, animal] of animalRegistry.entries()) {
      if (!animal.group.visible || !FRIENDLY_PETS.has(animal.species)) continue;
      if (blockedAt(state, animal.x, animal.z)) continue;
      const spot = adjacentWalkable(state, Math.round(animal.x + half), Math.round(animal.z + half));
      if (!spot) continue;
      petSpots.push({ x: spot.x, z: spot.z, lookAt: animal.group.position, kind: animal.species, animal });
    }

    const closestSpot = (spots, target) => {
      let best = null;
      let bestD = Infinity;
      for (const spot of spots) {
        const d = (spot.x - target.x) ** 2 + (spot.z - target.z) ** 2;
        if (d < bestD) {
          bestD = d;
          best = spot;
        }
      }
      return best;
    };

    const pickVillagerActivity = (v) => {
      const pickFresh = (spots, spread) => {
        const far = spots.filter((spot) => Math.hypot(spot.x - v.x, spot.z - v.z) > 0.6);
        const pool = far.length ? far : spots;
        const p = pool[Math.floor(Math.random() * pool.length)];
        return { x: p.x + (Math.random() - 0.5) * spread, z: p.z + (Math.random() - 0.5) * spread, spot: p };
      };
      const groups = [];
      const offer = (spots, weight) => { if (spots.length) groups.push({ spots, weight }); };
      if (v.role === 'child') offer(playgroundSpots, 3);
      if (isEvening) offer(socialSpots, 3);
      offer(benches, 2);
      offer(townLanes, 2);
      const ripeCrops = cropSpots.filter((c) => c.kind === 'ripe');
      offer(ripeCrops.length ? ripeCrops : cropSpots, v.role === 'farmer' || v.role === 'farmhand' ? 3 : 1);
      offer(buildingSpots, 2);
      offer(scenicSpots, 2);
      offer(petSpots, 1);
      offer(meadowSpots, 3);

      v.seated = false;
      v.fishing = false;
      if (v.rodMesh) v.rodMesh.visible = false;
      v.lookAt = null;
      v.emoteKind = null;
      v.emoteAnimal = null;
      v.wait = 1.4 + Math.random() * 1.8;

      let choice = null;
      if (groups.length) {
        const total = groups.reduce((sum, g) => sum + g.weight, 0);
        let roll = Math.random() * total;
        for (const g of groups) {
          roll -= g.weight;
          if (roll <= 0) {
            choice = pickFresh(g.spots, g.spots === meadowSpots ? 0.9 : 0.4);
            break;
          }
        }
        if (!choice) choice = pickFresh(groups[groups.length - 1].spots, 0.4);
      }
      if (!choice) {
        const n = gridOf(state);
        const fallback = nearestWalkable(state, Math.random() * n, Math.random() * n);
        if (fallback) {
          const fp = cellWorld(fallback.x, fallback.y, n);
          choice = { x: fp.x, z: fp.z, spot: null };
        }
      }
      if (!choice) {
        v.tx = v.x;
        v.tz = v.z;
        return null;
      }
      v.tx = choice.x;
      v.tz = choice.z;
      if (choice.spot) {
        v.lookAt = choice.spot.lookAt || null;
        v.emoteKind = choice.spot.kind || null;
        v.emoteAnimal = choice.spot.animal || null;
      }
      return choice;
    };

    // Event-driven Firefighter
    const fireActive = evObj && evObj.type === 'fire';
    if (fireActive && hasTownBuilding(state, 'firehouse')) {
      if (!firefighter.group.visible) {
        const fhIdx = state.tiles.findIndex((ti) => ti.building?.type === 'firehouse');
        const fp = fhIdx >= 0 ? gridToWorld(fhIdx % N, Math.floor(fhIdx / N), 0, N) : gridToWorld(0, 0, 0, N);
        firefighter.x = fp.x;
        firefighter.z = fp.z;
        firefighter.y = surfaceY(state, fp.x, fp.z);
        firefighter.group.visible = true;
      }
      const fTarget = evObj.slot >= 0 && bounds.slotVisuals[evObj.slot]
        ? bounds.slotVisuals[evObj.slot].pos
        : gridToWorld(evObj.x, evObj.y, 0, N);
      firefighter.tx = fTarget.x;
      firefighter.tz = fTarget.z;
    } else {
      firefighter.group.visible = false;
    }

    // Event-driven Wedding couple
    const weddingActive = evObj && evObj.type === 'wedding';
    if (weddingActive) {
      const wPos = gridToWorld(evObj.x, evObj.y, 0, N);
      if (!bride.group.visible) {
        bride.x = wPos.x - 0.24;
        bride.z = wPos.z + 0.42;
        groom.x = wPos.x + 0.24;
        groom.z = wPos.z + 0.42;
      }
      bride.group.visible = true;
      groom.group.visible = true;
      bride.tx = wPos.x - 0.22;
      bride.tz = wPos.z + 0.42;
      groom.tx = wPos.x + 0.22;
      groom.tz = wPos.z + 0.42;
    } else {
      bride.group.visible = false;
      groom.group.visible = false;
    }

    const allActiveVillagers = [...villagers, firefighter, bride, groom];

    const anchorFor = (v) => {
      if (v.role === 'gardener') return cottageHome;
      const wanted = v.role === 'farmer' || v.role === 'farmhand'
        ? ['barn', 'seedstore']
        : v.role === 'child'
          ? ['playground']
          : [...(Array.isArray(v.unlockTypes) ? v.unlockTypes : []), 'townhall'];
      for (const type of wanted) {
        const ti = state.tiles.find((tile) => tile.building?.type === type);
        if (ti) return gridToWorld(ti.x, ti.y, 0, N);
      }
      return gridToWorld(half, half, 0, N);
    };

    for (const v of allActiveVillagers) {
      let isActive;
      if (v.role === 'gardener') {
        isActive = true;
      } else if (v.role === 'townsfolk' || v.role === 'child') {
        const unlockedByType = Array.isArray(v.unlockTypes) && v.unlockTypes.some((ut) => hasTownBuilding(state, ut) || hasBuilding(state, ut));
        isActive = totalB >= (v.minBuildings || 99) || unlockedByType;
      } else if (v.role === 'farmer') {
        isActive = hasBarn || hasSeedStore;
      } else if (v.role === 'farmhand') {
        isActive = hasSeedStore || barnMaxLvl >= 2;
      } else if (v.role === 'firefighter') {
        isActive = Boolean(fireActive && hasTownBuilding(state, 'firehouse'));
      } else if (v.role === 'wedding') {
        isActive = Boolean(weddingActive);
      } else {
        isActive = false;
      }
      if (!isActive) {
        v.group.visible = false;
        v.doorVisit = null;
        continue;
      }

      if (v.doorVisit?.phase === 'inside') {
        if (now < v.doorVisit.until) {
          v.group.visible = false;
          continue;
        }
        const d = v.doorVisit.door;
        const inside = nearestWalkable(state, v.x + half, v.z + half)
          || nearestWalkable(state, d.pos.x + half, d.pos.z + half);
        if (inside) {
          const ip = cellWorld(inside.x, inside.y, N);
          v.x = ip.x;
          v.z = ip.z;
        }
        v.y = surfaceY(state, v.x, v.z);
        v.group.position.set(v.x, v.y, v.z);
        v.nav = null;
        v.wait = 0.2;
        const exit = nearestWalkable(state, v.x + half, v.z + half)
          || nearestWalkable(state, d.pos.x + half, d.pos.z + half);
        if (exit) {
          const ep = cellWorld(exit.x, exit.y, N);
          v.tx = ep.x;
          v.tz = ep.z;
        } else {
          v.tx = v.x;
          v.tz = v.z;
        }
        v.doorCooldown = now + 24000;
        v.doorVisit = null;
        openDoor(d, now);
      }
      v.group.visible = true;

      if (v.dragging) {
        poseVillager(v, 'chat', now, Math.max(dtSec, 0.016));
        continue;
      }

      if (v.role !== 'firefighter' && v.role !== 'wedding') {
        const stranded = !v.placedOnLand || waterAt(state, v.x, v.z)
          || isCottageHeadland(Math.round(v.x + half), Math.round(v.z + half));
        if (stranded) snapActorToWalkableLand(v, state, anchorFor(v), meadowSpots);
      }

      if (v.lanternMesh) v.lanternMesh.visible = night > 0.45;
      if (v.scarfMesh) v.scarfMesh.visible = season === 3;
      if (v.umbrellaMesh) v.umbrellaMesh.visible = rainy;
      if (v.seedSackMesh) v.seedSackMesh.visible = Boolean(v.carryingSeeds);

      // Farmer & Farmhand automation loop
      if ((v.role === 'farmer' || v.role === 'farmhand') && dtSec > 0 && !v.pendingTask) {
        v.autoTimer -= dtSec;
        if (v.autoTimer <= 0) {
          v.autoTimer = hasSeedStore ? autoCycleSec : 12;
          let pickedTask = null;

          if (hasSeedStore && state.seedStorage?.autoHarvest !== false && onAutoHarvest) {
            const ripeTile = state.tiles.find((ti) => ti.crop && ti.crop.growth >= 1);
            if (ripeTile) {
              pickedTask = { kind: 'harvest', gx: ripeTile.x, gy: ripeTile.y };
            }
          }
          if (!pickedTask && hasSeedStore && state.seedStorage?.autoPlant !== false && (storedSeeds > 0 || state.sandbox) && onAutoPlant) {
            const tilledTile = state.tiles.find((ti) => !ti.decor && !ti.building && !ti.crop && ti.tilled);
            if (tilledTile) {
              pickedTask = { kind: 'plant', gx: tilledTile.x, gy: tilledTile.y };
              v.carryingSeeds = true;
            }
          }
          if (!pickedTask && hasBarn && onAutoWater) {
            const dryTile = state.tiles.find((ti) => ti.crop && ti.crop.growth < 1 && ti.water < 0.45);
            if (dryTile) {
              pickedTask = { kind: 'water', gx: dryTile.x, gy: dryTile.y };
            }
          }
          if (pickedTask) {
            v.pendingTask = pickedTask;
            const wp = gridToWorld(pickedTask.gx, pickedTask.gy, 0, N);
            v.tx = wp.x;
            v.tz = wp.z;
          }
        }
      }

      // Event gathering steering
      const isGathering = ['party', 'wedding', 'harvest_rush', 'market_order'].includes(evObj?.type) && v.role !== 'firefighter' && v.role !== 'wedding';
      if (isGathering && !v.pendingTask && navArrived(v) && v.wait <= 0.2) {
        const gAnchor = gridToWorld(evObj.x, evObj.y, 0, N);
        const ang = (villagers.indexOf(v) / Math.max(1, villagers.length)) * Math.PI * 2;
        v.tx = gAnchor.x + Math.cos(ang) * 1.15;
        v.tz = gAnchor.z + Math.sin(ang) * 1.15;
        v.hopUntil = now + 700;
      }

      // Chat encounter pause
      if (v.chatUntil > now && !v.pendingTask && v.role !== 'firefighter') {
        const p = v.chatPartner;
        if (p) v.group.rotation.y = Math.atan2(p.x - v.x, p.z - v.z);
        const bob = effSpeed > 0 ? Math.abs(Math.sin(now / 180)) * 0.03 : 0;
        v.group.position.set(v.x, v.y + bob, v.z);
        poseVillager(v, 'chat', now, dtSec);
        continue;
      }

      const navState = walkActor(v, state, v.tx, v.tz, now, dtSec, v.speed);
      if (navState === 'moving') {
        v.blockedCount = 0;
        if (v.lastProgressX === undefined) {
          v.lastProgressX = v.x;
          v.lastProgressZ = v.z;
          v.stuckTime = 0;
        }
        v.stuckTime = (v.stuckTime || 0) + dtSec;
        if (v.stuckTime >= 4.0) {
          if (Math.hypot(v.x - v.lastProgressX, v.z - v.lastProgressZ) < 0.05) {
            v.nav = null;
            pickVillagerActivity(v);
          }
          v.lastProgressX = v.x;
          v.lastProgressZ = v.z;
          v.stuckTime = 0;
        }
        v.seated = false;
        v.fishing = false;
        if (v.rodMesh) v.rodMesh.visible = false;
        const targetY = surfaceY(state, v.x, v.z);
        v.y = dtSec > 0 ? lerpExp(v.y, targetY, 12, dtSec) : targetY;
        const bob = effSpeed > 0 ? Math.abs(Math.sin(now / 140)) * 0.03 : 0;
        const hop = now < v.hopUntil ? Math.abs(Math.sin((v.hopUntil - now) / 110)) * 0.14 : 0;
        v.group.position.set(v.x, v.y + bob + hop, v.z);
        poseVillager(v, 'walk', now, dtSec);
      } else if (navState === 'arrived') {
        // Arrived at target!
        v.stuckTime = 0;
        v.lastProgressX = v.x;
        v.lastProgressZ = v.z;
        if (v.role === 'firefighter' && fireActive && onFireExtinguished) {
          spawnFx('ring', v.group.position);
          onFireExtinguished();
        }
        if (v.pendingTask) {
          const task = v.pendingTask;
          v.pendingTask = null;
          v.carryingSeeds = false;
          if (task.kind === 'harvest' && onAutoHarvest) onAutoHarvest(task.gx, task.gy);
          else if (task.kind === 'plant' && onAutoPlant) onAutoPlant(task.gx, task.gy);
          else if (task.kind === 'water' && onAutoWater) onAutoWater(task.gx, task.gy);
        }

        const targetY = surfaceY(state, v.x, v.z) + (v.seated ? 0.08 : 0);
        v.y = dtSec > 0 ? lerpExp(v.y, targetY, 12, dtSec) : targetY;
        const hop = now < v.hopUntil ? Math.abs(Math.sin((v.hopUntil - now) / 110)) * 0.14 : 0;
        v.group.position.set(v.x, v.y + hop, v.z);
        poseVillager(v, v.seated ? 'sit' : v.fishing ? 'fish' : v.carryingSeeds ? 'carry' : 'idle', now, dtSec);
        if (v.seated) v.group.rotation.y = 0;
        else if (v.lookAt) v.group.rotation.y = Math.atan2(v.lookAt.x - v.x, v.lookAt.z - v.z);
        if ((v.emoteKind || v.emoteAnimal) && effSpeed > 0 && now > (v.emoteCooldown || 0) && Math.random() < dtSec * 1.2) {
          const icon = v.emoteAnimal ? '♥' : emoteIconFor(v.emoteKind);
          if (icon) {
            if (v.emoteAnimal) v.emoteAnimal.hopUntil = now + 800;
            spawnFx('text', v.group.position, { text: icon });
            v.emoteCooldown = now + 14000;
          }
        }
        if (v.doorVisit?.phase === 'enter') {
          v.doorVisit.phase = 'inside';
          v.doorVisit.until = now + 4200 + Math.random() * 5200;
          v.group.visible = false;
          openDoor(v.doorVisit.door, now);
          continue;
        }
        if (!v.pendingTask && v.role !== 'firefighter' && v.role !== 'wedding'
          && now > (v.doorCooldown || 0) && Math.random() < 0.16) {
          const d = nearestDoor(doors, v.x, v.z);
          if (d) {
            const dirX = v.x - d.pos.x;
            const dirZ = v.z - d.pos.z;
            const len = Math.hypot(dirX, dirZ) || 1;
            v.doorVisit = { door: d, phase: 'enter', until: 0 };
            v.tx = d.pos.x + (dirX / len) * 0.42;
            v.tz = d.pos.z + (dirZ / len) * 0.42;
            v.wait = 0.2;
            openDoor(d, now);
            continue;
          }
        }
        if (v.rodMesh) v.rodMesh.visible = Boolean(v.fishing && isSunset && !rainy);
        if (dtSec > 0 && v.role !== 'firefighter' && v.role !== 'wedding') {
          v.wait -= dtSec;
          if (v.wait <= 0) {
            v.wait = 1.4 + Math.random() * 1.8;
            v.seated = false;
            v.fishing = false;

            if (v.role === 'gardener' && isSunset && !rainy && Math.random() < 0.45) {
              const dockSpot = closestSpot(meadowSpots, dockPos);
              if (dockSpot) {
                v.tx = dockSpot.x;
                v.tz = dockSpot.z;
                v.lookAt = dockPos;
                v.emoteKind = null;
                v.emoteAnimal = null;
                v.fishing = true;
                continue;
              }
            }
            if (benches.length && Math.random() < 0.26) {
              const b = benches[Math.floor(Math.random() * benches.length)];
              v.tx = b.x;
              v.tz = b.z + 0.04;
              v.seated = true;
              v.lookAt = b.lookAt || null;
              v.emoteKind = b.kind || null;
              v.emoteAnimal = null;
              continue;
            }
            pickVillagerActivity(v);
          }
        }
      } else if (navState === 'blocked') {
        v.blockedCount = (v.blockedCount || 0) + 1;
        if (v.doorVisit?.phase === 'enter') v.doorVisit = null;
        if (v.pendingTask && v.blockedCount >= 2) {
          v.pendingTask = null;
          v.carryingSeeds = false;
        }
        if (now - (v.lastRepickAt || 0) > 250) {
          v.lastRepickAt = now;
          v.nav = null;
          pickVillagerActivity(v);
        }
        v.wait = 0.25;
        const blockedY = surfaceY(state, v.x, v.z);
        v.y = dtSec > 0 ? lerpExp(v.y, blockedY, 12, dtSec) : blockedY;
        v.group.position.set(v.x, v.y, v.z);
        poseVillager(v, 'idle', now, dtSec);
      }
    }

    // Random social encounters between nearby visible villagers
    if (effSpeed > 0 && !rainy) {
      const icons = ['💬', '☀', '♥', '♪', '🍞', '⛵'];
      for (let i = 0; i < villagers.length; i++) {
        const a = villagers[i];
        if (!a.group.visible || a.pendingTask || a.chatCooldown > now || a.chatUntil > now) continue;
        for (let j = i + 1; j < villagers.length; j++) {
          const b = villagers[j];
          if (!b.group.visible || b.pendingTask || b.chatCooldown > now || b.chatUntil > now) continue;
          if (Math.hypot(a.x - b.x, a.z - b.z) < 0.95) {
            a.chatUntil = now + 3200;
            b.chatUntil = now + 3200;
            a.chatCooldown = now + 22000;
            b.chatCooldown = now + 22000;
            a.chatPartner = b;
            b.chatPartner = a;
            const icon = icons[Math.floor(Math.random() * icons.length)];
            const mid = new THREE.Vector3((a.x + b.x) * 0.5, Math.max(a.y, b.y) + 0.15, (a.z + b.z) * 0.5);
            spawnFx('text', mid, { text: icon });
            if (Math.random() < 0.25 && onEncounterTip) {
              onEncounterTip(mid, 3);
            }
            break;
          }
        }
      }
    }

    // Combo courier
    const routePair = pairs.find((p) => ['grain', 'flour', 'pasture', 'butter'].includes(p.id));
    let pa = null;
    let pb = null;
    if (routePair?.kind === 'tile') {
      pa = gridToWorld(routePair.a.x, routePair.a.y, tileElev(state, routePair.a.x, routePair.a.y), N);
      pb = gridToWorld(routePair.b.x, routePair.b.y, tileElev(state, routePair.b.x, routePair.b.y), N);
    } else if (routePair && bounds.slotVisuals[routePair.a] && bounds.slotVisuals[routePair.b]) {
      pa = bounds.slotVisuals[routePair.a].pos;
      pb = bounds.slotVisuals[routePair.b].pos;
    }
    if (pa && pb) {
      courier.group.visible = true;
      courier.t += dtSec * 0.24 * courier.dir;
      if (courier.t >= 1) { courier.t = 1; courier.dir = -1; }
      else if (courier.t <= 0) { courier.t = 0; courier.dir = 1; }
      const cx = pa.x + (pb.x - pa.x) * courier.t;
      const cz = pa.z + (pb.z - pa.z) * courier.t;
      const cy = pa.y + (pb.y - pa.y) * courier.t + (effSpeed > 0 ? Math.abs(Math.sin(now / 150)) * 0.025 : 0);
      courier.group.position.set(cx, cy, cz);
      const dx = (pb.x - pa.x) * courier.dir;
      const dz = (pb.z - pa.z) * courier.dir;
      courier.group.rotation.y = Math.atan2(dx, dz);
      poseVillager(courier, 'walk', now, dtSec);
    } else {
      courier.group.visible = false;
    }

    // Fence birds
    for (const bird of birds) {
      if (bird.flying) {
        const k = (now - bird.flightT0) / bird.flightDur;
        if (k >= 1) {
          bird.flying = false;
          bird.group.position.copy(bird.to);
          bird.lw.rotation.z = 0;
          bird.rw.rotation.z = 0;
          bird.nextHop = now + 4500 + Math.random() * 5000;
        } else {
          const bx = bird.from.x + (bird.to.x - bird.from.x) * k;
          const bz = bird.from.z + (bird.to.z - bird.from.z) * k;
          const by = bird.from.y + (bird.to.y - bird.from.y) * k + Math.sin(k * Math.PI) * 1.15;
          bird.group.position.set(bx, by, bz);
          bird.group.rotation.y = Math.atan2(bird.to.x - bird.from.x, bird.to.z - bird.from.z);
          const flap = Math.sin(now / 45) * 0.65;
          bird.lw.rotation.z = flap;
          bird.rw.rotation.z = -flap;
        }
      } else {
        bird.lw.rotation.z = 0;
        bird.rw.rotation.z = 0;
        if (effSpeed > 0 && now > bird.nextHop && !rainy) {
          sendBirdFlying(bird, now);
        }
      }
    }
  }

  return {
    pickables,
    villagerPickables,
    update,
    syncBounds,
    disturbBirds,
    tossFeed,
    interactAnimal,
    interactVillager,
    canDragActor,
    beginDragActor,
    moveDragActor,
    endDragActor,
    listVisibleActors,
    stats: navStatsNow,
    resetStats: resetNavStats,
    isWalkableAt: (state, x, z) => !blockedAt(state, x, z),
    isWaterAt: (state, x, z) => waterAt(state, x, z),
  };
}
