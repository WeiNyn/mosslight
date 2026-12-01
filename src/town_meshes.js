import * as THREE from '../vendor/three.module.min.js';
import { addInk, makeGlowDisc, makeSwingDoor, toonMat } from './meshes.js';
import {
  makeAwning, makeArchedWindow, makeBalcony, makeBarrel, makeBayWindow, makeBanner,
  makeChimneyPots, makeCrate, makeCross, makeDormer, makeFlowerBox,
  makeGableRoof, makeLadder, makeLantern, makePlanter, makeRoseWindow, makeSign, makeClockFace,
  makeTurret, makeWindow,
} from './details.js';
import { PATTERN_TEX } from './patterns.js';
import { rng32 } from './sketch.js';

const patternMat = (color, pattern, extra = {}) => toonMat(color, { map: PATTERN_TEX[pattern], ...extra });

const BLOCK_PALETTES = [
  { wall: '#f6ecdc', roof: '#c9795d', trim: '#d9a88e' },
  { wall: '#efe3bd', roof: '#c49a4a', trim: '#d8c58c' },
  { wall: '#dbe7e8', roof: '#6d8fa6', trim: '#a9c2cd' },
  { wall: '#efe0e3', roof: '#a86472', trim: '#d4a9b1' },
  { wall: '#e8e2d5', roof: '#b57b52', trim: '#cbb8a0' },
  { wall: '#e2e8d5', roof: '#6f8f58', trim: '#b5c49f' },
];

function addSnowCap(group, y, w, d) {
  const cap = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.62, 0.2, 4), toonMat('#f3f6f7'));
  cap.rotation.y = Math.PI / 4;
  cap.scale.set(w, 1, d);
  cap.position.y = y;
  cap.visible = false;
  addInk(cap, { soft: true });
  group.add(cap);
  return cap;
}

function addStreetDetails(group, type, y0, mats) {
  const { stoneMat, woodMat, darkWoodMat, roofTerracotta, goldMat, winMat } = mats;
  const market = ['stall', 'cafe', 'shop', 'inn', 'townhall', 'firehouse'].includes(type);
  const homes = ['cottage', 'block', 'chapel', 'church'].includes(type);

  if (market) {
    const barrel = makeBarrel(woodMat);
    barrel.position.set(-0.34, y0 + 0.075, -0.34);
    group.add(barrel);

    const crate = makeCrate(darkWoodMat);
    crate.position.set(0.34, y0 + 0.06, -0.35);
    group.add(crate);

    const lantern = makeLantern(goldMat);
    lantern.position.set(0.36, y0 + 0.02, -0.2);
    group.add(lantern);
  }

  if (market || homes) {
    const planter = makePlanter(
      toonMat(type === 'cottage' ? '#e9a8b8' : '#e7bc63'),
      roofTerracotta,
    );
    planter.position.set(-0.35, y0, 0.35);
    group.add(planter);
  }

  if (type === 'cafe' || type === 'shop') {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.1), stoneMat);
    tray.position.set(0.36, y0 + 0.02, 0.34);
    addInk(tray, { soft: true });
    group.add(tray);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.055, 6), winMat);
    cup.position.set(0.36, y0 + 0.065, 0.34);
    group.add(cup);
  }

  if (type === 'townhall' || type === 'firehouse') {
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.09, 6), goldMat);
    bell.position.set(0.35, y0 + 0.16, 0.35);
    group.add(bell);
  }
}

/* A cluster is laid out around its centre, so turning it there keeps every part
 * inside the tiles the cluster actually occupies. Square footprints can spin a
 * full 180, elongated ones only flip end to end. */
function rotateCluster(group, cx, cz, rotation, cols, rows) {
  const deg = (((Number(rotation) || 0) % 360) + 360) % 360;
  const turn = cols === rows ? (deg * Math.PI) / 180 : (deg === 180 || deg === 270 ? Math.PI : 0);
  if (!turn) return;
  const pivot = new THREE.Group();
  pivot.position.set(cx, 0, cz);
  pivot.rotation.y = turn;
  const inner = new THREE.Group();
  inner.position.set(-cx, 0, -cz);
  inner.add(...group.children);
  pivot.add(inner);
  group.add(pivot);
}

const LANDMARK_STACK_TYPES = new Set(['chapel', 'church', 'tower', 'townhall']);

function addLandmarkStack(group, type, count, y0, mats) {
  const tierH = 0.34;
  for (let f = 0; f < count; f++) {
    const y = y0 + f * tierH;
    const bodyMat = type === 'townhall' ? mats.wallMat : mats.stoneMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, tierH - 0.02, 0.74), bodyMat);
    body.position.set(0, y + (tierH - 0.02) * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    addInk(body, { soft: true });
    group.add(body);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.028, 0.8), mats.stoneMat);
    band.position.set(0, y + tierH - 0.014, 0);
    group.add(band);

    for (const [wx, wz, ry] of [[0, 0.382, 0], [0, -0.382, Math.PI], [0.382, 0, Math.PI / 2], [-0.382, 0, -Math.PI / 2]]) {
      const win = makeWindow(0.12, 0.12, mats.winMat, mats.darkWoodMat, null);
      win.position.set(wx, y + tierH * 0.53, wz);
      win.rotation.y = ry;
      group.add(win);
    }
    if (type === 'chapel' || type === 'church') {
      for (const bx of [-0.34, 0.34]) {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.08, tierH, 0.12), mats.stoneMat);
        buttress.position.set(bx, y + tierH * 0.5, 0.36);
        addInk(buttress, { soft: true });
        group.add(buttress);
      }
    }
  }
}

function makeCathedralBlock3D(cells, lead, winMat, seasonIdx, chapel) {
  const group = new THREE.Group();
  const winter = seasonIdx === 3;
  const level = Math.max(...cells.map((c) => c.level || 1));
  const floors = Math.max(...cells.map((c) => c.floors || 1));
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const alongX = cols >= rows;
  const bays = Math.max(cols, rows);
  const crossBays = Math.min(cols, rows);
  const length = bays * (chapel ? 0.8 : 0.92) - 0.04;
  const naveW = (chapel ? 0.48 : 0.56) + (crossBays - 1) * 0.9;
  const aisleW = chapel ? 0.18 : 0.22;
  const span = naveW + aisleW * 2;
  const cx = (minX + maxX) * 0.5 - lead.x;
  const cz = (minY + maxY) * 0.5 - lead.y;
  const h = 0.58 + Math.min(2, level - 1) * 0.08 + Math.min(2, floors - 1) * 0.11;
  const aisleH = h * 0.6;
  const roofH = chapel ? 0.22 : 0.34;
  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const wallMat = patternMat(winter ? '#f2eee4' : '#eee7d8', 'plaster');
  const roofMat = patternMat(winter ? '#c8d6dc' : '#5f7488', 'shingles');
  const trimMat = toonMat('#b8ad96');
  const goldMat = toonMat('#e2b84a');
  const glassMat = toonMat(winter ? '#d6e6ec' : '#9ec4d8');

  const dims = (long, cross) => (alongX ? [long, cross] : [cross, long]);
  const setLocal = (mesh, u, v, y, ry = 0) => {
    mesh.position.set(alongX ? cx + u : cx + v, y, alongX ? cz + v : cz + u);
    mesh.rotation.y = ry;
    return mesh;
  };
  const addBox = (long, height, cross, u, v, y, mat, ink = true) => {
    const [sx, sz] = dims(long, cross);
    const box = new THREE.Mesh(new THREE.BoxGeometry(sx, height, sz), mat);
    setLocal(box, u, v, y);
    box.castShadow = true;
    box.receiveShadow = true;
    if (ink) addInk(box, { soft: true });
    group.add(box);
    return box;
  };
  const sideRotation = (v) => (alongX ? (v > 0 ? 0 : Math.PI) : (v > 0 ? Math.PI / 2 : -Math.PI / 2));
  const frontRotation = alongX ? Math.PI / 2 : 0;

  addBox(length + 0.14, 0.08, span + 0.1, 0, 0, 0.04, stoneMat);
  for (const v of [-1, 1]) {
    addBox(length, aisleH, aisleW, 0, v * (naveW + aisleW) * 0.5, 0.08 + aisleH * 0.5, wallMat);
    const aisleRoof = makeGableRoof(length + 0.04, aisleW + 0.06, 0.09, roofMat, trimMat, wallMat);
    setLocal(aisleRoof, 0, v * (naveW + aisleW) * 0.5, 0.08 + aisleH);
    if (!alongX) aisleRoof.rotation.y = Math.PI / 2;
    group.add(aisleRoof);
  }
  addBox(length, h, naveW, 0, 0, 0.08 + h * 0.5, wallMat);

  const bayStep = length / bays;
  for (let i = 0; i < bays; i++) {
    const u = -length * 0.5 + (i + 0.5) * bayStep;
    for (const v of [-1, 1]) {
      const win = makeArchedWindow(chapel ? 0.09 : 0.11, chapel ? 0.14 : 0.18, glassMat, trimMat, null);
      setLocal(win, u, v * (naveW * 0.5 + 0.012), 0.08 + h * 0.58, sideRotation(v));
      group.add(win);
    }
    if (i < bays - 1) {
      for (const v of [-1, 1]) {
        addBox(0.08, h, 0.13, -length * 0.5 + (i + 1) * bayStep, v * (naveW * 0.5 + 0.05), 0.08 + h * 0.5, stoneMat);
      }
    }
  }

  const naveRoof = makeGableRoof(length + 0.08, naveW + 0.1, roofH, roofMat, trimMat, wallMat);
  setLocal(naveRoof, 0, 0, 0.08 + h);
  if (!alongX) naveRoof.rotation.y = Math.PI / 2;
  group.add(naveRoof);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(alongX ? length + 0.1 : 0.03, 0.035, alongX ? 0.03 : length + 0.1), trimMat);
  ridge.position.set(cx, 0.08 + h + roofH + 0.01, cz);
  group.add(ridge);

  const rose = makeRoseWindow(chapel ? 0.09 : 0.12, trimMat, glassMat);
  setLocal(rose, length * 0.5 + 0.015, 0, 0.08 + h * 0.72, frontRotation);
  group.add(rose);
  const door = makeArchedWindow(chapel ? 0.13 : 0.16, 0.26, trimMat, stoneMat, null);
  setLocal(door, length * 0.5 + 0.02, 0, 0.08 + 0.14, frontRotation);
  group.add(door);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-naveW * 0.5, 0);
  gableShape.lineTo(naveW * 0.5, 0);
  gableShape.lineTo(0, roofH * 0.92);
  gableShape.lineTo(-naveW * 0.5, 0);
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: 0.035, bevelEnabled: false }), wallMat);
  setLocal(gable, length * 0.5 + 0.012, 0, 0.08 + h, frontRotation);
  addInk(gable, { soft: true });
  group.add(gable);

  for (const v of [-1, 1]) {
    const pinnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, h * 0.9, 6), stoneMat);
    setLocal(pinnacle, length * 0.5 - 0.02, v * (naveW * 0.5 - 0.01), 0.08 + h * 0.45);
    addInk(pinnacle, { soft: true });
    group.add(pinnacle);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 6), roofMat);
    setLocal(cap, length * 0.5 - 0.02, v * (naveW * 0.5 - 0.01), 0.08 + h * 0.9 + 0.06);
    group.add(cap);
  }

  const towerW = chapel ? 0.32 : 0.42;
  const towerH = chapel ? 0.54 : 0.82;
  const towerU = length * 0.5 - towerW * 0.62;
  const towerBase = 0.08 + h + roofH - 0.04;
  addBox(towerW, towerH, towerW, towerU, 0, towerBase + towerH * 0.5, stoneMat);
  for (const v of [-1, 1]) {
    const belfry = makeArchedWindow(0.1, 0.15, glassMat, trimMat, null);
    setLocal(belfry, towerU, v * (towerW * 0.5 + 0.012), towerBase + towerH * 0.66, sideRotation(v));
    group.add(belfry);
  }
  const frontBelfry = makeArchedWindow(0.1, 0.15, glassMat, trimMat, null);
  setLocal(frontBelfry, towerU + towerW * 0.5 + 0.012, 0, towerBase + towerH * 0.66, frontRotation);
  group.add(frontBelfry);
  const crownY = towerBase + towerH;
  const spireH = chapel ? 0.26 : 0.4;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.72, spireH, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  setLocal(spire, towerU, 0, crownY + spireH * 0.5);
  addInk(spire);
  group.add(spire);
  const cross = makeCross(chapel ? 0.12 : 0.17, goldMat);
  setLocal(cross, towerU, 0, crownY + spireH + 0.06);
  group.add(cross);

  const apseU = -length * 0.5 - 0.08;
  addBox(0.18, aisleH, naveW * 0.86, apseU, 0, 0.08 + aisleH * 0.5, wallMat);
  const apseRoof = makeGableRoof(0.2, naveW * 0.9, 0.11, roofMat, trimMat, wallMat);
  setLocal(apseRoof, apseU, 0, 0.08 + aisleH);
  if (!alongX) apseRoof.rotation.y = Math.PI / 2;
  group.add(apseRoof);

  const snowCap = addSnowCap(group, crownY + spireH + 0.1, Math.max(length, span) * 0.92, Math.min(length, span) * 0.9);
  snowCap.position.set(cx, snowCap.position.y, cz);
  rotateCluster(group, cx, cz, cells[0]?.rotation, cols, rows);
  const glowDisc = makeGlowDisc(Math.max(length, span) * 0.62);
  glowDisc.position.set(cx, 0.025, cz);
  group.add(glowDisc);
  return { group, anim: {}, snowCap, glowDisc };
}

