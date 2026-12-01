import * as THREE from '../vendor/three.module.min.js';
import {
  CROPS, SEASONS, BUILDINGS, DECORS, MAX_HEIGHT, ROAD_TYPES, STEP_H, TOWN_BUILDINGS, tileHeight, slotHeight, slotsForGrid,
} from './content.js';
import { rng32, mixHex } from './sketch.js';
import {
  brookDrops, cellKey, comboPairs, cropPatches, decorClusters, decorNeighbors,
  eventOf, frontierCells, gridOf, hasBuilding, hasTownBuilding, homesteadClusters, isSlotMerged,
  landBounds, marketRowClusters, maxTownBuildingLevel, mergedPairs, pathStairs, previewCombos,
  previewCombosAtTile, previewMerges, previewMergesAtTile,
  landmarkClusters,
  rowHouseClusters, seasonOf, settlementTier, tileAt, tileElev, timeOfDay, townContext, weatherOf,
} from './game.js';
import { traceIslandLoops, smoothAndOffsetLoop, pointInLoop } from './coastline.js';
import {
  addInk, cellHeight, clearGroup, disposeObject3D, gridToWorld, halfOf,
  makeBuilding3D, makeClothesline3D, makeComboProp3D, makeContactShadow, makeCottage3D,
  makeCrop3D, makeDecor3D, makeMergeProp3D, makePatchProp3D,
  makeTree3D, makeUpgradeProp3D, patternMat, toonMat, wobbleGeom,
} from './meshes.js';
import {
  makeBoat3D, makeBridge3D, makeDamageOverlay3D, makeDecorCluster3D,
  makeFenceGate3D, makeFire3D, makeLandmarkBlock3D, makeMarketRow3D, makePathStairs3D,
  makeRowboat3D, makeRowHouse3D,
  makeTownBuilding3D, makeWaterfall3D, makeWeddingArch3D,
} from './town_meshes.js';
import { initLivingWorld } from './animals.js';

function slotFacing(id) {
  if (id <= 3) return 0;
  if (id <= 7) return -Math.PI / 2;
  if (id <= 11) return Math.PI;
  return Math.PI / 2;
}

function seasonColors(si) {
  const winter = si === 3;
  return {
    grass: ['#a4b268', '#99aa60', '#c2a769', '#e2e6df'][si],
    grassAlt: ['#8e9e56', '#869750', '#b1965c', '#d5dbd3'][si],
    soil: ['#a9744f', '#ad7b53', '#9d6a46', '#9a9284'][si],
    soilWet: ['#744d34', '#7a5338', '#68442e', '#6f695d'][si],
    cliff: winter ? '#c6c0b0' : '#c4a27a',
    skirtMid: winter ? '#d6d0c2' : '#d0b088',
    skirtDeep: winter ? '#aaa69a' : '#a78562',
    canopy: winter ? '#ced7ce' : si === 2 ? '#b87f44' : '#6a8c4c',
    canopyAlt: winter ? '#b9c5b9' : si === 2 ? '#d09148' : '#85a35c',
    trunk: '#6f4a2d',
    water: winter ? '#a9c8d3' : '#5f95a0',
    ocean: winter ? '#94b8c6' : '#588999',
    sand: winter ? '#dedbd0' : '#e8d6a8',
    roof: winter ? '#c89b8d' : '#b04a3c',
    skyTop: winter ? '#f2f4f1' : '#fbf1da',
    skyBot: winter ? '#e4ebe8' : '#e6d3b1',
    hemiSky: winter ? '#f3f7f8' : '#fdf0d0',
    hemiGround: winter ? '#c7c4ba' : '#b99f7d',
  };
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function lerpExp(a, b, rate, dtSec) {
  return a + (b - a) * (1 - Math.exp(-dtSec * rate));
}

function placementPreview(state, x, y) {
  const tile = tileAt(state, x, y);
  if (!tile) return null;
  const tool = String(state.tool);
  if (tool.startsWith('build:')) {
    const key = tool.slice(6);
    if (!BUILDINGS[key]) return null;
    return {
      kind: 'farm', key,
      valid: !tile.crop && !tile.decor && !tile.building,
    };
  }
  if (tool.startsWith('move-tile:')) {
    const [fx, fy] = tool.slice(10).split(',').map(Number);
    const b = tileAt(state, fx, fy)?.building;
    if (!b) return null;
    return {
      kind: BUILDINGS[b.type] ? 'farm' : 'town',
      key: b.type,
      level: b.level || 1,
      floors: b.floors || 1,
      palette: b.palette,
      valid: !tile.crop && !tile.decor && !tile.building,
    };
  }
  if (tool.startsWith('move-slot:')) {
    const sid = Number(tool.slice(10));
    const b = state.buildings?.[sid];
    if (!b) return null;
    return {
      kind: 'farm',
      key: b.type,
      level: b.level || 1,
      valid: !tile.crop && !tile.decor && !tile.building,
    };
  }
  if (tool === 'carve') {
    return {
      kind: 'carve', key: 'carve',
      valid: state.tiles.length > 1 && !tile.crop && !tile.decor && !tile.building,
    };
  }
  if (tool.startsWith('town:')) {
    const key = tool.slice(5);
    const def = TOWN_BUILDINGS[key];
    if (!def) return null;
    const canStack = Boolean(tile.building && tile.building.type === key && def.stackable);
    return {
      kind: 'town', key,
      valid: !tile.crop && !tile.decor && (!tile.building || canStack),
    };
  }
  if (tool.startsWith('decor:')) {
    const key = tool.slice(6);
    if (!DECORS[key]) return null;
    const morphsToBridge = (ROAD_TYPES.includes(key) && tile.decor === 'brook')
      || (key === 'brook' && ROAD_TYPES.includes(tile.decor));
    return {
      kind: 'decor',
      key: morphsToBridge ? 'bridge' : key,
      valid: !tile.crop && !tile.building,
    };
  }
  const h = tileElev(state, x, y);
  if (tool === 'raise' || tool === 'lower' || tool === 'level' || tool === 'grass') {
    const targetH = tool === 'raise' ? h + 1 : tool === 'lower' ? h - 1 : 1;
    const valid = tool === 'raise' ? h < MAX_HEIGHT
      : tool === 'lower' ? h > 0
        : tool === 'level' ? h !== 1
          : !tile.crop && !tile.decor && !tile.building && tile.tilled;
    return { kind: 'terrain', key: tool, targetH, valid };
  }
  return null;
}

function makeGhost(group, valid) {
  const tint = new THREE.Color(valid ? 0xffffff : 0xe26b4f);
  group.traverse((obj) => {
    if (!obj.material) return;
    const cloneMaterial = (material) => {
      const copy = material.clone();
      copy.transparent = true;
      copy.opacity = valid ? 0.42 : 0.5;
      copy.depthWrite = false;
      copy.depthTest = false;
      copy.userData.shared = false;
      if (copy.color) copy.color.lerp(tint, valid ? 0 : 0.65);
      return copy;
    };
    obj.material = Array.isArray(obj.material)
      ? obj.material.map(cloneMaterial)
      : cloneMaterial(obj.material);
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.renderOrder = 4;
  });
  return group;
}

function roadRibbon(curve, width, segments = 64) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const nx = -tangent.z;
    const nz = tangent.x;
    for (const side of [-1, 1]) {
      positions.push(p.x + nx * width * 0.5 * side, p.y, p.z + nz * width * 0.5 * side);
      uvs.push(side === -1 ? 0 : 1, t * 8);
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addCityBuildingDetails(group, type, seasonIdx) {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const top = box.max.y;
  const front = size.z * 0.5 + 0.06;
  const brick = toonMat(seasonIdx === 3 ? '#b98b7d' : '#b96f56');
  const cream = toonMat('#fff0cf');
  const green = toonMat('#5f9f68');

  if (['cottage', 'block', 'cafe', 'inn'].includes(type)) {
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), brick);
    chimney.position.set(size.x * 0.22, top + 0.08, -size.z * 0.16);
    chimney.castShadow = true;
    addInk(chimney, { soft: true });
    group.add(chimney);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), cream);
    cap.position.set(chimney.position.x, top + 0.21, chimney.position.z);
    group.add(cap);
  }

  if (['cafe', 'shop', 'inn', 'stall'].includes(type)) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.52, size.x * 0.72), 0.05, 0.18), green);
    awning.position.set(0, 0.43, front + 0.03);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    addInk(awning, { soft: true });
    group.add(awning);
    for (let i = -1; i <= 1; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.18), cream);
      stripe.position.set(i * 0.15, 0.462, front + 0.045);
      stripe.rotation.x = 0.18;
      group.add(stripe);
    }
  }

  if (['cottage', 'cafe', 'inn'].includes(type)) {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.1), brick);
    planter.position.set(-0.12, 0.34, front);
    group.add(planter);
    for (let i = 0; i < 3; i++) {
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), toonMat(['#e8a0b5', '#f2cf65', '#d7d9f0'][i]));
      flower.position.set(-0.22 + i * 0.1, 0.41, front);
      group.add(flower);
    }
  }

  if (['shop', 'stall', 'cafe'].includes(type)) {
    for (let i = 0; i < 2; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), toonMat(i ? '#c99a62' : '#d8b47a'));
      crate.position.set(0.18 + i * 0.16, 0.12, front + 0.12);
      crate.rotation.y = i * 0.2;
      crate.castShadow = true;
      addInk(crate, { soft: true });
      group.add(crate);
    }
  }
}