function makeClockTowerBlock3D(cells, lead, winMat, seasonIdx) {
  const group = new THREE.Group();
  const winter = seasonIdx === 3;
  const level = Math.max(...cells.map((c) => c.level || 1));
  const floors = Math.max(...cells.map((c) => c.floors || 1));
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const alongX = maxX - minX >= maxY - minY;
  const bays = Math.max(maxX - minX + 1, maxY - minY + 1);
  const length = bays * 0.88 - 0.04;
  const crossBays = Math.min(maxX - minX, maxY - minY) + 1;
  const width = 0.66 + (crossBays - 1) * 0.9;
  const cx = (minX + maxX) * 0.5 - lead.x;
  const cz = (minY + maxY) * 0.5 - lead.y;
  const h = 0.42 + Math.min(2, level - 1) * 0.06 + Math.min(2, floors - 1) * 0.08;
  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const wallMat = patternMat(winter ? '#f2eee4' : '#e7ddc9', 'plaster');
  const roofMat = patternMat(winter ? '#c8d6dc' : '#5f7488', 'shingles');
  const trimMat = toonMat('#b8ad96');
  const goldMat = toonMat('#e2b84a');
  const glassMat = toonMat(winter ? '#d6e6ec' : '#9ec4d8');
  const dims = (long, cross) => (alongX ? [long, cross] : [cross, long]);
  const place = (mesh, u, v, y, ry = 0) => {
    mesh.position.set(alongX ? cx + u : cx + v, y, alongX ? cz + v : cz + u);
    mesh.rotation.y = ry;
    return mesh;
  };
  const addBox = (long, height, cross, u, v, y, mat) => {
    const [sx, sz] = dims(long, cross);
    const box = new THREE.Mesh(new THREE.BoxGeometry(sx, height, sz), mat);
    place(box, u, v, y);
    box.castShadow = true;
    box.receiveShadow = true;
    addInk(box, { soft: true });
    group.add(box);
    return box;
  };
  const sideRy = (v) => (alongX ? (v > 0 ? 0 : Math.PI) : (v > 0 ? Math.PI / 2 : -Math.PI / 2));
  const frontRy = alongX ? Math.PI / 2 : 0;

  addBox(length + 0.12, 0.08, width + 0.12, 0, 0, 0.04, stoneMat);
  addBox(length, h, width, 0, 0, 0.08 + h * 0.5, wallMat);
  for (let i = 0; i < bays; i++) {
    const u = -length * 0.5 + (i + 0.5) * (length / bays);
    for (const v of [-1, 1]) {
      const win = makeArchedWindow(0.11, 0.17, glassMat, trimMat, null);
      place(win, u, v * (width * 0.5 + 0.012), 0.08 + h * 0.54, sideRy(v));
      group.add(win);
    }
  }
  const annexRoof = makeGableRoof(length + 0.08, width + 0.08, 0.14, roofMat, trimMat, wallMat);
  place(annexRoof, 0, 0, 0.08 + h);
  if (!alongX) annexRoof.rotation.y = Math.PI / 2;
  group.add(annexRoof);

  const towerW = 0.46 + (crossBays - 1) * 0.34;
  const towerH = 0.92 + Math.min(2, level - 1) * 0.12;
  const towerU = length * 0.5 - towerW * 0.58;
  const towerBase = 0.08 + h + 0.1;
  addBox(towerW, towerH, towerW, towerU, 0, towerBase + towerH * 0.5, stoneMat);
  for (const [du, dv, ry] of [[towerW * 0.5 + 0.012, 0, frontRy], [-towerW * 0.5 - 0.012, 0, frontRy + Math.PI], [0, towerW * 0.5 + 0.012, sideRy(1)], [0, -towerW * 0.5 - 0.012, sideRy(-1)]]) {
    const clock = makeClockFace(0.13, trimMat, goldMat);
    place(clock, towerU + du, dv, towerBase + towerH * 0.66, ry);
    group.add(clock);
  }
  for (const v of [-1, 1]) {
    const belfry = makeArchedWindow(0.1, 0.16, glassMat, trimMat, null);
    place(belfry, towerU, v * (towerW * 0.5 + 0.012), towerBase + towerH * 0.28, sideRy(v));
    group.add(belfry);
  }
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(towerW + 0.12, 0.06, towerW + 0.12), trimMat);
  place(cornice, towerU, 0, towerBase + towerH - 0.02);
  cornice.rotation.y = alongX ? 0 : Math.PI / 2;
  group.add(cornice);

  const crownY = towerBase + towerH + 0.03;
  const capScale = towerW / 0.46;
  const cap1 = new THREE.Mesh(new THREE.ConeGeometry(0.34 * capScale, 0.22 * capScale, 4), roofMat);
  cap1.rotation.y = Math.PI / 4;
  place(cap1, towerU, 0, crownY + 0.1 * capScale);
  addInk(cap1);
  group.add(cap1);
  const cap2 = new THREE.Mesh(new THREE.ConeGeometry(0.2 * capScale, 0.18 * capScale, 4), roofMat);
  cap2.rotation.y = Math.PI / 4;
  place(cap2, towerU, 0, crownY + 0.3 * capScale);
  group.add(cap2);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat);
  place(finial, towerU, 0, crownY + 0.44 * capScale);
  group.add(finial);

  const snowCap = addSnowCap(group, crownY + 0.42, Math.max(length, width) * 0.82, Math.min(length, width) * 0.9);
  snowCap.position.set(cx, snowCap.position.y, cz);
  rotateCluster(group, cx, cz, cells[0]?.rotation, cols, rows);
  const glowDisc = makeGlowDisc(Math.max(length, width) * 0.62);
  glowDisc.position.set(cx, 0.025, cz);
  group.add(glowDisc);
  return { group, anim: {}, snowCap, glowDisc };
}

function makeCivicHallBlock3D(cells, lead, winMat, seasonIdx) {
  const group = new THREE.Group();
  const winter = seasonIdx === 3;
  const level = Math.max(...cells.map((c) => c.level || 1));
  const floors = Math.max(...cells.map((c) => c.floors || 1));
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const alongX = maxX - minX >= maxY - minY;
  const bays = Math.max(maxX - minX + 1, maxY - minY + 1);
  const length = bays * 0.9 - 0.04;
  const width = 0.7 + (Math.min(maxX - minX, maxY - minY)) * 0.9;
  const cx = (minX + maxX) * 0.5 - lead.x;
  const cz = (minY + maxY) * 0.5 - lead.y;
  const h = 0.46 + Math.min(2, level - 1) * 0.07 + Math.min(2, floors - 1) * 0.09;
  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const wallMat = patternMat(winter ? '#f2eee4' : '#ead9c2', 'plaster');
  const roofMat = patternMat(winter ? '#c8d6dc' : '#a86472', 'shingles');
  const trimMat = toonMat('#c77c64');
  const goldMat = toonMat('#e2b84a');
  const glassMat = toonMat(winter ? '#d6e6ec' : '#9ec4d8');
  const dims = (long, cross) => (alongX ? [long, cross] : [cross, long]);
  const place = (mesh, u, v, y, ry = 0) => {
    mesh.position.set(alongX ? cx + u : cx + v, y, alongX ? cz + v : cz + u);
    mesh.rotation.y = ry;
    return mesh;
  };
  const addBox = (long, height, cross, u, v, y, mat) => {
    const [sx, sz] = dims(long, cross);
    const box = new THREE.Mesh(new THREE.BoxGeometry(sx, height, sz), mat);
    place(box, u, v, y);
    box.castShadow = true;
    box.receiveShadow = true;
    addInk(box, { soft: true });
    group.add(box);
    return box;
  };
  const sideRy = (v) => (alongX ? (v > 0 ? 0 : Math.PI) : (v > 0 ? Math.PI / 2 : -Math.PI / 2));
  const frontRy = alongX ? Math.PI / 2 : 0;

  addBox(length + 0.12, 0.08, width + 0.12, 0, 0, 0.04, stoneMat);
  addBox(length, h, width, 0, 0, 0.08 + h * 0.5, wallMat);
  for (let i = 0; i < bays; i++) {
    const u = -length * 0.5 + (i + 0.5) * (length / bays);
    for (const v of [-1, 1]) {
      const win = makeArchedWindow(0.12, 0.18, glassMat, trimMat, null);
      place(win, u, v * (width * 0.5 + 0.012), 0.08 + h * 0.56, sideRy(v));
      group.add(win);
    }
  }
  const roof = makeGableRoof(length + 0.08, width + 0.08, 0.18, roofMat, trimMat, wallMat);
  place(roof, 0, 0, 0.08 + h);
  if (!alongX) roof.rotation.y = Math.PI / 2;
  group.add(roof);

  for (const u of [-0.18, 0, 0.18]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h * 0.82, 8), stoneMat);
    place(col, length * 0.5 - 0.03, u, 0.08 + h * 0.41);
    group.add(col);
  }
  const pedimentShape = new THREE.Shape();
  pedimentShape.moveTo(-width * 0.5, 0);
  pedimentShape.lineTo(width * 0.5, 0);
  pedimentShape.lineTo(0, 0.2);
  pedimentShape.lineTo(-width * 0.5, 0);
  const pediment = new THREE.Mesh(new THREE.ExtrudeGeometry(pedimentShape, { depth: 0.04, bevelEnabled: false }), stoneMat);
  place(pediment, length * 0.5 + 0.012, 0, 0.08 + h, frontRy);
  addInk(pediment, { soft: true });
  group.add(pediment);

  const domeH = 0.24;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 8), stoneMat);
  place(drum, 0, 0, 0.08 + h + 0.18 + 0.08);
  addInk(drum, { soft: true });
  group.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), roofMat);
  place(dome, 0, 0, 0.08 + h + 0.18 + 0.16);
  addInk(dome, { soft: true });
  group.add(dome);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), goldMat);
  place(bell, 0, 0, 0.08 + h + 0.18 + 0.16 + domeH);
  group.add(bell);

  const snowCap = addSnowCap(group, 0.08 + h + 0.5, Math.max(length, width) * 0.86, Math.min(length, width) * 0.9);
  snowCap.position.set(cx, snowCap.position.y, cz);
  rotateCluster(group, cx, cz, cells[0]?.rotation, cols, rows);
  const glowDisc = makeGlowDisc(Math.max(length, width) * 0.62);
  glowDisc.position.set(cx, 0.025, cz);
  group.add(glowDisc);
  return { group, anim: {}, snowCap, glowDisc };
}

export function makeLandmarkBlock3D(cells, lead, winMat, seasonIdx, opts = {}) {
  const rects = rectPartition(cells);
  if (rects.length > 1) {
    const group = new THREE.Group();
    const main = rects.reduce((a, b) => (b.length > a.length ? b : a), rects[0]);
    for (const rect of rects) {
      const part = makeLandmarkBlock3D(rect, rect[0], winMat, seasonIdx, { annex: rect !== main });
      part.group.position.set(rect[0].x - lead.x, 0, rect[0].y - lead.y);
      group.add(part.group);
    }
    return { group, anim: {}, snowCap: null, glowDisc: null };
  }
  const annex = Boolean(opts.annex);
  const group = new THREE.Group();
  const winter = seasonIdx === 3;
  const type = cells[0].type;
  if (!annex) {
    if (type === 'tower') return makeClockTowerBlock3D(cells, lead, winMat, seasonIdx);
    if (type === 'townhall') return makeCivicHallBlock3D(cells, lead, winMat, seasonIdx);
    if (type === 'church' || type === 'chapel') {
      return makeCathedralBlock3D(cells, lead, winMat, seasonIdx, type === 'chapel');
    }
  }
  const maxLevel = Math.max(...cells.map((c) => c.level || 1));
  const maxFloors = Math.max(...cells.map((c) => c.floors || 1));
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const w = cols * 0.94 - 0.06;
  const d = rows * 0.94 - 0.06;
  const cx = (minX + maxX) * 0.5 - lead.x;
  const cz = (minY + maxY) * 0.5 - lead.y;
  const civic = !annex && type === 'townhall';
  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const wallMat = patternMat(winter ? '#f2eee4' : (civic ? '#ead9c2' : '#e8e2d5'), 'plaster');
  const roofMat = patternMat(winter ? '#c8d6dc' : (civic ? '#a86472' : '#6f8594'), 'shingles');
  const trimMat = toonMat(civic ? '#c77c64' : '#b8ad96');
  const goldMat = toonMat('#e2b84a');
  const h = annex
    ? 0.34
    : 0.5 + Math.min(2, maxLevel - 1) * 0.08 + Math.min(2, maxFloors - 1) * 0.12;
  const roofH = 0.24;

  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.08), stoneMat);
  podium.position.set(cx, 0.04, cz);
  podium.receiveShadow = true;
  addInk(podium, { soft: true });
  group.add(podium);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.set(cx, 0.08 + h * 0.5, cz);
  body.castShadow = true;
  body.receiveShadow = true;
  addInk(body);
  group.add(body);

  const frontZ = cz + d * 0.5 + 0.012;
  const backZ = cz - d * 0.5 - 0.012;
  const winCount = Math.max(2, cols * 2);
  for (let i = 0; i < winCount; i++) {
    const wx = cx - w * 0.5 + (i + 0.5) * (w / winCount);
    const win = makeArchedWindow(0.13, 0.19, winMat, trimMat, null);
    win.position.set(wx, 0.08 + h * 0.58, frontZ);
    group.add(win);
    const back = makeArchedWindow(0.13, 0.19, winMat, trimMat, null);
    back.position.set(wx, 0.08 + h * 0.58, backZ);
    back.rotation.y = Math.PI;
    group.add(back);
  }

  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.1), stoneMat);
    side.position.set(cx + sx * (w * 0.5 - 0.04), 0.08 + h * 0.5, frontZ);
    addInk(side, { soft: true });
    group.add(side);
  }

  if (civic) {
    const door = makeArchedWindow(0.22, 0.34, trimMat, stoneMat, null);
    door.position.set(cx, 0.08 + 0.18, frontZ + 0.01);
    group.add(door);
    for (const px of [-0.2, 0.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, h * 0.8, 7), stoneMat);
      col.position.set(cx + px, 0.08 + h * 0.45, frontZ + 0.04);
      group.add(col);
    }
  } else if (type === 'church' || type === 'chapel') {
    const rose = makeRoseWindow(Math.min(0.14, w * 0.14), trimMat, winMat);
    rose.position.set(cx, 0.08 + h * 0.72, frontZ + 0.01);
    group.add(rose);
  }

  const roof = makeGableRoof(w + 0.08, d + 0.08, roofH, roofMat, trimMat, wallMat);
  roof.position.set(cx, 0.08 + h, cz);
  group.add(roof);

  let crownY = 0.08 + h + roofH - 0.04;
  if (!annex) {
    const towerH = type === 'tower' ? 0.62 : type === 'church' ? 0.52 : type === 'chapel' ? 0.44 : 0.36;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.32, towerH, 0.32), stoneMat);
    tower.position.set(cx, 0.08 + h + roofH + towerH * 0.5 - 0.04, cz);
    tower.castShadow = true;
    addInk(tower);
    group.add(tower);

    crownY = 0.08 + h + roofH + towerH - 0.04;
    if (type === 'church' || type === 'chapel') {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, type === 'church' ? 0.3 : 0.24, 4), roofMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(cx, crownY + 0.14, cz);
      addInk(spire);
      group.add(spire);
      const cross = makeCross(0.14, goldMat);
      cross.position.set(cx, crownY + 0.36, cz);
      group.add(cross);
    } else if (type === 'tower') {
      const clock = makeClockFace(0.12, trimMat, goldMat);
      clock.position.set(cx, crownY - towerH * 0.55, cz + 0.17);
      group.add(clock);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 8), roofMat);
      cap.position.set(cx, crownY + 0.11, cz);
      addInk(cap);
      group.add(cap);
    } else {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), roofMat);
      dome.position.set(cx, crownY + 0.03, cz);
      addInk(dome, { soft: true });
      group.add(dome);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), goldMat);
      bell.position.set(cx, crownY + 0.24, cz);
      group.add(bell);
    }
  }

  const snowCap = addSnowCap(group, crownY + 0.2, Math.max(w, d) * 0.9, Math.min(w, d) * 0.9);
  snowCap.position.set(cx, snowCap.position.y, cz);
  rotateCluster(group, cx, cz, cells[0]?.rotation, cols, rows);
  const glowDisc = makeGlowDisc(Math.max(w, d) * 0.62);
  glowDisc.position.set(cx, 0.025, cz);
  group.add(glowDisc);
  return { group, anim: {}, snowCap, glowDisc };
}

export function makeTownBuilding3D(type, level, ctx, winMat, seasonIdx) {
  const group = new THREE.Group();
  const anim = { doors: [] };
  const addDoor = (mat, x, y, z, w, h, d = 0.03) => {
    const pivot = makeSwingDoor(mat, w, h, d);
    pivot.position.set(x - w * 0.5, y, z);
    group.add(pivot);
    anim.doors.push(pivot);
    return pivot;
  };
  let snowCap = null;
  let glowDisc = null;
  const winter = seasonIdx === 3;
  const autumn = seasonIdx === 2;
  const themePal = BLOCK_PALETTES[(ctx.palette || 0) % BLOCK_PALETTES.length];

  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const woodMat = patternMat('#9c7c58', 'timber');
  const darkWoodMat = patternMat('#6e553e', 'timber');
  const wallMat = patternMat(winter ? '#f2eee4' : themePal.wall, 'plaster');
  const roofTerracotta = patternMat(winter ? '#d4a698' : themePal.roof, 'shingles');
  const roofSlate = patternMat(winter ? '#c8d6dc' : '#6f8594', 'shingles');
  const roofSage = patternMat(winter ? '#cad8ce' : '#6f8f58', 'shingles');
  const goldMat = toonMat('#e2b84a');

  // Stone foundation pad (thicker at Lv 2+)
  const padH = level >= 3 ? 0.1 : level >= 2 ? 0.08 : 0.04;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.86, padH, 0.86), stoneMat);
  pad.position.y = padH * 0.5;
  pad.receiveShadow = true;
  addInk(pad, { soft: true });
  group.add(pad);
  const y0 = padH;
  let topMastY = y0 + 0.98;

  if (type === 'block') {
    // LittleCity-style stackable & horizontally auto-joining townhouse block
    const floors = Math.max(1, Math.min(5, ctx.floors || 1));
    const pal = BLOCK_PALETTES[(ctx.palette || 0) % BLOCK_PALETTES.length];
    const bWallMat = toonMat(pal.wall);
    const bRoofMat = toonMat(winter ? '#d2dce0' : pal.roof);
    const bTrimMat = toonMat(pal.trim);

    const sMask = ctx.stackMask || 0;
    const joinN = Boolean(sMask & 1);
    const joinE = Boolean(sMask & 2);
    const joinS = Boolean(sMask & 4);
    const joinW = Boolean(sMask & 8);
    const minX = joinW ? -0.49 : -0.34;
    const maxX = joinE ? 0.49 : 0.34;
    const minZ = joinN ? -0.49 : -0.32;
    const maxZ = joinS ? 0.49 : 0.32;
    const bw = maxX - minX;
    const bd = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const floorH = 0.34;
    for (let f = 0; f < floors; f++) {
      const fy = y0 + f * floorH;
      const fMat = f % 2 === 0 ? bWallMat : bTrimMat;
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, floorH - 0.02, bd), fMat);
      box.position.set(cx, fy + (floorH - 0.02) * 0.5, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      addInk(box);
      group.add(box);

      // Floor molding band
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.03, bd + 0.04), stoneMat);
      band.position.set(cx, fy + floorH - 0.015, cz);
      group.add(band);

      // Windows / doors on exposed faces
      if (f === 0) {
        addDoor(darkWoodMat, cx - 0.12, fy + 0.11, maxZ + 0.015, 0.14, 0.22);
        const shopWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.03), winMat);
        shopWin.position.set(cx + 0.12, fy + 0.16, maxZ + 0.015);
        group.add(shopWin);
        if (level >= 2) {
          const awning = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.14), bRoofMat);
          awning.position.set(cx, fy + 0.26, maxZ + 0.06);
          awning.rotation.x = 0.28;
          addInk(awning, { soft: true });
          group.add(awning);
        }
      } else {
        for (const wx of [-0.14, 0.14]) {
          const wMesh = makeWindow(0.11, 0.13, winMat, darkWoodMat, null);
          wMesh.position.set(cx + wx, fy + 0.17, maxZ + 0.015);
          group.add(wMesh);
          const wBack = makeWindow(0.11, 0.13, winMat, darkWoodMat, null);
          wBack.position.set(cx + wx, fy + 0.17, minZ - 0.015);
          wBack.rotation.y = Math.PI;
          group.add(wBack);
        }
        if (level >= 2 && f === 1) {
          const balc = makeBalcony(0.38, 0.12, darkWoodMat, woodMat);
          balc.position.set(cx, fy + 0.03, maxZ + 0.06);
          group.add(balc);
        }
      }
    }

    const roofY = y0 + floors * floorH;
    if (level >= 3) {
      // Rooftop terrace garden + pergola
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.08, bd + 0.04), stoneMat);
      parapet.position.set(cx, roofY + 0.04, cz);
      addInk(parapet, { soft: true });
      group.add(parapet);
      const garden = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.1, 0.05, bd - 0.1), roofSage);
      garden.position.set(cx, roofY + 0.06, cz);
      group.add(garden);
      const pent = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.56, 0.2, bd * 0.56), bRoofMat);
      pent.position.set(cx, roofY + 0.14, cz);
      addInk(pent, { soft: true });
      group.add(pent);
      topMastY = roofY + 0.3;
    } else {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.3, 4), bRoofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(bw / 0.66, 1, bd / 0.66);
      roof.position.set(cx, roofY + 0.15, cz);
      roof.castShadow = true;
      addInk(roof);
      group.add(roof);
      if (level >= 2) {
        const dormer = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), bWallMat);
        dormer.position.set(cx, roofY + 0.14, maxZ - 0.05);
        addInk(dormer, { soft: true });
        group.add(dormer);
      }
      snowCap = addSnowCap(group, roofY + 0.24, bw * 1.35, bd * 1.35);
      topMastY = roofY + 0.34;
    }

    // Skybridges spanning across 1-tile streets at floor 2
    const sbMask = ctx.skybridgeMask || 0;
    if (sbMask & 2) {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.28), woodMat);
      bridge.position.set(1.0, y0 + floorH * 1.45, 0);
      bridge.castShadow = true;
      addInk(bridge, { soft: true });
      group.add(bridge);
      const bRoof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.34), bRoofMat);
      bRoof.position.set(1.0, y0 + floorH * 1.45 + 0.11, 0);
      group.add(bRoof);
    }
    if (sbMask & 4) {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 1.36), woodMat);
      bridge.position.set(0, y0 + floorH * 1.45, 1.0);
      bridge.castShadow = true;
      addInk(bridge, { soft: true });
      group.add(bridge);
      const bRoof = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 1.36), bRoofMat);
      bRoof.position.set(0, y0 + floorH * 1.45 + 0.11, 1.0);
      group.add(bRoof);
    }
  } else if (type === 'cottage') {
    const floors = Math.max(1, Math.min(3, ctx.floors || 1));
    const w = ctx.rowhouse ? 0.88 : 0.68;
    const hPer = level >= 2 ? 0.38 : 0.34;
    const totalH = floors === 1 ? (level >= 2 ? 0.52 : 0.44) : floors * hPer;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, 0.58), wallMat);
    body.position.y = y0 + totalH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    addInk(body);
    group.add(body);

    if (ctx.rowhouse || floors >= 2) {
      for (const tx of [-w * 0.45, w * 0.45]) {
        const timber = new THREE.Mesh(new THREE.BoxGeometry(0.05, totalH, 0.6), darkWoodMat);
        timber.position.set(tx, y0 + totalH * 0.5, 0);
        group.add(timber);
      }
    }

    const roof = makeGableRoof(w * 1.45, 0.66, level >= 3 ? 0.42 : 0.34, roofTerracotta, darkWoodMat, wallMat);
    roof.position.set(0, y0 + totalH, 0);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + totalH + 0.28, ctx.rowhouse ? 1.16 : 0.94, 0.8);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), stoneMat);
    chim.position.set(0.2, y0 + totalH + 0.24, -0.12);
    addInk(chim, { soft: true });
    group.add(chim);

    addDoor(woodMat, -0.12, y0 + 0.12, 0.3, 0.14, 0.24);

    for (let f = 0; f < floors; f++) {
      const win = makeWindow(0.14, 0.12, winMat, darkWoodMat, darkWoodMat);
      win.position.set(0.14, y0 + 0.24 + f * hPer, 0.3);
      group.add(win);
    }

    if (ctx.nearPath || level >= 2) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), woodMat);
      box.position.set(0.14, y0 + 0.12, 0.33);
      group.add(box);
      const blooms = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), toonMat('#e9a8b8'));
      blooms.position.set(0.14, y0 + 0.16, 0.33);
      group.add(blooms);
    }
    if (ctx.h >= 5 || level >= 2) {
      const balc = makeBalcony(0.4, 0.14, darkWoodMat, woodMat);
      balc.position.set(0, y0 + totalH * 0.66, 0.32);
      group.add(balc);
    }
    if (level >= 3) {
      const dormer = makeDormer(wallMat, roofTerracotta, winMat);
      dormer.position.set(-0.08, y0 + totalH + 0.05, 0.16);
      group.add(dormer);
    }
    topMastY = y0 + totalH + 0.42;
  } else if (type === 'stall') {
    const sw = level >= 2 ? 0.76 : 0.66;
    const table = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.22, 0.44), woodMat);
    table.position.set(0, y0 + 0.11, 0.05);
    table.castShadow = true;
    addInk(table, { soft: true });
    group.add(table);

    for (const px of [-sw * 0.44, sw * 0.44]) {
      for (const pz of [-0.14, 0.22]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, level >= 3 ? 0.64 : 0.48, 0.045), darkWoodMat);
        post.position.set(px, y0 + (level >= 3 ? 0.32 : 0.24), pz);
        group.add(post);
      }
    }

    const stripeColors = ['#e8a84a', '#fbf5e7', '#d4535f', '#fbf5e7'];
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.26, 0.05, 0.54), toonMat(stripeColors[i]));
      strip.position.set(-sw * 0.38 + i * (sw * 0.255), y0 + 0.51, 0.04);
      strip.rotation.x = 0.16;
      strip.castShadow = true;
      addInk(strip, { soft: true });
      group.add(strip);
    }

    if (level >= 3) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 6), toonMat('#d4535f'));
      spire.position.set(0, y0 + 0.72, 0.04);
      addInk(spire, { soft: true });
      group.add(spire);
    }

    const crateCols = ['#e2823c', '#7d9c53', '#e9c34a'];
    for (let i = 0; i < 3; i++) {
      const goods = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), toonMat(crateCols[i]));
      goods.position.set(-0.18 + i * 0.18, y0 + 0.25, 0.06);
      group.add(goods);
    }

    if (ctx.adjacentSame > 0 || ctx.nearSquare || level >= 2) {
      for (let f = 0; f < 3; f++) {
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 3), toonMat(f % 2 === 0 ? '#d4535f' : '#e9c34a'));
        flag.rotation.x = Math.PI;
        flag.position.set(-0.2 + f * 0.2, y0 + 0.43, 0.26);
        group.add(flag);
      }
    }
    topMastY = y0 + (level >= 3 ? 0.9 : 0.68);
  } else if (type === 'fountain') {
    const dirs = [[1, 0, -0.36], [2, 0.36, 0], [4, 0, 0.36], [8, -0.36, 0]];
    for (const [bit, ax, az] of dirs) {
      if (ctx.pathMask & bit) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(ax ? 0.24 : 0.38, 0.04, az ? 0.24 : 0.38), stoneMat);
        arm.position.set(ax, y0 + 0.02, az);
        arm.receiveShadow = true;
        group.add(arm);
      }
    }

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.16, 8), stoneMat);
    basin.position.y = y0 + 0.08;
    basin.castShadow = true;
    addInk(basin);
    group.add(basin);

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 8), toonMat('#7cb8cb'));
    pool.position.y = y0 + 0.145;
    group.add(pool);

    const colH = level >= 3 ? 0.52 : level >= 2 ? 0.42 : 0.32;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, colH, 7), stoneMat);
    col.position.y = y0 + 0.12 + colH * 0.5;
    addInk(col, { soft: true });
    group.add(col);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 0.07, 8), stoneMat);
    bowl.position.y = y0 + 0.36;
    addInk(bowl, { soft: true });
    group.add(bowl);

    if (level >= 2) {
      const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.05, 8), stoneMat);
      bowl2.position.y = y0 + 0.52;
      addInk(bowl2, { soft: true });
      group.add(bowl2);
    }
    if (level >= 3) {
      for (const [lx, lz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), winMat);
        lamp.position.set(lx, y0 + 0.32, lz);
        group.add(lamp);
      }
    }

    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 6), toonMat('#cbeaf2', { transparent: true, opacity: 0.85 }));
    spout.position.y = y0 + colH + 0.22;
    group.add(spout);
    anim.water = spout;
    topMastY = y0 + colH + 0.38;
  } else if (type === 'playground') {
    const turf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.76), toonMat('#95bd6a'));
    turf.position.y = y0 + 0.015;
    group.add(turf);

    // Swing frame
    for (const sx of [-0.26, 0.06]) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.44, 5), darkWoodMat);
      p1.position.set(sx, y0 + 0.22, -0.18);
      p1.rotation.x = 0.2;
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.44, 5), darkWoodMat);
      p2.position.set(sx, y0 + 0.22, -0.02);
      p2.rotation.x = -0.2;
      group.add(p1, p2);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 5), darkWoodMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(-0.1, y0 + 0.42, -0.1);
    group.add(bar);

    const swing = new THREE.Group();
    swing.position.set(-0.1, y0 + 0.42, -0.1);
    for (const rx of [-0.06, 0.06]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 4), woodMat);
      rope.position.set(rx, -0.12, 0);
      swing.add(rope);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.07), toonMat('#e2823c'));
    seat.position.set(0, -0.24, 0);
    swing.add(seat);
    group.add(swing);
    anim.swing = swing;

    // Colorful slide
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.38), toonMat('#e9c34a'));
    slide.position.set(0.24, y0 + 0.16, 0.08);
    slide.rotation.x = 0.62;
    addInk(slide, { soft: true });
    group.add(slide);
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.06), woodMat);
    ladder.position.set(0.24, y0 + 0.14, -0.1);
    addInk(ladder, { soft: true });
    group.add(ladder);

    // Lv2+: Spinning merry-go-round carousel
    if (level >= 2) {
      const carousel = new THREE.Group();
      carousel.position.set(-0.14, y0 + 0.06, 0.2);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 8), toonMat('#d4535f'));
      addInk(disc, { soft: true });
      carousel.add(disc);
      for (let h = 0; h < 3; h++) {
        const a = (h / 3) * Math.PI * 2;
        const barH = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 4), goldMat);
        barH.position.set(Math.cos(a) * 0.1, 0.08, Math.sin(a) * 0.1);
        carousel.add(barH);
      }
      group.add(carousel);
      anim.carousel = carousel;
    }
    // Lv3: Striped play pavilion
    if (level >= 3) {
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), toonMat('#7da8c9'));
      canopy.position.set(0.24, y0 + 0.48, -0.1);
      addInk(canopy, { soft: true });
      group.add(canopy);
      const pavilionPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.44, 6), darkWoodMat);
      pavilionPole.position.set(0.24, y0 + 0.22, -0.1);
      addInk(pavilionPole, { soft: true });
      group.add(pavilionPole);
    }
    topMastY = y0 + 0.65;
  } else if (type === 'cafe') {
    const ch = level >= 2 ? 0.64 : 0.48;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, ch, 0.54), toonMat(themePal.wall));
    body.position.set(0, y0 + ch * 0.5, -0.05);
    body.castShadow = true;
    addInk(body);
    group.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.3, 4), roofSage);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, y0 + ch + 0.15, -0.05);
    roof.castShadow = true;
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + ch + 0.25, 0.9, 0.82);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), stoneMat);
    chim.position.set(-0.19, y0 + ch + 0.2, -0.14);
    addInk(chim, { soft: true });
    group.add(chim);

    const awning = makeAwning(0.58, 0.24, toonMat(themePal.roof), toonMat(themePal.trim));
    awning.position.set(0, y0 + 0.34, 0.28);
    group.add(awning);

    const win = makeWindow(0.3, 0.16, winMat, darkWoodMat, null);
    win.position.set(0, y0 + 0.22, 0.23);
    group.add(win);

    for (const tx of [-0.18, 0.18]) {
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 6), woodMat);
      tbl.position.set(tx, y0 + 0.11, 0.33);
      group.add(tbl);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5), darkWoodMat);
      leg.position.set(tx, y0 + 0.055, 0.33);
      group.add(leg);
    }
    if (level >= 3) {
      const umb = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.1, 6), toonMat('#e9c34a'));
      umb.position.set(0.18, y0 + 0.3, 0.33);
      addInk(umb, { soft: true });
      group.add(umb);
      const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5), darkWoodMat);
      umbPole.position.set(0.18, y0 + 0.2, 0.33);
      group.add(umbPole);
    }
    topMastY = y0 + ch + 0.38;
  } else if (type === 'shop') {
    const h = level >= 3 ? 0.72 : level >= 2 ? 0.6 : 0.48;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, h, 0.6), toonMat(themePal.wall));
    body.position.y = y0 + h * 0.5;
    body.castShadow = true;
    addInk(body);
    group.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.34, 4), roofSlate);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = y0 + h + 0.17;
    roof.castShadow = true;
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + h + 0.27, 0.96, 0.88);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.1), stoneMat);
    chim.position.set(0.21, y0 + h + 0.18, -0.17);
    addInk(chim, { soft: true });
    group.add(chim);

    const sign = makeSign(toonMat(themePal.roof), goldMat);
    sign.position.set(0, y0 + h * 0.5, 0.32);
    group.add(sign);

    const awning = makeAwning(0.5, 0.2, toonMat(themePal.roof), toonMat(themePal.trim));
    awning.position.set(0, y0 + h * 0.42, 0.3);
    group.add(awning);

    const bayWin = makeWindow(0.26, 0.18, winMat, darkWoodMat, null);
    bayWin.position.set(0.14, y0 + 0.18, 0.32);
    group.add(bayWin);

    addDoor(darkWoodMat, -0.18, y0 + 0.14, 0.31, 0.16, 0.28, 0.04);

    if (level >= 3) {
      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), winMat);
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, y0 + h + 0.12, 0.26);
      group.add(clock);
    }
    topMastY = y0 + h + 0.4;
  } else if (type === 'inn') {
    const w = 0.78;
    const h1 = 0.36;
    const h2 = level >= 3 ? 0.44 : 0.34;
    const ground = new THREE.Mesh(new THREE.BoxGeometry(w, h1, 0.64), stoneMat);
    ground.position.y = y0 + h1 * 0.5;
    ground.castShadow = true;
    addInk(ground);
    group.add(ground);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h2, 0.7), wallMat);
    upper.position.y = y0 + h1 + h2 * 0.5;
    upper.castShadow = true;
    addInk(upper);
    group.add(upper);

    for (const bx of [-0.34, 0, 0.34]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.04, h2, 0.72), darkWoodMat);
      beam.position.set(bx, y0 + h1 + h2 * 0.5, 0);
      group.add(beam);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.38, 4), roofTerracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = y0 + h1 + h2 + 0.19;
    roof.castShadow = true;
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + h1 + h2 + 0.3, 1.04, 0.96);

    addDoor(darkWoodMat, 0, y0 + 0.12, 0.33, 0.18, 0.24, 0.04);

    for (const wx of [-0.2, 0.2]) {
      const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.04), winMat);
      wTop.position.set(wx, y0 + h1 + 0.17, 0.36);
      group.add(wTop);
    }

    const hangSign = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), toonMat('#e9c34a'));
    hangSign.position.set(0.41, y0 + h1 - 0.02, 0.22);
    group.add(hangSign);
    topMastY = y0 + h1 + h2 + 0.44;
  } else if (type === 'chapel') {
    const sanctuary = ctx.h >= 6;
    const nave = new THREE.Mesh(new THREE.BoxGeometry(0.58, level >= 2 ? 0.54 : 0.46, 0.68), stoneMat);
    nave.position.set(0, y0 + (level >= 2 ? 0.27 : 0.23), 0.04);
    nave.castShadow = true;
    addInk(nave);
    group.add(nave);

    const roofY = y0 + (level >= 2 ? 0.7 : 0.62);
    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.32, 4), roofSlate);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.scale.set(0.95, 1, 1.15);
    naveRoof.position.set(0, roofY, 0.04);
    naveRoof.castShadow = true;
    addInk(naveRoof);
    group.add(naveRoof);

    const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.32, level >= 3 ? 0.54 : 0.42, 0.32), stoneMat);
    belfry.position.set(0, roofY + 0.06, -0.14);
    belfry.castShadow = true;
    addInk(belfry);
    group.add(belfry);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, sanctuary || level >= 3 ? 0.6 : 0.42, 4),
      sanctuary || level >= 3 ? goldMat : roofSlate,
    );
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, roofY + (sanctuary || level >= 3 ? 0.58 : 0.46), -0.14);
    spire.castShadow = true;
    addInk(spire);
    group.add(spire);
    const belfryArch = makeArchedWindow(0.13, 0.16, darkWoodMat, stoneMat, null);
    belfryArch.position.set(0, roofY + 0.2, 0.026);
    group.add(belfryArch);
    const cross = makeCross(0.12, goldMat);
    cross.position.set(0, spire.position.y + (sanctuary || level >= 3 ? 0.32 : 0.23), -0.14);
    group.add(cross);
    snowCap = addSnowCap(group, roofY + 0.1, 0.8, 0.96);

    const rose = makeRoseWindow(0.1, stoneMat, winMat);
    rose.position.set(0, y0 + 0.31, 0.4);
    group.add(rose);

    for (const x of [-0.25, 0.25]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.12), stoneMat);
      buttress.position.set(x, y0 + 0.17, 0.36);
      addInk(buttress, { soft: true });
      group.add(buttress);
      const sideWin = makeWindow(0.08, 0.16, winMat, stoneMat, null);
      sideWin.position.set(x, y0 + 0.34, 0.33);
      group.add(sideWin);
    }

    const door = makeArchedWindow(0.16, 0.21, darkWoodMat, stoneMat, null);
    door.position.set(0, y0 + 0.11, 0.4);
    group.add(door);
    topMastY = roofY + 0.9;
  } else if (type === 'church') {
    // Dedicated Town Church -> Cathedral at Lv 3
    const nW = level >= 3 ? 0.72 : 0.58;
    const nH = level >= 2 ? 0.54 : 0.46;
    const nave = new THREE.Mesh(new THREE.BoxGeometry(nW, nH, 0.74), wallMat);
    nave.position.set(0, y0 + nH * 0.5, 0.02);
    nave.castShadow = true;
    addInk(nave);
    group.add(nave);

    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.34, 4), roofTerracotta);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.scale.set(nW / 0.56, 1, 1.2);
    naveRoof.position.set(0, y0 + nH + 0.17, 0.02);
    naveRoof.castShadow = true;
    addInk(naveRoof);
    group.add(naveRoof);
    snowCap = addSnowCap(group, y0 + nH + 0.26, nW * 1.35, 0.96);

    for (const x of [-nW * 0.42, nW * 0.42]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.1, nH * 0.75, 0.13), stoneMat);
      buttress.position.set(x, y0 + nH * 0.38, 0.37);
      addInk(buttress, { soft: true });
      group.add(buttress);
      const sideWin = makeArchedWindow(0.09, 0.18, winMat, stoneMat, null);
      sideWin.position.set(x, y0 + nH * 0.52, 0.36);
      group.add(sideWin);
    }

    if (level >= 3) {
      // Twin cathedral spires!
      for (const sx of [-0.24, 0.24]) {
        const tw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.2), stoneMat);
        tw.position.set(sx, y0 + nH + 0.16, 0.22);
        tw.castShadow = true;
        addInk(tw);
        group.add(tw);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 4), goldMat);
        sp.rotation.y = Math.PI / 4;
        sp.position.set(sx, y0 + nH + 0.68, 0.22);
        addInk(sp);
        group.add(sp);
        const cross = makeCross(0.1, winMat);
        cross.position.set(sx, sp.position.y + 0.27, 0.22);
        group.add(cross);
      }
      topMastY = y0 + nH + 0.98;
    } else {
      const steeple = new THREE.Mesh(new THREE.BoxGeometry(0.28, level >= 2 ? 0.48 : 0.36, 0.28), wallMat);
      steeple.position.set(0, y0 + nH + 0.18, 0.2);
      steeple.castShadow = true;
      addInk(steeple);
      group.add(steeple);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 4), roofSlate);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(0, y0 + nH + (level >= 2 ? 0.62 : 0.52), 0.2);
      addInk(spire);
      group.add(spire);
      const cross = makeCross(0.11, goldMat);
      cross.position.set(0, spire.position.y + 0.26, 0.2);
      group.add(cross);
      topMastY = y0 + nH + 0.9;
    }

    const rose = makeRoseWindow(0.11, stoneMat, winMat);
    rose.position.set(0, y0 + 0.34, 0.41);
    group.add(rose);
    const door = makeArchedWindow(0.18, 0.23, darkWoodMat, stoneMat, null);
    door.position.set(0, y0 + 0.12, 0.41);
    group.add(door);
  } else if (type === 'tower') {
    const lighthouse = ctx.h >= 6;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.48), stoneMat);
    base.position.y = y0 + 0.17;
    base.castShadow = true;
    addInk(base);
    group.add(base);

    const shaftH = level >= 3 ? 1.05 : level >= 2 ? 0.94 : 0.84;
    const shaft = new THREE.Mesh(
      lighthouse ? new THREE.CylinderGeometry(0.18, 0.25, shaftH, 8) : new THREE.BoxGeometry(0.36, shaftH, 0.36),
      lighthouse ? wallMat : stoneMat,
    );
    shaft.position.y = y0 + 0.32 + shaftH * 0.5;
    shaft.castShadow = true;
    addInk(shaft);
    group.add(shaft);

    if (lighthouse) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.23, 0.16, 8), roofTerracotta);
      band.position.y = y0 + 0.32 + shaftH * 0.5;
      group.add(band);
      const band2 = band.clone();
      band2.position.y = y0 + 0.32 + shaftH * 0.16;
      group.add(band2);

      const lanternRoom = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 8), winMat);
      lanternRoom.position.y = y0 + 0.32 + shaftH + 0.1;
      addInk(lanternRoom, { soft: true });
      group.add(lanternRoom);

      const galleryY = y0 + 0.32 + shaftH;
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 4, 12), darkWoodMat);
      rail.rotation.x = -Math.PI / 2;
      rail.position.set(0, galleryY, 0);
      addInk(rail, { soft: true });
      group.add(rail);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.1, 0.018), darkWoodMat);
        post.position.set(Math.cos(a) * 0.2, galleryY - 0.04, Math.sin(a) * 0.2);
        group.add(post);
      }

      const dome = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.24, 8), roofTerracotta);
      dome.position.y = y0 + 0.32 + shaftH + 0.32;
      addInk(dome);
      group.add(dome);

      const beacon = new THREE.Group();
      beacon.position.y = y0 + 0.32 + shaftH + 0.1;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 1.9, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffe48a, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.x = 0.95;
      beacon.add(beam);
      beacon.visible = false;
      group.add(beacon);
      anim.beacon = beacon;
      snowCap = addSnowCap(group, y0 + 0.32 + shaftH + 0.4, 0.48, 0.48);
      topMastY = y0 + 0.32 + shaftH + 0.46;
    } else {
      for (const [rx, rz, ry] of [[0, 0.19, 0], [0, -0.19, Math.PI], [0.19, 0, Math.PI / 2], [-0.19, 0, -Math.PI / 2]]) {
        const dial = makeClockFace(0.095, winMat, darkWoodMat);
        dial.position.set(rx, y0 + 0.32 + shaftH * 0.74, rz);
        dial.rotation.y = ry;
        group.add(dial);
      }
      const belfry = makeArchedWindow(0.12, 0.18, darkWoodMat, stoneMat, null);
      belfry.position.set(0, y0 + 0.32 + shaftH * 0.45, 0.2);
      group.add(belfry);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 4), roofSlate);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = y0 + 0.32 + shaftH + 0.21;
      spire.castShadow = true;
      addInk(spire);
      group.add(spire);
      const finial = makeCross(0.09, goldMat);
      finial.position.y = spire.position.y + 0.25;
      group.add(finial);
      snowCap = addSnowCap(group, y0 + 0.32 + shaftH + 0.32, 0.56, 0.56);
      topMastY = y0 + 0.32 + shaftH + 0.44;
    }
  } else if (type === 'harbor') {
    const waterPad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.84), toonMat('#6daec2', { transparent: true, opacity: 0.88 }));
    waterPad.position.y = y0 + 0.025;
    group.add(waterPad);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.48), woodMat);
    pier.position.set(0, y0 + 0.1, -0.14);
    pier.castShadow = true;
    addInk(pier, { soft: true });
    group.add(pier);

    const shed = new THREE.Mesh(new THREE.BoxGeometry(0.42, level >= 2 ? 0.38 : 0.3, 0.34), toonMat('#7da4b8'));
    shed.position.set(-0.14, y0 + 0.3, -0.16);
    shed.castShadow = true;
    addInk(shed);
    group.add(shed);
    const sRoof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.2, 4), roofTerracotta);
    sRoof.rotation.y = Math.PI / 4;
    sRoof.position.set(-0.14, y0 + (level >= 2 ? 0.59 : 0.53), -0.16);
    addInk(sRoof);
    group.add(sRoof);

    // Moored skiff alongside pier
    const skiff = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.16), toonMat('#d49e66'));
    skiff.position.set(0.1, y0 + 0.07, 0.22);
    addInk(skiff, { soft: true });
    group.add(skiff);

    for (const bx of [-0.3, 0.3]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 6), darkWoodMat);
      bollard.position.set(bx, y0 + 0.14, 0.1);
      addInk(bollard, { soft: true });
      group.add(bollard);
    }
    const harborFlag = makeBanner(roofTerracotta, darkWoodMat);
    harborFlag.position.set(0.3, y0 + 0.16, -0.28);
    group.add(harborFlag);

    if (level >= 2) {
      const crane = new THREE.Group();
      crane.position.set(0.24, y0 + 0.14, -0.1);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.44, 6), darkWoodMat);
      mast.position.y = 0.22;
      const jib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.035), darkWoodMat);
      jib.position.set(0.12, 0.42, 0);
      jib.rotation.z = 0.22;
      crane.add(mast, jib);
      group.add(crane);
      anim.crane = crane;
    }
    if (level >= 3) {
      const beaconPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.44, 6), wallMat);
      beaconPost.position.set(0.3, y0 + 0.34, -0.28);
      addInk(beaconPost, { soft: true });
      group.add(beaconPost);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), winMat);
      lantern.position.set(0.3, y0 + 0.59, -0.28);
      group.add(lantern);
    }
    topMastY = y0 + 0.72;
  } else if (type === 'port') {
    const quay = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.54), stoneMat);
    quay.position.set(0, y0 + 0.06, -0.14);
    quay.receiveShadow = true;
    addInk(quay, { soft: true });
    group.add(quay);

    const water = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.34), toonMat('#5e9db5', { transparent: true, opacity: 0.9 }));
    water.position.set(0, y0 + 0.025, 0.25);
    group.add(water);

    const wh = level >= 3 ? 0.52 : level >= 2 ? 0.44 : 0.36;
    const warehouse = new THREE.Mesh(new THREE.BoxGeometry(0.6, wh, 0.42), toonMat('#d9ccb4'));
    warehouse.position.set(-0.08, y0 + 0.12 + wh * 0.5, -0.15);
    warehouse.castShadow = true;
    addInk(warehouse);
    group.add(warehouse);

    const wRoof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.24, 4), roofSlate);
    wRoof.rotation.y = Math.PI / 4;
    wRoof.scale.set(1.25, 1, 0.9);
    wRoof.position.set(-0.08, y0 + 0.12 + wh + 0.12, -0.15);
    addInk(wRoof);
    group.add(wRoof);
    snowCap = addSnowCap(group, y0 + 0.12 + wh + 0.2, 0.9, 0.65);

    // Cargo crates
    for (const [cx, cy, col] of [[0.22, 0.18, '#e2823c'], [0.3, 0.18, '#7d9c53'], [0.26, 0.28, '#7da8c9']]) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.11), toonMat(col));
      crate.position.set(cx, y0 + cy, 0.02);
      addInk(crate, { soft: true });
      group.add(crate);
    }

    const portFlag = makeBanner(roofSlate, darkWoodMat);
    portFlag.position.set(0.28, y0 + 0.14, -0.22);
    group.add(portFlag);
    for (const bx of [-0.28, 0.28]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 6), darkWoodMat);
      bollard.position.set(bx, y0 + 0.16, 0.16);
      addInk(bollard, { soft: true });
      group.add(bollard);
    }

    const crane = new THREE.Group();
    crane.position.set(0.28, y0 + 0.12, -0.22);
    const cTower = new THREE.Mesh(new THREE.BoxGeometry(0.08, level >= 2 ? 0.66 : 0.52, 0.08), toonMat('#c95648'));
    cTower.position.y = level >= 2 ? 0.33 : 0.26;
    const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.05), toonMat('#c95648'));
    cArm.position.set(0.12, level >= 2 ? 0.64 : 0.5, 0.08);
    cArm.rotation.y = -0.5;
    crane.add(cTower, cArm);
    group.add(crane);
    anim.crane = crane;

    if (level >= 3) {
      const customs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), wallMat);
      customs.position.set(-0.24, y0 + 0.12 + wh + 0.16, -0.15);
      addInk(customs, { soft: true });
      group.add(customs);
    }
    topMastY = y0 + 0.12 + wh + 0.36;
  } else if (type === 'townhall') {
    const h = level >= 3 ? 0.72 : level >= 2 ? 0.58 : 0.46;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.76, h, 0.58), toonMat('#d88464'));
    hall.position.y = y0 + h * 0.5;
    hall.castShadow = true;
    addInk(hall);
    group.add(hall);

    for (const px of [-0.24, -0.08, 0.08, 0.24]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 6), wallMat);
      col.position.set(px, y0 + 0.17, 0.32);
      group.add(col);
    }
    for (const px of [-0.16, 0, 0.16]) {
      const w = makeArchedWindow(0.1, 0.16, winMat, wallMat, null);
      w.position.set(px, y0 + 0.2, 0.31);
      group.add(w);
    }
    const pediment = makeGableRoof(0.66, 0.16, 0.14, wallMat, stoneMat, wallMat);
    pediment.position.set(0, y0 + h - 0.02, 0.3);
    group.add(pediment);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 4), roofSlate);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.2, 1, 0.92);
    roof.position.y = y0 + h + 0.15;
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + h + 0.24, 1.04, 0.82);

    if (level >= 2) {
      const clock = makeClockFace(0.08, winMat, darkWoodMat);
      clock.position.set(0, y0 + h - 0.04, 0.32);
      group.add(clock);
    }
    if (level >= 3) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
      dome.position.y = y0 + h + 0.22;
      addInk(dome, { soft: true });
      group.add(dome);
      const crown = makeCross(0.1, goldMat);
      crown.position.y = dome.position.y + 0.28;
      group.add(crown);
    }
    topMastY = y0 + h + 0.5;
  } else if (type === 'firehouse') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, level >= 2 ? 0.5 : 0.44, 0.58), toonMat('#c95648'));
    body.position.y = y0 + (level >= 2 ? 0.25 : 0.22);
    body.castShadow = true;
    addInk(body);
    group.add(body);

    const door = makeArchedWindow(0.26, 0.27, toonMat('#efe5d2'), toonMat('#f7f1e5'), null);
    door.position.set(-0.1, y0 + 0.14, 0.31);
    addInk(door, { soft: true });
    group.add(door);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.28, 4), roofSlate);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = y0 + (level >= 2 ? 0.64 : 0.58);
    addInk(roof);
    group.add(roof);

    const tw = new THREE.Mesh(new THREE.BoxGeometry(0.22, level >= 3 ? 0.56 : 0.4, 0.22), toonMat('#c95648'));
    tw.position.set(0.22, y0 + (level >= 3 ? 0.64 : 0.52), -0.1);
    addInk(tw);
    group.add(tw);

    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 7), goldMat);
    bell.position.set(0.22, y0 + (level >= 3 ? 0.96 : 0.76), -0.1);
    group.add(bell);
    anim.bell = bell;
    const bellArch = makeArchedWindow(0.16, 0.2, darkWoodMat, wallMat, null);
    bellArch.position.set(0.22, bell.position.y - 0.04, 0.025);
    group.add(bellArch);
    const ladder = makeLadder(0.13, level >= 3 ? 0.5 : 0.36, darkWoodMat);
    ladder.position.set(0.22, y0 + 0.22, 0.03);
    group.add(ladder);

    if (level >= 2) {
      // Parked red fire cart
      const cart = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.16), toonMat('#e24d3b'));
      cart.position.set(0.18, y0 + 0.09, 0.36);
      addInk(cart, { soft: true });
      group.add(cart);
    }
    topMastY = y0 + 1.05;
  } else if (type === 'seedstore') {
    const shed = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.54), woodMat);
    shed.position.set(-0.1, y0 + 0.22, 0.04);
    shed.castShadow = true;
    addInk(shed);
    group.add(shed);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.26, 4), roofTerracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-0.1, y0 + 0.57, 0.04);
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + 0.64, 0.72, 0.72);

    // Tall grain/seed silo(s)
    const siloH = level >= 3 ? 0.84 : level >= 2 ? 0.7 : 0.56;
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, siloH, 8), wallMat);
    silo.position.set(0.25, y0 + siloH * 0.5, -0.1);
    silo.castShadow = true;
    addInk(silo, { soft: true });
    group.add(silo);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), roofTerracotta);
    dome.position.set(0.25, y0 + siloH, -0.1);
    addInk(dome, { soft: true });
    group.add(dome);

    if (level >= 3) {
      const silo2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.74, 8), wallMat);
      silo2.position.set(0.25, y0 + 0.37, 0.2);
      addInk(silo2, { soft: true });
      group.add(silo2);
      const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), roofTerracotta);
      dome2.position.set(0.25, y0 + 0.74, 0.2);
      group.add(dome2);
    }

    // Seed sacks out front
    for (const sx of [-0.22, -0.06]) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), toonMat('#e8dbc4'));
      sack.scale.set(1, 1.2, 0.9);
      sack.position.set(sx, y0 + 0.07, 0.36);
      addInk(sack, { soft: true });
      group.add(sack);
    }
    topMastY = y0 + siloH + 0.2;
  } else if (type === 'feeder') {
    const trough = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), darkWoodMat);
    trough.position.set(0, y0 + 0.07, 0.22);
    addInk(trough, { soft: true });
    group.add(trough);
    const grain = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.16), toonMat('#e9c34a'));
    grain.position.set(0, y0 + 0.13, 0.22);
    group.add(grain);

    const barn = new THREE.Mesh(new THREE.BoxGeometry(0.64, level >= 2 ? 0.44 : 0.36, 0.44), toonMat('#b88856'));
    barn.position.set(0, y0 + (level >= 2 ? 0.22 : 0.18), -0.12);
    barn.castShadow = true;
    addInk(barn);
    group.add(barn);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.3, 4), roofSage);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.95);
    roof.position.set(0, y0 + (level >= 2 ? 0.59 : 0.51), -0.12);
    addInk(roof);
    group.add(roof);
    snowCap = addSnowCap(group, y0 + (level >= 2 ? 0.68 : 0.6), 0.85, 0.72);

    if (level >= 2) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 7), toonMat('#e0c07a'));
      bale.rotation.z = Math.PI / 2;
      bale.position.set(-0.32, y0 + 0.11, 0.18);
      addInk(bale, { soft: true });
      group.add(bale);
    }
    if (level >= 3) {
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.11, 6), goldMat);
      bell.position.set(0, y0 + 0.78, -0.12);
      group.add(bell);
    }
    topMastY = y0 + 0.85;
  }

  if (['stall', 'cafe', 'shop', 'inn', 'townhall', 'firehouse'].includes(type)) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.13), stoneMat);
    step.position.set(0, y0 + 0.012, 0.44);
    addInk(step, { soft: true });
    group.add(step);

    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 5), darkWoodMat);
    signPost.position.set(0.34, y0 + 0.12, 0.42);
    group.add(signPost);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.025), roofTerracotta);
    sign.position.set(0.34, y0 + 0.24, 0.43);
    addInk(sign, { soft: true });
    group.add(sign);
    const signDot = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), goldMat);
    signDot.position.set(0.34, y0 + 0.24, 0.45);
    group.add(signDot);
  }

  if (['stall', 'cafe', 'shop', 'inn'].includes(type)) {
    const joinMask = ctx.marketMask || ctx.joinedMask || 0;
    const canopyY = y0 + 0.62;
    const canopyMat = toonMat(themePal.roof);
    const trimMat = toonMat(themePal.trim);
    const arms = [
      [1, 0, -0.48, 0.8, 0.46],
      [2, 0.48, 0, 0.46, 0.8],
      [4, 0, 0.48, 0.8, 0.46],
      [8, -0.48, 0, 0.46, 0.8],
    ];
    for (const [bit, px, pz, bw, bd] of arms) {
      if (!(joinMask & bit)) continue;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, bd), canopyMat);
      bridge.position.set(px, canopyY, pz);
      addInk(bridge, { soft: true });
      group.add(bridge);

      for (let i = -1; i <= 1; i++) {
        const stripe = new THREE.Mesh(
          bit & 2 || bit & 8
            ? new THREE.BoxGeometry(bw * 0.9, 0.014, bd * 0.16)
            : new THREE.BoxGeometry(bw * 0.16, 0.014, bd * 0.9),
          trimMat,
        );
        stripe.position.set(
          px + (bit & 2 || bit & 8 ? 0 : i * bw * 0.25),
          canopyY + 0.04,
          pz + (bit & 2 || bit & 8 ? i * bd * 0.25 : 0),
        );
        group.add(stripe);
      }

      if (bit === 2 || bit === 4) {
        const badge = makeSign(canopyMat, goldMat);
        badge.position.set(bit === 2 ? 0.52 : 0, canopyY + 0.02, bit === 4 ? 0.52 : 0);
        group.add(badge);
      }
    }
  }

  addStreetDetails(group, type, y0, { stoneMat, woodMat, darkWoodMat, roofTerracotta, goldMat, winMat });

  if (level >= 3) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 5), goldMat);
    mast.position.set(0, topMastY, type === 'chapel' ? -0.14 : 0);
    group.add(mast);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), toonMat('#f5cb5c'));
    finial.position.set(0, topMastY + 0.11, type === 'chapel' ? -0.14 : 0);
    group.add(finial);
  }

  if (LANDMARK_STACK_TYPES.has(type)) {
    const extra = Math.max(0, Math.min(4, (ctx.floors || 1) - 1));
    if (extra > 0) {
      const upper = new THREE.Group();
      for (const child of [...group.children]) {
        if (child !== pad && child !== glowDisc) upper.add(child);
      }
      upper.position.y = extra * 0.34;
      group.add(upper);
      addLandmarkStack(group, type, extra, y0, { stoneMat, wallMat, darkWoodMat, winMat });
    }
  }

  glowDisc = makeGlowDisc(0.76);
  glowDisc.position.y = 0.025;
  group.add(glowDisc);

  return { group, anim, snowCap, glowDisc };
}