export function initWorld(canvas, fxLayer, {
  onAutoWater,
  onAutoPlant,
  onAutoHarvest,
  onAutoFeed,
  onShipVisit,
  onLightning,
  onFireExtinguished,
  onEncounterTip,
} = {}) {
  const cityDemo = document.body.classList.contains('city-demo');
  const paletteFor = (si) => {
    const c = seasonColors(si);
    if (!cityDemo) return c;
    return {
      ...c,
      grass: '#8fca68', grassAlt: '#83c15f', soil: '#b98757', soilWet: '#74583f',
      cliff: '#c7a77d', skirtMid: '#d8b984', skirtDeep: '#b99568',
      canopy: '#4f9d55', canopyAlt: '#70b85d', trunk: '#7b5538',
      water: '#4fb7d4', ocean: '#58b6d6', sand: '#f2d795', roof: '#e45f4f',
      skyTop: '#dff4ff', skyBot: '#c9ecf4', hemiSky: '#f4fbff', hemiGround: '#b9d39a',
    };
  };
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);

  const hemi = new THREE.HemisphereLight(0xfdf0d0, 0xb99f7d, 0.86);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffeec2, 0.55);
  sun.castShadow = true;
  sun.shadow.radius = 3;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -11.5;
  sun.shadow.camera.right = 11.5;
  sun.shadow.camera.top = 11.5;
  sun.shadow.camera.bottom = -11.5;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 54;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  // Cool reflected fill on the shaded side: gouache never reads as one warm wash.
  const fill = new THREE.DirectionalLight(0xb9d3cf, 0.26);
  fill.position.set(-9, 5, -7);
  scene.add(fill);

  // Warm night point lights (cottage hearth + town/lantern cluster)
  const cottageLight = new THREE.PointLight(0xffcf78, 0, 7.5, 1.8);
  scene.add(cottageLight);
  const townLight = new THREE.PointLight(0xffcf78, 0, 8.5, 1.8);
  scene.add(townLight);

  let curSeason = -1;
  const pal0 = paletteFor(0);
  const mats = {
    grass: toonMat(pal0.grass),
    grassAlt: toonMat(pal0.grassAlt),
    cliff: patternMat(pal0.cliff, 'stone'),
    skirtMid: patternMat(pal0.skirtMid, 'stone'),
    skirtDeep: patternMat(pal0.skirtDeep, 'stone'),
    canopy: toonMat(pal0.canopy),
    canopyAlt: toonMat(pal0.canopyAlt),
    trunk: toonMat(pal0.trunk),
    water: toonMat(pal0.water, { transparent: true, opacity: 0.86 }),
    ocean: toonMat(pal0.ocean, { transparent: true, opacity: 0.92 }),
    sand: patternMat(pal0.sand, 'stone'),
    roof: patternMat(pal0.roof, 'shingles'),
    wall: patternMat('#f2e0b8', 'plaster'),
    wood: patternMat('#6f4a2d', 'timber'),
    stone: patternMat('#c6b18d', 'stone'),
    alpineStone: toonMat('#e5e8e6'),
    hay: toonMat('#e0c07a'),
    smoke: toonMat('#faf6ee', { transparent: true, opacity: 0.6 }),
    puddle: new THREE.MeshBasicMaterial({ color: 0xcae6ee, transparent: true, opacity: 0.48 }),
  };
  for (const m of Object.values(mats)) m.userData.shared = true;

  const cottageWinMat = new THREE.MeshBasicMaterial({ color: 0xf2e3a8 });
  cottageWinMat.userData.shared = true;
  const buildingWinMat = new THREE.MeshBasicMaterial({ color: 0xe8dec0 });
  buildingWinMat.userData.shared = true;

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const islandGroup = new THREE.Group();
  worldGroup.add(islandGroup);

  const unitBoxGeom = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeom.userData = { shared: true };
  const tileGeom = new THREE.BoxGeometry(0.985, 0.1, 0.985);
  tileGeom.userData = { shared: true };

  function makeRoundedPrismGeom(size, height, mask, radius) {
    const h = size * 0.5;
    const r = Math.min(radius, h - 0.01);
    // ExtrudeGeometry.rotateX(-PI/2) maps 2D (sx, sy) -> 3D (sx, +extrudeY, -sy):
    // 3D SW (-x, +z) -> 2D (-h, -h) [mask 8], SE (+x, +z) -> 2D (+h, -h) [mask 4],
    // 3D NE (+x, -z) -> 2D (+h, +h) [mask 2], NW (-x, -z) -> 2D (-h, +h) [mask 1].
    const rSW = (mask & 8) ? r : 0;
    const rSE = (mask & 4) ? r : 0;
    const rNE = (mask & 2) ? r : 0;
    const rNW = (mask & 1) ? r : 0;

    const s = new THREE.Shape();
    s.moveTo(-h + rSW, -h);
    s.lineTo(h - rSE, -h);
    if (rSE > 0) s.absarc(h - rSE, -h + rSE, rSE, -Math.PI / 2, 0, false);
    else s.lineTo(h, -h);

    s.lineTo(h, h - rNE);
    if (rNE > 0) s.absarc(h - rNE, h - rNE, rNE, 0, Math.PI / 2, false);
    else s.lineTo(h, h);

    s.lineTo(-h + rNW, h);
    if (rNW > 0) s.absarc(-h + rNW, h - rNW, rNW, Math.PI / 2, Math.PI, false);
    else s.lineTo(-h, h);

    s.lineTo(-h, -h + rSW);
    if (rSW > 0) s.absarc(-h + rSW, -h + rSW, rSW, Math.PI, Math.PI * 1.5, false);
    else s.lineTo(-h, -h);

    const geom = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 6 });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, -height * 0.5, 0);

    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const uv = geom.attributes.uv;
    if (uv && norm) {
      for (let i = 0; i < pos.count; i++) {
        if (norm.getY(i) > 0.5) {
          uv.setXY(i, (pos.getX(i) + h) / size, (pos.getZ(i) + h) / size);
        }
      }
      uv.needsUpdate = true;
    }
    geom.userData = { shared: true };
    return geom;
  }

  const roundedBaseGeoms = new Map();
  const roundedCapGeoms = new Map();
  const getTileBaseGeom = (mask) => {
    if (!mask) return unitBoxGeom;
    let g = roundedBaseGeoms.get(mask);
    if (!g) {
      g = makeRoundedPrismGeom(1, 1, mask, 0.42);
      roundedBaseGeoms.set(mask, g);
    }
    return g;
  };
  const getTileCapGeom = (mask) => {
    if (!mask) return tileGeom;
    let g = roundedCapGeoms.get(mask);
    if (!g) {
      g = makeRoundedPrismGeom(0.985, 0.1, mask, 0.41);
      roundedCapGeoms.set(mask, g);
    }
    return g;
  };
  const cornerMaskFor = (x, y, occSet) => {
    const hasN = occSet.has(cellKey(x, y - 1));
    const hasS = occSet.has(cellKey(x, y + 1));
    const hasW = occSet.has(cellKey(x - 1, y));
    const hasE = occSet.has(cellKey(x + 1, y));
    return (!hasN && !hasW ? 1 : 0)
      | (!hasN && !hasE ? 2 : 0)
      | (!hasS && !hasE ? 4 : 0)
      | (!hasS && !hasW ? 8 : 0);
  };
  const furrowGeom = new THREE.BoxGeometry(0.76, 0.02, 0.06);
  furrowGeom.userData = { shared: true };
  const puddleGeom = new THREE.CylinderGeometry(0.18, 0.2, 0.02, 10);
  puddleGeom.userData = { shared: true };
  const stoneGeom = new THREE.CylinderGeometry(0.11, 0.13, 0.04, 7);
  stoneGeom.userData = { shared: true };
  const frontierGeom = new THREE.BoxGeometry(0.9, 0.06, 0.9);
  frontierGeom.userData = { shared: true };
  const comboMat = toonMat('#dec490');
  comboMat.userData.shared = true;
  const previewMat = new THREE.MeshBasicMaterial({ color: 0xe8a844, transparent: true, opacity: 0.8 });
  const groundMarkMat = new THREE.MeshBasicMaterial({
    color: 0x5f7d52,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  groundMarkMat.userData = { shared: true };
  const groundMarkGeom = new THREE.BoxGeometry(0.1, 0.006, 0.014);
  groundMarkGeom.userData = { shared: true };
  const orderRingGeom = new THREE.RingGeometry(0.36, 0.43, 24);
  orderRingGeom.userData = { shared: true };
  const orderRingMat = new THREE.MeshBasicMaterial({
    color: 0xf2bd4f,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  orderRingMat.userData = { shared: true };
  const blockBaseY = -0.35;

  // Dynamic island state populated by rebuildIsland()
  let curGridSize = 10;
  let curIslandRev = -1;
  let curBounds = { minX: 0, maxX: 9, minY: 0, maxY: 9, cx: 0, cz: 0, span: 10 };
  let fieldBaseMeshes = [];
  let fieldBaseMap = new Map();
  let tilePickables = [];
  let tileStates = [];
  let tileStateMap = new Map();
  let frontierGroup = new THREE.Group();
  let frontierPickables = [];
  let frontierMap = new Map();
  let fieldLipGroup = new THREE.Group();
  let fenceGroup = new THREE.Group();
  let buntingGroup = new THREE.Group();
  let comboGroup = new THREE.Group();
  let patchGroup = new THREE.Group();
  let decorClusterGroup = new THREE.Group();
  let cityCurveGroup = null;
  let cityCurveGrid = 0;
  let clotheslines = [];
  let slotHitMeshes = [];
  let slotPadMeshes = [];
  let slotVisuals = [];
  const doorState = new WeakMap();

  function doorEntries() {
    const out = [];
    const add = (pivot) => {
      if (!pivot) return;
      let entry = doorState.get(pivot);
      if (!entry) {
        entry = { pivot, pos: new THREE.Vector3(), open: 0, openUntil: 0 };
        doorState.set(pivot, entry);
      }
      out.push(entry);
    };
    for (const sv of slotVisuals) for (const pivot of sv.anim?.doors || []) add(pivot);
    for (const ts of tileStates) for (const pivot of ts.buildingSlot?.built.anim?.doors || []) add(pivot);
    return out;
  }

  function updateDoors(entries, now, dtSec) {
    for (const d of entries) {
      d.pivot.updateWorldMatrix(true, false);
      d.pivot.getWorldPosition(d.pos);
      const target = now < d.openUntil ? 1 : 0;
      d.open += (target - d.open) * Math.min(1, dtSec * 9);
      d.pivot.rotation.y = -d.open * 1.75;
    }
  }
  let previewStones = [];
  let pondCenter = new THREE.Vector3();
  let pondRipples = [];
  let swayPlants = [];
  let trees = [];
  let fencePerches = [];
  let cottage = null;
  let rowboat = null;
  let shoreFoam = null;
  let seaBuoys = [];
  let wellProp = null;
  let barrelProp = null;
  let scarecrowProp = null;
  let sprinklerProps = [];
  let hoverRing = null;
  let activeDragDrop = null;
  const dropPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.34);
  const dropPlaneHit = new THREE.Vector3();

  // Maritime fleet around the island
  const fleetGroup = new THREE.Group();
  worldGroup.add(fleetGroup);
  const boatPickables = [];
  const fleetSpecs = [
    { kind: 'sailboat', label: 'Island Sailboat', radiusOff: 4.1, speed: 0.12, phase: 0.3, dir: 1, minMode: 'ambient' },
    { kind: 'fishing', label: 'Fishing Trawler', radiusOff: 3.1, speed: 0.18, phase: 1.9, dir: -1, minMode: 'harbor1' },
    { kind: 'fishing', label: 'Coastal Fisher', radiusOff: 3.5, speed: 0.15, phase: 4.5, dir: 1, minMode: 'harbor2' },
    { kind: 'sailboat', label: 'Harbor Regatta', radiusOff: 4.8, speed: 0.16, phase: 3.1, dir: -1, minMode: 'sail2' },
    { kind: 'ship', label: 'Cargo Trade Ship', radiusOff: 5.3, speed: 0.085, phase: 0.8, dir: 1, minMode: 'port1' },
    { kind: 'ship', label: 'Island Ferry', radiusOff: 6.2, speed: 0.072, phase: 3.8, dir: -1, minMode: 'port2' },
  ];
  const fleetVessels = fleetSpecs.map((spec) => {
    const built = makeBoat3D(spec.kind);
    built.group.visible = false;
    if (built.hitbox) {
      built.hitbox.userData = { kind: 'boat', boatKind: spec.kind, name: spec.label };
      boatPickables.push(built.hitbox);
    }
    fleetGroup.add(built.group);
    return { ...spec, ...built, angle: spec.phase, lastVisit: 0 };
  });

  // Dynamic event visuals (Fire, Wedding arch)
  const fireVisual = makeFire3D();
  fireVisual.group.visible = false;
  fireVisual.hitbox.userData = { kind: 'fire' };
  worldGroup.add(fireVisual.group);

  const weddingArch = makeWeddingArch3D();
  weddingArch.visible = false;
  worldGroup.add(weddingArch);

  let nextLightningAt = 0;
  let lightningFlash = 0;
  let nextPartySparkAt = 0;
  let visibleOrderMarkers = 0;

  let lastHeightSig = '';
  let lastFenceSig = '';
  let lastComboSig = '';
  let lastPatchSig = '';
  let lastClusterSig = '';
  let cottageBoostUntil = 0;

  const ghosts = {};
  for (const key of Object.keys(BUILDINGS)) {
    const g = makeBuilding3D(key, 0, 1, false, buildingWinMat, true).group;
    g.visible = false;
    worldGroup.add(g);
    ghosts[key] = g;
  }

  let tileGhost = null;
  let tileGhostSig = '';
  let visiblePreviewKind = '';
  const terrainGhost = new THREE.Group();
  const terrainFillMat = new THREE.MeshBasicMaterial({
    color: 0x7fa85d, transparent: true, opacity: 0.2, depthWrite: false, depthTest: false,
  });
  const terrainLineMat = new THREE.LineBasicMaterial({
    color: 0x66864f, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false,
  });
  const terrainBox = new THREE.BoxGeometry(0.96, 1, 0.96);
  const terrainFill = new THREE.Mesh(terrainBox, terrainFillMat);
  const terrainEdges = new THREE.LineSegments(new THREE.EdgesGeometry(terrainBox), terrainLineMat);
  terrainFill.renderOrder = 4;
  terrainEdges.renderOrder = 5;
  terrainGhost.add(terrainFill, terrainEdges);
  terrainGhost.visible = false;
  worldGroup.add(terrainGhost);

  /* ------------------------ FX & Living World */
  const fxList = [];
  const puffGeom = new THREE.IcosahedronGeometry(0.09, 0);
  const ringGeom = new THREE.TorusGeometry(0.32, 0.028, 6, 20);

  function spawnFx(type, worldPos, opts = {}) {
    const o = typeof opts === 'string' ? { text: opts } : (opts || {});
    const t0 = performance.now();
    if (type === 'puff') {
      const spheres = [];
      const mat = new THREE.MeshBasicMaterial({ color: o.color || 0xd8c3a5, transparent: true, opacity: 0.8 });
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(puffGeom, mat);
        const a = (i / 5) * Math.PI * 2;
        m.position.copy(worldPos).add(new THREE.Vector3(0, 0.12, 0));
        scene.add(m);
        spheres.push({ m, dx: Math.cos(a), dz: Math.sin(a) });
      }
      fxList.push({ type: 'puff', spheres, mat, t0, life: 640 });
    } else if (type === 'ring') {
      for (let k = 0; k < 2; k++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x78aac8, transparent: true, opacity: 0.72 });
        const m = new THREE.Mesh(ringGeom, mat);
        m.rotation.x = Math.PI / 2;
        m.position.set(worldPos.x, worldPos.y + 0.08, worldPos.z);
        scene.add(m);
        fxList.push({ type: 'ring', m, mat, t0: t0 + k * 90, life: 760, baseScale: k === 0 ? 0.55 : 0.38 });
      }
    } else if (type === 'text' && fxLayer) {
      const div = document.createElement('div');
      div.className = 'fx-text';
      div.textContent = o.text || '';
      fxLayer.appendChild(div);
      fxList.push({ type: 'text', el: div, pos: worldPos.clone(), t0, life: 1300 });
    }
  }

  function surfaceY(state, wx, wz) {
    const N = gridOf(state);
    const half = halfOf(N);
    const gx = Math.round(wx + half);
    const gy = Math.round(wz + half);
    const t = tileAt(state, gx, gy);
    if (t) return tileElev(state, gx, gy) * STEP_H + 0.09;
    if (gx >= -2 && gx <= -1 && gy >= -2 && gy <= -1) return 2.5 * STEP_H;
    if (gx >= N && gx <= N + 1 && gy >= -1 && gy <= 0) return -0.55 * STEP_H;
    return -0.55 * STEP_H;
  }

  let living = null;

  function rebuildIsland(state) {
    const N = state ? gridOf(state) : 10;
    curGridSize = N;
    curIslandRev = state ? (state.islandRev || 1) : -1;
    clearGroup(islandGroup);

    const rand = rng32(20240517 + N * 97);
    const half = halfOf(N);
    const tiles = state?.tiles?.length
      ? state.tiles
      : Array.from({ length: N * N }, (_, i) => ({ x: i % N, y: Math.floor(i / N), h: tileHeight(i % N, Math.floor(i / N), N) }));
    const b = state ? landBounds(state) : { minX: 0, maxX: N - 1, minY: 0, maxY: N - 1 };
    const cx = ((b.minX + b.maxX) * 0.5) - half;
    const cz = ((b.minY + b.maxY) * 0.5) - half;
    const spanX = Math.max(10, b.maxX - b.minX + 1);
    const spanY = Math.max(10, b.maxY - b.minY + 1);
    const spanMax = Math.max(spanX, spanY);
    curBounds = { ...b, cx, cz, span: spanMax };

    const shadowSpan = Math.max(12, spanMax * 0.72 + 4.5);
    sun.target.position.set(cx, 0, cz);
    sun.shadow.camera.left = -shadowSpan;
    sun.shadow.camera.right = shadowSpan;
    sun.shadow.camera.top = shadowSpan;
    sun.shadow.camera.bottom = -shadowSpan;
    sun.shadow.camera.far = Math.max(54, shadowSpan * 3);
    sun.shadow.camera.updateProjectionMatrix();

    // Surrounding ocean & boundary-traced organic coastal shoal
    const oceanDisc = new THREE.Mesh(new THREE.CircleGeometry(120, 48), mats.ocean);
    oceanDisc.rotation.x = -Math.PI / 2;
    oceanDisc.position.y = -0.62;
    oceanDisc.receiveShadow = true;
    islandGroup.add(oceanDisc);

    const slots = slotsForGrid(N);
    const occupied = tiles.map((t) => ({ x: t.x, y: t.y }));
    const headlandCells = [[-2, -2], [-1, -2], [-2, -1], [-1, -1]];
    const pondCells = [[N, -1], [N + 1, -1], [N, 0], [N + 1, 0]];
    for (const [hx, hy] of headlandCells) occupied.push({ x: hx, y: hy });
    for (const [px, py] of pondCells) occupied.push({ x: px, y: py });
    const legacySlotCells = [];
    for (const [slotStr, sb] of Object.entries(state?.buildings || {})) {
      const sid = Number(slotStr);
      if (sb && slots[sid]) {
        const sx = Math.round(slots[sid][0]);
        const sy = Math.round(slots[sid][1]);
        occupied.push({ x: sx, y: sy });
        legacySlotCells.push({ id: sid, x: sx, y: sy });
      }
    }

    const toWorldPts = (pts) => pts.map(([gx, gy]) => [gx - half, gy - half]);
    const shapeFromWorld = (wPts) => {
      const s = new THREE.Shape();
      // ExtrudeGeometry.rotateX(-PI/2) maps 2D (sx, sy) -> 3D (sx, z, -sy), so negate Z.
      s.moveTo(wPts[0][0], -wPts[0][1]);
      for (let i = 1; i < wPts.length; i++) s.lineTo(wPts[i][0], -wPts[i][1]);
      s.closePath();
      return s;
    };
    const pathFromWorld = (wPts) => {
      const p = new THREE.Path();
      p.moveTo(wPts[0][0], -wPts[0][1]);
      for (let i = 1; i < wPts.length; i++) p.lineTo(wPts[i][0], -wPts[i][1]);
      p.closePath();
      return p;
    };

    const traced = traceIslandLoops(occupied);
    const occupiedSet = new Set(occupied.map((c) => cellKey(c.x, c.y)));
    const makeSlabGroup = (offset, height, y, material, wobbleAmp, soft = false) => {
      const grp = new THREE.Group();
      const smoothHoles = traced.holes
        .map((hl) => smoothAndOffsetLoop(hl, { offset, passes: 3, wobbleAmp: wobbleAmp * 0.6, seed: N + 7 }))
        .filter((hl) => hl.length >= 3);
      for (let li = 0; li < traced.outer.length; li++) {
        const sm = smoothAndOffsetLoop(traced.outer[li], { offset, passes: 3, wobbleAmp, seed: N * 3 + li });
        if (sm.length < 3) continue;
        const wOuter = toWorldPts(sm);
        const shape = shapeFromWorld(wOuter);
        for (const hl of smoothHoles) {
          if (pointInLoop(hl[0], sm)) {
            shape.holes.push(pathFromWorld(toWorldPts(hl)));
          }
        }
        const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
        geom.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geom, material);
        m.position.y = y;
        m.receiveShadow = true;
        addInk(m, { soft });
        grp.add(m);
      }
      return grp;
    };

    islandGroup.add(makeSlabGroup(0.56, 0.14, -0.65, mats.sand, 0.04, true));

    // Shore foam rings around outer coastlines and carved lagoon holes
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.52, side: THREE.DoubleSide });
    foamMat.userData = { shared: true };
    shoreFoam = new THREE.Group();
    const addFoamRing = (rawLoop, outerOff, innerOff, seedBase) => {
      const outerSm = smoothAndOffsetLoop(rawLoop, { offset: outerOff, passes: 3, wobbleAmp: 0.035, seed: seedBase });
      const innerSm = smoothAndOffsetLoop(rawLoop, { offset: innerOff, passes: 3, wobbleAmp: 0.035, seed: seedBase });
      if (outerSm.length < 3 || innerSm.length < 3) return;
      const wO = toWorldPts(outerSm);
      const wI = toWorldPts(innerSm);
      const sh = shapeFromWorld(wO);
      sh.holes.push(pathFromWorld(wI.slice().reverse()));
      const fg = new THREE.ShapeGeometry(sh);
      fg.rotateX(-Math.PI / 2);
      shoreFoam.add(new THREE.Mesh(fg, foamMat));
    };
    traced.outer.forEach((loop, li) => addFoamRing(loop, 0.69, 0.50, N * 5 + li));
    traced.holes.forEach((loop, li) => addFoamRing(loop, 0.65, 0.48, N * 9 + li));
    shoreFoam.position.y = -0.505;
    islandGroup.add(shoreFoam);

    // Coastal sea rocks & channel buoys outside dynamic island radius
    const skirtW = spanMax + 3.9;
    seaBuoys = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const dist = skirtW * 0.85 + 2.2 + rand() * 3.8;
      const rx = cx + Math.cos(a) * dist;
      const rz = cz + Math.sin(a) * dist;
      const rock = new THREE.Mesh(wobbleGeom(new THREE.DodecahedronGeometry(0.28 + rand() * 0.25, 0), rand, 0.06), mats.stone);
      rock.scale.y = 0.55;
      rock.position.set(rx, -0.54, rz);
      addInk(rock, { soft: true });
      islandGroup.add(rock);
    }
    for (let buoyIdx = 0; buoyIdx < 2; buoyIdx++) {
      const ba = buoyIdx === 0 ? 0.5 : 3.6;
      const bd = skirtW * 0.78 + 2.8;
      const buoy = new THREE.Group();
      buoy.position.set(cx + Math.cos(ba) * bd, -0.56, cz + Math.sin(ba) * bd);
      const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.1, 7), toonMat('#c95648'));
      const bTop = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), toonMat('#fbf6ea'));
      bTop.position.y = 0.14;
      buoy.add(bBase, bTop);
      islandGroup.add(buoy);
      seaBuoys.push({ group: buoy, phase: buoyIdx * 2.1 });
    }

    // Under-island tapered earth skirt
    islandGroup.add(makeSlabGroup(0.22, 0.7, -1.05, mats.skirtMid, 0.03));
    islandGroup.add(makeSlabGroup(-0.08, 0.65, -1.68, mats.skirtDeep, 0.02));

    // Base columns for Cottage Headland (2x2), Pond Cove (2x2), and any occupied legacy slot
    const addStaticColumn = (gx, gy, h, isStone = false, rounded = false) => {
      const topY = h * STEP_H;
      const boxH = Math.max(0.14, topY - blockBaseY);
      const mask = rounded ? cornerMaskFor(gx, gy, occupiedSet) : 0;
      const m = new THREE.Mesh(
        getTileBaseGeom(mask),
        isStone ? mats.stone : ((((gx + gy) % 2) + 2) % 2 === 0 ? mats.grass : mats.grassAlt),
      );
      m.scale.y = boxH;
      m.position.set(gx - half, blockBaseY + boxH / 2, gy - half);
      m.receiveShadow = true;
      m.castShadow = true;
      islandGroup.add(m);
    };
    for (const [hx, hy] of headlandCells) addStaticColumn(hx, hy, 2.5, false, true);
    for (const [px, py] of pondCells) addStaticColumn(px, py, -0.55, false, false);
    for (const sc of legacySlotCells) addStaticColumn(sc.x, sc.y, slotHeight(sc.id), false, false);

    // Retaining beams around the 2x2 Cottage Headland cliff
    for (const [hx, hy] of headlandCells) {
      const topY = 2.5 * STEP_H;
      const hMask = cornerMaskFor(hx, hy, occupiedSet);
      for (const [dx, dz, ox, oz, bw, bd, cStart, cEnd] of [
        [1, 0, 0.5, 0, 0.07, 1.02, 2, 4], [-1, 0, -0.5, 0, 0.07, 1.02, 1, 8],
        [0, 1, 0, 0.5, 1.02, 0.07, 8, 4], [0, -1, 0, -0.5, 1.02, 0.07, 1, 2],
      ]) {
        const nx = hx + dx;
        const nz = hy + dz;
        if (nx >= -2 && nx <= -1 && nz >= -2 && nz <= -1) continue;
        const nh = tileAt(state, nx, nz) ? tileElev(state, nx, nz) : -0.5;
        if (2.5 > nh) {
          const trimS = (hMask & cStart) ? 0.36 : 0;
          const trimE = (hMask & cEnd) ? 0.36 : 0;
          const len = 1.02 - trimS - trimE;
          if (len < 0.16) continue;
          const shift = (trimS - trimE) * 0.5;
          const beam = new THREE.Mesh(new THREE.BoxGeometry(bw === 0.07 ? 0.07 : len, 0.08, bd === 0.07 ? 0.07 : len), mats.stone);
          beam.position.set(hx - half + ox + (dx === 0 ? shift : 0), topY - 0.025, hy - half + oz + (dz === 0 ? shift : 0));
          beam.receiveShadow = true;
          beam.castShadow = true;
          addInk(beam, { threshold: 25, soft: true });
          islandGroup.add(beam);
        }
      }
    }

    fieldBaseMeshes = new Array(tiles.length);
    fieldBaseMap = new Map();
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const h = state ? tileElev(state, t.x, t.y) : (t.h ?? 1);
      const topY = h * STEP_H;
      const boxH = Math.max(0.14, topY - blockBaseY);
      const m = new THREE.Mesh(
        getTileBaseGeom(cornerMaskFor(t.x, t.y, occupiedSet)),
        (((t.x + t.y) % 2) + 2) % 2 === 0 ? mats.grass : mats.grassAlt,
      );
      m.scale.y = boxH;
      m.position.set(t.x - half, blockBaseY + boxH / 2, t.y - half);
      m.receiveShadow = true;
      m.castShadow = false;
      islandGroup.add(m);
      fieldBaseMeshes[i] = m;
      fieldBaseMap.set(cellKey(t.x, t.y), m);
    }

    fieldLipGroup = new THREE.Group();
    islandGroup.add(fieldLipGroup);
    fenceGroup = new THREE.Group();
    islandGroup.add(fenceGroup);
    buntingGroup = new THREE.Group();
    islandGroup.add(buntingGroup);

    // Sunken pond + dock + lilies + reeds + ripples + rowboat
    pondCenter = gridToWorld(N + 0.5, -0.5, 0, N);
    const pondWater = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 1.92), mats.water);
    pondWater.position.set(pondCenter.x, -0.09, pondCenter.z);
    pondWater.receiveShadow = true;
    addInk(pondWater, { soft: true });
    islandGroup.add(pondWater);

    const dockPos = gridToWorld(N - 0.32, -0.5, 0, N);
    const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.42), mats.wood);
    dockDeck.position.set(dockPos.x, 0.03, dockPos.z);
    dockDeck.castShadow = true;
    dockDeck.receiveShadow = true;
    addInk(dockDeck, { soft: true });
    islandGroup.add(dockDeck);
    for (const px of [-0.2, 0.2]) {
      for (const pz of [-0.16, 0.16]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 5), mats.trunk);
        pile.position.set(dockPos.x + px, -0.06, dockPos.z + pz);
        addInk(pile, { soft: true });
        islandGroup.add(pile);
      }
    }

    rowboat = makeRowboat3D();
    rowboat.position.set(pondCenter.x + 0.2, -0.03, pondCenter.z + 0.35);
    rowboat.visible = false;
    islandGroup.add(rowboat);

    const lilyMat = toonMat('#6d9b46');
    const lilyCoords = [[-0.36, 0.34, 0.14, true], [0.42, 0.46, 0.12, false], [0.35, -0.38, 0.13, false]];
    for (const [lx, lz, lr, hasLotus] of lilyCoords) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.02, 8), lilyMat);
      pad.position.set(pondCenter.x + lx, -0.045, pondCenter.z + lz);
      addInk(pad, { soft: true });
      islandGroup.add(pad);
      if (hasLotus) {
        const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), toonMat('#e9a8b8'));
        lotus.position.set(pondCenter.x + lx, -0.015, pondCenter.z + lz);
        addInk(lotus, { soft: true });
        islandGroup.add(lotus);
      }
    }

    swayPlants = [];
    const reedPositions = [[N - 0.28, 0.32], [N - 0.15, 0.42], [N - 0.32, 0.16]];
    for (const [rgx, rgy] of reedPositions) {
      const rp = gridToWorld(rgx, rgy, 0, N);
      const reedGroup = new THREE.Group();
      reedGroup.position.set(rp.x, 0, rp.z);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.36, 5), lilyMat);
      stalk.position.y = 0.14;
      reedGroup.add(stalk);
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.06, 3, 5), mats.wood);
      tip.position.y = 0.3;
      reedGroup.add(tip);
      islandGroup.add(reedGroup);
      swayPlants.push({ group: reedGroup, phase: rgx + rgy, amp: 0.055 });
    }

    pondRipples = [];
    for (let i = 0; i < 2; i++) {
      const rip = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.24, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
      );
      rip.rotation.x = -Math.PI / 2;
      rip.position.set(pondCenter.x + (i === 0 ? -0.3 : 0.28), -0.04, pondCenter.z + (i === 0 ? 0.25 : -0.25));
      islandGroup.add(rip);
      pondRipples.push({ mesh: rip, phase: i * 1.8 });
    }

    // Interactive sparse field tiles
    tilePickables = [];
    tileStates = [];
    tileStateMap = new Map();
    for (const tile of tiles) {
      const x = tile.x;
      const y = tile.y;
      const h = state ? tileElev(state, x, y) : (tile.h ?? 1);
      const p = gridToWorld(x, y, h, N);
      const mat = patternMat(pal0.grass, 'grass');
      const tileMesh = new THREE.Mesh(getTileCapGeom(cornerMaskFor(x, y, occupiedSet)), mat);
      tileMesh.position.set(p.x, p.y + 0.04, p.z);
      tileMesh.receiveShadow = true;
      tileMesh.castShadow = false;
      tileMesh.userData = { kind: 'tile', x, y };
      islandGroup.add(tileMesh);
      tilePickables.push(tileMesh);

      const fMat = toonMat(mixHex(pal0.soil, '#654c34', 0.22));
      const furrows = [];
      for (const fz of [-0.2, 0.2]) {
        const fur = new THREE.Mesh(furrowGeom, fMat);
        fur.position.set(0, 0.055, fz);
        fur.receiveShadow = true;
        fur.visible = false;
        tileMesh.add(fur);
        furrows.push(fur);
      }

      const puddle = new THREE.Mesh(puddleGeom, mats.puddle);
      puddle.position.set(0.16, 0.06, 0.12);
      puddle.visible = false;
      tileMesh.add(puddle);

      for (const [mx, mz, rot] of [[-0.25, -0.24, 0.2], [0.24, 0.26, -0.35], [0.08, -0.3, 1.1]]) {
        const mark = new THREE.Mesh(groundMarkGeom, groundMarkMat);
        mark.position.set(mx, 0.056, mz);
        mark.rotation.y = rot;
        tileMesh.add(mark);
      }

      const orderRing = new THREE.Mesh(orderRingGeom, orderRingMat);
      orderRing.rotation.x = -Math.PI / 2;
      orderRing.position.y = 0.075;
      orderRing.visible = false;
      tileMesh.add(orderRing);

      const ts = {
        x, y, h,
        curY: p.y + 0.04,
        baseY: p.y + 0.04,
        mesh: tileMesh,
        mat,
        fMat,
        furrows,
        puddle,
        orderRing,
        cropSlot: null,
        decorSlot: null,
        buildingSlot: null,
        waterfallSlot: null,
        stairsSlot: null,
        pulse: null,
      };
      tileStates.push(ts);
      tileStateMap.set(cellKey(x, y), ts);
    }

    // Sea frontier preview cells for cell-by-cell Extend Land
    frontierGroup = new THREE.Group();
    frontierGroup.visible = state?.tool === 'extend';
    islandGroup.add(frontierGroup);
    frontierPickables = [];
    frontierMap = new Map();
    if (state) {
      for (const fc of frontierCells(state)) {
        const fp = gridToWorld(fc.x, fc.y, 0, N);
        const fMat = new THREE.MeshBasicMaterial({
          color: 0xe6cf9a,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        });
        const fm = new THREE.Mesh(frontierGeom, fMat);
        fm.position.set(fp.x, -0.34, fp.z);
        fm.userData = { kind: 'frontier', x: fc.x, y: fc.y };
        fm.renderOrder = 3;
        frontierGroup.add(fm);
        frontierPickables.push(fm);
        frontierMap.set(cellKey(fc.x, fc.y), fm);
      }
    }

    hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 4),
      new THREE.MeshBasicMaterial({ color: 0xefa846, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.rotation.z = Math.PI / 4;
    hoverRing.visible = false;
    islandGroup.add(hoverRing);

    // Coastal grass perches for wild birds along island edges
    fencePerches = [];
    const tileSet = new Set(tiles.map((t) => cellKey(t.x, t.y)));
    for (const t of tiles) {
      const h = state ? tileElev(state, t.x, t.y) : (t.h ?? 1);
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        if (!tileSet.has(cellKey(t.x + dx, t.y + dy))) {
          const p = gridToWorld(t.x + dx * 0.32, t.y + dy * 0.32, h, N);
          fencePerches.push(new THREE.Vector3(p.x, p.y + 0.08, p.z));
        }
      }
    }

    // Cottage + hay on the 2x2 Cottage Headland
    cottage = makeCottage3D(rand, mats, cottageWinMat, N);
    islandGroup.add(cottage.group);
    const cottageShadow = makeContactShadow(2.4, 2.1, 0.24);
    cottageShadow.position.y = 0.014;
    cottage.group.add(cottageShadow);
    cottageLight.position.set(cottage.group.position.x, cottage.group.position.y + 1.1, cottage.group.position.z + 0.3);

    const hayPos = gridToWorld(-1.8, -0.55, 2.5, N);
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.28, 8), mats.hay);
    hay.rotation.z = Math.PI / 2;
    hay.position.set(hayPos.x, hayPos.y + 0.14, hayPos.z);
    hay.castShadow = true;
    addInk(hay, { soft: true });
    hay.visible = !cityDemo;
    islandGroup.add(hay);

    // Physical upgrade props
    const upgradePropsGroup = new THREE.Group();
    islandGroup.add(upgradePropsGroup);
    wellProp = makeUpgradeProp3D('well');
    wellProp.group.position.copy(gridToWorld(-0.85, -0.68, 2.5, N));
    wellProp.group.visible = false;
    upgradePropsGroup.add(wellProp.group);

    barrelProp = makeUpgradeProp3D('barrel');
    barrelProp.group.position.copy(gridToWorld(-0.72, -1.62, 2.5, N));
    barrelProp.group.visible = false;
    upgradePropsGroup.add(barrelProp.group);

    scarecrowProp = makeUpgradeProp3D('scarecrow');
    scarecrowProp.group.position.copy(gridToWorld(N - 0.28, Math.floor(N * 0.5), state ? tileElev(state, N - 1, Math.floor(N * 0.5)) : 1, N));
    scarecrowProp.group.rotation.y = -Math.PI / 2;
    scarecrowProp.group.visible = false;
    upgradePropsGroup.add(scarecrowProp.group);

    sprinklerProps = [
      [-0.38, -0.38], [N - 0.62, -0.38], [-0.38, N - 0.62], [N - 0.62, N - 0.62],
    ].map(([gx, gy]) => {
      const sp = makeUpgradeProp3D('sprinkler');
      sp.gx = gx;
      sp.gy = gy;
      sp.group.visible = false;
      upgradePropsGroup.add(sp.group);
      return sp;
    });

    // Cozy headland trees & wildflowers (kept firmly on the 2x2 Cottage Headland so none float over sea)
    const treeSpecs = [
      [-2.15, -2.05, 0.92],
      [-0.75, -2.18, 0.84],
      [-2.2, -0.78, 0.88],
    ];
    trees = [];
    const gardenMats = [toonMat('#e9c0c8'), toonMat('#f2dea0'), toonMat('#d3d7e8')];
    for (const [gx, gy, sz] of treeSpecs) {
      const tr = makeTree3D(rand, gx, gy, sz, mats, N);
      const hp = gridToWorld(gx, gy, 2.5, N);
      tr.position.copy(hp);
      islandGroup.add(tr);
      trees.push(tr);
      const treeShadow = makeContactShadow(0.95, 0.95, 0.2);
      treeShadow.position.set(tr.position.x, tr.position.y + 0.014, tr.position.z);
      islandGroup.add(treeShadow);
      for (let fi = 0; fi < 3; fi++) {
        const fx = gx + (rand() - 0.5) * 0.45;
        const fy = gy + (rand() - 0.5) * 0.45;
        const fp = gridToWorld(fx, fy, 2.5, N);
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), gardenMats[fi % gardenMats.length]);
        fl.position.set(fp.x, fp.y + 0.06, fp.z);
        islandGroup.add(fl);
      }
    }

    // Legacy slot visuals (only hit-pickable when actually occupied by a legacy save/preset)
    slotHitMeshes = [];
    slotPadMeshes = [];
    slotVisuals = slots.map(([gx, gy], id) => {
      const h = slotHeight(id);
      const pos = gridToWorld(gx, gy, h, N);
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.5, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(pos.x, pos.y + 0.22, pos.z);
      hit.userData = { kind: 'slot', slot: id };
      islandGroup.add(hit);
      slotHitMeshes.push(hit);

      const padRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.58, 0.04, 10),
        new THREE.MeshBasicMaterial({ color: 0x7d9c53, transparent: true, opacity: 0.48 }),
      );
      padRing.position.set(pos.x, pos.y + 0.03, pos.z);
      padRing.visible = false;
      islandGroup.add(padRing);
      slotPadMeshes.push(padRing);

      const anchor = new THREE.Group();
      anchor.position.copy(pos);
      anchor.rotation.y = slotFacing(id);
      islandGroup.add(anchor);

      return {
        id, pos, baseY: pos.y, anchor,
        sig: null, anim: null, snowCap: null, glowDisc: null,
        pulse: null, gustUntil: 0,
      };
    });

    comboGroup = new THREE.Group();
    islandGroup.add(comboGroup);
    clotheslines = [];
    previewStones = [];
    for (let i = 0; i < 12; i++) {
      const st = new THREE.Mesh(stoneGeom, previewMat);
      st.visible = false;
      islandGroup.add(st);
      previewStones.push(st);
    }

    patchGroup = new THREE.Group();
    islandGroup.add(patchGroup);
    decorClusterGroup = new THREE.Group();
    islandGroup.add(decorClusterGroup);

    lastHeightSig = '';
    lastFenceSig = '';
    lastComboSig = '';
    lastPatchSig = '';
    lastClusterSig = '';

    if (living) {
      living.syncBounds({ gridSize: N, pondCenter, fencePerches, slotVisuals });
    }
  }

  function rebuildFieldLips(state) {
    clearGroup(fieldLipGroup);
    const N = gridOf(state);
    const half = halfOf(N);
    const occSet = new Set((state.tiles || []).map((t) => cellKey(t.x, t.y)));
    for (const [hx, hy] of [[-2, -2], [-1, -2], [-2, -1], [-1, -1]]) occSet.add(cellKey(hx, hy));
    for (const [px, py] of [[N, -1], [N + 1, -1], [N, 0], [N + 1, 0]]) occSet.add(cellKey(px, py));
    const dirs = [
      [1, 0, 0.5, 0, 0.07, 1.02, 2, 4],
      [-1, 0, -0.5, 0, 0.07, 1.02, 1, 8],
      [0, 1, 0, 0.5, 1.02, 0.07, 8, 4],
      [0, -1, 0, -0.5, 1.02, 0.07, 1, 2],
    ];
    let stepCount = 0;
    for (const tile of state.tiles || []) {
      const gx = tile.x;
      const gy = tile.y;
      const h = tileElev(state, gx, gy);
      const topY = h * STEP_H;
      const mask = cornerMaskFor(gx, gy, occSet);
      for (const [dx, dz, ox, oz, bw, bd, cStart, cEnd] of dirs) {
        const nx = gx + dx;
        const nz = gy + dz;
        const nt = tileAt(state, nx, nz);
        const nh = nt
          ? tileElev(state, nx, nz)
          : (nx >= -2 && nx <= -1 && nz >= -2 && nz <= -1)
            ? 2.5
            : -0.5;
        if (h > nh) {
          const diff = h - nh;
          const rimMat = h >= 9 ? mats.alpineStone : mats.cliff;
          const trimS = !nt && (mask & cStart) ? 0.36 : 0;
          const trimE = !nt && (mask & cEnd) ? 0.36 : 0;
          const len = 1.02 - trimS - trimE;
          if (!nt && len < 0.16) continue;
          const shift = (trimS - trimE) * 0.5;
          const beamW = bw === 0.07 ? 0.07 : len;
          const beamD = bd === 0.07 ? 0.07 : len;
          const bx = gx - half + ox + (dx === 0 ? shift : 0);
          const bz = gy - half + oz + (dz === 0 ? shift : 0);
          const beam = new THREE.Mesh(new THREE.BoxGeometry(beamW, 0.08, beamD), rimMat);
          beam.position.set(bx, topY - 0.025, bz);
          beam.receiveShadow = true;
          beam.castShadow = true;
          addInk(beam, { threshold: 25, soft: true });
          fieldLipGroup.add(beam);

          if (diff >= 2 && nt) {
            for (let lvl = nh + 1; lvl < h; lvl++) {
              const ledgeMat = lvl % 2 === 0 ? mats.stone : mats.cliff;
              const ledge = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 1.15, 0.055, bd * 1.15),
                lvl >= 9 ? mats.alpineStone : ledgeMat,
              );
              ledge.position.set(gx - half + ox, lvl * STEP_H - 0.015, gy - half + oz);
              ledge.receiveShadow = true;
              addInk(ledge, { soft: true });
              fieldLipGroup.add(ledge);
            }
          }

          if (nt && diff === 1 && (gx + gy) % 5 === 0 && stepCount < 8) {
            stepCount += 1;
            const stepMesh = new THREE.Mesh(
              new THREE.BoxGeometry(dx !== 0 ? 0.22 : 0.42, 0.14, dz !== 0 ? 0.22 : 0.42),
              mats.stone,
            );
            stepMesh.position.set(gx - half + ox * 1.12, topY - STEP_H * 0.5, gy - half + oz * 1.12);
            stepMesh.castShadow = true;
            stepMesh.receiveShadow = true;
            addInk(stepMesh, { soft: true });
            fieldLipGroup.add(stepMesh);
          }
        }
      }
    }
  }

  function rebuildFence() {
    clearGroup(fenceGroup);
    clearGroup(buntingGroup);
    fenceGroup.visible = false;
    buntingGroup.visible = false;
  }

  rebuildIsland(null);

  living = initLivingWorld({
    worldGroup,
    pondCenter,
    fencePerches,
    slotVisuals,
    gridToWorld,
    surfaceY,
    spawnFx,
    onAutoWater,
    onAutoPlant,
    onAutoHarvest,
    onAutoFeed,
    onFireExtinguished,
    onEncounterTip,
    gridSize: 10,
    doors: doorEntries,
    openDoor: (door, now) => { door.openUntil = Math.max(door.openUntil, now + 1700); },
  });

  /* ------------------------ ambient clouds, butterflies, stars, rain, snow */
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52 });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + Math.random() * 0.35, 1), cloudMat);
      puff.position.set((k - 1) * 0.55, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.3);
      puff.scale.y = 0.58;
      cg.add(puff);
    }
    const radius = 15.2 + Math.random() * 4.5;
    const a0 = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    const baseY = 4.2 + Math.random() * 2.4;
    cg.position.set(Math.cos(a0) * radius, baseY, Math.sin(a0) * radius);
    scene.add(cg);
    clouds.push({ group: cg, radius, a0, speed: 0.02 + Math.random() * 0.018, baseY });
  }

  const butterflies = [];
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xfaf6ec, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), wingMat);
    lw.position.x = -0.055;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), wingMat);
    rw.position.x = 0.055;
    bg.add(lw, rw);
    scene.add(bg);
    butterflies.push({ group: bg, lw, rw, r: 1.5 + Math.random() * 2.8, ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 0.45 });
  }

  const starPos = [];
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 11 + Math.random() * 9;
    starPos.push(Math.cos(a) * d, 6.0 + Math.random() * 6, Math.sin(a) * d);
  }
  const starGeom = new THREE.BufferGeometry();
  starGeom.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfffce6, size: 0.16, transparent: true, opacity: 0 });
  scene.add(new THREE.Points(starGeom, starMat));

  const rainCount = 160;
  const rainArr = new Float32Array(rainCount * 6);
  const rainSeeds = [];
  for (let i = 0; i < rainCount; i++) {
    rainSeeds.push({ x: (Math.random() - 0.5) * 22, y: Math.random() * 11, z: (Math.random() - 0.5) * 22, sp: 5 + Math.random() * 4 });
  }
  const rainGeom = new THREE.BufferGeometry();
  rainGeom.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xb0ccda, transparent: true, opacity: 0.48 });
  const rainLines = new THREE.LineSegments(rainGeom, rainMat);
  rainLines.visible = false;
  scene.add(rainLines);

  const snowCount = 90;
  const snowArr = new Float32Array(snowCount * 3);
  const snowSeeds = [];
  for (let i = 0; i < snowCount; i++) {
    const s = { x: (Math.random() - 0.5) * 20, y: Math.random() * 9.5, z: (Math.random() - 0.5) * 20, sp: 0.9 + Math.random() * 0.7, ph: Math.random() * 6.28 };
    snowSeeds.push(s);
    snowArr[i * 3] = s.x;
    snowArr[i * 3 + 1] = s.y;
    snowArr[i * 3 + 2] = s.z;
  }
  const snowGeom = new THREE.BufferGeometry();
  snowGeom.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
  const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.85 });
  const snowPoints = new THREE.Points(snowGeom, snowMat);
  snowPoints.visible = false;
  scene.add(snowPoints);

  const leafCount = 45;
  const leafArr = new Float32Array(leafCount * 3);
  const leafColors = new Float32Array(leafCount * 3);
  const leafSeeds = [];
  const leafPalette = [new THREE.Color('#d97a3a'), new THREE.Color('#e2b144'), new THREE.Color('#c05a3e')];
  for (let i = 0; i < leafCount; i++) {
    const s = { x: (Math.random() - 0.5) * 18, y: Math.random() * 8.5, z: (Math.random() - 0.5) * 18, sp: 0.7 + Math.random() * 0.55, ph: Math.random() * 6.28 };
    leafSeeds.push(s);
    leafArr[i * 3] = s.x;
    leafArr[i * 3 + 1] = s.y;
    leafArr[i * 3 + 2] = s.z;
    const c = leafPalette[i % leafPalette.length];
    leafColors[i * 3] = c.r;
    leafColors[i * 3 + 1] = c.g;
    leafColors[i * 3 + 2] = c.b;
  }
  const leafGeom = new THREE.BufferGeometry();
  leafGeom.setAttribute('position', new THREE.BufferAttribute(leafArr, 3));
  leafGeom.setAttribute('color', new THREE.BufferAttribute(leafColors, 3));
  const leafMat = new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.88 });
  const leafPoints = new THREE.Points(leafGeom, leafMat);
  leafPoints.visible = false;
  scene.add(leafPoints);

  const fireflyCount = 18;
  const fireflyArr = new Float32Array(fireflyCount * 3);
  const fireflySeeds = [];
  for (let i = 0; i < fireflyCount; i++) {
    const s = { x: (Math.random() - 0.5) * 13, y: 0.65 + Math.random() * 1.4, z: (Math.random() - 0.5) * 13, ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 0.6 };
    fireflySeeds.push(s);
    fireflyArr[i * 3] = s.x;
    fireflyArr[i * 3 + 1] = s.y;
    fireflyArr[i * 3 + 2] = s.z;
  }
  const fireflyGeom = new THREE.BufferGeometry();
  fireflyGeom.setAttribute('position', new THREE.BufferAttribute(fireflyArr, 3));
  const fireflyMat = new THREE.PointsMaterial({ color: 0xffe47a, size: 0.15, transparent: true, opacity: 0 });
  const fireflyPoints = new THREE.Points(fireflyGeom, fireflyMat);
  fireflyPoints.visible = false;
  scene.add(fireflyPoints);

  function pulseTile(x, y, kind) {
    const ts = tileStateMap.get(cellKey(x, y));
    if (!ts) return;
    ts.pulse = { kind, t0: performance.now(), dur: kind === 'plant' ? 400 : 340 };
  }

  function pulseSlot(slotId) {
    const sv = slotVisuals[slotId];
    if (!sv) return;
    sv.pulse = { t0: performance.now(), dur: 440 };
  }

  function boostMill(slotId) {
    const sv = slotVisuals[slotId];
    if (sv) sv.gustUntil = performance.now() + 4500;
  }

  function pokeCottage() {
    cottageBoostUntil = performance.now() + 2600;
    if (cottage) {
      spawnFx('puff', cottage.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), { color: '#faf6ee' });
    }
  }

  /* ------------------------ camera & raycasting */
  let viewW = 1;
  let viewH = 1;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  function resize(w, h) {
    viewW = Math.max(1, w);
    viewH = Math.max(1, h);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(viewW, viewH, false);
  }

  function updateCamera(cam) {
    const aspect = viewW / viewH;
    const effSize = Math.max(curGridSize, curBounds.span || curGridSize);
    const baseSpan = cityDemo
      ? Math.min(36, Math.max(13.2, 18.2 / Math.max(0.52, aspect))) + (effSize - 10) * 0.9
      : Math.min(44, Math.max(15.6, 22.2 / Math.max(0.52, aspect))) + (effSize - 10) * 1.15;
    const halfH = (baseSpan / cam.zoom) * 0.5;
    const halfW = halfH * aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();

    const target = new THREE.Vector3(cam.panX, 0.45, cam.panZ);
    const dist = 28;
    const cy = Math.cos(cam.pitch);
    camera.position.set(
      target.x + Math.sin(cam.yaw) * cy * dist,
      target.y + Math.sin(cam.pitch) * dist,
      target.z + Math.cos(cam.yaw) * cy * dist,
    );
    camera.lookAt(target);
  }

  function isMeshVisible(h) {
    let cur = h;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  function pick(sx, sy, slotMode, allowCritters = true, tool = '') {
    ndc.x = (sx / viewW) * 2 - 1;
    ndc.y = -(sy / viewH) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (tool === 'extend' && frontierGroup.visible && frontierPickables.length) {
      const fHits = raycaster.intersectObjects(frontierPickables, false);
      if (fHits.length) {
        const d = fHits[0].object.userData;
        return { kind: 'frontier', x: d.x, y: d.y, worldPos: fHits[0].object.position.clone() };
      }
    }

    if (slotMode) {
      const occupiedSlots = slotHitMeshes.filter((h) => h.userData.occupied);
      const hits = raycaster.intersectObjects(occupiedSlots, false);
      if (hits.length) {
        const slot = hits[0].object.userData.slot;
        return { kind: 'slot', slot, worldPos: slotVisuals[slot].pos.clone() };
      }
      return null;
    }

    if (fireVisual.group.visible) {
      const fireHits = raycaster.intersectObject(fireVisual.hitbox, false);
      if (fireHits.length) {
        return { kind: 'fire', worldPos: fireVisual.group.position.clone() };
      }
    }

    if (allowCritters) {
      const visibleAnimals = living.pickables.filter(isMeshVisible);
      const visibleVillagers = (living.villagerPickables || []).filter(isMeshVisible);
      const critterTargets = cottage
        ? [...visibleAnimals, ...visibleVillagers, cottage.hitbox]
        : [...visibleAnimals, ...visibleVillagers];
      const critterHits = raycaster.intersectObjects(critterTargets, false);
      if (critterHits.length) {
        const d = critterHits[0].object.userData;
        if (d.kind === 'animal') {
          return { kind: 'animal', id: d.id, species: d.species, isWild: d.isWild, worldPos: critterHits[0].point.clone() };
        }
        if (d.kind === 'villager') {
          return { kind: 'villager', id: d.id, name: d.name, role: d.role, outfit: d.outfit, worldPos: critterHits[0].point.clone() };
        }
        if (d.kind === 'cottage') {
          return { kind: 'cottage', worldPos: cottage.group.position.clone() };
        }
      }
    }

    const occupiedSlots = slotHitMeshes.filter((h) => h.userData.occupied);
    const targets = [...tilePickables, ...occupiedSlots];
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length) {
      const data = hits[0].object.userData;
      if (data.kind === 'tile') {
        const t = tileStateMap.get(cellKey(data.x, data.y));
        if (!t) return null;
        return { kind: 'tile', x: data.x, y: data.y, worldPos: t.mesh.position.clone() };
      }
      if (data.kind === 'slot') {
        return { kind: 'slot', slot: data.slot, worldPos: slotVisuals[data.slot].pos.clone() };
      }
    }

    const visibleBoats = boatPickables.filter(isMeshVisible);
    const boatHits = raycaster.intersectObjects(visibleBoats, false);
    if (boatHits.length) {
      const d = boatHits[0].object.userData;
      return { kind: 'boat', boatKind: d.boatKind, name: d.name, worldPos: boatHits[0].point.clone() };
    }
    return null;
  }

  function pickDropTarget(sx, sy, state) {
    ndc.x = (sx / viewW) * 2 - 1;
    ndc.y = -(sy / viewH) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(tilePickables, false);
    if (hits.length) {
      const data = hits[0].object.userData;
      const t = tileStateMap.get(cellKey(data.x, data.y));
      if (t) {
        return {
          kind: 'tile',
          x: data.x,
          y: data.y,
          worldPos: new THREE.Vector3(hits[0].point.x, t.baseY + 0.05, hits[0].point.z),
          valid: true,
        };
      }
    }
    const n = gridOf(state);
    const half = halfOf(n);
    dropPlane.constant = -(2.5 * STEP_H + 0.04);
    if (raycaster.ray.intersectPlane(dropPlane, dropPlaneHit)) {
      const gx = dropPlaneHit.x + half;
      const gy = dropPlaneHit.z + half;
      if (gx >= -2.5 && gx <= -0.5 && gy >= -2.5 && gy <= -0.5) {
        return { kind: 'headland', worldPos: dropPlaneHit.clone(), valid: true };
      }
    }
    dropPlane.constant = -0.34;
    if (raycaster.ray.intersectPlane(dropPlane, dropPlaneHit)) {
      return { kind: 'sea', worldPos: dropPlaneHit.clone(), valid: false };
    }
    return null;
  }

  function worldPosOfTile(x, y) {
    const ts = tileStateMap.get(cellKey(x, y));
    return ts ? ts.mesh.position.clone() : new THREE.Vector3();
  }

  function worldPosOfSlot(slot) {
    return slotVisuals[slot] ? slotVisuals[slot].pos.clone() : new THREE.Vector3();
  }

  function updatePlacementPreview(state, hover, seasonIdx, rotation) {
    visiblePreviewKind = '';
    terrainGhost.visible = false;
    if (hover?.kind === 'frontier' && state.tool === 'extend') {
      if (tileGhost) tileGhost.visible = false;
      const fm = frontierMap.get(cellKey(hover.x, hover.y));
      if (fm) {
        const N = gridOf(state);
        const p = gridToWorld(hover.x, hover.y, 0, N);
        terrainGhost.scale.set(1, 0.25, 1);
        terrainGhost.position.set(p.x, -0.22, p.z);
        terrainFillMat.color.setHex(0xe8c474);
        terrainLineMat.color.setHex(0xc99c42);
        terrainGhost.visible = true;
        visiblePreviewKind = 'extend';
      }
      return;
    }

    const preview = hover && Number.isInteger(hover.x) && Number.isInteger(hover.y)
      ? placementPreview(state, hover.x, hover.y)
      : null;
    if (!preview) {
      if (tileGhost) tileGhost.visible = false;
      return;
    }

    const N = gridOf(state);
    const p = gridToWorld(hover.x, hover.y, tileElev(state, hover.x, hover.y), N);
    p.y += 0.04;
    if (preview.kind === 'terrain' || preview.kind === 'carve') {
      if (tileGhost) tileGhost.visible = false;
      const targetH = preview.kind === 'carve' ? 0 : Math.max(0, Math.min(MAX_HEIGHT, preview.targetH));
      const height = preview.kind === 'carve' ? 0.35 : Math.max(0.14, targetH * STEP_H - blockBaseY);
      terrainGhost.scale.set(1, height, 1);
      terrainGhost.position.set(p.x, preview.kind === 'carve' ? p.y - 0.08 : (blockBaseY + height / 2), p.z);
      terrainFillMat.color.setHex(!preview.valid ? 0xd46750 : preview.kind === 'carve' ? 0x5ca3b5 : 0x7fa85d);
      terrainLineMat.color.setHex(!preview.valid ? 0xb84e3c : preview.kind === 'carve' ? 0x3b7888 : 0x66864f);
      terrainGhost.visible = true;
      visiblePreviewKind = preview.kind;
      return;
    }

    const sig = `${preview.kind}:${preview.key}:${preview.level || 1}:${preview.floors || 1}:${preview.valid}:${seasonIdx}:${hover.x}:${hover.y}:${rotation}`;
    if (!tileGhost || tileGhostSig !== sig) {
      if (tileGhost) {
        worldGroup.remove(tileGhost);
        disposeObject3D(tileGhost);
      }
      let group;
      if (preview.kind === 'farm') {
        group = makeBuilding3D(preview.key, 0, preview.level || 1, false, buildingWinMat, true).group;
        group.scale.setScalar(0.88);
        group.rotation.y = rotation * Math.PI / 180;
      } else if (preview.kind === 'town') {
        const def = TOWN_BUILDINGS[preview.key];
        const ctx = townContext(state, hover.x, hover.y);
        const existing = tileAt(state, hover.x, hover.y)?.building;
        ctx.palette = preview.palette ?? ((((hover.x * 3 + hover.y * 5) % 6) + 6) % 6);
        ctx.floors = preview.floors
          || (existing?.type === preview.key && def.stackable
            ? Math.min(def.maxFloors || MAX_FLOORS, (existing.floors || 1) + 1)
            : 1);
        group = makeTownBuilding3D(preview.key, preview.level || existing?.level || 1, ctx, buildingWinMat, seasonIdx).group;
        group.rotation.y = rotation * Math.PI / 180;
      } else {
        group = makeDecor3D(preview.key, decorNeighbors(state, hover.x, hover.y, preview.key), seasonIdx, buildingWinMat).group;
      }
      group.position.y = 0.05;
      tileGhost = makeGhost(group, preview.valid);
      tileGhostSig = sig;
      worldGroup.add(tileGhost);
    }
    tileGhost.position.copy(p);
    tileGhost.visible = true;
    visiblePreviewKind = preview.kind;
  }

  /* ------------------------ frame sync & render */
  function syncSeason(si) {
    if (si === curSeason) return;
    curSeason = si;
    const c = paletteFor(si);
    mats.grass.color.set(c.grass);
    mats.grassAlt.color.set(c.grassAlt);
    mats.cliff.color.set(c.cliff);
    mats.skirtMid.color.set(c.skirtMid);
    mats.skirtDeep.color.set(c.skirtDeep);
    mats.canopy.color.set(c.canopy);
    mats.canopyAlt.color.set(c.canopyAlt);
    mats.trunk.color.set(c.trunk);
    mats.water.color.set(c.water);
    mats.ocean.color.set(c.ocean);
    mats.sand.color.set(c.sand);
    mats.roof.color.set(c.roof);
    hemi.color.set(c.hemiSky);
    hemi.groundColor.set(c.hemiGround);
  }

  function updateGlowDisc(disc, night) {
    if (!disc) return;
    const show = night > 0.25;
    disc.visible = show;
    if (show) disc.material.opacity = Math.min(0.65, (night - 0.25) * 0.9);
  }

  let simClock = 0;

  function render(state, cam, now, { hover = null, buildMode = null, buildHover = -1, moveFrom = -1, placementRotation = 0 } = {}) {
    const dtSec = Math.min(0.08, Math.max(0.001, (now - (render.lastNow || now)) / 1000));
    render.lastNow = now;
    const effSpeed = state.speed === 0 ? 0 : state.speed === 2 ? 2 : 1;
    simClock += dtSec * 1000 * effSpeed;
    const animNow = simClock;

    const N = gridOf(state);
    const rev = state.islandRev || 1;
    if (N !== curGridSize || rev !== curIslandRev) {
      rebuildIsland(state);
    }
    frontierGroup.visible = state.tool === 'extend';
    if (frontierGroup.visible) {
      const hKey = hover?.kind === 'frontier' ? cellKey(hover.x, hover.y) : '';
      for (const [fk, fm] of frontierMap.entries()) {
        const hovered = fk === hKey;
        fm.material.opacity = hovered ? 0.85 : 0.44;
        fm.position.y = hovered ? -0.28 : -0.34;
      }
    }

    updateCamera(cam);
    const si = seasonOf(state);
    syncSeason(si);

    const ev = eventOf(state);
    const isStorm = ev === 'storm';
    const rainy = weatherOf(state) === 2 || isStorm;
    const t = timeOfDay(state);
    const night = Math.min(1, smooth(0.88, 1, t) + (1 - smooth(0, 0.16, t)));
    const warm = Math.max(0, 1 - Math.abs(t - 0.18) / 0.12) * 0.6 + Math.max(0, 1 - Math.abs(t - 0.78) / 0.1) * 0.85;

    if (isStorm && effSpeed > 0) {
      if (now >= nextLightningAt) {
        nextLightningAt = now + 5500 + Math.random() * 5500;
        lightningFlash = 1.0;
        if (onLightning) onLightning();
      }
    } else {
      lightningFlash = 0;
    }
    lightningFlash = Math.max(0, lightningFlash - dtSec * 3.5);

    const palC = paletteFor(si);
    const stormDark = isStorm ? 0.45 : rainy ? 0.28 : 0;
    const topHex = mixHex(mixHex(palC.skyTop, '#6c808f', stormDark), '#1f2842', night * 0.72);
    const botHex = mixHex(mixHex(palC.skyBot, '#7c8f9c', stormDark), '#354368', night * 0.68);
    const warmTop = warm > 0.02 && !isStorm ? mixHex(topHex, '#ffd6a3', warm * 0.25) : topHex;
    canvas.style.background = `linear-gradient(180deg, ${warmTop} 0%, ${botHex} 100%)`;

    const sunAngle = (t - 0.22) * Math.PI * 1.45;
    const sunElev = Math.max(4.5, Math.sin((t - 0.12) * Math.PI * 1.3) * 14);
    sun.position.set(curBounds.cx + Math.cos(sunAngle) * 14, sunElev, curBounds.cz + Math.sin(sunAngle) * 12);
    sun.intensity = Math.max(0.25, 1.2 - night * 0.8 - (isStorm ? 0.34 : rainy ? 0.22 : 0)) + lightningFlash * 1.35;
    sun.color.set(warm > 0.1 ? mixHex('#fff3db', '#ffbe78', Math.min(1, warm)) : night > 0.4 ? '#9ab4e8' : '#fff3db');
    hemi.intensity = Math.max(0.45, 0.86 - night * 0.38) + lightningFlash * 0.65;

    cottageLight.intensity = night * 1.15;

    const winHex = (t < 0.16 || t > 0.74) ? 0xffe084 : 0xe8dec0;
    cottageWinMat.color.setHex(t < 0.16 || t > 0.74 ? 0xffe48c : 0xf2e3a8);
    buildingWinMat.color.setHex(winHex);
    starMat.opacity = night * (0.6 + 0.3 * Math.sin(animNow / 700));

    // Cottage chimney smoke, snow cap & glow
    if (cottage) {
      cottage.snowCap.visible = si === 3;
      updateGlowDisc(cottage.glowDisc, night);
      const smokeSpeed = now < cottageBoostUntil ? 1500 : 2800;
      for (const sm of cottage.smoke) {
        const ph = (animNow / smokeSpeed + sm.phaseOffset) % 1;
        sm.mesh.position.set(
          cottage.chimneyTop.x + Math.sin(ph * 4) * 0.08,
          cottage.chimneyTop.y + ph * 0.75,
          cottage.chimneyTop.z,
        );
        sm.mesh.scale.setScalar(0.6 + ph * 1.3 * (1 - ph * 0.5));
        sm.mesh.visible = ph < 0.96;
      }
    }

    if (rowboat) {
      rowboat.visible = hasBuilding(state, 'boathouse');
      if (rowboat.visible) {
        rowboat.position.y = -0.03 + Math.sin(animNow / 700) * 0.012;
        rowboat.rotation.z = Math.sin(animNow / 950) * 0.05;
      }
    }

    // Physical upgrade props
    if (wellProp) wellProp.group.visible = Boolean(state.upgrades.well);
    if (barrelProp) barrelProp.group.visible = Boolean(state.upgrades.barrel);
    if (scarecrowProp) scarecrowProp.group.visible = Boolean(state.upgrades.scarecrow);
    const hasSprinkler = Boolean(state.upgrades.sprinkler);
    for (const sp of sprinklerProps) {
      sp.group.visible = hasSprinkler;
      if (hasSprinkler) {
        const cx = Math.max(0, Math.min(N - 1, Math.round(sp.gx)));
        const cy = Math.max(0, Math.min(N - 1, Math.round(sp.gy)));
        const p = gridToWorld(sp.gx, sp.gy, tileElev(state, cx, cy), N);
        sp.group.position.set(p.x, p.y + 0.08, p.z);
        if (sp.anim.rotor) sp.anim.rotor.rotation.y = animNow * 0.004;
      }
    }

    // Shoreline foam, sea buoys & maritime fleet
    if (shoreFoam) {
      const fPulse = Math.sin(animNow / 1100);
      shoreFoam.scale.setScalar(1 + fPulse * 0.015);
      for (const ch of shoreFoam.children || []) {
        if (ch.material) ch.material.opacity = 0.44 + fPulse * 0.14;
      }
    }
    for (const buoy of seaBuoys) {
      buoy.group.position.y = -0.56 + Math.sin(animNow / 700 + buoy.phase) * 0.03;
      buoy.group.rotation.z = Math.sin(animNow / 900 + buoy.phase) * 0.1;
    }

    const harborCount = state.tiles.filter((ti) => ti.building?.type === 'harbor').length;
    const harborMaxLvl = maxTownBuildingLevel(state, 'harbor');
    const portCount = state.tiles.filter((ti) => ti.building?.type === 'port').length;
    const portMaxLvl = maxTownBuildingLevel(state, 'port');
    const hasLighthouse = state.tiles.some((ti) => ti.building?.type === 'tower' && tileElev(state, ti.x, ti.y) >= 6);
    for (const v of fleetVessels) {
      let show = false;
      if (v.minMode === 'ambient') show = true;
      else if (v.minMode === 'harbor1') show = harborCount >= 1;
      else if (v.minMode === 'harbor2') show = harborCount >= 2 || harborMaxLvl >= 2;
      else if (v.minMode === 'sail2') show = harborMaxLvl >= 2 || hasLighthouse || portCount >= 1;
      else if (v.minMode === 'port1') show = portCount >= 1;
      else if (v.minMode === 'port2') show = portCount >= 2 || portMaxLvl >= 2;
      v.group.visible = show;
      if (!show) continue;
      v.angle += dtSec * effSpeed * v.speed * v.dir;
      const rad = (curBounds.span || N) * 0.52 + 2.4 + v.radiusOff;
      const vx = curBounds.cx + Math.cos(v.angle) * (rad + Math.sin(v.angle * 2) * 0.45);
      const vz = curBounds.cz + Math.sin(v.angle) * (rad + Math.cos(v.angle * 2) * 0.45);
      const nx = curBounds.cx + Math.cos(v.angle + 0.02 * v.dir) * (rad + Math.sin((v.angle + 0.02 * v.dir) * 2) * 0.45);
      const nz = curBounds.cz + Math.sin(v.angle + 0.02 * v.dir) * (rad + Math.cos((v.angle + 0.02 * v.dir) * 2) * 0.45);
      v.group.position.set(vx, -0.54 + Math.sin(animNow / 850 + v.phase) * 0.035, vz);
      v.group.rotation.y = Math.atan2(nx - vx, nz - vz);
      v.group.rotation.z = Math.sin(animNow / 950 + v.phase) * 0.045;
      if (v.smoke) {
        for (const sm of v.smoke) {
          const ph = (animNow / 2100 + sm.phase) % 1;
          sm.mesh.position.set(Math.sin(ph * 4) * 0.08, 0.9 + ph * 0.75, -0.48 - ph * 0.25);
          sm.mesh.scale.setScalar(0.6 + ph * 1.4);
          sm.mesh.visible = ph < 0.95;
        }
      }
      if (v.kind === 'ship' && effSpeed > 0 && onShipVisit) {
        if (!v.lastVisit) v.lastVisit = animNow;
        if (animNow - v.lastVisit > 42000) {
          v.lastVisit = animNow;
          const reward = 12 + portMaxLvl * 5;
          onShipVisit(v.group.position.clone().add(new THREE.Vector3(0, 0.6, 0)), reward);
        }
      }
    }

    // Wind sway on perimeter trees & wildflowers
    const windAmp = isStorm ? 2.6 : rainy ? 1.6 : 1;
    for (const tr of trees) {
      tr.rotation.z = Math.sin(animNow / 1500 + tr.userData.swayPhase) * 0.025 * windAmp;
    }
    for (const pl of swayPlants) {
      pl.group.rotation.z = Math.sin(animNow / 1100 + pl.phase) * pl.amp * windAmp;
    }

    for (const r of pondRipples) {
      const ph = (animNow / 2200 + r.phase) % 1;
      r.mesh.scale.setScalar(0.5 + ph * 1.4);
      r.mesh.material.opacity = 0.42 * (1 - ph);
    }

    buntingGroup.visible = Boolean(ev && !isStorm && ev !== 'fire');

    // Dynamic Fire / Wedding / Party visual FX
    const dynEv = state.dynamicEvent && state.clock < state.dynamicEvent.endsAt ? state.dynamicEvent : null;
    if (dynEv && dynEv.type === 'fire') {
      let fPos = null;
      if (dynEv.slot >= 0 && slotVisuals[dynEv.slot]) {
        fPos = slotVisuals[dynEv.slot].pos.clone().add(new THREE.Vector3(0, 0.45, 0));
      } else if (dynEv.x >= 0 && dynEv.y >= 0) {
        fPos = gridToWorld(dynEv.x, dynEv.y, tileElev(state, dynEv.x, dynEv.y), N).add(new THREE.Vector3(0, 0.45, 0));
      }
      if (fPos) {
        fireVisual.group.visible = true;
        fireVisual.group.position.copy(fPos);
        for (const fl of fireVisual.flames) {
          fl.mesh.scale.y = 0.8 + Math.sin(now / 70 + fl.phase) * 0.35;
          fl.mesh.scale.x = 0.85 + Math.cos(now / 90 + fl.phase) * 0.2;
        }
        if (Math.random() < dtSec * 3.5) {
          spawnFx('puff', fPos.clone().add(new THREE.Vector3(0, 0.2, 0)), { color: '#6b6d72' });
        }
      } else {
        fireVisual.group.visible = false;
      }
    } else {
      fireVisual.group.visible = false;
    }

    if (dynEv && dynEv.type === 'wedding') {
      const wPos = gridToWorld(dynEv.x, dynEv.y, tileElev(state, dynEv.x, dynEv.y), N);
      weddingArch.visible = true;
      weddingArch.position.set(wPos.x, wPos.y + 0.08, wPos.z + 0.35);
      if (now >= nextPartySparkAt && effSpeed > 0) {
        nextPartySparkAt = now + 950;
        spawnFx('puff', wPos.clone().add(new THREE.Vector3(0, 0.65, 0.35)), { color: Math.random() < 0.5 ? '#f5b8c8' : '#ffe484' });
      }
    } else {
      weddingArch.visible = false;
      if ((dynEv?.type === 'party' || dynEv?.type === 'harvest_rush' || dynEv?.type === 'market_order') && now >= nextPartySparkAt && effSpeed > 0) {
        nextPartySparkAt = now + 1100;
        const pPos = gridToWorld(dynEv.x, dynEv.y, tileElev(state, dynEv.x, dynEv.y), N);
        spawnFx('text', pPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.45, (Math.random() - 0.5) * 0.8)), {
          text: Math.random() < 0.5 ? '♪' : '★',
        });
      }
    }

    // Sync heights -> cliff lips & perimeter fence + auto-gates
    const heightSig = state.tiles.map((ti) => `${ti.x},${ti.y}:${tileElev(state, ti.x, ti.y)}`).join(',');
    if (heightSig !== lastHeightSig) {
      lastHeightSig = heightSig;
      rebuildFieldLips(state);
    }
    const fenceKeys = [];
    for (const bt of state.tiles) {
      const border = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !tileAt(state, bt.x + dx, bt.y + dy));
      if (border) fenceKeys.push(`${bt.x},${bt.y}:${tileElev(state, bt.x, bt.y)}:${bt.decor || ''}:${bt.building?.type || ''}`);
    }
    const fenceSig = fenceKeys.join('|');
    if (fenceSig !== lastFenceSig) {
      lastFenceSig = fenceSig;
      rebuildFence(state);
    }

    // Sync tiles, grass vs soil, decors, farm/town buildings, waterfalls, stairs, crops
    const joinedClusters = [...rowHouseClusters(state), ...marketRowClusters(state), ...landmarkClusters(state)];
    const clusterByTile = new Map();
    for (const cluster of joinedClusters) {
      for (const cell of cluster.cells) clusterByTile.set(cellKey(cell.x, cell.y), cluster);
    }
    const pairs = comboPairs(state);
    const merges = mergedPairs(state);
    const mergedTileKeys = new Set();
    for (const m of merges) {
      if (m.kind === 'tile') {
        mergedTileKeys.add(cellKey(m.a.x, m.a.y));
        mergedTileKeys.add(cellKey(m.b.x, m.b.y));
      }
    }
    const soilHex = palC.soil;
    const wetHex = palC.soilWet;
    let litCount = 0;
    let litSumX = 0;
    let litSumY = 0;
    let litSumZ = 0;
    const orderCrop = dynEv?.type === 'market_order' ? dynEv.crop : null;
    const orderUrgent = Boolean(orderCrop && dynEv.endsAt - state.clock <= 15000);
    visibleOrderMarkers = 0;
    orderRingMat.color.setHex(orderUrgent ? 0xe26b4f : 0xf2bd4f);
    orderRingMat.opacity = 0.72 + Math.sin(animNow / 260) * 0.16;


    for (let i = 0; i < tileStates.length; i++) {
      const ts = tileStates[i];
      const tile = state.tiles[i];
      if (!tile) continue;
      ts.orderRing.visible = false;
      const h = tileElev(state, ts.x, ts.y);
      const targetBaseY = h * STEP_H + 0.04;
      ts.curY = lerpExp(ts.curY, targetBaseY, 14, dtSec);
      if (Math.abs(targetBaseY - ts.curY) < 0.001) ts.curY = targetBaseY;
      ts.baseY = ts.curY;

      const curTopY = ts.curY - 0.04;
      const boxH = Math.max(0.14, curTopY - blockBaseY);
      const bm = fieldBaseMeshes[i];
      if (bm) {
        bm.scale.y = boxH;
        bm.position.y = blockBaseY + boxH / 2;
      }

      const showSoil = Boolean(tile.tilled || tile.crop);
      for (const fur of ts.furrows) fur.visible = showSoil;
      if (showSoil) {
        const tired = mixHex(soilHex, '#e3d0b2', (1 - tile.fert) * 0.4);
        const damp = mixHex(tired, wetHex, Math.min(1, tile.water * 0.88));
        ts.mat.color.set(damp);
        ts.fMat.color.set(mixHex(damp, '#5d452f', 0.25));
        ts.puddle.visible = !tile.decor && !tile.building && tile.water > 0.6;
      } else {
        const baseGrass = (ts.x + ts.y) % 2 === 0 ? palC.grass : palC.grassAlt;
        const alpineGrass = h >= 9 ? mixHex(baseGrass, '#edf2ef', 0.55) : baseGrass;
        ts.mat.color.set(alpineGrass);
        ts.puddle.visible = false;
      }

      let cropElastic = 1;
      if (ts.pulse) {
        const p = (now - ts.pulse.t0) / ts.pulse.dur;
        if (p >= 1) {
          ts.mesh.position.y = ts.baseY;
          ts.pulse = null;
        } else {
          ts.mesh.position.y = ts.baseY - Math.sin(p * Math.PI) * 0.055;
          if (ts.pulse.kind === 'plant') {
            cropElastic = 1 + Math.sin(p * Math.PI) * 0.28 * (1 - p * 0.3);
          }
        }
      } else {
        ts.mesh.position.y = ts.baseY;
      }

      // Decor mesh sync (including Footbridge auto-morph!)
      if (tile.decor) {
        const nb = decorNeighbors(state, ts.x, ts.y, tile.decor);
        const dSig = `${tile.decor}:${nb.mask}:${nb.brookMask}:${nb.pathMask}:${si}`;
        if (!ts.decorSlot || ts.decorSlot.sig !== dSig) {
          if (ts.decorSlot) {
            ts.mesh.remove(ts.decorSlot.built.group);
            disposeObject3D(ts.decorSlot.built.group);
          }
          const built = tile.decor === 'bridge'
            ? makeBridge3D(nb, si)
            : makeDecor3D(tile.decor, nb, si, buildingWinMat);
          built.group.position.y = 0.05;
          ts.mesh.add(built.group);
          ts.decorSlot = { sig: dSig, key: tile.decor, built };
        }
        if (ts.decorSlot.built.glowDisc) {
          updateGlowDisc(ts.decorSlot.built.glowDisc, ts.decorSlot.key === 'campfire' ? Math.max(0.55, night) : night);
        }
        if (ts.decorSlot.built.animFlame) {
          const fl = ts.decorSlot.built.animFlame;
          fl.scale.y = 0.85 + Math.sin(animNow / 85 + i) * 0.28;
          fl.scale.x = 0.9 + Math.cos(animNow / 110 + i) * 0.14;
        }
        if (ts.decorSlot.key === 'lantern' || ts.decorSlot.key === 'campfire' || ts.decorSlot.key === 'signpost') {
          litCount += 1;
          litSumX += ts.mesh.position.x;
          litSumY += ts.mesh.position.y + 0.8;
          litSumZ += ts.mesh.position.z;
        }
        if (ts.decorSlot.built.waterMesh) {
          ts.decorSlot.built.waterMesh.position.y = 0.015 + Math.sin(animNow / 420 + i) * 0.004;
        }
        if (ts.decorSlot.key === 'tree' || ts.decorSlot.key === 'pine' || ts.decorSlot.key === 'palm' || ts.decorSlot.key === 'flowerbed') {
          ts.decorSlot.built.group.rotation.z = Math.sin(animNow / 1200 + i) * 0.03 * windAmp;
        }
      } else if (ts.decorSlot) {
        ts.mesh.remove(ts.decorSlot.built.group);
        disposeObject3D(ts.decorSlot.built.group);
        ts.decorSlot = null;
      }

      // Waterfall sync on brook/bridge drops
      const drops = brookDrops(state, ts.x, ts.y);
      const wfSig = drops.any ? `${drops.n}:${drops.e}:${drops.s}:${drops.w}:${si}` : '';
      if (wfSig) {
        if (!ts.waterfallSlot || ts.waterfallSlot.sig !== wfSig) {
          if (ts.waterfallSlot) {
            ts.mesh.remove(ts.waterfallSlot.built.group);
            disposeObject3D(ts.waterfallSlot.built.group);
          }
          const built = makeWaterfall3D(drops, STEP_H, si);
          built.group.position.y = 0.05;
          ts.mesh.add(built.group);
          ts.waterfallSlot = { sig: wfSig, built };
        }
        for (const f of ts.waterfallSlot.built.foam) {
          f.mesh.position.y = f.baseY + Math.sin(animNow / 240 + f.phase) * 0.02;
        }
      } else if (ts.waterfallSlot) {
        ts.mesh.remove(ts.waterfallSlot.built.group);
        disposeObject3D(ts.waterfallSlot.built.group);
        ts.waterfallSlot = null;
      }

      // Path stairs sync
      const stairs = pathStairs(state, ts.x, ts.y);
      const stSig = stairs.any ? `${stairs.n ? 1 : 0}${stairs.e ? 1 : 0}${stairs.s ? 1 : 0}${stairs.w ? 1 : 0}:${stairs.roadType}:${si}` : '';
      if (stSig) {
        if (!ts.stairsSlot || ts.stairsSlot.sig !== stSig) {
          if (ts.stairsSlot) {
            ts.mesh.remove(ts.stairsSlot.built);
            disposeObject3D(ts.stairsSlot.built);
          }
          const built = makePathStairs3D(stairs, STEP_H, si);
          built.position.y = 0.05;
          ts.mesh.add(built);
          ts.stairsSlot = { sig: stSig, built };
        }
      } else if (ts.stairsSlot) {
        ts.mesh.remove(ts.stairsSlot.built);
        disposeObject3D(ts.stairsSlot.built);
        ts.stairsSlot = null;
      }

      // Farm or Town building sync on grid tile. Joined buildings render as one mesh on the lead tile.
      const tb = tile.building;
      const cluster = clusterByTile.get(cellKey(ts.x, ts.y));
      const follower = cluster && (cluster.lead.x !== ts.x || cluster.lead.y !== ts.y);
      if (tb && !follower) {
        const isFarmB = Boolean(BUILDINGS[tb.type]);
        const mergedTile = isFarmB && mergedTileKeys.has(cellKey(ts.x, ts.y));
        const ctx = isFarmB ? null : townContext(state, ts.x, ts.y);
        const tbSig = isFarmB
          ? ['farm', tb.type, tb.level || 1, tb.rotation || 0, mergedTile ? 1 : 0, tb.damaged ? 1 : 0, si].join(':')
          : [
              tb.type, tb.level || 1, tb.rotation || 0, ctx.floors, ctx.palette, ctx.stackMask, ctx.skybridgeMask,
              ctx.joinedMask, ctx.marketMask, ctx.rowhouse ? 1 : 0, ctx.adjacentSame,
              ctx.nearPath ? 1 : 0, ctx.nearSquare ? 1 : 0,
              ctx.h >= 6 ? 2 : ctx.h >= 5 ? 1 : 0, ctx.pathMask, tb.damaged ? 1 : 0, si,
            ].join(':') + (cluster ? `|cluster:${cluster.id}` : '');
        if (!ts.buildingSlot || ts.buildingSlot.sig !== tbSig) {
          if (ts.buildingSlot) {
            ts.mesh.remove(ts.buildingSlot.built.group);
            disposeObject3D(ts.buildingSlot.built.group);
          }
          const built = isFarmB
            ? makeBuilding3D(tb.type, 0, tb.level || 1, mergedTile, buildingWinMat, false)
            : cluster
              ? cluster.kind === 'market'
                ? makeMarketRow3D(cluster.cells, cluster.lead, buildingWinMat, si)
                : cluster.kind === 'landmark'
                  ? makeLandmarkBlock3D(cluster.cells, cluster.lead, buildingWinMat, si)
                  : makeRowHouse3D(cluster.cells, cluster.lead, buildingWinMat, si)
              : makeTownBuilding3D(tb.type, tb.level || 1, ctx, buildingWinMat, si);
          if (isFarmB) built.group.scale.setScalar(0.88);
          let dmgOverlay = null;
          if (cluster ? cluster.cells.some((c) => c.damaged) : tb.damaged) {
            dmgOverlay = makeDamageOverlay3D();
            built.group.add(dmgOverlay.group);
          }
          built.dmgOverlay = dmgOverlay;
          if (cluster) {
            const xs = cluster.cells.map((c) => c.x);
            const ys = cluster.cells.map((c) => c.y);
            const cMinX = Math.min(...xs);
            const cMaxX = Math.max(...xs);
            const cMinY = Math.min(...ys);
            const cMaxY = Math.max(...ys);
            const clusterShadow = makeContactShadow(
              cMaxX - cMinX + 0.94 + 0.35,
              cMaxY - cMinY + 0.94 + 0.35,
              0.22,
            );
            clusterShadow.position.set(
              (cMinX + cMaxX) * 0.5 - cluster.lead.x,
              0.014,
              (cMinY + cMaxY) * 0.5 - cluster.lead.y,
            );
            built.group.add(clusterShadow);
          } else {
            const townShadow = makeContactShadow(isFarmB ? 1.18 : 1.12, isFarmB ? 1.18 : 1.12, 0.22);
            townShadow.position.y = 0.014;
            built.group.add(townShadow);
          }
          built.group.position.y = 0.05;
          ts.mesh.add(built.group);
          ts.buildingSlot = { sig: tbSig, built };
        }
        const tbBuilt = ts.buildingSlot.built;
        if (!cluster) tbBuilt.group.rotation.y = (tb.rotation || 0) * Math.PI / 180;
        if (tbBuilt.snowCap) tbBuilt.snowCap.visible = si === 3;
        if (tbBuilt.glowDisc) updateGlowDisc(tbBuilt.glowDisc, night);
        if (isFarmB && tbBuilt.anim) {
          const a = tbBuilt.anim;
          if (a.sails) {
            const hill = h >= 2 ? 1.25 : 1;
            a.sails.rotation.z = -(animNow * 0.0009 * hill * (rainy ? 1.55 : 1) + i);
          }
          if (a.smoke) {
            for (const sm of a.smoke) {
              const ph = (animNow / 2400 + sm.phaseOffset + i * 0.17) % 1;
              sm.mesh.position.set(0.24 + Math.sin(ph * 4) * 0.06, 0.98 + ph * 0.6, -0.14);
              sm.mesh.scale.setScalar(0.6 + ph * 1.15);
            }
          }
          if (a.chickens) {
            for (const c of a.chickens) {
              const ct = animNow / 850 + c.idx * 2.1 + i;
              c.group.position.set(-0.34 + c.idx * 0.34 + Math.sin(ct * 0.7) * 0.14, 0, 0.42 + Math.cos(ct * 0.9) * 0.09);
              c.group.rotation.y = Math.cos(ct * 0.7) >= 0 ? 0 : Math.PI;
              c.head.position.y = 0.115 - Math.max(0, Math.sin(ct * 3.1)) * 0.04;
            }
          }
          if (a.bees) {
            for (const bee of a.bees) {
              const bt = animNow / 340 + bee.ph;
              bee.mesh.position.set(Math.cos(bt) * bee.r, 0.42 + Math.sin(bt * 2.1) * 0.08, Math.sin(bt * 1.3) * bee.r * 0.7);
            }
          }
        }
        if (tbBuilt.anim?.water) {
          tbBuilt.anim.water.scale.y = 0.85 + Math.sin(animNow / 180 + i) * 0.25;
        }
        if (tbBuilt.anim?.beacon) {
          tbBuilt.anim.beacon.visible = night > 0.25 || t > 0.72;
          tbBuilt.anim.beacon.rotation.y = animNow * 0.0016;
        }
        if (tbBuilt.anim?.swing) {
          tbBuilt.anim.swing.rotation.x = Math.sin(animNow / 380 + i) * 0.35;
        }
        if (tbBuilt.anim?.carousel) {
          tbBuilt.anim.carousel.rotation.y = animNow * 0.0018;
        }
        if (tbBuilt.anim?.crane) {
          tbBuilt.anim.crane.rotation.y = Math.sin(animNow / 2400 + i) * 0.55;
        }
        if (tbBuilt.anim?.bell) {
          const alarm = ev === 'fire' ? 4.5 : 1;
          tbBuilt.anim.bell.rotation.z = Math.sin(animNow / (520 / alarm) + i) * (ev === 'fire' ? 0.36 : 0.1);
        }
        if (tbBuilt.dmgOverlay) {
          for (const p of tbBuilt.dmgOverlay.puffs) {
            const ph = (animNow / 2200 + p.phase) % 1;
            p.mesh.position.set(Math.sin(ph * 4) * 0.08, 0.55 + ph * 0.65, 0);
            p.mesh.scale.setScalar(0.6 + ph * 1.1);
          }
        }
        litCount += 1;
        litSumX += ts.mesh.position.x;
        litSumY += ts.mesh.position.y + 0.7;
        litSumZ += ts.mesh.position.z;
      } else if (ts.buildingSlot) {
        ts.mesh.remove(ts.buildingSlot.built.group);
        disposeObject3D(ts.buildingSlot.built.group);
        ts.buildingSlot = null;
      }

      // Crop mesh sync
      const crop = tile.crop;
      if (!crop) {
        if (ts.cropSlot) {
          ts.mesh.remove(ts.cropSlot.built.group);
          disposeObject3D(ts.cropSlot.built.group);
          ts.cropSlot = null;
        }
        continue;
      }
      const ripe = crop.growth >= 1;
      if (!ts.cropSlot || ts.cropSlot.key !== crop.key || ts.cropSlot.ripe !== ripe) {
        if (ts.cropSlot) {
          ts.mesh.remove(ts.cropSlot.built.group);
          disposeObject3D(ts.cropSlot.built.group);
        }
        const built = makeCrop3D(crop.key, ripe, crop.rnd);
        built.group.position.y = 0.05;
        ts.mesh.add(built.group);
        ts.cropSlot = { key: crop.key, ripe, built };
      }
      const cg = ts.cropSlot.built.group;
      const sc = (0.26 + 0.74 * crop.growth) * cropElastic;
      cg.scale.setScalar(sc);
      if (orderCrop && crop.key === orderCrop) {
        ts.orderRing.visible = true;
        ts.orderRing.scale.setScalar(1 + Math.sin(animNow / 240 + i) * 0.07);
        visibleOrderMarkers += 1;
      }
      const sway = Math.sin(animNow / 950 + ((crop.rnd || 0) % 100) / 11) * 0.05 * windAmp;
      cg.rotation.z = sway;
      if (ts.cropSlot.built.sparkle) {
        const sp = ts.cropSlot.built.sparkle;
        sp.rotation.y = animNow / 500;
        sp.position.y = ts.cropSlot.built.sparkleBaseY + Math.sin(animNow / 320 + i) * 0.035;
        const pulse = 0.75 + 0.35 * Math.sin(animNow / 380 + i);
        sp.scale.setScalar(pulse);
      }
    }

    if (litCount > 0 && night > 0.1) {
      townLight.position.set(litSumX / litCount, litSumY / litCount + 0.4, litSumZ / litCount);
      townLight.intensity = night * 1.15;
    } else {
      townLight.intensity = 0;
    }

    // Tile / frontier hover ring and placement preview
    if (hoverRing) {
      if (activeDragDrop) {
        hoverRing.material.color.setHex(activeDragDrop.valid ? 0x7fa650 : 0xd4535f);
        hoverRing.position.set(activeDragDrop.x, activeDragDrop.y + 0.03, activeDragDrop.z);
        hoverRing.visible = true;
      } else if (hover?.kind === 'frontier' && state.tool === 'extend') {
        const fm = frontierMap.get(cellKey(hover.x, hover.y));
        if (fm) {
          hoverRing.material.color.setHex(0xe8b44c);
          hoverRing.position.set(fm.position.x, -0.27, fm.position.z);
          hoverRing.visible = true;
        } else hoverRing.visible = false;
      } else if (!buildMode && moveFrom < 0 && hover && Number.isInteger(hover.x) && Number.isInteger(hover.y)) {
        const ts = tileStateMap.get(cellKey(hover.x, hover.y));
        if (ts) {
          const preview = placementPreview(state, hover.x, hover.y);
          hoverRing.material.color.setHex(preview && !preview.valid ? 0xd46750 : 0xefa846);
          hoverRing.position.set(ts.mesh.position.x, ts.mesh.position.y + 0.06, ts.mesh.position.z);
          hoverRing.visible = true;
        } else hoverRing.visible = false;
      } else {
        hoverRing.visible = false;
      }
    }
    updatePlacementPreview(state, hover, si, placementRotation);

    // Sync legacy occupied slots (empty outer slots stay hidden; farm buildings now go on land tiles)
    const slotMode = buildMode || (moveFrom >= 0 && state.buildings[moveFrom]?.type);
    for (const key of Object.keys(ghosts)) ghosts[key].visible = false;
    for (let i = 0; i < slotVisuals.length; i++) {
      const sv = slotVisuals[i];
      const b = state.buildings[i];
      const pad = slotPadMeshes[i];
      if (slotHitMeshes[i]) slotHitMeshes[i].userData.occupied = Boolean(b);

      if (b) {
        pad.visible = false;
        const merged = isSlotMerged(state, i);
        const sig = `${b.type}:${b.level || 1}:${b.rotation || 0}:${merged ? 1 : 0}:${b.damaged ? 1 : 0}`;
        if (sv.sig !== sig) {
          while (sv.anchor.children.length) {
            const ch = sv.anchor.children[0];
            sv.anchor.remove(ch);
            disposeObject3D(ch);
          }
          const built = makeBuilding3D(b.type, i, b.level || 1, merged, buildingWinMat, false);
          let dmgOverlay = null;
          if (b.damaged) {
            dmgOverlay = makeDamageOverlay3D();
            built.group.add(dmgOverlay.group);
          }
          const slotShadow = makeContactShadow(1.45, 1.45, 0.22);
          slotShadow.position.y = 0.014;
          built.group.add(slotShadow);
          sv.anchor.add(built.group);
          sv.sig = sig;
          sv.anim = built.anim;
          sv.snowCap = built.snowCap;
          sv.glowDisc = built.glowDisc;
          sv.dmgOverlay = dmgOverlay;
        }
        if (sv.snowCap) sv.snowCap.visible = si === 3;
        sv.anchor.rotation.y = slotFacing(i) + (b.rotation || 0) * Math.PI / 180;
        if (sv.glowDisc) updateGlowDisc(sv.glowDisc, night);
        if (sv.dmgOverlay) {
          for (const p of sv.dmgOverlay.puffs) {
            const ph = (animNow / 2200 + p.phase) % 1;
            p.mesh.position.set(Math.sin(ph * 4) * 0.08, 0.6 + ph * 0.65, 0);
            p.mesh.scale.setScalar(0.6 + ph * 1.1);
          }
        }

        if (sv.pulse) {
          const p = (now - sv.pulse.t0) / sv.pulse.dur;
          if (p >= 1) {
            sv.anchor.position.y = sv.baseY;
            sv.anchor.scale.set(1, 1, 1);
            sv.pulse = null;
          } else {
            const drop = Math.max(0, 1 - p * 2.1);
            sv.anchor.position.y = sv.baseY + drop * drop * 0.42;
            const squash = p > 0.35 ? Math.sin(((p - 0.35) / 0.65) * Math.PI) * (1 - p) * 1.4 : 0;
            sv.anchor.scale.set(1 + squash * 0.14, 1 - squash * 0.18, 1 + squash * 0.14);
          }
        } else {
          sv.anchor.position.y = sv.baseY;
          sv.anchor.scale.set(1, 1, 1);
        }

        const a = sv.anim;
        if (a && a.sails) {
          const hill = slotHeight(i) >= 2 ? 1.25 : 1;
          const rainSp = rainy ? 1.55 : 1;
          const gust = now < sv.gustUntil ? 2.8 : 1;
          a.sails.rotation.z = -(animNow * 0.0009 * hill * rainSp * gust + i);
        }
        if (a && a.bell) {
          a.bell.rotation.z = Math.sin(animNow / 520 + i) * 0.12;
        }
        if (a && a.smoke) {
          for (const sm of a.smoke) {
            const ph = (animNow / 2400 + sm.phaseOffset + i * 0.17) % 1;
            sm.mesh.position.set(0.24 + Math.sin(ph * 4) * 0.06, 0.98 + ph * 0.6, -0.14);
            sm.mesh.scale.setScalar(0.6 + ph * 1.15);
          }
        }
        if (a && a.chickens) {
          for (const c of a.chickens) {
            const ct = animNow / 850 + c.idx * 2.1 + i;
            const localX = -0.34 + c.idx * 0.34 + Math.sin(ct * 0.7) * 0.14;
            const localZ = 0.42 + Math.cos(ct * 0.9) * 0.09;
            c.group.position.set(localX, 0, localZ);
            c.group.rotation.y = Math.cos(ct * 0.7) >= 0 ? 0 : Math.PI;
            c.head.position.y = 0.115 - Math.max(0, Math.sin(ct * 3.1)) * 0.04;
          }
        }
        if (a && a.bees) {
          for (const bee of a.bees) {
            const bt = animNow / 340 + bee.ph;
            bee.mesh.position.set(
              Math.cos(bt) * bee.r,
              0.42 + Math.sin(bt * 2.1) * 0.08,
              Math.sin(bt * 1.3) * bee.r * 0.7,
            );
          }
        }
      } else {
        if (sv.sig !== null) {
          while (sv.anchor.children.length) {
            const ch = sv.anchor.children[0];
            sv.anchor.remove(ch);
            disposeObject3D(ch);
          }
          sv.sig = null;
          sv.anim = null;
          sv.snowCap = null;
          sv.glowDisc = null;
        }
        pad.visible = false;
      }
    }

    // Active combos, twin-building merges, and 3-building homestead clotheslines
    const clusters = homesteadClusters(state);
    const pairKey = (p) => (p.kind === 'tile' ? `${p.id}:${p.a.x},${p.a.y}-${p.b.x},${p.b.y}` : `${p.id}:${p.a}-${p.b}`);
    const mergeKey = (m) => (m.kind === 'tile' ? `${m.type}:${m.key}` : `${m.type}:${m.a}-${m.b}`);
    const pairWorldPos = (ep) => (typeof ep === 'number'
      ? slotVisuals[ep]?.pos
      : gridToWorld(ep.x, ep.y, tileElev(state, ep.x, ep.y), N));
    const sig = [
      pairs.map(pairKey).join('|'),
      merges.map(mergeKey).join('|'),
      clusters.map((c) => `${c.a}-${c.b}`).join('|'),
    ].join('#');

    if (sig !== lastComboSig) {
      lastComboSig = sig;
      clearGroup(comboGroup);
      clotheslines.length = 0;

      for (const pair of pairs) {
        const pa = pairWorldPos(pair.a);
        const pb = pairWorldPos(pair.b);
        if (!pa || !pb) continue;
        for (let k = 1; k < 5; k++) {
          const f = k / 5;
          const st = new THREE.Mesh(stoneGeom, comboMat);
          st.position.set(pa.x + (pb.x - pa.x) * f, pa.y + (pb.y - pa.y) * f + 0.02, pa.z + (pb.z - pa.z) * f);
          st.receiveShadow = true;
          addInk(st, { soft: true });
          comboGroup.add(st);
        }
        const mx = (pa.x + pb.x) * 0.5;
        const mz = (pa.z + pb.z) * 0.5;
        const mLen = Math.hypot(mx, mz) || 1;
        const px = pair.kind === 'tile' ? mx : mx + (mx / mLen) * 0.42;
        const pz = pair.kind === 'tile' ? mz : mz + (mz / mLen) * 0.42;
        const prop = makeComboProp3D(pair.id);
        prop.position.set(px, surfaceY(state, px, pz) + (pair.kind === 'tile' ? 0.04 : 0), pz);
        prop.rotation.y = Math.atan2(-mx, -mz);
        comboGroup.add(prop);
      }

      for (const m of merges) {
        const pa = pairWorldPos(m.a);
        const pb = pairWorldPos(m.b);
        if (!pa || !pb) continue;
        const dist = pa.distanceTo(pb);
        const arch = makeMergeProp3D(dist);
        arch.position.set((pa.x + pb.x) * 0.5, (pa.y + pb.y) * 0.5, (pa.z + pb.z) * 0.5);
        arch.rotation.y = Math.atan2(pb.z - pa.z, pb.x - pa.x);
        comboGroup.add(arch);
      }

      for (const c of clusters) {
        const pa = slotVisuals[c.a].pos;
        const pb = slotVisuals[c.b].pos;
        const dist = pa.distanceTo(pb);
        const line = makeClothesline3D(dist);
        const mx = (pa.x + pb.x) * 0.5;
        const mz = (pa.z + pb.z) * 0.5;
        const mLen = Math.hypot(mx, mz) || 1;
        line.position.set(mx + (mx / mLen) * 0.3, (pa.y + pb.y) * 0.5, mz + (mz / mLen) * 0.3);
        line.rotation.y = Math.atan2(pb.z - pa.z, pb.x - pa.x);
        comboGroup.add(line);
        clotheslines.push(line);
      }
    }
    for (const line of clotheslines) line.visible = !rainy;

    // 2x2 crop patches (with autumn jack-o'-lanterns at dusk/night!)
    const patches = cropPatches(state);
    const isAutumnNight = si === 2 && (night > 0.3 || t > 0.7);
    const patchSig = `${isAutumnNight ? 1 : 0}:${patches.map((p) => `${p.x},${p.y},${p.key}`).join('|')}`;
    if (patchSig !== lastPatchSig) {
      lastPatchSig = patchSig;
      clearGroup(patchGroup);
      for (const p of patches) {
        const h = tileElev(state, p.x, p.y);
        const wp = gridToWorld(p.x + 0.5, p.y + 0.5, h, N);
        const prop = makePatchProp3D(p.key, isAutumnNight);
        prop.position.set(wp.x, wp.y + 0.08, wp.z);
        patchGroup.add(prop);
      }
    }

    // 2x2 decor clusters (pond, town square, orchard grove)
    const dClusters = decorClusters(state);
    const cSig = `${si}:${ev ? 1 : 0}:${dClusters.map((c) => `${c.kind}:${c.x},${c.y}:${tileElev(state, c.x, c.y)}`).join('|')}`;
    if (cSig !== lastClusterSig) {
      lastClusterSig = cSig;
      clearGroup(decorClusterGroup);
      for (const dc of dClusters) {
        const h = tileElev(state, dc.x, dc.y);
        const wp = gridToWorld(dc.x + 0.5, dc.y + 0.5, h, N);
        const prop = makeDecorCluster3D(dc.kind, si, Boolean(ev));
        prop.position.set(wp.x, wp.y + 0.08, wp.z);
        decorClusterGroup.add(prop);
      }
    }

    // Living animals & villagers
    const doors = doorEntries();
    updateDoors(doors, animNow, dtSec);
    living.update(state, animNow, dtSec, { t, night, season: si, rainy, pairs, evObj: dynEv, doors });

    // Hover preview stepping stones (for tile-placed farm buildings or legacy slot mode)
    for (const st of previewStones) st.visible = false;
    const tileBuildKey = String(state.tool).startsWith('build:')
      ? String(state.tool).slice(6)
      : String(state.tool).startsWith('move-tile:')
        ? (() => {
            const [fx, fy] = String(state.tool).slice(10).split(',').map(Number);
            return tileAt(state, fx, fy)?.building?.type || null;
          })()
        : String(state.tool).startsWith('move-slot:')
          ? (state.buildings?.[Number(String(state.tool).slice(10))]?.type || null)
          : null;
    if (tileBuildKey && BUILDINGS[tileBuildKey] && hover && Number.isInteger(hover.x) && Number.isInteger(hover.y)) {
      const ht = tileAt(state, hover.x, hover.y);
      if (ht && !ht.crop && !ht.decor && !ht.building) {
        const pa = gridToWorld(hover.x, hover.y, tileElev(state, hover.x, hover.y), N);
        const prevCombos = previewCombosAtTile(state, hover.x, hover.y, tileBuildKey);
        const prevMerges = previewMergesAtTile(state, hover.x, hover.y, tileBuildKey);
        previewMat.opacity = 0.45 + 0.45 * Math.sin(now / 200);
        let idx = 0;
        for (const { neighbor } of [...prevCombos, ...prevMerges]) {
          const pb = gridToWorld(neighbor.x, neighbor.y, tileElev(state, neighbor.x, neighbor.y), N);
          for (let k = 1; k < 5 && idx < previewStones.length; k++) {
            const f = k / 5;
            const st = previewStones[idx++];
            st.position.set(pa.x + (pb.x - pa.x) * f, pa.y + (pb.y - pa.y) * f + 0.08, pa.z + (pb.z - pa.z) * f);
            st.visible = true;
          }
        }
      }
    } else if (slotMode && buildHover >= 0 && (!state.buildings[buildHover] || buildHover === moveFrom)) {
      const pa = slotVisuals[buildHover].pos;
      const prevCombos = previewCombos(state, buildHover, slotMode, moveFrom);
      const prevMerges = previewMerges(state, buildHover, slotMode, moveFrom);
      const pulse = 0.45 + 0.45 * Math.sin(now / 200);
      previewMat.opacity = pulse;
      let idx = 0;
      for (const { neighbor } of [...prevCombos, ...prevMerges]) {
        const pb = slotVisuals[neighbor].pos;
        for (let k = 1; k < 5 && idx < previewStones.length; k++) {
          const f = k / 5;
          const st = previewStones[idx++];
          st.position.set(pa.x + (pb.x - pa.x) * f, pa.y + (pb.y - pa.y) * f + 0.03, pa.z + (pb.z - pa.z) * f);
          st.visible = true;
        }
      }
    }

    // Clouds & butterflies
    for (const c of clouds) {
      const a = c.a0 + (animNow / 1000) * c.speed;
      c.group.position.set(Math.cos(a) * c.radius, c.baseY, Math.sin(a) * c.radius);
    }
    for (const b of butterflies) {
      const bt = (animNow / 1000) * 0.45 * b.sp + b.ph;
      b.group.position.set(Math.cos(bt) * b.r, 0.9 + Math.sin(animNow / 420 + b.ph) * 0.14, Math.sin(bt * 1.2) * b.r);
      b.group.rotation.y = -bt;
      const flap = Math.sin(animNow / 75 + b.ph) * 0.7;
      b.lw.rotation.z = flap;
      b.rw.rotation.z = -flap;
      b.group.visible = !rainy && si !== 3;
    }

    // Rain
    rainLines.visible = rainy;
    if (rainy) {
      const posAttr = rainGeom.attributes.position;
      const rt = animNow / 1000;
      for (let i = 0; i < rainCount; i++) {
        const s = rainSeeds[i];
        const y = ((s.y - rt * s.sp) % 11 + 11) % 11;
        posAttr.setXYZ(i * 2, s.x, y, s.z);
        posAttr.setXYZ(i * 2 + 1, s.x - 0.12, y - 0.35, s.z);
      }
      posAttr.needsUpdate = true;
    }

    // Snow
    snowPoints.visible = si === 3;
    if (si === 3) {
      const posAttr = snowGeom.attributes.position;
      const st = animNow / 1000;
      for (let i = 0; i < snowCount; i++) {
        const s = snowSeeds[i];
        const y = ((s.y - st * s.sp) % 9.5 + 9.5) % 9.5;
        const x = s.x + Math.sin(st * 0.9 + s.ph) * 0.35;
        const z = s.z + Math.cos(st * 0.8 + s.ph) * 0.35;
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Autumn leaves
    leafPoints.visible = si === 2 && !rainy;
    if (leafPoints.visible) {
      const posAttr = leafGeom.attributes.position;
      const lt = animNow / 1000;
      for (let i = 0; i < leafCount; i++) {
        const s = leafSeeds[i];
        const y = ((s.y - lt * s.sp) % 8.5 + 8.5) % 8.5;
        const x = s.x + Math.sin(lt * 1.4 + s.ph) * 0.6;
        const z = s.z + Math.cos(lt * 1.1 + s.ph) * 0.5;
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Night fireflies
    const showFireflies = night > 0.25 && !rainy && si !== 3;
    fireflyPoints.visible = showFireflies;
    if (showFireflies) {
      fireflyMat.opacity = Math.min(0.95, night * (0.55 + 0.35 * Math.sin(animNow / 380)));
      const posAttr = fireflyGeom.attributes.position;
      const ft = animNow / 1000;
      for (let i = 0; i < fireflyCount; i++) {
        const s = fireflySeeds[i];
        posAttr.setXYZ(
          i,
          s.x + Math.sin(ft * s.sp + s.ph) * 0.55,
          s.y + Math.sin(ft * 1.6 + s.ph) * 0.22,
          s.z + Math.cos(ft * s.sp * 0.85 + s.ph) * 0.55,
        );
      }
      posAttr.needsUpdate = true;
    }

    // Update FX
    for (let i = fxList.length - 1; i >= 0; i--) {
      const f = fxList[i];
      const k = (now - f.t0) / f.life;
      if (k >= 1) {
        if (f.type === 'puff') {
          for (const s of f.spheres) scene.remove(s.m);
          f.mat.dispose();
        } else if (f.type === 'ring') {
          scene.remove(f.m);
          f.mat.dispose();
        } else if (f.type === 'text') {
          f.el.remove();
        }
        fxList.splice(i, 1);
        continue;
      }
      if (k < 0) {
        if (f.type === 'ring') f.m.visible = false;
        continue;
      }
      if (f.type === 'puff') {
        f.mat.opacity = 0.75 * (1 - k);
        for (const s of f.spheres) {
          s.m.position.x += s.dx * 0.48 * dtSec;
          s.m.position.z += s.dz * 0.48 * dtSec;
          s.m.position.y += 0.6 * dtSec;
          s.m.scale.setScalar(1 - k * 0.7);
        }
      } else if (f.type === 'ring') {
        f.m.visible = true;
        f.mat.opacity = 0.72 * (1 - k);
        f.m.scale.setScalar((f.baseScale || 0.6) + k * 1.45);
      } else if (f.type === 'text') {
        projVec.copy(f.pos);
        projVec.y += 0.45 + k * 0.75;
        projVec.project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * viewW;
        const sy = (-projVec.y * 0.5 + 0.5) * viewH;
        f.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        f.el.style.opacity = String(1 - k * k);
      }
    }

    renderer.render(scene, camera);
  }

  function capturePostcard(state, cam, now, { caption = '', framed = true } = {}) {
    render(state, cam, now, { hover: null, buildMode: null, buildHover: -1, moveFrom: -1 });
    const w = canvas.width || viewW;
    const h = canvas.height || viewH;
    const out = document.createElement('canvas');
    const pad = framed ? Math.round(Math.min(w, h) * 0.05) : 0;
    const foot = framed ? Math.round(Math.min(w, h) * 0.11) : 0;
    out.width = w + pad * 2;
    out.height = h + pad + foot;
    const ctx = out.getContext('2d');

    if (framed) {
      ctx.fillStyle = '#fbf5e7';
      ctx.fillRect(0, 0, out.width, out.height);
    }

    const si = seasonOf(state);
    const palC = paletteFor(si);
    const t = timeOfDay(state);
    const rainy = weatherOf(state) === 2;
    const night = Math.min(1, smooth(0.88, 1, t) + (1 - smooth(0, 0.16, t)));
    const warm = Math.max(0, 1 - Math.abs(t - 0.18) / 0.12) * 0.6 + Math.max(0, 1 - Math.abs(t - 0.78) / 0.1) * 0.85;
    const topHex = mixHex(mixHex(palC.skyTop, '#8fa3b0', rainy ? 0.28 : 0), '#1f2842', night * 0.72);
    const botHex = mixHex(mixHex(palC.skyBot, '#9fb0ba', rainy ? 0.3 : 0), '#354368', night * 0.68);
    const warmTop = warm > 0.02 ? mixHex(topHex, '#ffd6a3', warm * 0.25) : topHex;
    const sky = ctx.createLinearGradient(0, pad, 0, pad + h);
    sky.addColorStop(0, warmTop);
    sky.addColorStop(1, botHex);
    ctx.fillStyle = sky;
    ctx.fillRect(pad, pad, w, h);

    ctx.drawImage(canvas, pad, pad, w, h);

    if (framed) {
      ctx.strokeStyle = '#e6dbc3';
      ctx.lineWidth = Math.max(2, Math.round(pad * 0.08));
      ctx.strokeRect(pad, pad, w, h);

      ctx.fillStyle = '#574a3c';
      const fontSize = Math.max(16, Math.round(foot * 0.36));
      ctx.font = `700 ${fontSize}px ui-rounded, Georgia, serif`;
      ctx.textBaseline = 'middle';
      const tier = settlementTier(state);
      const line = caption.trim() || `${tier.name} · ${SEASONS[si].name} · Day ${state.day} — Mosslight`;
      ctx.fillText(line, pad + 4, pad + h + foot * 0.52);

      const sw = Math.max(74, Math.round(foot * 1.15));
      const sh = Math.max(36, Math.round(foot * 0.58));
      const sx = out.width - pad - sw;
      const sy = pad + h + (foot - sh) * 0.5;
      ctx.strokeStyle = '#c06a52';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, sw, sh);
      ctx.fillStyle = '#c06a52';
      ctx.font = `700 ${Math.max(10, Math.round(sh * 0.34))}px ui-rounded, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('MOSSLIGHT', sx + sw / 2, sy + sh * 0.52);
    }

    return out.toDataURL('image/png');
  }

  return {
    resize,
    render,
    pick,
    spawnFx,
    pulseTile,
    pulseSlot,
    boostMill,
    pokeCottage,
    disturbBirds: living.disturbBirds,
    tossFeed: living.tossFeed,
    interactAnimal: living.interactAnimal,
    interactVillager: living.interactVillager,
    canDragActor: living.canDragActor,
    beginDragActor: living.beginDragActor,
    moveDragActor: (kind, id, worldPos, valid) => {
      activeDragDrop = worldPos ? { x: worldPos.x, y: worldPos.y, z: worldPos.z, valid: Boolean(valid) } : null;
      return living.moveDragActor(kind, id, worldPos, valid);
    },
    endDragActor: (kind, id, worldPos, valid, state, now) => {
      activeDragDrop = null;
      return living.endDragActor(kind, id, worldPos, valid, state, now);
    },
    pickDropTarget,
    listVisibleActors: living.listVisibleActors,
    livingStats: living.stats,
    resetLivingStats: living.resetStats,
    isWalkableAt: living.isWalkableAt,
    isWaterAt: living.isWaterAt,
    eventVisualStats: () => ({ orderMarkers: visibleOrderMarkers, placementPreview: visiblePreviewKind }),
    worldPosOfTile,
    worldPosOfSlot,
    capturePostcard,
  };
}