/* Masses are boxes, so every run must be its own rectangle: an L cluster that
 * flood-fills into one blob would build a solid block across the notch. */
function rectPartition(cells) {
  const byKey = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));
  const used = new Set();
  const rects = [];
  const free = (x, y) => byKey.has(`${x},${y}`) && !used.has(`${x},${y}`);
  for (const cell of [...cells].sort((a, b) => a.y - b.y || a.x - b.x)) {
    if (used.has(`${cell.x},${cell.y}`)) continue;
    let x1 = cell.x;
    while (free(x1 + 1, cell.y)) x1 += 1;
    let y1 = cell.y;
    for (;;) {
      let full = true;
      for (let x = cell.x; x <= x1; x++) if (!free(x, y1 + 1)) { full = false; break; }
      if (!full) break;
      y1 += 1;
    }
    const rect = [];
    for (let y = cell.y; y <= y1; y++) {
      for (let x = cell.x; x <= x1; x++) {
        used.add(`${x},${y}`);
        rect.push(byKey.get(`${x},${y}`));
      }
    }
    rects.push(rect);
  }
  return rects;
}

/* Which wall a cell shows its face on: the first free side, starting from the
 * cluster's own rotation so the front follows the building around. */
function pickFrontSide(full, sides, rotation = 0) {
  const rot = (((Number(rotation) || 0) % 360) + 360) % 360;
  const dirs = ['s', 'e', 'n', 'w'];
  const start = Math.round(rot / 90) % 4;
  for (let i = 0; i < 4; i++) {
    const side = dirs[(start + i) % 4];
    if (full.includes(side)) return side;
  }
  return sides[0].side;
}

function heightRuns(cells, heightOf) {
  const groups = new Map();
  for (const cell of cells) {
    const h = heightOf(cell).toFixed(3);
    if (!groups.has(h)) groups.set(h, []);
    groups.get(h).push(cell);
  }
  return [...groups.values()].flatMap(rectPartition);
}

export function makeRowHouse3D(cells, lead, winMat, seasonIdx) {
  const group = new THREE.Group();
  const anim = {};
  const winter = seasonIdx === 3;
  const floorH = 0.34;
  const heightOf = (c) => c.floors * floorH;
  const byKey = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));
  const runs = heightRuns(cells, heightOf);
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const w = maxX - minX + 0.94;
  const d = maxY - minY + 0.94;
  const padH = Math.max(...cells.map((c) => (c.level >= 3 ? 0.1 : c.level >= 2 ? 0.08 : 0.04)));
  const y0 = padH;
  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const woodMat = patternMat('#9c7c58', 'timber');
  const darkWoodMat = patternMat('#6e553e', 'timber');
  const snowGroup = new THREE.Group();

  for (const rect of rectPartition(cells)) {
    const rMinX = Math.min(...rect.map((c) => c.x));
    const rMaxX = Math.max(...rect.map((c) => c.x));
    const rMinY = Math.min(...rect.map((c) => c.y));
    const rMaxY = Math.max(...rect.map((c) => c.y));
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(rMaxX - rMinX + 0.98, padH, rMaxY - rMinY + 0.98),
      stoneMat,
    );
    pad.position.set(
      (rMinX + rMaxX) * 0.5 - lead.x,
      padH * 0.5,
      (rMinY + rMaxY) * 0.5 - lead.y,
    );
    pad.receiveShadow = true;
    addInk(pad, { soft: true });
    group.add(pad);
  }
  group.add(snowGroup);

  function placeSide(mesh, side, off, y, x, z, out = 0) {
    const edge = 0.505 + out;
    if (side === 's') mesh.position.set(x + off, y, z + edge);
    else if (side === 'n') {
      mesh.position.set(x - off, y, z - edge);
      mesh.rotation.y = Math.PI;
    } else if (side === 'e') {
      mesh.position.set(x + edge, y, z + off);
      mesh.rotation.y = Math.PI / 2;
    } else {
      mesh.position.set(x - edge, y, z - off);
      mesh.rotation.y = -Math.PI / 2;
    }
    group.add(mesh);
  }

  for (const run of runs) {
    const h = heightOf(run[0]);
    const floors = Math.round(h / floorH);
    const lvl = Math.max(...run.map((c) => c.level));
    const runMinX = Math.min(...run.map((c) => c.x));
    const runMaxX = Math.max(...run.map((c) => c.x));
    const runMinY = Math.min(...run.map((c) => c.y));
    const runMaxY = Math.max(...run.map((c) => c.y));
    const rcx = (runMinX + runMaxX) * 0.5 - lead.x;
    const rcz = (runMinY + runMaxY) * 0.5 - lead.y;
    const rw = runMaxX - runMinX + 0.94;
    const rd = runMaxY - runMinY + 0.94;
    const alongX = rw >= rd;
    const theme = BLOCK_PALETTES[run[0].palette % BLOCK_PALETTES.length];
    const runWallMat = patternMat(winter ? '#f2eee4' : theme.wall, 'plaster');
    const runRoofMat = patternMat(winter ? '#d2dce0' : theme.roof, 'shingles');
    const bandMat = patternMat(theme.trim, 'stone');

    const body = new THREE.Mesh(new THREE.BoxGeometry(rw, h, rd), runWallMat);
    body.position.set(rcx, y0 + h * 0.5, rcz);
    body.castShadow = true;
    body.receiveShadow = true;
    addInk(body);
    group.add(body);

    for (let f = 1; f < floors; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.03, 0.026, rd + 0.03), bandMat);
      band.position.set(rcx, y0 + f * floorH, rcz);
      group.add(band);
    }

    for (const cell of run) {
      const x = cell.x - lead.x;
      const z = cell.y - lead.y;
      const pal = BLOCK_PALETTES[cell.palette % BLOCK_PALETTES.length];
      const wallMat = patternMat(winter ? '#f2eee4' : pal.wall, 'plaster');
      const trimMat = toonMat(pal.trim);
      const coverMat = patternMat(winter ? '#d2dce0' : pal.roof, 'shingles');
      const rand = rng32((cell.x * 73856093) ^ (cell.y * 19349663) ^ 0x51a7e);
      const arched = rand() < 0.42;
      const shutterMat = rand() < 0.55 ? darkWoodMat : null;
      const flowerBox = rand() < 0.45;
      const bayWindow = rand() < 0.3;
      const turret = rand() < 0.22 && cell.floors >= 2;
      const banner = rand() < 0.22 && cell.level >= 2;
      const sides = [
        ['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0],
      ].map(([side, dx, dy]) => {
        const next = byKey.get(`${cell.x + dx},${cell.y + dy}`);
        const from = next ? heightOf(next) : 0;
        return from + 0.001 < h ? { side, from } : null;
      }).filter(Boolean);
      if (!sides.length) continue;

      for (const { side, from } of sides) {
        const stripH = h - from;
        const vertical = side === 'e' || side === 'w';
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(vertical ? 0.03 : 0.98, stripH, vertical ? 0.98 : 0.03),
          wallMat,
        );
        panel.position.set(
          x + (side === 'e' ? 0.495 : side === 'w' ? -0.495 : 0),
          y0 + (from + h) * 0.5,
          z + (side === 's' ? 0.495 : side === 'n' ? -0.495 : 0),
        );
        group.add(panel);
      }

      const full = sides.filter((s) => s.from === 0).map((s) => s.side);
      const front = pickFrontSide(full, sides, cell.rotation || 0);

      if (full.includes(front)) {
        const door = arched
          ? makeArchedWindow(0.16, 0.26, darkWoodMat, trimMat, null)
          : new THREE.Group();
        if (!arched) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.27, 0.02), trimMat);
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.03), darkWoodMat);
          panel.position.z = 0.02;
          door.add(frame, panel);
        }
        placeSide(door, front, 0, y0 + 0.15, x, z);
        addInk(door);
        for (const off of [-0.47, 0.47]) {
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, h, 0.035), trimMat);
          placeSide(seam, front, off, y0 + h * 0.5, x, z);
        }
      }

      for (const { side, from } of sides) {
        const firstF = Math.ceil((from + 0.02) / floorH);
        for (let f = firstF; f < floors; f++) {
          const y = y0 + f * floorH + 0.19;
          if (y - 0.09 < y0 + from || y + 0.09 > y0 + h) continue;
          const offs = side === front ? [-0.23, 0.23] : [0];
          for (const off of offs) {
            const win = arched
              ? makeArchedWindow(0.115, 0.135, winMat, darkWoodMat, shutterMat)
              : makeWindow(0.115, 0.125, winMat, darkWoodMat, shutterMat);
            placeSide(win, side, off, y, x, z);
            if (flowerBox && side === front && f === 0 && off > 0) {
              const box = makeFlowerBox(woodMat, toonMat(pal.roof));
              placeSide(box, side, off, y - 0.11, x, z);
            }
          }
        }
      }

      if (cell.level >= 2 && full.includes(front)) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.14), coverMat);
        awning.rotation.x = 0.24;
        addInk(awning, { soft: true });
        placeSide(awning, front, 0, y0 + 0.29, x, z, 0.055);
      }
      if (cell.level >= 3 && full.includes(front) && cell.floors > 1) {
        const balc = makeBalcony(0.34, 0.1, darkWoodMat, woodMat);
        placeSide(balc, front, 0, y0 + floorH + 0.02, x, z, 0.055);
      }

      if (full.includes(front)) {
        if (bayWindow) {
          const bay = makeBayWindow(0.2, 0.24, 0.16, wallMat, winMat, darkWoodMat, coverMat);
          placeSide(bay, front, 0.32, y0 + 0.2, x, z);
        }
        if (banner) {
          const flag = makeBanner(coverMat, trimMat);
          placeSide(flag, front, -0.36, y0 + 0.44, x, z);
        }
      }
      if (turret && full.includes(front)) {
        const tur = makeTurret(0.11, h + 0.3, wallMat, coverMat, winMat);
        tur.position.set(
          front === 'e' ? x + 0.62 : front === 'w' ? x - 0.62 : x + 0.42,
          y0,
          front === 's' ? z + 0.62 : front === 'n' ? z - 0.62 : z + 0.42,
        );
        group.add(tur);
      }
    }

    const roofH = lvl >= 3 ? 0.42 : 0.34;
    const roof = makeGableRoof(
      alongX ? rw + 0.1 : rd + 0.1,
      alongX ? rd + 0.1 : rw + 0.1,
      roofH,
      runRoofMat,
      toonMat(winter ? '#d2dce0' : theme.trim),
      runWallMat,
    );
    roof.position.set(rcx, y0 + h, rcz);
    if (!alongX) roof.rotation.y = Math.PI / 2;
    group.add(roof);

    run.forEach((cell, ci) => {
      if (ci % 2) return;
      const x = cell.x - lead.x;
      const z = cell.y - lead.y;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), stoneMat);
      chim.position.set(
        alongX ? x + 0.2 : rcx - rw * 0.22,
        y0 + h + roofH * 0.45,
        alongX ? rcz - rd * 0.22 : z + 0.2,
      );
      addInk(chim, { soft: true });
      group.add(chim);
      if ((cell.x + cell.y) % 2 === 0) {
        const pots = makeChimneyPots(stoneMat);
        pots.position.copy(chim.position);
        pots.position.y += 0.13;
        group.add(pots);
      }
      if (cell.level >= 2) {
        const dormer = makeDormer(runWallMat, runRoofMat, winMat);
        dormer.position.set(
          alongX ? x : rcx + rw * 0.22,
          y0 + h + 0.02,
          alongX ? rcz + rd * 0.22 : z,
        );
        if (!alongX) dormer.rotation.y = Math.PI / 2;
        group.add(dormer);
      }
    });
    addSnowCap(snowGroup, y0 + h + roofH + 0.06, Math.max(rw, rd) * 1.16, Math.min(rw, rd) * 1.2);
  }

  const glowDisc = makeGlowDisc(Math.max(w, d) * 0.64);
  glowDisc.position.y = 0.025;
  group.add(glowDisc);
  return { group, anim, snowCap: snowGroup, glowDisc };
}

export function makeMarketRow3D(cells, lead, winMat, seasonIdx) {
  const group = new THREE.Group();
  const anim = {};
  let snowCap = null;
  let glowDisc = null;
  const winter = seasonIdx === 3;
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const w = maxX - minX + 0.94;
  const d = maxY - minY + 0.94;
  const level = Math.max(...cells.map((c) => c.level));
  const y0 = 0.04;
  const occupied = new Set(cells.map((c) => `${c.x},${c.y}`));
  const themeCell = cells.find((c) => c.type !== 'stall') || cells[0];
  const theme = BLOCK_PALETTES[themeCell.palette % BLOCK_PALETTES.length];
  const stallOnly = cells.every((c) => c.type === 'stall');

  const stoneMat = patternMat(winter ? '#dad7ce' : '#d8cbb2', 'stone');
  const woodMat = patternMat('#9c7c58', 'timber');
  const darkWoodMat = patternMat('#6e553e', 'timber');
  const goldMat = toonMat('#e2b84a');
  const wallMat = patternMat(winter ? '#f2eee4' : theme.wall, 'plaster');
  const roofMat = patternMat(winter ? '#d2dce0' : theme.roof, 'shingles');
  const trimMat = toonMat(theme.trim);

  for (const rect of rectPartition(cells)) {
    const rMinX = Math.min(...rect.map((c) => c.x));
    const rMaxX = Math.max(...rect.map((c) => c.x));
    const rMinY = Math.min(...rect.map((c) => c.y));
    const rMaxY = Math.max(...rect.map((c) => c.y));
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(rMaxX - rMinX + 0.98, y0, rMaxY - rMinY + 0.98),
      stoneMat,
    );
    pad.position.set(
      (rMinX + rMaxX) * 0.5 - lead.x,
      y0 * 0.5,
      (rMinY + rMaxY) * 0.5 - lead.y,
    );
    pad.receiveShadow = true;
    addInk(pad, { soft: true });
    group.add(pad);
  }

  if (stallOnly) {
    /* One stall per maximal rectangle: an L or a vertical run would otherwise
     * build a single counter that overhangs the tiles it does not own. */
    for (const rect of rectPartition(cells)) {
      const rMinX = Math.min(...rect.map((c) => c.x));
      const rMaxX = Math.max(...rect.map((c) => c.x));
      const rMinY = Math.min(...rect.map((c) => c.y));
      const rMaxY = Math.max(...rect.map((c) => c.y));
      const cols = rMaxX - rMinX + 1;
      const rows = rMaxY - rMinY + 1;
      const alongX = cols >= rows;
      const longCells = alongX ? cols : rows;
      const len = (alongX ? cols : rows) - 0.06;
      const rot = (((Number(rect[0]?.rotation) || 0) % 360) + 360) % 360;
      const stallPivot = new THREE.Group();
      stallPivot.position.set((rMinX + rMaxX) * 0.5 - lead.x, 0, (rMinY + rMaxY) * 0.5 - lead.y);

      const counter = new THREE.Mesh(new THREE.BoxGeometry(len - 0.02, 0.22, 0.44), woodMat);
      counter.position.set(0, y0 + 0.11, 0.05);
      counter.castShadow = true;
      addInk(counter, { soft: true });
      stallPivot.add(counter);

      const longOf = (cell) => (alongX ? cell.x - rMinX : cell.y - rMinY) - (longCells - 1) * 0.5;
      for (const cell of rect) {
        const lx = longOf(cell);
        for (const px of [-0.36, 0.36]) {
          for (const pz of [-0.14, 0.22]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.045), darkWoodMat);
            post.position.set(lx + px, y0 + 0.24, pz);
            stallPivot.add(post);
          }
        }
        for (let g = -1; g <= 1; g++) {
          const goods = new THREE.Mesh(
            new THREE.SphereGeometry(0.065, 6, 5),
            toonMat(['#e2823c', '#7d9c53', '#e9c34a'][((cell.x + g + 9) % 3)]),
          );
          goods.position.set(lx + g * 0.18, y0 + 0.25, 0.06);
          stallPivot.add(goods);
        }
      }

      const stripeCols = ['#e8a84a', '#fbf5e7', '#d4535f', '#fbf5e7'];
      const segW = len / (rect.length * 4);
      for (let i = 0; i < rect.length * 4; i++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.05, 0.54), toonMat(stripeCols[i % 4]));
        strip.position.set(-len * 0.5 + segW * (i + 0.5), y0 + 0.51, 0.04);
        strip.rotation.x = 0.16;
        strip.castShadow = true;
        addInk(strip, { soft: true });
        stallPivot.add(strip);
      }
      for (let i = 0; i < rect.length * 3; i++) {
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 3), toonMat(i % 2 ? '#e9c34a' : '#d4535f'));
        flag.rotation.x = Math.PI;
        flag.position.set(-len * 0.5 + (i + 0.5) * (len / (rect.length * 3)), y0 + 0.43, 0.28);
        stallPivot.add(flag);
      }

      if (cols === rows) stallPivot.rotation.y = (rot * Math.PI) / 180;
      else if (alongX) stallPivot.rotation.y = (rot === 180 || rot === 270) ? Math.PI : 0;
      else stallPivot.rotation.y = (rot === 180 || rot === 270) ? -Math.PI / 2 : Math.PI / 2;

      group.add(stallPivot);
    }
  } else {
    const byKey = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));
    const heightOfCell = (c) => {
      const floors = c.floors || 1;
      if (c.type === 'cafe') return 0.48 * floors;
      if (c.type === 'shop') return (0.48 + Math.max(0, c.level - 1) * 0.12) * floors;
      if (c.type === 'inn') return 0.36 + (c.level >= 3 ? 0.44 : 0.34);
      return 0.34;
    };
    const runs = heightRuns(cells, heightOfCell);
    const snowGroup = new THREE.Group();
    group.add(snowGroup);
    snowCap = snowGroup;

    function putFront(mesh, side, off, y, x, z, out = 0) {
      const edge = 0.505 + out;
      if (side === 's') mesh.position.set(x + off, y, z + edge);
      else if (side === 'n') {
        mesh.position.set(x - off, y, z - edge);
        mesh.rotation.y = Math.PI;
      } else if (side === 'e') {
        mesh.position.set(x + edge, y, z + off);
        mesh.rotation.y = Math.PI / 2;
      } else {
        mesh.position.set(x - edge, y, z - off);
        mesh.rotation.y = -Math.PI / 2;
      }
      group.add(mesh);
    }

    for (const run of runs) {
      const h = heightOfCell(run[0]);
      const lvl = Math.max(...run.map((c) => c.level));
      const runMinX = Math.min(...run.map((c) => c.x));
      const runMaxX = Math.max(...run.map((c) => c.x));
      const runMinY = Math.min(...run.map((c) => c.y));
      const runMaxY = Math.max(...run.map((c) => c.y));
      const rcx = (runMinX + runMaxX) * 0.5 - lead.x;
      const rcz = (runMinY + runMaxY) * 0.5 - lead.y;
      const rw = runMaxX - runMinX + 0.94;
      const rd = runMaxY - runMinY + 0.94;
      const alongX = rw >= rd;
      const runTheme = BLOCK_PALETTES[run[0].palette % BLOCK_PALETTES.length];
      const runWallMat = patternMat(winter ? '#f2eee4' : runTheme.wall, 'plaster');
      const runRoofMat = patternMat(winter ? '#d2dce0' : runTheme.roof, 'shingles');
      const runTrimMat = toonMat(runTheme.trim);

      const body = new THREE.Mesh(new THREE.BoxGeometry(rw, h, rd), runWallMat);
      body.position.set(rcx, y0 + h * 0.5, rcz);
      body.castShadow = true;
      body.receiveShadow = true;
      addInk(body);
      group.add(body);

      for (const cell of run) {
        const x = cell.x - lead.x;
        const z = cell.y - lead.y;
        const pal = BLOCK_PALETTES[cell.palette % BLOCK_PALETTES.length];
        const cWall = patternMat(winter ? '#f2eee4' : pal.wall, 'plaster');
        const cTrim = toonMat(pal.trim);
        const cRoof = patternMat(winter ? '#d2dce0' : pal.roof, 'shingles');
        const rand = rng32((cell.x * 73856093) ^ (cell.y * 19349663) ^ 0x201a7e);
        const arched = rand() < 0.48;
        const flowerBox = rand() < 0.5;
        const bayDetail = rand() < 0.32 && cell.type !== 'stall';
        const turretDetail = rand() < 0.22 && cell.type !== 'stall' && cell.floors > 1;
        const bannerDetail = rand() < 0.24 && cell.level >= 2;
        const sides = [
          ['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0],
        ].map(([side, dx, dy]) => {
          const next = byKey.get(`${cell.x + dx},${cell.y + dy}`);
          const from = next ? heightOfCell(next) : 0;
          return from + 0.001 < h ? { side, from } : null;
        }).filter(Boolean);
        if (!sides.length) continue;

        for (const { side, from } of sides) {
          const stripH = h - from;
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.98, stripH, 0.03), cWall);
          putFront(panel, side, 0, y0 + (from + h) * 0.5, x, z);
          if (from > 0 && stripH >= 0.3) {
            const win = makeWindow(0.11, 0.12, winMat, darkWoodMat, null);
            putFront(win, side, 0, y0 + from + stripH * 0.5, x, z);
          }
        }

        const full = sides.filter((s) => s.from === 0).map((s) => s.side);
        const front = pickFrontSide(full, sides, cell.rotation || 0);
        if (full.includes(front) && cell.type !== 'stall') {
          for (const off of [-0.47, 0.47]) {
            const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, h, 0.035), cTrim);
            putFront(seam, front, off, y0 + h * 0.5, x, z);
          }
        }

        if (cell.type === 'cafe') {
          const floors = cell.floors || 1;
          const win = arched
            ? makeArchedWindow(0.3, 0.18, winMat, darkWoodMat, null)
            : makeWindow(0.3, 0.16, winMat, darkWoodMat, null);
          putFront(win, front, 0, y0 + 0.22, x, z);
          if (flowerBox) {
            const box = makeFlowerBox(woodMat, toonMat(pal.roof));
            putFront(box, front, 0.22, y0 + 0.08, x, z);
          }
          const awning = makeAwning(0.62, 0.22, cRoof, cTrim);
          putFront(awning, front, 0, y0 + 0.34, x, z, 0.04);
          for (const off of [-0.18, 0.18]) {
            const tblGroup = new THREE.Group();
            const table = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 6), woodMat);
            table.position.y = 0.11;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5), darkWoodMat);
            leg.position.y = 0.055;
            tblGroup.add(table, leg);
            putFront(tblGroup, front, off, y0, x, z, 0.1);
          }
          for (let f = 1; f < floors; f++) {
            for (const off of [-0.22, 0.22]) {
              const upper = arched
                ? makeArchedWindow(0.16, 0.17, winMat, darkWoodMat, null)
                : makeWindow(0.16, 0.15, winMat, darkWoodMat, null);
              putFront(upper, front, off, y0 + f * 0.48 + 0.24, x, z);
            }
          }
        } else if (cell.type === 'shop') {
          const floors = cell.floors || 1;
          const door = arched
            ? makeArchedWindow(0.16, 0.28, darkWoodMat, cTrim, null)
            : new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.04), darkWoodMat);
          putFront(door, front, -0.18, y0 + 0.14, x, z);
          const bay = arched
            ? makeArchedWindow(0.26, 0.2, winMat, darkWoodMat, null)
            : makeWindow(0.26, 0.18, winMat, darkWoodMat, null);
          putFront(bay, front, 0.16, y0 + 0.2, x, z);
          if (flowerBox) {
            const box = makeFlowerBox(woodMat, toonMat(pal.roof));
            putFront(box, front, 0.16, y0 + 0.07, x, z);
          }
          const awning = makeAwning(0.58, 0.2, cRoof, cTrim);
          putFront(awning, front, 0, y0 + 0.4, x, z, 0.03);
          const sign = makeSign(cRoof, goldMat);
          putFront(sign, front, 0, y0 + 0.52, x, z);
          for (let f = 1; f < floors; f++) {
            for (const off of [-0.22, 0.22]) {
              const upper = arched
                ? makeArchedWindow(0.16, 0.17, winMat, darkWoodMat, null)
                : makeWindow(0.16, 0.15, winMat, darkWoodMat, null);
              putFront(upper, front, off, y0 + f * (h / floors) + 0.2, x, z);
            }
          }
        } else if (cell.type === 'inn') {
          const h2 = cell.level >= 3 ? 0.44 : 0.34;
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.04), darkWoodMat);
          putFront(door, front, 0, y0 + 0.12, x, z);
          for (const off of [-0.2, 0.2]) {
            const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.04), winMat);
            putFront(wTop, front, off, y0 + 0.36 + h2 * 0.5, x, z);
          }
          for (const off of [-0.34, 0.34]) {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(0.04, h2, 0.045), darkWoodMat);
            putFront(beam, front, off, y0 + 0.36 + h2 * 0.5, x, z);
          }
          const hangSign = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), goldMat);
          putFront(hangSign, front, 0.34, y0 + 0.34, x, z);
        } else {
          const counter = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.44), woodMat);
          putFront(counter, front, 0, y0 + 0.11, x, z, 0.04);
          for (let g = -1; g <= 1; g++) {
            const goods = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), toonMat(['#e2823c', '#7d9c53', '#e9c34a'][g + 1]));
            putFront(goods, front, g * 0.18, y0 + 0.25, x, z, 0.04);
          }
          const awning = makeAwning(0.9, 0.24, cRoof, cTrim);
          putFront(awning, front, 0, y0 + 0.5, x, z, 0.04);
        }

        if (full.includes(front) && cell.type !== 'stall') {
          if (bayDetail) {
            const bay = makeBayWindow(0.2, 0.24, 0.16, cWall, winMat, darkWoodMat, cRoof);
            putFront(bay, front, -0.32, y0 + 0.2, x, z);
          }
          if (bannerDetail) {
            const flag = makeBanner(cRoof, cTrim);
            putFront(flag, front, 0.38, y0 + 0.46, x, z);
          }
        }
        if (turretDetail && full.includes(front)) {
          const tur = makeTurret(0.1, h + 0.26, cWall, cRoof, winMat);
          tur.position.set(
            front === 'e' ? x + 0.62 : front === 'w' ? x - 0.62 : x + 0.42,
            y0,
            front === 's' ? z + 0.62 : front === 'n' ? z - 0.62 : z + 0.42,
          );
          group.add(tur);
        }
      }

      const roofH = lvl >= 3 ? 0.38 : 0.3;
      const roof = makeGableRoof(
        alongX ? rw + 0.08 : rd + 0.08,
        alongX ? rd + 0.08 : rw + 0.08,
        roofH,
        runRoofMat,
        runTrimMat,
        runWallMat,
      );
      roof.position.set(rcx, y0 + h, rcz);
      if (!alongX) roof.rotation.y = Math.PI / 2;
      group.add(roof);

      run.forEach((cell, ci) => {
        if (ci % 2 || cell.type === 'stall') return;
        const x = cell.x - lead.x;
        const z = cell.y - lead.y;
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), stoneMat);
        chim.position.set(alongX ? x + 0.2 : rcx - rw * 0.22, y0 + h + roofH * 0.45, alongX ? rcz - rd * 0.22 : z + 0.2);
        addInk(chim, { soft: true });
        group.add(chim);
        if ((cell.x + cell.y) % 2 === 0) {
          const pots = makeChimneyPots(stoneMat);
          pots.position.copy(chim.position);
          pots.position.y += 0.11;
          group.add(pots);
        }
        if (cell.level >= 2) {
          const dormer = makeDormer(runWallMat, runRoofMat, winMat);
          dormer.position.set(alongX ? x : rcx + rw * 0.22, y0 + h + 0.02, alongX ? rcz + rd * 0.22 : z);
          if (!alongX) dormer.rotation.y = Math.PI / 2;
          group.add(dormer);
        }
      });
      addSnowCap(snowGroup, y0 + h + roofH + 0.06, Math.max(rw, rd) * 1.1, Math.min(rw, rd) * 1.15);
    }
  }

  glowDisc = makeGlowDisc(Math.max(w, d) * 0.64);
  glowDisc.position.y = 0.025;
  group.add(glowDisc);
  return { group, anim, snowCap, glowDisc };
}

export function makeDamageOverlay3D() {
  const g = new THREE.Group();
  const boardMat = toonMat('#7a5b3e');
  for (const rot of [0.55, -0.55]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.05), boardMat);
    plank.position.set(0, 0.28, 0.36);
    plank.rotation.z = rot;
    addInk(plank, { soft: true });
    g.add(plank);
  }
  const puffs = [];
  const smokeMat = toonMat('#9aa0a6', { transparent: true, opacity: 0.55 });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), smokeMat);
    g.add(p);
    puffs.push({ mesh: p, phase: i / 3 });
  }
  return { group: g, puffs };
}

export function makeFire3D() {
  const g = new THREE.Group();
  const flames = [];
  const configs = [
    [0, 0, 0.22, 0.62, 0xf25c2a],
    [-0.14, 0.1, 0.16, 0.45, 0xf59d31],
    [0.14, -0.08, 0.15, 0.48, 0xffd24a],
    [0, 0.08, 0.12, 0.52, 0xffe484],
  ];
  for (const [fx, fz, r, h, col] of configs) {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 6),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }),
    );
    m.position.set(fx, h * 0.5 + 0.05, fz);
    g.add(m);
    flames.push({ mesh: m, baseH: h, phase: fx * 5 + fz * 3 });
  }
  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 7, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.45;
  g.add(hitbox);
  return { group: g, flames, hitbox };
}

export function makeWeddingArch3D() {
  const g = new THREE.Group();
  const whiteMat = toonMat('#fbf7f0');
  for (const sx of [-0.34, 0.34]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 6), whiteMat);
    col.position.set(sx, 0.36, 0);
    addInk(col, { soft: true });
    g.add(col);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 6, 12, Math.PI), whiteMat);
  arch.position.set(0, 0.72, 0);
  addInk(arch, { soft: true });
  g.add(arch);
  const cols = ['#e9a8b8', '#f5cb5c', '#fbf7f0'];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), toonMat(cols[i % cols.length]));
    fl.position.set(Math.cos(a) * 0.35, 0.72 + Math.sin(a) * 0.35, 0.02);
    g.add(fl);
  }
  return g;
}

export function makeBridge3D(ctx, seasonIdx) {
  const group = new THREE.Group();
  const wMat = toonMat(seasonIdx === 3 ? '#b8d4e3' : '#7cb8cb', { transparent: true, opacity: 0.88 });
  const woodMat = toonMat('#9c744c');
  const railMat = toonMat('#7d5a3a');

  const center = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), wMat);
  center.position.y = 0.015;
  group.add(center);

  const bMask = ctx.brookMask || 0;
  const pMask = ctx.pathMask || 0;
  const brookNS = Boolean((bMask & 1) || (bMask & 4));
  const brookEW = Boolean((bMask & 2) || (bMask & 8));
  const pathNS = Boolean((pMask & 1) || (pMask & 4));
  const pathEW = Boolean((pMask & 2) || (pMask & 8));

  const deckAlongX = pathEW || (brookNS && !pathNS && !brookEW);

  const bridgeGroup = new THREE.Group();
  if (!deckAlongX) bridgeGroup.rotation.y = Math.PI / 2;

  for (let i = -2; i <= 2; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.56), woodMat);
    const archY = 0.13 + (1 - Math.abs(i) / 3) * 0.09;
    plank.position.set(i * 0.18, archY, 0);
    plank.rotation.z = -i * 0.09;
    plank.castShadow = true;
    plank.receiveShadow = true;
    addInk(plank, { soft: true });
    bridgeGroup.add(plank);
  }

  for (const rz of [-0.25, 0.25]) {
    for (const px of [-0.36, 0, 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), railMat);
      post.position.set(px, px === 0 ? 0.28 : 0.22, rz);
      addInk(post, { soft: true });
      bridgeGroup.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.045), railMat);
    rail.position.set(0, 0.32, rz);
    addInk(rail, { soft: true });
    bridgeGroup.add(rail);
  }

  group.add(bridgeGroup);
  return { group, waterMesh: center };
}

export function makeWaterfall3D(drops, stepH, seasonIdx) {
  const group = new THREE.Group();
  const foam = [];
  const waterMat = toonMat(seasonIdx === 3 ? '#cde2ee' : '#8fd0e0', { transparent: true, opacity: 0.86 });
  const foamMat = toonMat('#f7fbff', { transparent: true, opacity: 0.9 });

  const edges = [
    ['n', 0, -0.5, 0],
    ['s', 0, 0.5, Math.PI],
    ['e', 0.5, 0, Math.PI / 2],
    ['w', -0.5, 0, -Math.PI / 2],
  ];

  for (const [key, ox, oz, rotY] of edges) {
    const dropLevels = drops[key] || 0;
    if (dropLevels <= 0) continue;
    const h = dropLevels * stepH;
    const edgeGroup = new THREE.Group();
    edgeGroup.position.set(ox, 0, oz);
    edgeGroup.rotation.y = rotY;

    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.56, h + 0.05, 0.09), waterMat);
    sheet.position.set(0, -h * 0.5 + 0.02, 0.03);
    edgeGroup.add(sheet);

    for (let i = 0; i < 3; i++) {
      const topBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 0), foamMat);
      topBubble.position.set((i - 1) * 0.16, 0.02, 0.05);
      edgeGroup.add(topBubble);
      foam.push({ mesh: topBubble, baseY: 0.02, phase: i * 1.4 });

      const botBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), foamMat);
      botBubble.position.set((i - 1) * 0.18, -h + 0.03, 0.08);
      edgeGroup.add(botBubble);
      foam.push({ mesh: botBubble, baseY: -h + 0.03, phase: i * 1.7 + 0.8 });
    }
    group.add(edgeGroup);
  }

  return { group, foam };
}

export function makePathStairs3D(stairs, stepH, seasonIdx) {
  const group = new THREE.Group();
  const rType = stairs.roadType || 'path';
  const matHex = rType === 'road_boardwalk' ? '#b08254'
    : rType === 'road_brick' ? '#b86a56'
      : rType === 'road_cobble' ? '#aba498'
        : rType === 'road_dirt' ? '#bf9769'
          : (seasonIdx === 3 ? '#dcdad2' : '#d6c8ae');
  const stepMat = toonMat(matHex);
  const edges = [
    ['n', 0, -0.45, 0],
    ['s', 0, 0.45, Math.PI],
    ['e', 0.45, 0, Math.PI / 2],
    ['w', -0.45, 0, -Math.PI / 2],
  ];
  for (const [key, ox, oz, rotY] of edges) {
    if (!stairs[key]) continue;
    const g = new THREE.Group();
    g.position.set(ox, 0, oz);
    g.rotation.y = rotY;
    for (let s = 0; s < 3; s++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.14), stepMat);
      slab.position.set(0, -(s + 0.5) * (stepH / 3), s * 0.07);
      slab.receiveShadow = true;
      slab.castShadow = true;
      addInk(slab, { soft: true });
      g.add(slab);
    }
    group.add(g);
  }
  return group;
}

export function makeDecorCluster3D(kind, seasonIdx, hasEvent) {
  const group = new THREE.Group();
  if (kind === 'pond') {
    const stoneMat = toonMat('#b6ac99');
    for (const [sx, sz, r] of [[-0.78, -0.78, 0.11], [0.78, -0.74, 0.09], [-0.74, 0.78, 0.1], [0.76, 0.76, 0.12]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
      rock.scale.y = 0.6;
      rock.position.set(sx, 0.04, sz);
      addInk(rock, { soft: true });
      group.add(rock);
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 8), toonMat('#6d9b46'));
    pad.position.set(0.15, 0.055, -0.1);
    group.add(pad);
    const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), toonMat('#e9a8b8'));
    lotus.position.set(0.15, 0.09, -0.1);
    addInk(lotus, { soft: true });
    group.add(lotus);
  } else if (kind === 'square') {
    const stoneMat = toonMat(seasonIdx === 3 ? '#dcdad2' : '#d9ceb8');
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.04, 8), stoneMat);
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    addInk(plaza, { soft: true });
    group.add(plaza);
    if (hasEvent) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), toonMat('#8c6844'));
      pole.position.set(0.28, 0.28, -0.28);
      group.add(pole);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 6), toonMat('#e2823c'));
      canopy.position.set(0.28, 0.56, -0.28);
      addInk(canopy, { soft: true });
      group.add(canopy);
    }
  } else if (kind === 'grove') {
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.44), toonMat('#d87868'));
    blanket.position.y = 0.015;
    addInk(blanket, { soft: true });
    group.add(blanket);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), toonMat('#c2945e'));
    basket.position.set(0.08, 0.07, -0.05);
    addInk(basket, { soft: true });
    group.add(basket);
    if (seasonIdx === 2) {
      for (const [ax, az] of [[-0.36, 0.28], [0.34, 0.24], [-0.28, -0.34]]) {
        const apple = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), toonMat('#d4535f'));
        apple.position.set(ax, 0.04, az);
        group.add(apple);
      }
    }
  }
  return group;
}

export function makeFenceGate3D(woodMat) {
  const g = new THREE.Group();
  for (const sx of [-0.46, 0.46]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.09), woodMat);
    post.position.set(sx, 0.28, 0);
    post.castShadow = true;
    addInk(post, { soft: true });
    g.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.1), woodMat);
  lintel.position.set(0, 0.55, 0);
  lintel.castShadow = true;
  addInk(lintel, { soft: true });
  g.add(lintel);
  return g;
}

export function makeRowboat3D() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.18), toonMat('#b98452'));
  hull.castShadow = true;
  addInk(hull, { soft: true });
  g.add(hull);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.16), toonMat('#8c623c'));
  bench.position.y = 0.045;
  g.add(bench);
  return g;
}

export function makeBoat3D(kind = 'fishing') {
  const g = new THREE.Group();
  let smoke = null;

  if (kind === 'fishing') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.84), toonMat('#5e8399'));
    hull.position.y = 0.08;
    hull.castShadow = true;
    addInk(hull, { soft: true });
    g.add(hull);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 4), toonMat('#c95648'));
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.1, 0.5);
    addInk(prow, { soft: true });
    g.add(prow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), toonMat('#f6efe2'));
    cabin.position.set(0, 0.26, -0.1);
    addInk(cabin, { soft: true });
    g.add(cabin);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.54, 5), toonMat('#8c6844'));
    mast.position.set(0, 0.42, 0.12);
    g.add(mast);
  } else if (kind === 'sailboat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.88), toonMat('#fbf7f0'));
    hull.position.y = 0.07;
    hull.castShadow = true;
    addInk(hull, { soft: true });
    g.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.86), toonMat('#4f7fa3'));
    stripe.position.y = 0.08;
    g.add(stripe);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.88, 5), toonMat('#8c6844'));
    mast.position.set(0, 0.5, 0.02);
    g.add(mast);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 3), toonMat('#fbf5e7'));
    sail.scale.set(0.15, 1, 1.3);
    sail.position.set(0, 0.56, -0.08);
    sail.castShadow = true;
    addInk(sail, { soft: true });
    g.add(sail);
    const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.14), toonMat('#d4535f'));
    pennant.position.set(0, 0.94, -0.05);
    g.add(pennant);
  } else if (kind === 'ship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 1.56), toonMat('#3e5466'));
    hull.position.y = 0.12;
    hull.castShadow = true;
    addInk(hull);
    g.add(hull);
    const waterline = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 1.58), toonMat('#b85848'));
    waterline.position.y = 0.02;
    g.add(waterline);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.42, 4), toonMat('#3e5466'));
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.14, 0.92);
    addInk(prow);
    g.add(prow);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.48), toonMat('#fbf6ea'));
    bridge.position.set(0, 0.42, -0.34);
    bridge.castShadow = true;
    addInk(bridge);
    groupAddWindows(bridge);
    g.add(bridge);

    const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.28), toonMat('#fbf6ea'));
    wheelhouse.position.set(0, 0.68, -0.32);
    addInk(wheelhouse, { soft: true });
    g.add(wheelhouse);

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 8), toonMat('#c95648'));
    funnel.position.set(0, 0.72, -0.48);
    addInk(funnel, { soft: true });
    g.add(funnel);

    for (const [cx, cz, col] of [[-0.14, 0.24, '#e2823c'], [0.14, 0.24, '#7d9c53'], [0, 0.5, '#e9c34a']]) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.24), toonMat(col));
      crate.position.set(cx, 0.34, cz);
      addInk(crate, { soft: true });
      g.add(crate);
    }

    smoke = [];
    const smMat = toonMat('#f7f5f0', { transparent: true, opacity: 0.6 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), smMat);
      g.add(s);
      smoke.push({ mesh: s, phase: i / 3 });
    }
  } else {
    return { group: makeRowboat3D(), hitbox: null, smoke: null };
  }

  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(kind === 'ship' ? 0.9 : 0.55, 6, 5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.25;
  g.add(hitbox);

  return { group: g, hitbox, smoke };
}

function groupAddWindows(bridge) {
  const portholeMat = new THREE.MeshBasicMaterial({ color: 0xffe48c });
  for (const sx of [-0.28, 0.28]) {
    for (const sz of [-0.12, 0.12]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 6), portholeMat);
      p.rotation.z = Math.PI / 2;
      p.position.set(sx, 0.04, sz);
      bridge.add(p);
    }
  }
}
