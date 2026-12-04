import {
  ANIMALS, CROPS, CROP_ORDER, FLOOR_STACK_COST, GRID_MAX, LAND_EXPAND_COSTS, MAX_FLOORS, MAX_HEIGHT,
  MAX_ISLAND_CELLS, CARVE_COST,
  REPAIR_COST, ROAD_ORDER, SEED_PACK_QTY, FEED_PACK_QTY,
  UPGRADES, SEASONS, WEATHER, COMPOST_COST, SCULPT_COST, FEED_COST, SLOTS,
  BUILDINGS, BUILDING_ORDER, BUILDING_MAX_LEVEL, TOWN_BUILDINGS, TOWN_BUILDING_ORDER,
  COMBOS, DECORS, DECOR_ORDER, EVENTS, MERGES, WONDERS, WONDER_ORDER,
  LETTERS, LETTER_ORDER, PRESETS, PRESET_ORDER, BLUEPRINTS, BLUEPRINT_ORDER,
  slotHeight, heightLabel, upgradeCost, townUpgradeCost,
} from './content.js';
import { initWorld } from './render.js';
import { createAudio } from './audio.js';
import { uiIcon, itemIcon, itemIconBg } from './icons.js';
import { createItemPreview } from './item_preview.js';
import {
  advance, applyPreset, autoHarvestAt, autoPlantAt, buildingAuraMult, builtCombos, buyUpgrade,
  buildScriptInfo, blueprintPreview, carveSeaCell, comboPairs, startBuildScript, stopBuildScript, toggleBuildScript,
  advanceBuildScript,
  decodeShareState, demolishBuilding, demolishTileBuilding, depositFeed, depositSeeds, douseFire,
  encodeShareState, evaluateDiscoveries, evaluateLetters, dynamicEventInfo, eventOf, expandLand, extendLandCell,
  feedAnimals, frontierCells,
  greetAnimal, gridOf, harvestYield, hasTownBuilding, isAnimalsFed, isSlotMerged, landBounds, landCellCount,
  landmarkClusters, loadState,
  mergedPairs, nextExtendCost, previewCombos, previewCombosAtTile, previewMerges, previewMergesAtTile,
  repairTarget, resetFarm, restoreSnapshot,
  saveState, seasonOf, settlementTier, snapshotState, stackTileBuilding, tapSlot, tapTile,
  tileAt, tileElev, timeOfDay, totalStoredSeeds, townContext, triggerDynamicEvent, rotateBuilding,
  joinedClusterForTile,
  upgradeBuilding, upgradeTileBuilding, weatherOf,
} from './game.js';

const canvas = document.getElementById('world');
const el = {
  fxlayer: document.getElementById('fxlayer'),
  coins: document.getElementById('coins'),
  day: document.getElementById('day'),
  season: document.getElementById('season'),
  clock: document.getElementById('clock'),
  weather: document.getElementById('weather'),
  tierbadge: document.getElementById('tierbadge'),
  statusbadge: document.getElementById('statusbadge'),
  eventtag: document.getElementById('eventtag'),
  modetag: document.getElementById('modetag'),
  modetagtext: document.getElementById('modetagtext'),
  rotatebuild: document.getElementById('rotatebuild'),
  cancelbuild: document.getElementById('cancelbuild'),
  rotleft: document.getElementById('rotleft'),
  rotright: document.getElementById('rotright'),
  resetcam: document.getElementById('resetcam'),
  almanacbtn: document.getElementById('almanacbtn'),
  almanacdot: document.getElementById('almanacdot'),
  photobtn: document.getElementById('photobtn'),
  studiobtn: document.getElementById('studiobtn'),
  musicbtn: document.getElementById('musicbtn'),
  mutebtn: document.getElementById('mutebtn'),
  tileinfo: document.getElementById('tileinfo'),
  itempreview: document.getElementById('itempreview'),
  docktabs: document.getElementById('docktabs'),
  interactbtn: document.getElementById('interactbtn'),
  brushbtn: document.getElementById('brushbtn'),
  undobtn: document.getElementById('undobtn'),
  seedbar: document.getElementById('seedbar'),
  hint: document.getElementById('hint'),
  shopbtn: document.getElementById('shopbtn'),
  inspector: document.getElementById('inspector'),
  insptitle: document.getElementById('insptitle'),
  inspsub: document.getElementById('inspsub'),
  inspdesc: document.getElementById('inspdesc'),
  inspmeta: document.getElementById('inspmeta'),
  inspextra: document.getElementById('inspextra'),
  inspupgrade: document.getElementById('inspupgrade'),
  inspstack: document.getElementById('inspstack'),
  insprotate: document.getElementById('insprotate'),
  insprepair: document.getElementById('insprepair'),
  inspmove: document.getElementById('inspmove'),
  inspdemolish: document.getElementById('inspdemolish'),
  inspclose: document.getElementById('inspclose'),
  sheet: document.getElementById('sheet'),
  shoplist: document.getElementById('shoplist'),
  buildlist: document.getElementById('buildlist'),
  mergelist: document.getElementById('mergelist'),
  combolist: document.getElementById('combolist'),
  closebtn: document.getElementById('closebtn'),
  almanacsheet: document.getElementById('almanacsheet'),
  almanacsummary: document.getElementById('almanacsummary'),
  almanactabs: document.getElementById('almanactabs'),
  almanaclist: document.getElementById('almanaclist'),
  closealmanac: document.getElementById('closealmanac'),
  studiosheet: document.getElementById('studiosheet'),
  sandboxbtn: document.getElementById('sandboxbtn'),
  hazardsbtn: document.getElementById('hazardsbtn'),
  eventgroup: document.getElementById('eventgroup'),
  landsize: document.getElementById('landsize'),
  landdesc: document.getElementById('landdesc'),
  expandlandbtn: document.getElementById('expandlandbtn'),
  timegroup: document.getElementById('timegroup'),
  weathergroup: document.getElementById('weathergroup'),
  speedgroup: document.getElementById('speedgroup'),
  presetlist: document.getElementById('presetlist'),
  blueprintlist: document.getElementById('blueprintlist'),
  blueprintpreview: document.getElementById('blueprintpreview'),
  buildplanstatus: document.getElementById('buildplanstatus'),
  buildplanpause: document.getElementById('buildplanpause'),
  buildplancancel: document.getElementById('buildplancancel'),
  copylink: document.getElementById('copylink'),
  copyshare: document.getElementById('copyshare'),
  loadshare: document.getElementById('loadshare'),
  resetfarm: document.getElementById('resetfarm'),
  shareinput: document.getElementById('shareinput'),
  closestudio: document.getElementById('closestudio'),
  photobar: document.getElementById('photobar'),
  phototime: document.getElementById('phototime'),
  photoweather: document.getElementById('photoweather'),
  photopause: document.getElementById('photopause'),
  photosnap: document.getElementById('photosnap'),
  photoexit: document.getElementById('photoexit'),
  postcardsheet: document.getElementById('postcardsheet'),
  postcardimg: document.getElementById('postcardimg'),
  postcardcaption: document.getElementById('postcardcaption'),
  postcardframe: document.getElementById('postcardframe'),
  downloadpostcard: document.getElementById('downloadpostcard'),
  closepostcard: document.getElementById('closepostcard'),
};

const cityDemo = new URLSearchParams(window.location.search).get('demo') === 'city';
if (cityDemo) document.body.classList.add('city-demo');

const state = loadState();
let loadedFromLink = false;
if (window.location.hash.startsWith('#farm=')) {
  try {
    if (decodeShareState(state, window.location.hash)) {
      loadedFromLink = true;
    }
  } catch {
    /* ignore malformed share hash */
  }
}
if (cityDemo) {
  applyPreset(state, 'city_demo');
  state.sandbox = true;
  state.hazardsEnabled = false;
  state.dynamicEvent = null;
}
advance(state, 0);

const audio = createAudio();
const world = initWorld(canvas, el.fxlayer, {
  onAutoWater(gx, gy) {
    const t = tileAt(state, gx, gy);
    if (!t || !t.crop || t.water >= 0.85) return;
    t.water = 1;
    const pos = world.worldPosOfTile(gx, gy);
    world.spawnFx('ring', pos);
  },
  onAutoPlant(gx, gy) {
    const res = autoPlantAt(state, gx, gy);
    if (!res) return;
    const pos = world.worldPosOfTile(gx, gy);
    world.pulseTile(gx, gy, 'plant');
    world.spawnFx('puff', pos, { color: '#c9a982' });
    world.spawnFx('text', pos, { text: `🌱 ${CROPS[res.key].name}` });
    refreshUi(true);
  },
  onAutoHarvest(gx, gy) {
    const res = autoHarvestAt(state, gx, gy);
    if (!res) return;
    const pos = world.worldPosOfTile(gx, gy);
    world.pulseTile(gx, gy, 'harvest');
    world.spawnFx('puff', pos, { color: CROPS[res.key].fruit });
    world.spawnFx('text', pos, { text: `+${res.coins}◎` });
    refreshUi(true);
  },
  onShipVisit(pos, reward) {
    state.coins += reward;
    audio.foghorn();
    world.spawnFx('ring', pos);
    world.spawnFx('text', pos, { text: `⛵ +${reward}◎` });
    setHint(`Cargo ship docked with island trade goods! +${reward}◎`);
    refreshUi(true);
  },
  onLightning() {
    audio.thunder();
  },
  onFireExtinguished() {
    const res = douseFire(state, true);
    if (res.kind === 'doused') {
      audio.douse();
      setHint('Firefighter Chief Blaze extinguished the fire in time!');
      refreshUi(true);
    }
  },
  onEncounterTip(pos, amt) {
    state.coins += amt;
    world.spawnFx('text', pos.clone().add({ x: 0, y: 0.3, z: 0 }), { text: `+${amt}◎` });
    refreshUi(true);
  },
});

function syncAudioBtns() {
  const m = audio.isMuted();
  el.mutebtn.classList.toggle('muted', m);
  el.mutebtn.setAttribute('aria-pressed', m ? 'true' : 'false');
  el.mutebtn.innerHTML = uiIcon(m ? 'sound_off' : 'sound');

  const mu = audio.isMusicOn();
  el.musicbtn.classList.toggle('muted', !mu || m);
  el.musicbtn.setAttribute('aria-pressed', mu ? 'true' : 'false');
  el.musicbtn.innerHTML = uiIcon(mu && !m ? 'music' : 'music_off');
}
syncAudioBtns();

const itemPreview = createItemPreview(el.itempreview);

window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));

const DEFAULT_CAM = cityDemo
  ? { yaw: Math.PI / 4, pitch: 0.82, zoom: 1.32, panX: 0, panZ: 0 }
  : { yaw: Math.PI / 4, pitch: 0.62, zoom: 1.0, panX: 0, panZ: 0 };
const PRESET_CAMERAS = {
  town: { zoom: 1.04, pitch: 0.58, panZ: 0.12 },
  island: { zoom: 0.96, pitch: 0.58, panX: 0.3 },
  atoll: { zoom: 0.88, pitch: 0.62 },
  city_demo: { zoom: 1.32, pitch: 0.82 },
};
const cam = {
  ...DEFAULT_CAM,
  targetYaw: DEFAULT_CAM.yaw,
  targetPitch: DEFAULT_CAM.pitch,
  targetZoom: DEFAULT_CAM.zoom,
  targetPanX: 0,
  targetPanZ: 0,
};

function framePreset(id) {
  const c = PRESET_CAMERAS[id] || {};
  const b = landBounds(state);
  const N = gridOf(state);
  const half = (N - 1) * 0.5;
  const span = Math.max(10, b.maxX - b.minX + 1, b.maxY - b.minY + 1);
  const cx = ((b.minX + b.maxX) * 0.5) - half;
  const cz = ((b.minY + b.maxY) * 0.5) - half;
  cam.targetZoom = c.zoom ?? Math.max(0.78, Math.min(1.12, 11.4 / span));
  cam.targetPitch = c.pitch ?? DEFAULT_CAM.pitch;
  cam.targetPanX = c.panX ?? cx * 0.55;
  cam.targetPanZ = c.panZ ?? cz * 0.55;
}

let hover = { x: -1, y: -1 };
let buildHover = -1;
let placementRotation = 0;
let inspected = null; // null | { kind: 'slot', slot } | { kind: 'tile', x, y }
let lastDay = state.day;
let hintTimer = 0;
let lastUiKey = '';
let uiClock = 0;
let saveTimer = 0;
let almanacTab = 'wonders';
let unreadAlmanac = false;
let photoMode = false;
let prePhotoSpeed = 1;
let resetConfirmTimer = 0;

/* --------------------------------------------------------------- undo/redo */

const undoStack = [];
const redoStack = [];
const MAX_UNDO = 30;

function pushUndo(snap = snapshotState(state)) {
  undoStack.push(snap);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack.length = 0;
  el.undobtn.disabled = undoStack.length === 0;
}

function doUndo() {
  if (!undoStack.length) return;
  redoStack.push(snapshotState(state));
  const snap = undoStack.pop();
  restoreSnapshot(state, snap);
  closeInspector();
  buildDock();
  refreshUi(true);
  saveState(state);
  audio.tick();
  setHint('Undid last change.');
}

function doRedo() {
  if (!redoStack.length) return;
  undoStack.push(snapshotState(state));
  const snap = redoStack.pop();
  restoreSnapshot(state, snap);
  closeInspector();
  buildDock();
  refreshUi(true);
  saveState(state);
  audio.tick();
  setHint('Redid change.');
}

/* --------------------------------------------------------------- helpers */

function buildType() {
  return String(state.tool).startsWith('build:') ? state.tool.slice(6) : null;
}

let moveReturnTool = 'seed';

function moveFromSlot() {
  return String(state.tool).startsWith('move:') ? Number(state.tool.slice(5)) : -1;
}

function moveFromLegacySlot() {
  return String(state.tool).startsWith('move-slot:') ? Number(state.tool.slice(10)) : -1;
}

function moveFromTile() {
  if (!String(state.tool).startsWith('move-tile:')) return null;
  const [x, y] = String(state.tool).slice(10).split(',').map(Number);
  return Number.isInteger(x) && Number.isInteger(y) ? { x, y } : null;
}

function rotatePlacement() {
  if (!buildType() && !moveFromTile() && moveFromLegacySlot() < 0 && !String(state.tool).startsWith('town:')) {
    setHint('Select a building tool to rotate placement.');
    return;
  }
  placementRotation = (placementRotation + 90) % 360;
  audio.tick();
  refreshUi(true);
  setHint(`Placement rotated to ${placementRotation}°.`);
}

function slotToolType() {
  const mf = moveFromSlot();
  if (mf >= 0 && state.buildings[mf]) return state.buildings[mf].type;
  return null;
}

function isBrushableTool(tool) {
  if (tool === 'feed' || tool === 'interact') return false;
  if (String(tool).startsWith('town:')) return false;
  if (String(tool).startsWith('build:')) return false;
  if (String(tool).startsWith('move')) return false;
  return true;
}

function anySheetOpen() {
  return !el.sheet.hidden || !el.studiosheet.hidden || !el.postcardsheet.hidden || !el.almanacsheet.hidden;
}

function closeAllSheets() {
  itemPreview.hide();
  el.sheet.hidden = true;
  el.studiosheet.hidden = true;
  el.postcardsheet.hidden = true;
  el.almanacsheet.hidden = true;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function resize() {
  itemPreview.hide();
  world.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
window.addEventListener('blur', () => itemPreview.hide());
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !e.target.closest?.('#seedbar')) itemPreview.hide();
});

function panByScreen(dx, dy) {
  const scale = 0.016 / cam.zoom;
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const b = landBounds(state);
  const span = Math.max(10, b.maxX - b.minX + 1, b.maxY - b.minY + 1);
  const limit = 6.5 + (span - 10) * 0.72;
  cam.targetPanX = clamp(cam.targetPanX - dx * scale * cy - dy * scale * sy, -limit, limit);
  cam.targetPanZ = clamp(cam.targetPanZ + dx * scale * sy - dy * scale * cy, -limit, limit);
}

function resetCamera() {
  cam.targetYaw = DEFAULT_CAM.yaw;
  cam.targetPitch = DEFAULT_CAM.pitch;
  cam.targetZoom = DEFAULT_CAM.zoom;
  cam.targetPanX = 0;
  cam.targetPanZ = 0;
}

function checkProgress(anchorPos) {
  const newWonders = evaluateDiscoveries(state);
  const newLetters = evaluateLetters(state);
  const pos = anchorPos || world.worldPosOfTile(Math.floor(gridOf(state) / 2), Math.floor(gridOf(state) / 2));

  if (newWonders.length) {
    audio.combo();
    unreadAlmanac = true;
    const w = WONDERS[newWonders[0]];
    world.spawnFx('ring', pos);
    world.spawnFx('text', pos, { text: `✦ ${w.name}` });
    setHint(`New Wonder discovered: ${w.name}! (${w.desc})`);
  }
  if (newLetters.length) {
    audio.morning();
    unreadAlmanac = true;
    const l = LETTERS[newLetters[0]];
    const rewardTxt = state.sandbox ? '' : ` +${l.reward}◎`;
    world.spawnFx('text', pos, { text: `✉ ${l.name}${rewardTxt}` });
    if (!newWonders.length) {
      setHint(`Letter complete: "${l.name}" from ${l.from}!${rewardTxt}`);
    }
  }
}

/* ------------------------------------------------------------------ input */

const pointers = new Map();
let drag = null;
let pinchStart = null;
let longPressTimer = null;

function clearLongPress() {
  if (longPressTimer) clearTimeout(longPressTimer);
  longPressTimer = null;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    const panMode = e.button === 1 || e.button === 2;
    const brushMode = !photoMode && (state.brush || e.shiftKey) && e.button === 0 && !slotToolType() && isBrushableTool(state.tool);
    let paintMode = false;
    let lastPaintKey = '';
    let strokeSnap = null;
    let strokeMutated = false;
    let actorDrag = null;
    let buildingDrag = null;

    if (!photoMode && !panMode && e.button === 0 && state.tool === 'interact') {
      const picked = world.pick(e.clientX, e.clientY, null, true, 'interact');
      if (picked && (picked.kind === 'animal' || picked.kind === 'villager') && world.canDragActor(picked.kind, picked.id)) {
        const label = picked.kind === 'villager'
          ? picked.name
          : (ANIMALS[picked.species]?.name || picked.species);
        actorDrag = {
          kind: picked.kind,
          id: picked.id,
          species: picked.species || null,
          label,
          active: false,
          lastDrop: null,
        };
      } else if (picked?.kind === 'tile') {
        const b = tileAt(state, picked.x, picked.y)?.building;
        if (b) {
          buildingDrag = {
            kind: 'tile',
            fromX: picked.x,
            fromY: picked.y,
            name: BUILDINGS[b.type]?.name || TOWN_BUILDINGS[b.type]?.name || b.type,
            rotation: b.rotation || 0,
            active: false,
            lastTile: null,
          };
        }
      } else if (picked?.kind === 'slot' && state.buildings[picked.slot]) {
        const b = state.buildings[picked.slot];
        buildingDrag = {
          kind: 'slot',
          slot: picked.slot,
          name: BUILDINGS[b.type]?.name || b.type,
          rotation: b.rotation || 0,
          active: false,
          lastTile: null,
        };
      }
    }

    if (brushMode && !panMode && !actorDrag && !buildingDrag) {
      const picked = world.pick(e.clientX, e.clientY, null, !isEditingTool(), state.tool);
      if (picked && (picked.kind === 'tile' || picked.kind === 'frontier')) {
        paintMode = true;
        strokeSnap = snapshotState(state);
        if (picked.kind === 'frontier') {
          strokeMutated = actOnFrontier(picked.x, picked.y, e.clientX, e.clientY, { deferUndo: true }) || strokeMutated;
        } else {
          strokeMutated = actOnTile(picked.x, picked.y, e.clientX, e.clientY, { deferUndo: true }) || strokeMutated;
        }
        lastPaintKey = `${picked.x},${picked.y}`;
      }
    }
    drag = {
      x: e.clientX,
      y: e.clientY,
      moved: 0,
      pan: panMode,
      paint: paintMode,
      actor: actorDrag,
      building: buildingDrag,
      lastPaintKey,
      strokeSnap,
      strokeMutated,
    };
    if (!paintMode && !actorDrag && !buildingDrag) canvas.classList.add('dragging');
    if (e.pointerType === 'touch' && !panMode && !paintMode && !actorDrag && !buildingDrag && !photoMode) {
      clearLongPress();
      longPressTimer = setTimeout(() => {
        if (drag && pointers.size === 1 && drag.moved <= 5) {
          drag.pan = true;
          drag.longPress = true;
          drag.moved = 6;
          el.tileinfo.hidden = true;
        }
      }, 420);
    }
  } else if (pointers.size === 2) {
    clearLongPress();
    const [a, b] = [...pointers.values()];
    pinchStart = {
      d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      zoom: cam.targetZoom,
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2,
    };
    drag = null;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) {
    if (photoMode) {
      hover = { x: -1, y: -1 };
      buildHover = -1;
      el.tileinfo.hidden = true;
      canvas.classList.remove('pointing', 'grabbable');
      return;
    }
    const st = slotToolType();
    const editingTile = isEditingTool();
    const picked = world.pick(e.clientX, e.clientY, st, !editingTile, state.tool);
    if (st) {
      hover = { x: -1, y: -1 };
      buildHover = picked && picked.kind === 'slot' ? picked.slot : -1;
      const mf = moveFromSlot();
      const canPlace = buildHover >= 0 && (!state.buildings[buildHover] || buildHover === mf);
      canvas.classList.remove('grabbable');
      canvas.classList.toggle('pointing', canPlace);
      showSlotInfo(buildHover, st, e.clientX, e.clientY);
      return;
    }
    buildHover = -1;
    if (picked && picked.kind === 'frontier' && state.tool === 'extend') {
      hover = { kind: 'frontier', x: picked.x, y: picked.y };
      const cost = nextExtendCost(state);
      const count = landCellCount(state);
      canvas.classList.remove('grabbable');
      canvas.classList.toggle('pointing', cost !== null && (state.sandbox || state.coins >= cost));
      const costTxt = cost === null ? 'Max 500 cells' : (cost === 0 ? 'Free' : `${cost}◎`);
      el.tileinfo.innerHTML = `<div class="ti-title">Extend Island (${costTxt})</div><div>Click or drag to add land cell (${count}/${MAX_ISLAND_CELLS})</div>`;
      positionTileInfo(e.clientX, e.clientY);
      return;
    }
    if (picked && (picked.kind === 'fire' || picked.kind === 'animal' || picked.kind === 'villager' || picked.kind === 'boat' || picked.kind === 'cottage')) {
      hover = { x: -1, y: -1 };
      const canGrab = state.tool === 'interact'
        && (picked.kind === 'animal' || picked.kind === 'villager')
        && world.canDragActor(picked.kind, picked.id);
      canvas.classList.toggle('grabbable', canGrab);
      canvas.classList.toggle('pointing', !canGrab);
      if (picked.kind === 'fire') {
        el.tileinfo.innerHTML = '<div class="ti-title">Fire Outbreak!</div><div>Click the flames now to douse the fire (+15◎).</div>';
      } else if (picked.kind === 'animal') {
        const meta = ANIMALS[picked.species];
        const tip = canGrab ? 'Click to pet · Drag &amp; drop to move' : (meta ? meta.desc : 'Click to say hello.');
        el.tileinfo.innerHTML = `<div class="ti-title">${meta ? meta.name : picked.species} · ${picked.isWild ? 'Wild' : 'Farm'}</div><div>${tip}</div>`;
      } else if (picked.kind === 'villager') {
        const tip = canGrab ? 'Click to wave hello · Drag &amp; drop to move' : 'Click to wave hello!';
        el.tileinfo.innerHTML = `<div class="ti-title">${picked.name} · ${picked.outfit}</div><div>${tip}</div>`;
      } else if (picked.kind === 'boat') {
        el.tileinfo.innerHTML = `<div class="ti-title">${picked.name}</div><div>Cruising around your island waters. Click to sound horn!</div>`;
      } else {
        el.tileinfo.innerHTML = '<div class="ti-title">Farm Cottage</div><div>Click to ring the hearth chime.</div>';
      }
      positionTileInfo(e.clientX, e.clientY);
    } else if (picked && picked.kind === 'tile') {
      hover = { x: picked.x, y: picked.y };
      const t = tileAt(state, picked.x, picked.y);
      const h = tileElev(state, picked.x, picked.y);
      const townKey = String(state.tool).startsWith('town:') ? state.tool.slice(5) : null;
      const farmKey = buildType();
      const mvTile = moveFromTile();
      const mvSlot = moveFromLegacySlot();
      const moving = Boolean(mvTile || mvSlot >= 0);
      const canStackOnTile = Boolean(townKey && t?.building?.type === townKey && TOWN_BUILDINGS[townKey]?.stackable);
      const canGrabBuilding = Boolean(state.tool === 'interact' && t?.building);
      const isPointing = state.tool === 'interact'
        ? !!(t && t.crop && !t.building)
        : state.tool === 'compost'
          ? !!(t && !t.crop && !t.decor && !t.building)
          : state.tool === 'raise'
            ? h < MAX_HEIGHT
            : state.tool === 'lower'
              ? h > 0
              : state.tool === 'level'
                ? h !== 1
                : state.tool === 'carve'
                  ? !!(t && landCellCount(state) > 1 && !t.crop && !t.decor && !t.building)
                  : state.tool === 'grass'
                    ? !!(t && !t.crop && !t.decor && !t.building && t.tilled)
                    : state.tool === 'clear'
                      ? !!(t && (t.crop || t.decor || t.building || t.tilled))
                      : String(state.tool).startsWith('decor:')
                        ? !!(t && !t.crop && !t.building)
                        : (farmKey || moving)
                          ? !!(t && !t.crop && !t.decor && !t.building)
                          : townKey
                            ? !!(t && !t.crop && !t.decor && (!t.building || canStackOnTile))
                            : !!(t && ((t.crop && t.crop.growth >= 1) || t.building));
      canvas.classList.toggle('grabbable', canGrabBuilding);
      canvas.classList.toggle('pointing', isPointing);
      showTileInfo(hover, e.clientX, e.clientY);
    } else if (picked && picked.kind === 'slot' && state.buildings[picked.slot]) {
      hover = { x: -1, y: -1 };
      const canGrabSlot = state.tool === 'interact';
      canvas.classList.toggle('grabbable', canGrabSlot);
      canvas.classList.toggle('pointing', !canGrabSlot);
      showSlotInfo(picked.slot, null, e.clientX, e.clientY);
    } else {
      hover = { x: -1, y: -1 };
      canvas.classList.remove('pointing', 'grabbable');
      el.tileinfo.hidden = true;
    }
    return;
  }

  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (Math.abs(dx) + Math.abs(dy) > 2) clearLongPress();

  if (pointers.size === 2 && pinchStart) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    cam.targetZoom = clamp((pinchStart.zoom * d) / pinchStart.d, 0.45, 2.8);
    panByScreen(mx - pinchStart.mx, my - pinchStart.my);
    pinchStart.mx = mx;
    pinchStart.my = my;
    return;
  }

  if (drag) {
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.actor) {
      if (!drag.actor.active && drag.moved > 6) {
        if (world.beginDragActor(drag.actor.kind, drag.actor.id)) {
          drag.actor.active = true;
          audio.tick();
          canvas.classList.remove('grabbable');
          canvas.classList.add('dragging');
        } else {
          drag.actor = null;
        }
      }
      if (drag.actor?.active) {
        const drop = world.pickDropTarget(e.clientX, e.clientY, state);
        drag.actor.lastDrop = drop;
        if (drop) world.moveDragActor(drag.actor.kind, drag.actor.id, drop.worldPos, drop.valid);
        el.tileinfo.innerHTML = `<div class="ti-title">Moving ${drag.actor.label}</div><div>${drop?.valid ? 'Release to place here' : 'Move over island land'}</div>`;
        positionTileInfo(e.clientX, e.clientY);
        return;
      }
    }
    if (drag.building) {
      if (!drag.building.active && drag.moved > 6) {
        drag.building.active = true;
        moveReturnTool = 'interact';
        placementRotation = drag.building.rotation;
        state.tool = drag.building.kind === 'slot'
          ? `move-slot:${drag.building.slot}`
          : `move-tile:${drag.building.fromX},${drag.building.fromY}`;
        audio.tick();
        canvas.classList.remove('grabbable');
        canvas.classList.add('dragging');
        closeInspector();
        refreshUi(true);
      }
      if (drag.building.active) {
        const picked = world.pick(e.clientX, e.clientY, null, false, state.tool);
        if (picked?.kind === 'tile') {
          hover = { x: picked.x, y: picked.y };
          drag.building.lastTile = { x: picked.x, y: picked.y };
          showTileInfo(hover, e.clientX, e.clientY);
        } else {
          hover = { x: -1, y: -1 };
          drag.building.lastTile = null;
          el.tileinfo.innerHTML = `<div class="ti-title">Moving ${drag.building.name}</div><div>Drop over an empty land plot</div>`;
          positionTileInfo(e.clientX, e.clientY);
        }
        return;
      }
    }
    if (drag.paint) {
      const picked = world.pick(e.clientX, e.clientY, null, false, state.tool);
      if (picked && (picked.kind === 'tile' || picked.kind === 'frontier')) {
        const k = `${picked.x},${picked.y}`;
        if (k !== drag.lastPaintKey) {
          drag.lastPaintKey = k;
          const ok = picked.kind === 'frontier'
            ? actOnFrontier(picked.x, picked.y, e.clientX, e.clientY, { deferUndo: true })
            : actOnTile(picked.x, picked.y, e.clientX, e.clientY, { deferUndo: true });
          if (ok) {
            drag.strokeMutated = true;
          }
        }
      }
      return;
    }
    if (drag.moved > 5 && !drag.actor && !drag.building) {
      if (drag.pan) {
        panByScreen(dx, dy);
      } else {
        cam.targetYaw -= dx * 0.0085;
        cam.targetPitch = clamp(cam.targetPitch + dy * 0.006, 0.28, 1.18);
      }
      el.tileinfo.hidden = true;
    }
  }
});

function isEditingTool() {
  const t = String(state.tool);
  return t.startsWith('decor:') || t.startsWith('town:') || t.startsWith('build:') || t.startsWith('move-tile:') || t.startsWith('move-slot:')
    || ['raise', 'lower', 'level', 'clear', 'grass', 'compost', 'extend', 'carve'].includes(t);
}

function endPointer(e) {
  const wasDrag = drag;
  clearLongPress();
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchStart = null;
  if (pointers.size === 0) {
    canvas.classList.remove('dragging', 'grabbable');
    if (wasDrag?.actor?.active) {
      const drop = wasDrag.actor.lastDrop;
      const res = world.endDragActor(
        wasDrag.actor.kind,
        wasDrag.actor.id,
        drop?.worldPos || null,
        Boolean(drop?.valid),
        state,
        performance.now(),
      );
      el.tileinfo.hidden = true;
      if (res?.placed) {
        if (res.kind === 'animal') audio.animal(res.species);
        else audio.plant();
        setHint(`Moved ${wasDrag.actor.label} across the island.`);
      } else {
        audio.tick();
        setHint(`Drop ${wasDrag.actor.label} onto island land.`);
      }
      drag = null;
      return;
    }
    if (wasDrag?.building?.active) {
      const target = wasDrag.building.lastTile;
      el.tileinfo.hidden = true;
      if (target) {
        actOnTile(target.x, target.y, e.clientX, e.clientY);
        if (String(state.tool).startsWith('move-tile:') || String(state.tool).startsWith('move-slot:')) {
          state.tool = moveReturnTool;
          setHint(`Drop ${wasDrag.building.name} onto an empty land plot.`);
        }
      } else {
        state.tool = moveReturnTool;
        audio.tick();
        setHint(`Cancelled moving ${wasDrag.building.name}.`);
      }
      hover = { x: -1, y: -1 };
      refreshUi(true);
      drag = null;
      return;
    }
    if (wasDrag && wasDrag.paint && wasDrag.strokeMutated && wasDrag.strokeSnap) {
      pushUndo(wasDrag.strokeSnap);
    } else if (wasDrag && !wasDrag.paint && !wasDrag.longPress && wasDrag.moved <= ((wasDrag.actor || wasDrag.building) ? 6 : 5) && !photoMode) {
      act(e.clientX, e.clientY);
    }
    drag = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  hover = { x: -1, y: -1 };
  buildHover = -1;
  el.tileinfo.hidden = true;
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.targetZoom = clamp(cam.targetZoom * (1 - e.deltaY * 0.0012), 0.45, 2.8);
}, { passive: false });

/* ----------------------------------------------------------------- action */

const MUTATING_KINDS = new Set([
  'plant', 'water', 'harvest', 'compost', 'decor', 'town-build', 'farm-build', 'move-tile', 'stack',
  'clear-decor', 'clear-crop', 'clear-building', 'clear-soil',
  'grass', 'feed', 'sculpt', 'extend-cell', 'carve-cell',
]);

function actOnFrontier(x, y, sx, sy, { deferUndo = false } = {}) {
  if (state.tool !== 'extend') return false;
  const preSnap = deferUndo ? null : snapshotState(state);
  const res = extendLandCell(state, x, y);
  if (res.kind === 'extend-cell') {
    if (preSnap) pushUndo(preSnap);
    audio.chime();
    const pos = world.worldPosOfTile(x, y);
    world.spawnFx('ring', pos);
    if (res.cost > 0) world.spawnFx('text', pos, { text: `−${res.cost}◎` });
    const nextTxt = res.nextCost === null ? 'Max 500 cells reached!' : `Next cell: ${res.nextCost === 0 ? 'Free' : `${res.nextCost}◎`}.`;
    setHint(`Added land cell (${res.count}/${MAX_ISLAND_CELLS}). ${nextTxt}`);
    checkProgress(pos);
    buildDock();
    refreshUi(true);
    saveTimer = 4;
    return true;
  }
  if (res.kind === 'poor-land') {
    setHint(`Need ${res.cost}◎ to extend island (${res.count}/${MAX_ISLAND_CELLS}).`);
  } else if (res.kind === 'max-land') {
    setHint(`Island reached maximum ${MAX_ISLAND_CELLS} cells.`);
  }
  return false;
}

function actOnTile(x, y, sx, sy, { deferUndo = false } = {}) {
  const preSnap = deferUndo ? null : snapshotState(state);
  const res = tapTile(state, x, y, placementRotation);
  const pos = world.worldPosOfTile(x, y);

  if (res.kind === 'inspect-building') {
    audio.tick();
    openTileInspector(x, y);
    return false;
  }
  if (res.kind === 'inspect-tile') {
    closeInspector();
    setHint('Interact mode: click a building to edit, or click/drag people & animals.');
    return false;
  }

  const mutated = MUTATING_KINDS.has(res.kind);
  if (mutated && preSnap) pushUndo(preSnap);

  if (res.kind === 'plant') {
    audio.plant();
    world.pulseTile(x, y, 'plant');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#c9a982' });
    setHint(`Planted ${CROPS[res.key].name}. Click again to water.`);
  } else if (res.kind === 'water') {
    audio.water();
    world.pulseTile(x, y, 'water');
    world.disturbBirds(pos);
    world.spawnFx('ring', pos);
    setHint(res.extra ? `Watered — and ${res.extra} neighbours too.` : 'Watered. Come back whenever.');
  } else if (res.kind === 'harvest') {
    audio.harvest(res.yield);
    world.pulseTile(x, y, 'harvest');
    world.disturbBirds(pos);
    world.spawnFx('text', pos, { text: `+${res.coins}` });
    world.spawnFx('puff', pos, { color: CROPS[res.key].fruit });
    setHint(`${CROPS[res.key].name} ×${res.yield} sold. +${res.coins} coins.`);
  } else if (res.kind === 'compost') {
    audio.compost();
    world.pulseTile(x, y, 'compost');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#9f7852' });
    setHint(`Compost spread. Soil at ${Math.round(res.fert * 100)}%.`);
  } else if (res.kind === 'decor') {
    audio.decor();
    world.pulseTile(x, y, 'plant');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#dec490' });
    setHint(res.morphed
      ? 'Road crossed Brook — built a Footbridge!'
      : `${DECORS[res.key].name} placed. ${DECORS[res.key].desc}`);
  } else if (res.kind === 'farm-build' || res.kind === 'move-tile') {
    audio.build();
    world.pulseTile(x, y, 'plant');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#e6d5b8' });
    const bName = BUILDINGS[res.key]?.name || TOWN_BUILDINGS[res.key]?.name || res.key;
    if (res.merge) {
      audio.merge();
      world.spawnFx('ring', pos);
      world.spawnFx('text', pos, { text: `✦ ${MERGES[res.merge].name}` });
      setHint(`${bName} merged into ${MERGES[res.merge].name}! ${MERGES[res.merge].desc}`);
    } else if (res.combo) {
      audio.combo();
      world.spawnFx('ring', pos);
      world.spawnFx('text', pos, { text: `★ ${COMBOS[res.combo].name}` });
      setHint(`${bName} ${res.kind === 'move-tile' ? 'moved' : 'built'}! Combo: ${COMBOS[res.combo].name}`);
    } else {
      setHint(`${bName} ${res.kind === 'move-tile' ? 'relocated' : 'built! Place matching or partner buildings next to it for merges & combos.'}`);
    }
    if (res.kind === 'move-tile') state.tool = moveReturnTool;
  } else if (res.kind === 'carve-cell') {
    audio.tick();
    world.spawnFx('ring', pos);
    setHint(`Carved cell back to sea (${res.count} land cells).`);
    buildDock();
  } else if (res.kind === 'last-land') {
    setHint('Cannot carve your last remaining land cell.');
  } else if (res.kind === 'same-tile') {
    state.tool = moveReturnTool;
  } else if (res.kind === 'built') {
    setHint('That plot is already occupied. Pick an empty land plot.');
  } else if (res.kind === 'poor-build') {
    setHint(`Need ${res.cost}◎ for a ${BUILDINGS[res.key].name}.`);
  } else if (res.kind === 'town-build') {
    audio.build();
    world.pulseTile(x, y, 'plant');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#e6d5b8' });
    const stackTip = TOWN_BUILDINGS[res.key]?.stackable ? ' Click again to stack more floors!' : ' Click anytime to inspect or upgrade.';
    const joined = landmarkClusters(state).find((c) => c.cells.some((cell) => cell.x === x && cell.y === y));
    const joinTip = joined && joined.cells.length > 1
      ? ` Auto-expanded into a ${joined.cells.length}-tile landmark block!`
      : '';
    setHint(`${TOWN_BUILDINGS[res.key].name} built!${joinTip}${stackTip}`);
  } else if (res.kind === 'stack') {
    audio.stack(res.floors);
    world.pulseTile(x, y, 'plant');
    world.spawnFx('ring', pos);
    world.spawnFx('text', pos, { text: `${res.floors}F!` });
    setHint(`Stacked ${TOWN_BUILDINGS[res.key].name} to ${res.floors} floors!`);
  } else if (res.kind === 'max-floors') {
    setHint(`${TOWN_BUILDINGS[res.key].name} is already at max ${res.floors} floors.`);
  } else if (res.kind === 'poor-stack') {
    setHint(`Need ${res.cost}◎ to stack another floor.`);
  } else if (res.kind === 'clear-building') {
    audio.demolish();
    world.pulseTile(x, y, 'compost');
    world.spawnFx('puff', pos, { color: '#cbb99d' });
    if (res.refund > 0) world.spawnFx('text', pos, { text: `+${res.refund}◎` });
    const bName = TOWN_BUILDINGS[res.key]?.name || BUILDINGS[res.key]?.name || res.key;
    setHint(`Removed ${bName}.`);
  } else if (res.kind === 'clear-decor' || res.kind === 'clear-crop' || res.kind === 'clear-soil') {
    audio.demolish();
    world.pulseTile(x, y, 'compost');
    world.spawnFx('puff', pos, { color: '#cbb99d' });
    setHint('Plot cleared.');
  } else if (res.kind === 'grass') {
    audio.decor();
    world.pulseTile(x, y, 'compost');
    world.spawnFx('puff', pos, { color: '#a8c27e' });
    setHint('Restored meadow grass.');
  } else if (res.kind === 'feed') {
    audio.feed();
    world.tossFeed(pos, performance.now());
    setHint('Tossed feed! Farm animals & meadow bunnies are happier (+30% morning coins).');
  } else if (res.kind === 'poor-feed') {
    setHint(`Need ${FEED_COST} coins for animal feed.`);
  } else if (res.kind === 'sculpt') {
    audio.sculpt(res.dir);
    world.pulseTile(x, y, 'compost');
    world.disturbBirds(pos);
    world.spawnFx('puff', pos, { color: '#a8845e' });
    const tag = heightLabel(res.h);
    const bonus = res.h >= 6 ? ' (+15% growth)' : res.h >= 2 ? ' (+10% growth)' : res.h <= 0 ? ' (damp longer)' : '';
    setHint(`Terrain at ${tag} height ${res.h}${bonus}.`);
  } else if (res.kind === 'decor-info') {
    setHint(`${DECORS[res.key].name} — ${DECORS[res.key].desc}`);
  } else if (res.kind === 'occupied-crop') {
    setHint('Clear the crop first before building or decorating.');
  } else if (res.kind === 'occupied-building') {
    setHint('Clear the building first.');
  } else if (res.kind === 'occupied-decor' || res.kind === 'occupied') {
    setHint('Clear the plot first.');
  } else if (res.kind === 'poor-decor') {
    setHint(`Need ${res.cost} coins for ${DECORS[res.key].name}.`);
  } else if (res.kind === 'poor-town') {
    setHint(`Need ${res.cost} coins for ${TOWN_BUILDINGS[res.key].name}.`);
  } else if (res.kind === 'max-height') {
    setHint(`Already at Summit height ${MAX_HEIGHT}.`);
  } else if (res.kind === 'min-height') {
    setHint('Already at Lowland depth.');
  } else if (res.kind === 'same-height') {
    setHint('Already at Terrace height 1.');
  } else if (res.kind === 'poor-sculpt') {
    setHint(`Need ${SCULPT_COST} coins to sculpt terrain.`);
  } else if (res.kind === 'wet') {
    setHint('Still damp. Take your time.');
  } else if (res.kind === 'rich') {
    setHint('Soil already rich. Save your compost.');
  } else if (res.kind === 'poor') {
    setHint(`Not enough coins for ${CROPS[res.key].name} seeds.`);
  } else if (res.kind === 'poor-compost') {
    setHint(`Need ${COMPOST_COST} coins for compost.`);
  }

  if (mutated) checkProgress(pos);
  showTileInfo({ x, y }, sx, sy);
  refreshUi(true);
  saveTimer = 4;
  return mutated;
}

function act(sx, sy) {
  const st = slotToolType();
  const picked = world.pick(sx, sy, st, !isEditingTool(), state.tool);
  if (picked && picked.kind === 'frontier' && state.tool === 'extend') {
    closeInspector();
    actOnFrontier(picked.x, picked.y, sx, sy);
    return;
  }
  if (st) {
    if (!picked || picked.kind !== 'slot') {
      setHint('Click a highlighted spot around the field, or Cancel.');
      return;
    }
    const slot = picked.slot;
    const preSnap = snapshotState(state);
    const res = tapSlot(state, slot, placementRotation);
    const pos = world.worldPosOfSlot(slot);
    if (res.kind === 'build' || res.kind === 'move') {
      pushUndo(preSnap);
      audio.build();
      world.pulseSlot(slot);
      world.disturbBirds(pos);
      world.spawnFx('puff', pos, { color: '#e6d5b8' });
      if (res.merge) {
        audio.merge();
        world.spawnFx('ring', pos);
        world.spawnFx('text', pos, { text: `✦ ${MERGES[res.merge].name}` });
        setHint(`${BUILDINGS[res.key].name} merged into ${MERGES[res.merge].name}! ${MERGES[res.merge].desc}`);
      } else if (res.combo) {
        audio.combo();
        world.spawnFx('ring', pos);
        world.spawnFx('text', pos, { text: `★ ${COMBOS[res.combo].name}` });
        setHint(`${BUILDINGS[res.key].name} ${res.kind === 'move' ? 'moved' : 'built'}! Combo: ${COMBOS[res.combo].name}`);
      } else {
        setHint(`${BUILDINGS[res.key].name} ${res.kind === 'move' ? 'relocated' : 'built'}.`);
      }
      state.tool = 'seed';
      buildHover = -1;
      el.tileinfo.hidden = true;
      checkProgress(pos);
      refreshUi(true);
      saveTimer = 4;
    } else if (res.kind === 'same-slot') {
      state.tool = 'seed';
      buildHover = -1;
      refreshUi(true);
    } else if (res.kind === 'built') {
      setHint('Already built there. Pick an empty spot around the field.');
    } else if (res.kind === 'poor-build') {
      setHint(`Not enough coins for a ${BUILDINGS[res.key].name}.`);
      state.tool = 'seed';
      buildHover = -1;
      el.tileinfo.hidden = true;
      refreshUi(true);
    }
    return;
  }

  if (!picked) {
    closeInspector();
    return;
  }

  if (picked.kind === 'fire') {
    closeInspector();
    const dRes = douseFire(state, false);
    if (dRes.kind === 'doused') {
      audio.douse();
      world.spawnFx('ring', picked.worldPos);
      world.spawnFx('text', picked.worldPos, { text: dRes.bonus > 0 ? `💧 +${dRes.bonus}◎` : '💧 Doused!' });
      setHint(dRes.bonus > 0 ? `Fire extinguished in time! +${dRes.bonus}◎ hero bonus.` : 'Fire extinguished!');
      refreshUi(true);
      saveTimer = 4;
    }
    return;
  }

  if (picked.kind === 'boat') {
    closeInspector();
    if (picked.boatKind === 'ship') audio.foghorn();
    else audio.chime();
    world.spawnFx('ring', picked.worldPos);
    world.spawnFx('text', picked.worldPos, { text: '⚓' });
    setHint(`${picked.name} salutes the island!`);
    return;
  }

  if (picked.kind === 'villager') {
    closeInspector();
    const inter = world.interactVillager(picked.id, performance.now());
    if (inter) {
      audio.tick();
      setHint(`${inter.name} (${inter.outfit}): "What a lovely day on the island!"`);
    }
    return;
  }

  if (picked.kind === 'animal') {
    closeInspector();
    if (state.tool === 'feed') {
      const preSnap = snapshotState(state);
      const fRes = feedAnimals(state, picked.species);
      if (fRes.kind === 'feed') {
        pushUndo(preSnap);
        audio.feed();
        audio.animal(picked.species);
        world.tossFeed(picked.worldPos, performance.now());
        setHint(`Fed the ${ANIMALS[picked.species]?.name || picked.species}!`);
        checkProgress(picked.worldPos);
        refreshUi(true);
        saveTimer = 4;
      } else {
        setHint(`Need ${FEED_COST} coins for animal feed.`);
      }
      return;
    }
    const inter = world.interactAnimal(picked.id, performance.now());
    if (inter) {
      greetAnimal(state, inter.species);
      audio.animal(inter.species);
      const meta = ANIMALS[inter.species];
      setHint(`${meta ? meta.name : inter.species}: ${meta ? meta.desc : 'Happy to see you!'}`);
      checkProgress(picked.worldPos);
      refreshUi(true);
      saveTimer = 4;
    }
    return;
  }

  if (picked.kind === 'cottage') {
    closeInspector();
    audio.chime();
    world.pokeCottage();
    setHint('Hearth chime! Smoke drifts gently above the cottage.');
    return;
  }

  if (picked.kind === 'slot' && state.buildings[picked.slot]) {
    const b = state.buildings[picked.slot];
    if (b.type === 'mill') world.boostMill(picked.slot);
    audio.tick();
    openSlotInspector(picked.slot);
    return;
  }

  if (picked.kind !== 'tile') {
    closeInspector();
    return;
  }
  closeInspector();
  actOnTile(picked.x, picked.y, sx, sy);
}

/* --------------------------------------------------------------- tooltips */

function positionTileInfo(sx, sy) {
  el.tileinfo.hidden = false;
  el.tileinfo.style.left = `${Math.min(sx + 16, window.innerWidth - el.tileinfo.offsetWidth - 8)}px`;
  el.tileinfo.style.top = `${Math.min(sy + 16, window.innerHeight - el.tileinfo.offsetHeight - 8)}px`;
}

function showSlotInfo(slot, st, sx, sy) {
  if (slot < 0) { el.tileinfo.hidden = true; return; }
  const h = slotHeight(slot);
  const elevTag = heightLabel(h);
  const existing = state.buildings[slot];
  if (existing && slot !== moveFromSlot()) {
    const def = BUILDINGS[existing.type];
    const lvl = existing.level || 1;
    const breeze = existing.type === 'mill' && h >= 2 ? ' · Hilltop breeze' : '';
    el.tileinfo.innerHTML = `<div class="ti-title">${def.name} Lv ${lvl} · ${elevTag}</div><div>${def.desc}${breeze}</div><div>Click to upgrade, move, or demolish</div>`;
    positionTileInfo(sx, sy);
    return;
  }
  if (!st) { el.tileinfo.hidden = true; return; }
  const def = BUILDINGS[st];
  const mf = moveFromSlot();
  const previews = previewCombos(state, slot, st, mf);
  const merges = previewMerges(state, slot, st, mf);
  const lines = [];
  if (merges.length) lines.push(`<div>Merges: ${MERGES[st].name}</div>`);
  if (previews.length) lines.push(`<div>Combo: ${previews.map((p) => COMBOS[p.id].name).join(', ')}</div>`);
  if (!merges.length && !previews.length) lines.push('<div>Place next to neighbours for combos or twin merges</div>');
  const costStr = mf >= 0 ? 'Move' : state.sandbox ? 'Free' : `${def.cost}◎`;
  el.tileinfo.innerHTML = `<div class="ti-title">${mf >= 0 ? 'Move' : 'Place'} ${def.name} (${costStr}) · ${elevTag}</div>${lines.join('')}`;
  positionTileInfo(sx, sy);
}

function showTileInfo(p, sx, sy) {
  if (!p) { el.tileinfo.hidden = true; return; }
  const t = tileAt(state, p.x, p.y);
  if (!t) { el.tileinfo.hidden = true; return; }
  const y = harvestYield(t.fert);
  const h = tileElev(state, p.x, p.y);
  const elevName = heightLabel(h);
  const elevNote = h >= 6 ? ' (+15% growth)' : h >= 2 ? ' (+10% growth)' : h <= 0 ? ' (damp longer)' : '';
  const elevText = `${elevName} · Height ${h}/${MAX_HEIGHT}${elevNote}`;
  let title;
  let extra;
  const farmKey = buildType();
  const mvTile = moveFromTile();
  const mvSlot = moveFromLegacySlot();
  const movingType = mvTile
    ? tileAt(state, mvTile.x, mvTile.y)?.building?.type
    : (mvSlot >= 0 ? state.buildings[mvSlot]?.type : null);
  const placeKey = farmKey || movingType;
  if (placeKey && (BUILDINGS[placeKey] || TOWN_BUILDINGS[placeKey]) && !t.building && !t.decor && !t.crop) {
    const farmDef = BUILDINGS[placeKey];
    const def = farmDef || TOWN_BUILDINGS[placeKey];
    const isMove = Boolean(movingType);
    const costStr = isMove ? 'Move' : (state.sandbox ? 'Free' : `${def.cost}◎`);
    title = `${isMove ? 'Move' : 'Place'} ${def.name} (${costStr})`;
    if (farmDef) {
      const merges = previewMergesAtTile(state, p.x, p.y, placeKey);
      const combos = previewCombosAtTile(state, p.x, p.y, placeKey);
      const hints = [];
      if (merges.length) hints.push(`Merges: ${MERGES[placeKey].name}`);
      if (combos.length) hints.push(`Combo: ${combos.map((c) => COMBOS[c.id].name).join(', ')}`);
      extra = hints.join(' · ') || 'Place adjacent to matching or partner buildings for merges & combos';
    } else {
      extra = isMove ? 'Click to place building here' : def.desc;
    }
  } else if (state.tool === 'carve') {
    title = 'Carve to Sea';
    extra = (t.crop || t.decor || t.building)
      ? 'Clear plot contents first before carving'
      : landCellCount(state) <= 1
        ? 'Cannot carve your last remaining cell'
        : `Click or drag to carve (${state.sandbox ? 'Free' : `${CARVE_COST}◎`})`;
  } else if (t.building) {
    const farmDef = BUILDINGS[t.building.type];
    const bdef = farmDef || TOWN_BUILDINGS[t.building.type];
    const fl = bdef?.stackable && (t.building.floors || 1) > 1 ? ` · ${t.building.floors}F` : '';
    const dmg = t.building.damaged ? ' · Damaged!' : '';
    title = `${bdef ? bdef.name : t.building.type} · Lv ${t.building.level || 1}${fl}${dmg}`;
    extra = state.tool === 'interact'
      ? 'Click to edit · Drag &amp; drop to move'
      : (farmDef ? 'Click to upgrade, move, rotate, or demolish' : 'Click to inspect, stack, move, or upgrade');
  } else if (t.decor) {
    title = DECORS[t.decor].name;
    extra = DECORS[t.decor].desc;
  } else if (t.crop) {
    const c = t.crop;
    title = `${CROPS[c.key].name} · ${c.growth >= 1 ? 'ready' : `${Math.round(c.growth * 100)}% grown`}`;
    extra = `Water ${Math.round(t.water * 100)}% · soil ${Math.round(t.fert * 100)}% · ×${y}`;
  } else {
    title = t.tilled ? 'Tilled plot' : 'Meadow plot';
    extra = state.tool === 'interact'
      ? 'Interact mode: click a building to edit, or click &amp; drag people/animals'
      : t.tilled
        ? `Water ${Math.round(t.water * 100)}% · soil ${Math.round(t.fert * 100)}% · ×${y}`
        : 'Plant seeds, decorate, place farm or town buildings, or sculpt';
  }
  el.tileinfo.innerHTML = `<div class="ti-title">${title}</div><div>${elevText}</div><div>${extra}</div>`;
  positionTileInfo(sx, sy);
}

function setHint(text) {
  el.hint.textContent = text;
  el.hint.classList.add('show');
  hintTimer = 4200;
}

/* ----------------------------------------------------------- inspector */

function closeInspector() {
  inspected = null;
  el.inspector.hidden = true;
}

function openSlotInspector(slot) {
  const b = state.buildings[slot];
  if (!b) { closeInspector(); return; }
  inspected = { kind: 'slot', slot };
  const def = BUILDINGS[b.type];
  const lvl = b.level || 1;
  const h = slotHeight(slot);
  el.insptitle.textContent = `${def.name} · Lv ${lvl}/${BUILDING_MAX_LEVEL}`;
  el.inspsub.textContent = `${heightLabel(h)} · Ring Slot ${slot + 1}`;
  el.inspdesc.textContent = def.desc;

  const meta = [];
  if (b.damaged) meta.push('Damaged (-50% output)');
  if (isSlotMerged(state, slot)) meta.push(`Merged: ${MERGES[b.type].name}`);
  if (buildingAuraMult(state, slot) > 1) meta.push('Bell Gazebo aura (+25%)');
  const pairNames = builtCombos(state)
    .filter((id) => COMBOS[id].needs.includes(b.type))
    .map((id) => COMBOS[id].name);
  if (pairNames.length) meta.push(`Combos: ${pairNames.join(', ')}`);
  el.inspmeta.textContent = meta.join(' · ') || 'Place matching or partner buildings adjacent for merges & combos.';

  el.inspextra.hidden = true;
  el.inspextra.innerHTML = '';
  el.inspstack.hidden = true;
  el.insprotate.hidden = false;
  el.insprotate.textContent = `Rotate (${b.rotation || 0}°)`;
  if (b.damaged) {
    const rcost = state.sandbox ? 0 : (hasTownBuilding(state, 'firehouse') ? Math.round(REPAIR_COST * 0.5) : REPAIR_COST);
    el.insprepair.hidden = false;
    el.insprepair.textContent = rcost === 0 ? 'Repair (Free)' : `Repair (${rcost}◎)`;
    el.insprepair.disabled = state.coins < rcost;
  } else {
    el.insprepair.hidden = true;
  }

  if (lvl >= BUILDING_MAX_LEVEL) {
    el.inspupgrade.textContent = 'Max Lv';
    el.inspupgrade.disabled = true;
  } else {
    const cost = state.sandbox ? 0 : upgradeCost(b.type, lvl);
    el.inspupgrade.textContent = cost === 0 ? 'Upgrade (Free)' : `Upgrade (${cost}◎)`;
    el.inspupgrade.disabled = state.coins < cost;
  }

  let invested = def.cost;
  if (lvl >= 2) invested += upgradeCost(b.type, 1);
  if (lvl >= 3) invested += upgradeCost(b.type, 2);
  const refund = state.sandbox ? 0 : Math.round(invested * 0.5);
  el.inspmove.hidden = false;
  el.inspdemolish.textContent = refund > 0 ? `Demolish (+${refund}◎)` : 'Demolish';
  el.inspector.hidden = false;
}

function renderInspectorStorageControls(b, x, y) {
  el.inspextra.innerHTML = '';
  if (b.type === 'seedstore') {
    const store = state.seedStorage || { seeds: {}, preferred: 'carrot', autoPlant: true, autoHarvest: true };
    const total = totalStoredSeeds(state);
    const pref = store.preferred || 'carrot';

    const row = document.createElement('div');
    row.className = 'store-row';
    row.innerHTML = `<span>Stored Seeds: <strong>${total}</strong></span><span>Priority: <strong>${CROPS[pref]?.name || pref}</strong></span>`;
    el.inspextra.appendChild(row);

    const btns = document.createElement('div');
    btns.className = 'store-btns';
    for (const key of CROP_ORDER) {
      const cdef = CROPS[key];
      const cnt = store.seeds?.[key] || 0;
      const cost = state.sandbox ? 0 : cdef.cost * SEED_PACK_QTY;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (pref === key) btn.classList.add('on');
      btn.textContent = `${cdef.name} (${cnt}) +${SEED_PACK_QTY} ${cost === 0 ? 'Free' : `${cost}◎`}`;
      btn.disabled = !state.sandbox && state.coins < cost;
      btn.addEventListener('click', () => {
        const preSnap = snapshotState(state);
        const res = depositSeeds(state, key, SEED_PACK_QTY);
        if (res.kind === 'deposit-seed') {
          pushUndo(preSnap);
          audio.plant();
          const pos = world.worldPosOfTile(x, y);
          world.pulseTile(x, y, 'plant');
          world.spawnFx('text', pos, { text: `+${SEED_PACK_QTY} ${cdef.name}` });
          setHint(`Stored +${SEED_PACK_QTY} ${cdef.name} seeds in the Seed Silo!`);
          openTileInspector(x, y);
          refreshUi(true);
          saveTimer = 4;
        }
      });
      btns.appendChild(btn);
    }
    el.inspextra.appendChild(btns);

    const toggles = document.createElement('div');
    toggles.className = 'store-toggles';

    const prefBtn = document.createElement('button');
    prefBtn.type = 'button';
    prefBtn.textContent = `Crop: ${CROPS[pref]?.name || pref}`;
    prefBtn.addEventListener('click', () => {
      audio.tick();
      if (!state.seedStorage) state.seedStorage = { seeds: {}, preferred: 'carrot', autoPlant: true, autoHarvest: true };
      const idx = CROP_ORDER.indexOf(state.seedStorage.preferred || 'carrot');
      state.seedStorage.preferred = CROP_ORDER[(idx + 1) % CROP_ORDER.length];
      openTileInspector(x, y);
      saveTimer = 4;
    });

    const plantBtn = document.createElement('button');
    plantBtn.type = 'button';
    plantBtn.classList.toggle('on', store.autoPlant !== false);
    plantBtn.textContent = `Auto-Plant: ${store.autoPlant !== false ? 'On' : 'Off'}`;
    plantBtn.addEventListener('click', () => {
      audio.tick();
      if (!state.seedStorage) state.seedStorage = { seeds: {}, preferred: 'carrot', autoPlant: true, autoHarvest: true };
      state.seedStorage.autoPlant = store.autoPlant === false;
      openTileInspector(x, y);
      saveTimer = 4;
    });

    const harvBtn = document.createElement('button');
    harvBtn.type = 'button';
    harvBtn.classList.toggle('on', store.autoHarvest !== false);
    harvBtn.textContent = `Auto-Harvest: ${store.autoHarvest !== false ? 'On' : 'Off'}`;
    harvBtn.addEventListener('click', () => {
      audio.tick();
      if (!state.seedStorage) state.seedStorage = { seeds: {}, preferred: 'carrot', autoPlant: true, autoHarvest: true };
      state.seedStorage.autoHarvest = store.autoHarvest === false;
      openTileInspector(x, y);
      saveTimer = 4;
    });

    toggles.append(prefBtn, plantBtn, harvBtn);
    el.inspextra.appendChild(toggles);
    el.inspextra.hidden = false;
    return;
  }

  if (b.type === 'feeder') {
    const fs = state.feedStorage || { stock: 0, autoRefill: false };
    const row = document.createElement('div');
    row.className = 'store-row';
    row.innerHTML = `<span>Feed Stock: <strong>${fs.stock || 0}</strong></span><span>Animals fed: <strong>${isAnimalsFed(state) ? 'Yes' : 'Waiting'}</strong></span>`;
    el.inspextra.appendChild(row);

    const btns = document.createElement('div');
    btns.className = 'store-btns';
    for (const qty of [FEED_PACK_QTY, FEED_PACK_QTY * 3]) {
      const cost = state.sandbox ? 0 : FEED_COST * qty;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `+${qty} Feed (${cost === 0 ? 'Free' : `${cost}◎`})`;
      btn.disabled = !state.sandbox && state.coins < cost;
      btn.addEventListener('click', () => {
        const preSnap = snapshotState(state);
        const res = depositFeed(state, qty);
        if (res.kind === 'deposit-feed') {
          pushUndo(preSnap);
          audio.feed();
          const pos = world.worldPosOfTile(x, y);
          world.pulseTile(x, y, 'feed');
          world.spawnFx('text', pos, { text: `+${qty} Feed` });
          setHint(`Stocked +${qty} feed in the Feed Barn!`);
          openTileInspector(x, y);
          refreshUi(true);
          saveTimer = 4;
        }
      });
      btns.appendChild(btn);
    }
    el.inspextra.appendChild(btns);

    const toggles = document.createElement('div');
    toggles.className = 'store-toggles';
    const refillBtn = document.createElement('button');
    refillBtn.type = 'button';
    refillBtn.classList.toggle('on', Boolean(fs.autoRefill));
    refillBtn.textContent = `Auto-Refill: ${fs.autoRefill ? 'On' : 'Off'}`;
    refillBtn.addEventListener('click', () => {
      audio.tick();
      if (!state.feedStorage) state.feedStorage = { stock: 0, autoRefill: false };
      state.feedStorage.autoRefill = !state.feedStorage.autoRefill;
      openTileInspector(x, y);
      saveTimer = 4;
    });
    toggles.appendChild(refillBtn);
    el.inspextra.appendChild(toggles);
    el.inspextra.hidden = false;
    return;
  }

  el.inspextra.hidden = true;
}

function openTileInspector(x, y) {
  const tile = tileAt(state, x, y);
  const b = tile?.building;
  if (!b) { closeInspector(); return; }
  inspected = { kind: 'tile', x, y };
  const farmDef = BUILDINGS[b.type];
  const townDef = TOWN_BUILDINGS[b.type];
  const def = farmDef || townDef;
  const lvl = b.level || 1;
  const floors = b.floors || 1;
  const maxF = townDef?.maxFloors || MAX_FLOORS;
  const h = tileElev(state, x, y);

  el.insptitle.textContent = townDef?.stackable
    ? `${def.name} · ${floors}F/${maxF}F · Lv ${lvl}/${BUILDING_MAX_LEVEL}`
    : `${def?.name || b.type} · Lv ${lvl}/${BUILDING_MAX_LEVEL}`;
  el.inspsub.textContent = `${heightLabel(h)} (h:${h}) · Plot (${x + 1}, ${y + 1})`;
  el.inspdesc.textContent = def?.desc || '';

  if (farmDef) {
    const meta = [];
    if (b.damaged) meta.push('Damaged (-50% output)');
    if (mergedPairs(state).some((m) => m.kind === 'tile' && ((m.a.x === x && m.a.y === y) || (m.b.x === x && m.b.y === y)))) {
      meta.push(`Merged: ${MERGES[b.type].name}`);
    }
    if (buildingAuraMult(state, { x, y }) > 1) meta.push('Bell Gazebo aura (+25%)');
    const pairNames = comboPairs(state)
      .filter((c) => c.kind === 'tile' && ((c.a.x === x && c.a.y === y) || (c.b.x === x && c.b.y === y)))
      .map((c) => COMBOS[c.id].name);
    if (pairNames.length) meta.push(`Combos: ${[...new Set(pairNames)].join(', ')}`);
    el.inspmeta.textContent = meta.join(' · ') || 'Place matching or partner buildings adjacent for merges & combos.';
    el.inspextra.hidden = true;
    el.inspextra.innerHTML = '';
    el.inspstack.hidden = true;
  } else {
    const ctx = townContext(state, x, y);
    const meta = [];
    if (b.damaged) meta.push('Damaged (-50% output)');
    if (ctx.rowhouse) meta.push('Rowhouse (+2◎/morning)');
    if (ctx.skybridge) meta.push('Skybridge Linked');
    if (b.type === 'cottage' && ctx.nearPath) meta.push('Flowerbox Stoop');
    if ((b.type === 'cottage' || b.type === 'block') && ctx.h >= 5) meta.push('Chalet Balcony');
    if ((b.type === 'cottage' || b.type === 'block') && ctx.nearChapel) meta.push('Chapel Neighbour (+2◎)');
    if (b.type === 'stall' && (ctx.adjacentSame > 0 || ctx.nearSquare)) meta.push('Market Bazaar');
    if ((b.type === 'chapel' || b.type === 'church') && ctx.h >= 6) meta.push('Mountain Sanctuary (+3◎)');
    if (b.type === 'tower' && ctx.h >= 6) meta.push('Summit Lighthouse (+3◎)');
    if (b.type === 'port') meta.push('Trade Port (doubles cargo ship payouts)');
    if (b.type === 'harbor') meta.push('Harbor Dock (attracts fishing boats)');
    if (b.type === 'firehouse') meta.push('Fire Brigade (-50% repair, dispatches firefighter)');
    if (b.type === 'townhall') meta.push('Town Charter (+15% town morning coins)');
    if (b.type === 'playground') meta.push('Playground (children & family visits)');
    el.inspmeta.textContent = meta.join(' · ') || 'Connect paths, neighbours, or hills to unlock town morphs.';

    renderInspectorStorageControls(b, x, y);

    if (townDef?.stackable) {
      el.inspstack.hidden = false;
      if (floors >= maxF) {
        el.inspstack.textContent = 'Max Floors';
        el.inspstack.disabled = true;
      } else {
        const scost = state.sandbox ? 0 : FLOOR_STACK_COST;
        el.inspstack.textContent = scost === 0 ? '+Floor (Free)' : `+Floor (${scost}◎)`;
        el.inspstack.disabled = state.coins < scost;
      }
    } else {
      el.inspstack.hidden = true;
    }
  }

  if (b.damaged) {
    const rcost = state.sandbox ? 0 : (hasTownBuilding(state, 'firehouse') ? Math.round(REPAIR_COST * 0.5) : REPAIR_COST);
    el.insprepair.hidden = false;
    el.insprepair.textContent = rcost === 0 ? 'Repair (Free)' : `Repair (${rcost}◎)`;
    el.insprepair.disabled = state.coins < rcost;
  } else {
    el.insprepair.hidden = true;
  }

  const upgFn = farmDef ? upgradeCost : townUpgradeCost;
  if (lvl >= BUILDING_MAX_LEVEL) {
    el.inspupgrade.textContent = 'Max Lv';
    el.inspupgrade.disabled = true;
  } else {
    const cost = state.sandbox ? 0 : upgFn(b.type, lvl);
    el.inspupgrade.textContent = cost === 0 ? 'Upgrade (Free)' : `Upgrade (${cost}◎)`;
    el.inspupgrade.disabled = state.coins < cost;
  }

  let invested = (def?.cost || 0) + (townDef ? FLOOR_STACK_COST * Math.max(0, floors - 1) : 0);
  if (lvl >= 2) invested += upgFn(b.type, 1);
  if (lvl >= 3) invested += upgFn(b.type, 2);
  const refund = state.sandbox ? 0 : Math.round(invested * 0.5);
  el.inspmove.hidden = false;
  el.insprotate.hidden = false;
  el.insprotate.textContent = `Rotate (${b.rotation || 0}°)`;
  el.inspdemolish.textContent = refund > 0 ? `Demolish (+${refund}◎)` : 'Demolish';
  el.inspector.hidden = false;
}

el.inspclose.addEventListener('click', () => { audio.tick(); closeInspector(); });
el.inspupgrade.addEventListener('click', () => {
  if (!inspected) return;
  const preSnap = snapshotState(state);
  if (inspected.kind === 'slot') {
    const res = upgradeBuilding(state, inspected.slot);
    if (res.kind === 'upgrade') {
      pushUndo(preSnap);
      audio.upgrade();
      const pos = world.worldPosOfSlot(inspected.slot);
      world.pulseSlot(inspected.slot);
      world.spawnFx('ring', pos);
      world.spawnFx('text', pos, { text: `Lv ${res.level}!` });
      setHint(`${BUILDINGS[res.key].name} upgraded to Lv ${res.level}!`);
      openSlotInspector(inspected.slot);
      refreshUi(true);
      saveTimer = 4;
    }
  } else if (inspected.kind === 'tile') {
    const { x, y } = inspected;
    const res = upgradeTileBuilding(state, x, y);
    if (res.kind === 'upgrade') {
      pushUndo(preSnap);
      audio.upgrade();
      const pos = world.worldPosOfTile(x, y);
      world.pulseTile(x, y, 'plant');
      world.spawnFx('ring', pos);
      world.spawnFx('text', pos, { text: `Lv ${res.level}!` });
      setHint(`${TOWN_BUILDINGS[res.key]?.name || BUILDINGS[res.key]?.name || res.key} upgraded to Lv ${res.level}!`);
      openTileInspector(x, y);
      refreshUi(true);
      saveTimer = 4;
    }
  }
});
el.inspstack.addEventListener('click', () => {
  if (!inspected || inspected.kind !== 'tile') return;
  const { x, y } = inspected;
  const preSnap = snapshotState(state);
  const res = stackTileBuilding(state, x, y);
  if (res.kind === 'stack') {
    pushUndo(preSnap);
    audio.stack();
    const pos = world.worldPosOfTile(x, y);
    world.pulseTile(x, y, 'plant');
    world.spawnFx('ring', pos);
    world.spawnFx('text', pos, { text: `${res.floors}F!` });
    setHint(`Stacked ${TOWN_BUILDINGS[res.key]?.name || res.key} to ${res.floors} floors!`);
    openTileInspector(x, y);
    refreshUi(true);
    saveTimer = 4;
  } else if (res.kind === 'poor-stack') {
    setHint(`Need ${res.cost}◎ to stack another floor.`);
  } else if (res.kind === 'max-floors') {
    setHint(`Already at ${res.floors}F maximum height.`);
  }
});
el.insprotate.addEventListener('click', () => {
  if (!inspected) return;
  const preSnap = snapshotState(state);
  const res = rotateBuilding(state, inspected);
  if (res.kind !== 'rotate') return;
  pushUndo(preSnap);
  audio.tick();
  const pos = inspected.kind === 'slot'
    ? world.worldPosOfSlot(inspected.slot)
    : world.worldPosOfTile(inspected.x, inspected.y);
  if (inspected.kind === 'slot') {
    world.pulseSlot(inspected.slot);
  } else {
    const cluster = joinedClusterForTile(state, inspected.x, inspected.y);
    if (cluster) {
      for (const c of cluster.cells) world.pulseTile(c.x, c.y, 'plant');
    } else {
      world.pulseTile(inspected.x, inspected.y, 'plant');
    }
  }
  world.spawnFx('ring', pos);
  world.spawnFx('text', pos, { text: `↻ ${res.rotation}°` });
  setHint(res.cluster ? `Expanded block rotated to ${res.rotation}°.` : `Building rotated to ${res.rotation}°.`);
  if (inspected.kind === 'slot') openSlotInspector(inspected.slot);
  else openTileInspector(inspected.x, inspected.y);
  refreshUi(true);
  saveTimer = 4;
});
el.insprepair.addEventListener('click', () => {
  if (!inspected) return;
  const preSnap = snapshotState(state);
  const res = repairTarget(state, inspected);
  if (res.kind === 'repaired') {
    pushUndo(preSnap);
    audio.repair();
    const pos = inspected.kind === 'slot'
      ? world.worldPosOfSlot(inspected.slot)
      : world.worldPosOfTile(inspected.x, inspected.y);
    if (inspected.kind === 'slot') world.pulseSlot(inspected.slot);
    else world.pulseTile(inspected.x, inspected.y, 'plant');
    world.spawnFx('ring', pos);
    world.spawnFx('text', pos, { text: 'Repaired!' });
    setHint('Building repaired and back to full output!');
    if (inspected.kind === 'slot') openSlotInspector(inspected.slot);
    else openTileInspector(inspected.x, inspected.y);
    refreshUi(true);
    saveTimer = 4;
  } else if (res.kind === 'poor-repair') {
    setHint(`Need ${res.cost}◎ to repair this building.`);
  }
});
el.inspmove.addEventListener('click', () => {
  if (!inspected) return;
  if (inspected.kind === 'slot' && state.buildings[inspected.slot]) {
    const b = state.buildings[inspected.slot];
    const name = BUILDINGS[b.type]?.name || b.type;
    audio.tick();
    moveReturnTool = state.tool === 'interact' ? 'interact' : 'seed';
    placementRotation = b.rotation || 0;
    state.tool = `move-slot:${inspected.slot}`;
    closeInspector();
    refreshUi(true);
    setHint(`Click an empty land plot to move the ${name} (T to rotate).`);
    return;
  }
  if (inspected.kind === 'tile') {
    const b = tileAt(state, inspected.x, inspected.y)?.building;
    if (!b) return;
    const name = BUILDINGS[b.type]?.name || TOWN_BUILDINGS[b.type]?.name || b.type;
    audio.tick();
    moveReturnTool = state.tool === 'interact' ? 'interact' : 'seed';
    placementRotation = b.rotation || 0;
    state.tool = `move-tile:${inspected.x},${inspected.y}`;
    closeInspector();
    refreshUi(true);
    setHint(`Click an empty land plot to move the ${name} (T to rotate).`);
  }
});
el.inspdemolish.addEventListener('click', () => {
  if (!inspected) return;
  const preSnap = snapshotState(state);
  if (inspected.kind === 'slot') {
    const slot = inspected.slot;
    const pos = world.worldPosOfSlot(slot);
    const res = demolishBuilding(state, slot);
    if (res.kind === 'demolish') {
      pushUndo(preSnap);
      audio.demolish();
      world.spawnFx('puff', pos, { color: '#cbb99d' });
      if (res.refund > 0) world.spawnFx('text', pos, { text: `+${res.refund}◎` });
      setHint(`Removed ${BUILDINGS[res.key].name}.`);
      closeInspector();
      refreshUi(true);
      saveTimer = 4;
    }
  } else if (inspected.kind === 'tile') {
    const { x, y } = inspected;
    const pos = world.worldPosOfTile(x, y);
    const res = demolishTileBuilding(state, x, y);
    if (res.kind === 'demolish') {
      pushUndo(preSnap);
      audio.demolish();
      world.spawnFx('puff', pos, { color: '#cbb99d' });
      if (res.refund > 0) world.spawnFx('text', pos, { text: `+${res.refund}◎` });
      setHint(`Removed ${TOWN_BUILDINGS[res.key]?.name || BUILDINGS[res.key]?.name || res.key}.`);
      closeInspector();
      refreshUi(true);
      saveTimer = 4;
    }
  }
});

/* ----------------------------------------------------------- land expand */

function tryExpandLand() {
  audio.tick();
  el.studiosheet.hidden = true;
  state.tab = 'terrain';
  state.tool = landCellCount(state) >= MAX_ISLAND_CELLS ? 'carve' : 'extend';
  buildDock();
  refreshUi(true);
  setHint(state.tool === 'extend'
    ? 'Click or drag glowing sea frontier cells to extend your island.'
    : 'Maximum 500 cells reached — click empty land cells to carve back to sea.');
}

/* ------------------------------------------------------------------- dock */

function dockIconHtml(kind, key) {
  return `<span class="swatch icon-tile" style="--tile-bg:${itemIconBg(kind, key)}">${itemIcon(kind, key)}</span>`;
}

function buildDock() {
  el.seedbar.innerHTML = '';
  const costLabel = (c) => (state.sandbox ? 'Free' : `${c}◎`);

  if (state.tab === 'farm') {
    for (const key of CROP_ORDER) {
      const def = CROPS[key];
      const b = document.createElement('button');
      b.className = 'seed';
      b.type = 'button';
      b.dataset.key = key;
      b.dataset.previewKind = 'seed';
      b.dataset.previewKey = key;
      b.innerHTML = `${dockIconHtml('seed', key)}<span class="name">${def.name}</span><span class="cost">${costLabel(def.cost)}</span>`;
      b.addEventListener('click', () => {
        audio.tick();
        state.seed = key;
        state.tool = 'seed';
        refreshUi(true);
        setHint(`${def.name} seeds selected. Click an empty plot.`);
      });
      el.seedbar.appendChild(b);
    }
    const comp = document.createElement('button');
    comp.className = 'seed';
    comp.type = 'button';
    comp.dataset.tool = 'compost';
    comp.dataset.previewKind = 'tool';
    comp.dataset.previewKey = 'compost';
    comp.innerHTML = `${dockIconHtml('tool', 'compost')}<span class="name">Compost</span><span class="cost">${costLabel(COMPOST_COST)}</span>`;
    comp.addEventListener('click', () => {
      audio.tick();
      state.tool = 'compost';
      refreshUi(true);
      setHint('Compost selected. Click a bare plot to enrich its soil.');
    });
    el.seedbar.appendChild(comp);

    const feed = document.createElement('button');
    feed.className = 'seed';
    feed.type = 'button';
    feed.dataset.tool = 'feed';
    feed.dataset.previewKind = 'tool';
    feed.dataset.previewKey = 'feed';
    feed.innerHTML = `${dockIconHtml('tool', 'feed')}<span class="name">Feed</span><span class="cost">${costLabel(FEED_COST)}</span>`;
    feed.addEventListener('click', () => {
      audio.tick();
      state.tool = 'feed';
      refreshUi(true);
      setHint('Click anywhere on the farm or click an animal to toss grain feed!');
    });
    el.seedbar.appendChild(feed);
  } else if (state.tab === 'roads') {
    for (const dk of ROAD_ORDER) {
      const def = DECORS[dk];
      const b = document.createElement('button');
      b.className = 'seed';
      b.type = 'button';
      b.dataset.tool = `decor:${dk}`;
      b.dataset.previewKind = 'decor';
      b.dataset.previewKey = dk;
      b.innerHTML = `${dockIconHtml('decor', dk)}<span class="name">${def.name}</span><span class="cost">${costLabel(def.cost)}</span>`;
      b.addEventListener('click', () => {
        audio.tick();
        state.tool = `decor:${dk}`;
        refreshUi(true);
        setHint(`${def.name} selected. ${def.desc}`);
      });
      el.seedbar.appendChild(b);
    }
    const clr = document.createElement('button');
    clr.className = 'seed';
    clr.type = 'button';
    clr.dataset.tool = 'clear';
    clr.dataset.previewKind = 'tool';
    clr.dataset.previewKey = 'clear';
    clr.innerHTML = `${dockIconHtml('tool', 'clear')}<span class="name">Clear</span><span class="cost">Free</span>`;
    clr.addEventListener('click', () => {
      audio.tick();
      state.tool = 'clear';
      refreshUi(true);
      setHint('Clear selected. Click any road, building, or decoration to remove it.');
    });
    el.seedbar.appendChild(clr);
  } else if (state.tab === 'decor') {
    for (const dk of DECOR_ORDER) {
      const def = DECORS[dk];
      const b = document.createElement('button');
      b.className = 'seed';
      b.type = 'button';
      b.dataset.tool = `decor:${dk}`;
      b.dataset.previewKind = 'decor';
      b.dataset.previewKey = dk;
      b.innerHTML = `${dockIconHtml('decor', dk)}<span class="name">${def.name}</span><span class="cost">${costLabel(def.cost)}</span>`;
      b.addEventListener('click', () => {
        audio.tick();
        state.tool = `decor:${dk}`;
        refreshUi(true);
        setHint(`${def.name} selected. ${def.desc}`);
      });
      el.seedbar.appendChild(b);
    }
    const clr = document.createElement('button');
    clr.className = 'seed';
    clr.type = 'button';
    clr.dataset.tool = 'clear';
    clr.dataset.previewKind = 'tool';
    clr.dataset.previewKey = 'clear';
    clr.innerHTML = `${dockIconHtml('tool', 'clear')}<span class="name">Clear</span><span class="cost">Free</span>`;
    clr.addEventListener('click', () => {
      audio.tick();
      state.tool = 'clear';
      refreshUi(true);
      setHint('Clear selected. Click any crop, building, or decoration to remove it.');
    });
    el.seedbar.appendChild(clr);
  } else if (state.tab === 'town') {
    for (const tk of TOWN_BUILDING_ORDER) {
      const def = TOWN_BUILDINGS[tk];
      const b = document.createElement('button');
      b.className = 'seed';
      b.type = 'button';
      b.dataset.tool = `town:${tk}`;
      b.dataset.previewKind = 'town';
      b.dataset.previewKey = tk;
      b.innerHTML = `${dockIconHtml('town', tk)}<span class="name">${def.name}</span><span class="cost">${costLabel(def.cost)}</span>`;
      b.addEventListener('click', () => {
        audio.tick();
        state.tool = `town:${tk}`;
        refreshUi(true);
        setHint(`${def.name} selected. ${def.desc}`);
      });
      el.seedbar.appendChild(b);
    }
    const clr = document.createElement('button');
    clr.className = 'seed';
    clr.type = 'button';
    clr.dataset.tool = 'clear';
    clr.dataset.previewKind = 'tool';
    clr.dataset.previewKey = 'clear';
    clr.innerHTML = `${dockIconHtml('tool', 'clear')}<span class="name">Clear</span><span class="cost">Free</span>`;
    clr.addEventListener('click', () => {
      audio.tick();
      state.tool = 'clear';
      refreshUi(true);
      setHint('Clear selected. Click any town building or decor to remove it.');
    });
    el.seedbar.appendChild(clr);
  } else {
    for (const [id, label, costStr, hint] of [
      ['raise', 'Raise', costLabel(SCULPT_COST), `Raise selected. Lift plots up to Summit height ${MAX_HEIGHT}.`],
      ['lower', 'Lower', costLabel(SCULPT_COST), 'Lower selected. Sink plots down toward Lowland.'],
      ['level', 'Level', costLabel(SCULPT_COST), 'Level selected. Set plot back to Terrace height 1.'],
      ['grass', 'Grass', 'Free', 'Restore bare tilled plots back to meadow grass.'],
      ['clear', 'Clear', 'Free', 'Clear selected. Remove any crop, building, or decoration.'],
    ]) {
      const sb = document.createElement('button');
      sb.className = 'seed';
      sb.type = 'button';
      sb.dataset.tool = id;
      sb.dataset.previewKind = 'tool';
      sb.dataset.previewKey = id;
      sb.innerHTML = `${dockIconHtml('tool', id)}<span class="name">${label}</span><span class="cost">${costStr}</span>`;
      sb.addEventListener('click', () => {
        audio.tick();
        state.tool = id;
        refreshUi(true);
        setHint(hint);
      });
      el.seedbar.appendChild(sb);
    }

    const extCost = nextExtendCost(state);
    const extBtn = document.createElement('button');
    extBtn.className = 'seed';
    extBtn.type = 'button';
    extBtn.dataset.tool = 'extend';
    extBtn.dataset.previewKind = 'tool';
    extBtn.dataset.previewKey = 'extend';
    extBtn.innerHTML = `${dockIconHtml('tool', 'extend')}<span class="name">Extend</span><span class="cost">${extCost === null ? `Max ${MAX_ISLAND_CELLS}` : costLabel(extCost)}</span>`;
    extBtn.addEventListener('click', () => {
      audio.tick();
      state.tool = 'extend';
      refreshUi(true);
      setHint(`Extend Land selected (${landCellCount(state)}/${MAX_ISLAND_CELLS} cells). Click or drag sea frontier cells.`);
    });
    el.seedbar.appendChild(extBtn);

    const carveBtn = document.createElement('button');
    carveBtn.className = 'seed';
    carveBtn.type = 'button';
    carveBtn.dataset.tool = 'carve';
    carveBtn.dataset.previewKind = 'tool';
    carveBtn.dataset.previewKey = 'carve';
    carveBtn.innerHTML = `${dockIconHtml('tool', 'carve')}<span class="name">Carve</span><span class="cost">${costLabel(CARVE_COST)}</span>`;
    carveBtn.addEventListener('click', () => {
      audio.tick();
      state.tool = 'carve';
      refreshUi(true);
      setHint('Carve Sea selected. Click or drag empty coastal land cells to carve back to sea.');
    });
    el.seedbar.appendChild(carveBtn);
  }
}

function formatDurationShort(ms) {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

function dockPreviewMeta(kind, key) {
  const fmtCost = (c) => (state.sandbox || c === 0 ? 'Free' : `${c}◎`);

  if (kind === 'seed') {
    const def = CROPS[key];
    if (!def) return null;
    return {
      title: def.name,
      cost: fmtCost(def.cost),
      tags: [`Yield +${def.value}◎`, formatDurationShort(def.growMs)],
      desc: 'Plant on any plot, then water to help it grow.',
    };
  }

  if (kind === 'decor') {
    const def = DECORS[key];
    if (!def) return null;
    const tags = [];
    if (ROAD_ORDER.includes(key) || key === 'hedge' || key === 'fence_wood' || key === 'brook') {
      tags.push('Auto-links');
    }
    if (key === 'lantern' || key === 'campfire') tags.push('Night glow');
    if (key === 'well_decor' || key === 'brook') tags.push('Keeps damp');
    if (key === 'flowerbed') tags.push('+8% crop');
    if (key === 'gazebo') tags.push('+6% crop');
    return {
      title: def.name,
      cost: fmtCost(def.cost),
      tags,
      desc: def.desc,
    };
  }

  if (kind === 'town') {
    const def = TOWN_BUILDINGS[key];
    if (!def) return null;
    const tags = [`+${def.income}◎/morning`];
    if (def.stackable) tags.push(`Stacks ${def.maxFloors || MAX_FLOORS}F`);
    if (def.coinBonus) tags.push(`+${Math.round(def.coinBonus * 100)}% harvest`);
    if (def.growthBonus) tags.push(`+${Math.round(def.growthBonus * 100)}% growth`);
    return {
      title: def.name,
      cost: fmtCost(def.cost),
      tags,
      desc: def.desc,
    };
  }

  if (kind === 'tool') {
    const toolMeta = {
      compost: {
        title: 'Compost',
        cost: fmtCost(COMPOST_COST),
        tags: ['+Soil richness'],
        desc: 'Enriches bare soil so crops yield extra harvest coins.',
      },
      feed: {
        title: 'Animal Feed',
        cost: fmtCost(FEED_COST),
        tags: ['Happy livestock'],
        desc: 'Toss golden grain to feed farm animals and boost morning gifts.',
      },
      raise: {
        title: 'Raise Terrace',
        cost: fmtCost(SCULPT_COST),
        tags: ['Height +1', `Max ${MAX_HEIGHT}`],
        desc: 'Lift land plots into hillsides and high overlooks.',
      },
      lower: {
        title: 'Lower Terrace',
        cost: fmtCost(SCULPT_COST),
        tags: ['Height −1', 'Min 0'],
        desc: 'Step plots down toward damp lowland meadows.',
      },
      level: {
        title: 'Level Terrace',
        cost: fmtCost(SCULPT_COST),
        tags: ['Height 1'],
        desc: 'Flatten any raised or sunken plot back to terrace height 1.',
      },
      grass: {
        title: 'Meadow Grass',
        cost: 'Free',
        tags: ['Restore turf'],
        desc: 'Turn bare tilled earth back into soft meadow grass.',
      },
      clear: {
        title: 'Clear Plot',
        cost: 'Free',
        tags: ['Remove item'],
        desc: 'Remove a crop, road, decoration, or building from a tile.',
      },
      extend: (() => {
        const ext = nextExtendCost(state);
        return {
          title: 'Extend Island',
          cost: ext === null ? `Max ${MAX_ISLAND_CELLS}` : fmtCost(ext),
          tags: [`${landCellCount(state)}/${MAX_ISLAND_CELLS} cells`],
          desc: 'Claim adjacent sea frontier tiles to grow your island.',
        };
      })(),
      carve: {
        title: 'Carve Sea',
        cost: fmtCost(CARVE_COST),
        tags: ['Coastline'],
        desc: 'Carve empty coastal land cells back into ocean water.',
      },
    };
    return toolMeta[key] || null;
  }

  return null;
}

function showPreviewForButton(btn) {
  if (!btn || photoMode || anySheetOpen()) return;
  const kind = btn.dataset.previewKind;
  const key = btn.dataset.previewKey;
  if (!kind || !key) return;
  const meta = dockPreviewMeta(kind, key);
  if (!meta) return;
  itemPreview.show(btn, { kind, key }, meta, seasonOf(state));
}

el.seedbar.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const btn = e.target.closest('.seed');
  if (!btn || !el.seedbar.contains(btn)) return;
  showPreviewForButton(btn);
});
el.seedbar.addEventListener('pointerleave', () => itemPreview.hide());
el.seedbar.addEventListener('scroll', () => itemPreview.hide(), { passive: true });
el.seedbar.addEventListener('focusin', (e) => {
  const btn = e.target.closest('.seed');
  if (!btn || !btn.matches(':focus-visible')) return;
  showPreviewForButton(btn);
});
el.seedbar.addEventListener('focusout', (e) => {
  if (!e.relatedTarget || !el.seedbar.contains(e.relatedTarget)) {
    itemPreview.hide();
  }
});

el.docktabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  selectDockTab(btn.dataset.tab);
});

function defaultToolForTab(tab) {
  if (tab === 'roads') return `decor:${ROAD_ORDER[0]}`;
  if (tab === 'decor') return `decor:${DECOR_ORDER[0]}`;
  if (tab === 'town') return `town:${TOWN_BUILDING_ORDER[0]}`;
  if (tab === 'terrain') return 'raise';
  return 'seed';
}

function toggleInteractMode(forceOn) {
  const next = typeof forceOn === 'boolean' ? forceOn : state.tool !== 'interact';
  audio.tick();
  if (next) {
    state.brush = false;
    state.tool = 'interact';
    setHint('Interact mode: click buildings to edit, click people/animals to greet, or drag & drop them.');
  } else {
    state.tool = defaultToolForTab(state.tab);
    setHint(`Returned to ${state.tab} tools.`);
  }
  refreshUi(true);
}

function selectDockTab(tab) {
  if (tab === state.tab && state.tool !== 'interact') return;
  audio.tick();
  itemPreview.hide();
  state.tab = tab;
  if (tab === 'farm' && !['seed', 'compost', 'feed'].includes(state.tool)) state.tool = 'seed';
  if (tab === 'roads' && (!String(state.tool).startsWith('decor:') || !ROAD_ORDER.includes(String(state.tool).slice(6))) && state.tool !== 'clear') {
    state.tool = `decor:${ROAD_ORDER[0]}`;
  }
  if (tab === 'decor' && (!String(state.tool).startsWith('decor:') || !DECOR_ORDER.includes(String(state.tool).slice(6))) && state.tool !== 'clear') {
    state.tool = `decor:${DECOR_ORDER[0]}`;
  }
  if (tab === 'town' && !String(state.tool).startsWith('town:') && state.tool !== 'clear') state.tool = `town:${TOWN_BUILDING_ORDER[0]}`;
  if (tab === 'terrain' && !['raise', 'lower', 'level', 'grass', 'clear', 'extend', 'carve'].includes(state.tool)) state.tool = 'raise';
  buildDock();
  refreshUi(true);
}

el.interactbtn.addEventListener('click', () => toggleInteractMode());

el.brushbtn.addEventListener('click', () => {
  audio.tick();
  if (state.tool === 'interact') state.tool = defaultToolForTab(state.tab);
  state.brush = !state.brush;
  refreshUi(true);
  setHint(state.brush ? 'Brush mode ON: drag across plots to paint/tend.' : 'Brush mode OFF.');
});

el.undobtn.addEventListener('click', doUndo);

/* -------------------------------------------------------------------- UI */

function clockWord(t) {
  if (t < 0.12 || t > 0.93) return 'night';
  if (t < 0.32) return 'morning';
  if (t < 0.62) return 'afternoon';
  return 'evening';
}

function refreshUi(force) {
  const evInfo = dynamicEventInfo(state);
  const ev = evInfo?.type || eventOf(state);
  const bt = buildType();
  const mf = moveFromSlot();
  const fed = isAnimalsFed(state);
  const N = gridOf(state);
  const tier = settlementTier(state);
  const discCount = Object.keys(state.discoveries || {}).filter((k) => state.discoveries[k]).length;
  const letterCount = Object.keys(state.claimedLetters || {}).filter((k) => state.claimedLetters[k]).length;

  const cellCount = landCellCount(state);
  const key = [
    state.coins, state.day, seasonOf(state), weatherOf(state), state.seed, state.tool,
    state.tab, state.sandbox ? 1 : 0, state.brush ? 1 : 0, state.speed, fed ? 1 : 0,
    N, cellCount, state.islandRev || 1, tier.name, tier.count, discCount, letterCount, unreadAlmanac ? 1 : 0,
    undoStack.length, clockWord(timeOfDay(state)), Object.keys(state.upgrades).join(','),
    Object.values(state.buildings).map((b) => `${b.type}${b.level || 1}${b.rotation || 0}${b.damaged ? '!' : ''}`).join(','),
    ev || '', state.timeMode, state.weatherOverride, state.hazardsEnabled ? 1 : 0,
    evInfo ? `${evInfo.type}:${evInfo.progress}:${evInfo.crop || ''}:${Math.ceil(evInfo.remainingMs / 1000)}` : '',
    totalStoredSeeds(state), state.feedStorage?.stock || 0, placementRotation,
  ].join('|');
  if (!force && key === lastUiKey) return;
  lastUiKey = key;

  el.coins.textContent = state.sandbox ? '∞' : state.coins;
  el.day.textContent = state.day;
  el.season.textContent = SEASONS[seasonOf(state)].name;
  el.clock.textContent = clockWord(timeOfDay(state));
  el.weather.textContent = WEATHER[weatherOf(state)].name;
  el.tierbadge.textContent = `${tier.name} · ${cellCount} cells`;
  el.almanacdot.hidden = !unreadAlmanac;
  el.undobtn.disabled = undoStack.length === 0;

  const scriptBadge = buildScriptInfo(state);
  if (scriptBadge && !scriptBadge.done) {
    el.statusbadge.textContent = `${scriptBadge.phase} ${scriptBadge.index}/${scriptBadge.total}${scriptBadge.paused ? ' · paused' : ''}`;
    el.statusbadge.hidden = false;
  } else if (state.sandbox) {
    el.statusbadge.textContent = 'Sandbox';
    el.statusbadge.hidden = false;
  } else if (state.speed === 0) {
    el.statusbadge.textContent = 'Paused';
    el.statusbadge.hidden = false;
  } else if (fed) {
    el.statusbadge.textContent = 'Animals Fed ♥';
    el.statusbadge.hidden = false;
  } else {
    el.statusbadge.hidden = true;
  }

  if (ev && EVENTS[ev]) {
    const kind = EVENTS[ev].kind;
    el.eventtag.classList.toggle('hazard', kind === 'hazard');
    el.eventtag.classList.toggle('celebration', kind === 'celebration');
    el.eventtag.classList.toggle('challenge', kind === 'challenge');
    el.eventtag.classList.toggle('urgent', Boolean(evInfo?.urgent));
    const desc = evInfo?.kind === 'challenge'
      ? `${evInfo.cropName ? `${evInfo.cropName} ` : ''}${evInfo.progress}/${evInfo.goal} · ${Math.ceil(evInfo.remainingMs / 1000)}s · +${evInfo.reward}◎ / miss −${evInfo.penalty}◎`
      : EVENTS[ev].desc;
    el.eventtag.innerHTML = `<strong>${EVENTS[ev].name}</strong><span>${desc}</span>`;
    el.eventtag.hidden = false;
  } else {
    el.eventtag.classList.remove('hazard', 'celebration', 'challenge', 'urgent');
    el.eventtag.hidden = true;
  }

  const townKey = String(state.tool).startsWith('town:') ? state.tool.slice(5) : null;
  const mvTile = moveFromTile();
  const mvSlot = moveFromLegacySlot();
  const canRotatePlacement = Boolean(bt || mvTile || mvSlot >= 0 || townKey);
  el.rotatebuild.hidden = !canRotatePlacement;
  el.rotatebuild.textContent = `↻ ${placementRotation}°`;

  if (bt && BUILDINGS[bt]) {
    const costStr = state.sandbox ? 'Free' : `${BUILDINGS[bt].cost}◎`;
    el.modetagtext.textContent = `Place ${BUILDINGS[bt].name} (${costStr}) on any land plot · ${placementRotation}°`;
    el.modetag.hidden = false;
  } else if (mvTile || mvSlot >= 0) {
    const mb = mvTile ? tileAt(state, mvTile.x, mvTile.y)?.building : state.buildings[mvSlot];
    const mName = BUILDINGS[mb?.type]?.name || TOWN_BUILDINGS[mb?.type]?.name || 'building';
    el.modetagtext.textContent = `Move ${mName} to an empty land plot · ${placementRotation}°`;
    el.modetag.hidden = false;
  } else if (townKey && TOWN_BUILDINGS[townKey]) {
    const costStr = state.sandbox ? 'Free' : `${TOWN_BUILDINGS[townKey].cost}◎`;
    el.modetagtext.textContent = `Place ${TOWN_BUILDINGS[townKey].name} (${costStr}) · ${placementRotation}°`;
    el.modetag.hidden = false;
  } else if (mf >= 0 && state.buildings[mf]) {
    el.modetagtext.textContent = `Move ${BUILDINGS[mf].name} to another ring spot`;
    el.modetag.hidden = false;
  } else {
    el.modetag.hidden = true;
  }

  for (const tb of el.docktabs.querySelectorAll('button[data-tab]')) {
    const on = tb.dataset.tab === state.tab;
    tb.classList.toggle('on', on);
    tb.setAttribute('aria-selected', on ? 'true' : 'false');
  }
  el.interactbtn.classList.toggle('on', state.tool === 'interact');
  el.interactbtn.setAttribute('aria-pressed', state.tool === 'interact' ? 'true' : 'false');
  el.brushbtn.classList.toggle('on', state.brush);
  el.brushbtn.setAttribute('aria-pressed', state.brush ? 'true' : 'false');

  for (const b of el.seedbar.children) {
    const dt = b.dataset.tool;
    if (dt === 'compost') {
      b.classList.toggle('on', state.tool === 'compost');
      b.classList.toggle('poor', !state.sandbox && state.coins < COMPOST_COST);
    } else if (dt === 'feed') {
      b.classList.toggle('on', state.tool === 'feed');
      b.classList.toggle('poor', !state.sandbox && state.coins < FEED_COST);
    } else if (dt === 'raise' || dt === 'lower' || dt === 'level') {
      b.classList.toggle('on', state.tool === dt);
      b.classList.toggle('poor', !state.sandbox && state.coins < SCULPT_COST);
    } else if (dt === 'grass') {
      b.classList.toggle('on', state.tool === 'grass');
      b.classList.remove('poor');
    } else if (dt === 'extend') {
      const extCost = nextExtendCost(state);
      b.classList.toggle('on', state.tool === 'extend');
      b.classList.toggle('poor', extCost === null || (!state.sandbox && state.coins < extCost));
      const costEl = b.querySelector('.cost');
      if (costEl) costEl.textContent = extCost === null ? `Max ${MAX_ISLAND_CELLS}` : (state.sandbox ? 'Free' : `${extCost}◎`);
    } else if (dt === 'carve') {
      b.classList.toggle('on', state.tool === 'carve');
      b.classList.toggle('poor', !state.sandbox && state.coins < CARVE_COST);
    } else if (dt === 'clear') {
      b.classList.toggle('on', state.tool === 'clear');
      b.classList.remove('poor');
    } else if (dt && dt.startsWith('decor:')) {
      const dk = dt.slice(6);
      b.classList.toggle('on', state.tool === dt);
      b.classList.toggle('poor', !state.sandbox && state.coins < DECORS[dk].cost);
    } else if (dt && dt.startsWith('town:')) {
      const tk = dt.slice(5);
      b.classList.toggle('on', state.tool === dt);
      b.classList.toggle('poor', !state.sandbox && state.coins < TOWN_BUILDINGS[tk].cost);
    } else if (b.dataset.key) {
      b.classList.toggle('on', state.tool === 'seed' && b.dataset.key === state.seed);
      b.classList.toggle('poor', !state.sandbox && state.coins < CROPS[b.dataset.key].cost);
    }
  }
  if (!el.sheet.hidden) refreshShop();
  if (!el.studiosheet.hidden) refreshStudio();
  if (!el.almanacsheet.hidden) refreshAlmanac();
  if (photoMode) refreshPhotoBar();
}

/* ------------------------------------------------------------------- shop */

function refreshShop() {
  const counts = {};
  for (const b of Object.values(state.buildings)) {
    if (b && b.type) counts[b.type] = (counts[b.type] || 0) + 1;
  }
  for (const t of state.tiles || []) {
    if (t?.building && BUILDINGS[t.building.type]) {
      counts[t.building.type] = (counts[t.building.type] || 0) + 1;
    }
  }

  for (const li of el.buildlist.children) {
    const id = li.dataset.id;
    const def = BUILDINGS[id];
    const countEl = li.querySelector('.up-count');
    if (countEl) countEl.textContent = counts[id] ? ` ×${counts[id]}` : '';
    const btn = li.querySelector('button');
    const cost = state.sandbox ? 0 : def.cost;
    btn.textContent = cost === 0 ? 'Free' : `${cost} ◎`;
    btn.disabled = state.coins < cost;
  }

  for (const li of el.shoplist.children) {
    const id = li.dataset.id;
    const up = UPGRADES[id];
    const btn = li.querySelector('button');
    if (state.upgrades[id]) {
      btn.textContent = 'Owned';
      btn.disabled = true;
    } else {
      const cost = state.sandbox ? 0 : up.cost;
      btn.textContent = cost === 0 ? 'Free' : `${cost} ◎`;
      btn.disabled = state.coins < cost;
    }
  }

  const activeMerges = new Set(mergedPairs(state).map((m) => m.type));
  for (const li of el.mergelist.children) {
    li.classList.toggle('got', activeMerges.has(li.dataset.id));
  }

  const active = new Set(builtCombos(state));
  for (const li of el.combolist.children) {
    li.classList.toggle('got', active.has(li.dataset.id));
  }
}

function buildShop() {
  for (const id of BUILDING_ORDER) {
    const def = BUILDINGS[id];
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML = `<div><div class="up-name"><span class="swatch shop-icon" style="--tile-bg:${itemIconBg('farm', id)}">${itemIcon('farm', id)}</span>${def.name}<span class="up-count"></span></div><div class="up-desc">${def.desc}</div></div><button type="button"></button>`;
    li.querySelector('button').addEventListener('click', () => {
      const cost = state.sandbox ? 0 : def.cost;
      if (state.coins < cost) return;
      audio.tick();
      state.tool = `build:${id}`;
      el.sheet.hidden = true;
      closeInspector();
      refreshUi(true);
      setHint(`Click any empty land plot to place the ${def.name}.`);
    });
    el.buildlist.appendChild(li);
  }

  for (const [id, up] of Object.entries(UPGRADES)) {
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML = `<div><div class="up-name">${up.name}</div><div class="up-desc">${up.desc}</div></div><button type="button"></button>`;
    li.querySelector('button').addEventListener('click', () => {
      const preSnap = snapshotState(state);
      if (buyUpgrade(state, id)) {
        pushUndo(preSnap);
        audio.build();
        setHint(`${up.name} added to the farm.`);
        refreshUi(true);
        saveTimer = 4;
      }
    });
    el.shoplist.appendChild(li);
  }

  const pluralName = (n) => (n.endsWith('y') ? `${n.slice(0, -1)}ies` : n.endsWith('s') ? `${n}es` : `${n}s`);
  for (const id of BUILDING_ORDER) {
    const m = MERGES[id];
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML = `<div><div class="up-name">${m.name}</div><div class="up-desc">Twin ${pluralName(BUILDINGS[id].name)} · ${m.desc}</div></div>`;
    el.mergelist.appendChild(li);
  }

  for (const [id, combo] of Object.entries(COMBOS)) {
    const needs = combo.needs.map((k) => BUILDINGS[k].name).join(' + ');
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML = `<div><div class="up-name">${combo.name}</div><div class="up-desc">${needs} · ${combo.desc}</div></div>`;
    el.combolist.appendChild(li);
  }
}

/* ---------------------------------------------------------------- almanac */

function refreshAlmanac() {
  for (const b of el.almanactabs.querySelectorAll('button[data-atab]')) {
    b.classList.toggle('on', b.dataset.atab === almanacTab);
  }
  const discCount = WONDER_ORDER.filter((id) => state.discoveries?.[id]).length;
  const letterCount = LETTER_ORDER.filter((id) => state.claimedLetters?.[id]).length;
  el.almanacsummary.textContent = `${discCount}/${WONDER_ORDER.length} wonders · ${letterCount}/${LETTER_ORDER.length} letters complete`;
  el.almanaclist.innerHTML = '';

  if (almanacTab === 'wonders') {
    for (const id of WONDER_ORDER) {
      const w = WONDERS[id];
      const got = Boolean(state.discoveries?.[id]);
      const li = document.createElement('li');
      li.className = got ? 'got' : 'locked';
      li.innerHTML = `<div><div class="up-name">${got ? w.name : '???'}</div><div class="up-desc">${got ? w.desc : w.hint}</div></div><span class="almanac-pill">${got ? 'Discovered' : 'Hint'}</span>`;
      el.almanaclist.appendChild(li);
    }
  } else if (almanacTab === 'critters') {
    for (const [sp, meta] of Object.entries(ANIMALS)) {
      const fedN = state.fedAnimals?.[sp] || 0;
      const greetedN = state.greetedAnimals?.[sp] || 0;
      const met = fedN > 0 || greetedN > 0;
      const li = document.createElement('li');
      li.className = met ? 'got' : 'locked';
      const badge = fedN > 0 ? `Fed ×${fedN}` : greetedN > 0 ? `Greeted ×${greetedN}` : meta.kind;
      li.innerHTML = `<div><div class="up-name">${meta.name}</div><div class="up-desc">${meta.desc}</div></div><span class="almanac-pill">${badge}</span>`;
      el.almanaclist.appendChild(li);
    }
  } else if (almanacTab === 'recipes') {
    const activeCombos = new Set(builtCombos(state));
    const activeMerges = new Set(mergedPairs(state).map((m) => m.type));
    for (const [id, c] of Object.entries(COMBOS)) {
      const got = activeCombos.has(id);
      const needs = c.needs.map((k) => BUILDINGS[k].name).join(' + ');
      const li = document.createElement('li');
      li.className = got ? 'got' : 'locked';
      li.innerHTML = `<div><div class="up-name">${c.name}</div><div class="up-desc">${needs} · ${c.desc}</div></div><span class="almanac-pill">${got ? 'Active' : 'Combo'}</span>`;
      el.almanaclist.appendChild(li);
    }
    for (const id of BUILDING_ORDER) {
      const m = MERGES[id];
      const got = activeMerges.has(id);
      const li = document.createElement('li');
      li.className = got ? 'got' : 'locked';
      li.innerHTML = `<div><div class="up-name">${m.name}</div><div class="up-desc">Twin ${BUILDINGS[id].name}s · ${m.desc}</div></div><span class="almanac-pill">${got ? 'Active' : 'Merge'}</span>`;
      el.almanaclist.appendChild(li);
    }
  } else {
    for (const id of LETTER_ORDER) {
      const l = LETTERS[id];
      const got = Boolean(state.claimedLetters?.[id]);
      const li = document.createElement('li');
      li.className = got ? 'got' : 'locked';
      const rewardTxt = state.sandbox ? 'Done' : `+${l.reward}◎`;
      li.innerHTML = `<div><div class="up-name">${l.name} · <small>${l.from}</small></div><div class="up-desc">${l.desc}</div></div><span class="almanac-pill">${got ? '✦ Sealed' : rewardTxt}</span>`;
      el.almanaclist.appendChild(li);
    }
  }
}

function openAlmanac() {
  audio.tick();
  closeInspector();
  closeAllSheets();
  unreadAlmanac = false;
  el.almanacsheet.hidden = false;
  refreshAlmanac();
  refreshUi(true);
}

el.almanactabs.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-atab]');
  if (!b) return;
  audio.tick();
  almanacTab = b.dataset.atab;
  refreshAlmanac();
});
el.almanacbtn.addEventListener('click', openAlmanac);
el.closealmanac.addEventListener('click', () => { audio.tick(); el.almanacsheet.hidden = true; });

/* ----------------------------------------------------------------- studio */

function buildStudio() {
  for (const id of PRESET_ORDER) {
    const p = PRESETS[id];
    const li = document.createElement('li');
    const tagHtml = p.tag ? `<span class="preset-tag">${p.tag}</span>` : '';
    li.innerHTML = `<div><div class="up-name">${p.name}${tagHtml}</div><div class="up-desc">${p.desc}</div></div><button type="button">Grow</button>`;
    li.querySelector('button').addEventListener('click', () => {
      const preSnap = snapshotState(state);
      if (applyPreset(state, id)) {
        pushUndo(preSnap);
        framePreset(id);
        audio.merge();
        el.studiosheet.hidden = true;
        closeInspector();
        buildDock();
        refreshUi(true);
        saveState(state);
        setHint(`Grew "${p.name}"! Explore, harvest, or customize freely.`);
      }
    });
    el.presetlist.appendChild(li);
  }

  for (const id of BLUEPRINT_ORDER) {
    const plan = BLUEPRINTS[id];
    const li = document.createElement('li');
    li.innerHTML = `<div><div class="up-name">${plan.name}</div><div class="up-desc">${plan.desc}</div></div><div class="bp-actions"><button type="button" data-preview>Preview</button><button type="button">Queue</button></div>`;
    li.querySelector('[data-preview]').addEventListener('click', () => {
      audio.tick();
      showBlueprintPreview(id);
    });
    li.querySelector('button:not([data-preview])').addEventListener('click', () => {
      if (state.buildScript && !state.buildScript.done && !confirm('Replace the running script with this blueprint?')) return;
      audio.tick();
      const preSnap = snapshotState(state);
      const running = startBuildScript(state, id);
      if (!running) return;
      pushUndo(preSnap);
      el.studiosheet.hidden = true;
      setHint(`Queued ${plan.name}. Undo restores the farm before the script.`);
      refreshUi(true);
      saveState(state);
    });
    el.blueprintlist.appendChild(li);
  }
}

function showBlueprintPreview(id) {
  const p = blueprintPreview(state, id);
  if (!p) return;
  const labels = {
    decor: 'decor', town: 'town buildings', slot: 'ring buildings', crop: 'crops',
    height: 'terraces', upgrade: 'upgrades', stack: 'floors',
  };
  const counts = Object.entries(p.counts)
    .map(([kind, n]) => `${n} ${labels[kind] || kind}`)
    .join(' · ');
  const phases = p.phases.map((phase) => `<li>${phase}</li>`).join('');
  const cost = state.sandbox ? `free in sandbox (${p.cost}◎ normally)` : `about ${p.cost}◎`;
  el.blueprintpreview.innerHTML = `
    <strong>${p.name}</strong> · ${p.total} steps · ${cost}<br>
    ${counts}
    <ul class="bp-phase-list">${phases}</ul>
    <button type="button" class="bp-preview-close">Hide preview</button>
  `;
  el.blueprintpreview.querySelector('.bp-preview-close').addEventListener('click', () => {
    audio.tick();
    el.blueprintpreview.hidden = true;
  });
  el.blueprintpreview.hidden = false;
}

function refreshStudio() {
  el.sandboxbtn.textContent = state.sandbox ? 'On' : 'Off';
  el.sandboxbtn.classList.toggle('on', state.sandbox);
  el.sandboxbtn.setAttribute('aria-pressed', state.sandbox ? 'true' : 'false');

  el.hazardsbtn.textContent = state.hazardsEnabled ? 'On' : 'Off';
  el.hazardsbtn.classList.toggle('on', state.hazardsEnabled);
  el.hazardsbtn.setAttribute('aria-pressed', state.hazardsEnabled ? 'true' : 'false');

  const activeDyn = state.dynamicEvent?.type || '';
  for (const b of el.eventgroup.querySelectorAll('button[data-event]')) {
    b.classList.toggle('on', b.dataset.event === activeDyn);
  }

  const count = landCellCount(state);
  const extCost = nextExtendCost(state);
  el.landsize.textContent = `${count} / ${MAX_ISLAND_CELLS} cells`;
  if (extCost === null) {
    el.landdesc.textContent = 'Maximum 500 island cells reached. Use Carve in Terrain to reshape.';
    el.expandlandbtn.textContent = 'Carve tool';
    el.expandlandbtn.disabled = false;
  } else {
    el.landdesc.textContent = `Next cell: ${extCost === 0 ? 'Free' : `${extCost}◎`}. Extend or carve cell-by-cell in Terrain.`;
    el.expandlandbtn.textContent = 'Extend tool';
    el.expandlandbtn.disabled = false;
  }

  for (const b of el.timegroup.querySelectorAll('button[data-time]')) {
    b.classList.toggle('on', b.dataset.time === state.timeMode);
  }
  const wVal = state.weatherOverride === null ? 'auto' : String(state.weatherOverride);
  for (const b of el.weathergroup.querySelectorAll('button[data-weather]')) {
    b.classList.toggle('on', b.dataset.weather === wVal);
  }
  for (const b of el.speedgroup.querySelectorAll('button[data-speed]')) {
    b.classList.toggle('on', Number(b.dataset.speed) === state.speed);
  }

  const script = buildScriptInfo(state);
  if (!script) {
    el.buildplanstatus.textContent = 'No script running';
    el.buildplanpause.disabled = true;
    el.buildplancancel.disabled = true;
  } else {
    const phase = script.done ? 'done' : script.paused ? 'paused' : script.waiting ? 'waiting for coins' : 'building';
    el.buildplanstatus.textContent = `${script.name} · ${script.phase} · ${script.index}/${script.total} · ${phase}`;
    el.buildplanpause.disabled = script.done;
    el.buildplanpause.textContent = script.paused ? 'Resume' : 'Pause';
    el.buildplancancel.disabled = false;
  }
}

function announceDynamicEvent(evType) {
  if (evType === 'wedding') {
    audio.wedding();
    setHint('A village wedding has begun! Villagers are gathering in celebration.');
  } else if (evType === 'party') {
    audio.party();
    setHint('Island party! Villagers are dancing and cheering together.');
  } else if (evType === 'storm') {
    audio.thunder();
    setHint('Island storm! Thunder booms overhead — watch your rooftops!');
  } else if (evType === 'fire') {
    audio.chime();
    setHint('Fire outbreak! Click the flames directly to douse them for +15◎!');
  } else if (evType === 'harvest_rush' || evType === 'market_order') {
    const info = dynamicEventInfo(state);
    audio.chime();
    setHint(info?.cropName
      ? `${info.name}: harvest ${info.goal} ${info.cropName} before the bell for +${info.reward}◎!`
      : `${info.name}: harvest ${info.goal} crops before the bell for +${info.reward}◎!`);
  }
}

el.sandboxbtn.addEventListener('click', () => {
  audio.tick();
  state.sandbox = !state.sandbox;
  buildDock();
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.hazardsbtn.addEventListener('click', () => {
  audio.tick();
  state.hazardsEnabled = !state.hazardsEnabled;
  refreshStudio();
  refreshUi(true);
  saveState(state);
  setHint(state.hazardsEnabled ? 'Storm & fire hazards enabled.' : 'Storm & fire hazards turned off.');
});

el.eventgroup.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-event]');
  if (!b) return;
  const evType = b.dataset.event;
  const ev = triggerDynamicEvent(state, evType);
  if (!ev) {
    audio.tick();
    setHint(evType === 'fire' ? 'Build a house or ring structure first for a fire drill.' : 'Could not trigger that event right now.');
    return;
  }
  el.studiosheet.hidden = true;
  announceDynamicEvent(ev.type);
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.expandlandbtn.addEventListener('click', tryExpandLand);

el.buildplanpause.addEventListener('click', () => {
  audio.tick();
  toggleBuildScript(state);
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.buildplancancel.addEventListener('click', () => {
  audio.tick();
  stopBuildScript(state);
  setHint('Blueprint script cancelled.');
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.timegroup.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-time]');
  if (!b) return;
  audio.tick();
  state.timeMode = b.dataset.time;
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.weathergroup.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-weather]');
  if (!b) return;
  audio.tick();
  state.weatherOverride = b.dataset.weather === 'auto' ? null : Number(b.dataset.weather);
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.speedgroup.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-speed]');
  if (!b) return;
  audio.tick();
  const sp = Number(b.dataset.speed);
  state.speed = sp === 0 || sp === 2 ? sp : 1;
  refreshStudio();
  refreshUi(true);
  saveState(state);
});

el.copylink.addEventListener('click', async () => {
  audio.tick();
  const code = encodeShareState(state);
  const url = `${window.location.origin}${window.location.pathname}#farm=${code}`;
  el.shareinput.value = url;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
    setHint('Shareable farm link copied!');
  } catch {
    el.shareinput.select();
    setHint('Share link generated in the box below.');
  }
});

el.copyshare.addEventListener('click', async () => {
  audio.tick();
  const code = encodeShareState(state);
  el.shareinput.value = code;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code);
    setHint('Share code copied!');
  } catch {
    el.shareinput.select();
    setHint('Share code generated in the box below.');
  }
});

el.loadshare.addEventListener('click', () => {
  const preSnap = snapshotState(state);
  try {
    if (decodeShareState(state, el.shareinput.value)) {
      pushUndo(preSnap);
      audio.merge();
      el.studiosheet.hidden = true;
      closeInspector();
      buildDock();
      refreshUi(true);
      saveState(state);
      setHint('Farm layout loaded!');
    } else {
      setHint('Could not read that share code.');
    }
  } catch {
    setHint('Invalid share code.');
  }
});

function disarmReset() {
  if (resetConfirmTimer) clearTimeout(resetConfirmTimer);
  resetConfirmTimer = 0;
  el.resetfarm.classList.remove('armed');
  el.resetfarm.textContent = 'New farm';
}

el.resetfarm.addEventListener('click', () => {
  if (!el.resetfarm.classList.contains('armed')) {
    audio.tick();
    el.resetfarm.classList.add('armed');
    el.resetfarm.textContent = 'Click to confirm';
    resetConfirmTimer = setTimeout(disarmReset, 4000);
    return;
  }
  disarmReset();
  pushUndo(snapshotState(state));
  audio.demolish();
  resetFarm(state);
  el.studiosheet.hidden = true;
  closeInspector();
  buildDock();
  refreshUi(true);
  saveState(state);
  setHint('Fresh terraced island ready.');
});

/* --------------------------------------------------------------- photo mode & postcard */

let lastPostcardUrl = '';
function refreshPostcard() {
  lastPostcardUrl = world.capturePostcard(state, cam, performance.now(), {
    caption: el.postcardcaption.value,
    framed: el.postcardframe.checked,
  });
  el.postcardimg.src = lastPostcardUrl;
}

function refreshPhotoBar() {
  for (const b of el.phototime.querySelectorAll('button[data-time]')) {
    b.classList.toggle('on', b.dataset.time === state.timeMode);
  }
  const wVal = state.weatherOverride === null ? '0' : String(state.weatherOverride);
  for (const b of el.photoweather.querySelectorAll('button[data-weather]')) {
    b.classList.toggle('on', b.dataset.weather === wVal);
  }
  el.photopause.classList.toggle('on', state.speed === 0);
  el.photopause.textContent = state.speed === 0 ? 'Resume' : 'Pause';
}

function enterPhotoMode() {
  audio.tick();
  itemPreview.hide();
  closeInspector();
  closeAllSheets();
  el.tileinfo.hidden = true;
  prePhotoSpeed = state.speed || 1;
  photoMode = true;
  document.body.classList.add('photo-mode');
  el.photobar.hidden = false;
  refreshPhotoBar();
}

function exitPhotoMode() {
  if (!photoMode) return;
  photoMode = false;
  document.body.classList.remove('photo-mode');
  el.photobar.hidden = true;
  if (state.speed === 0 && prePhotoSpeed > 0) {
    state.speed = prePhotoSpeed;
  }
  refreshUi(true);
}

function openPostcard() {
  audio.shutter();
  closeInspector();
  closeAllSheets();
  state.postcardsTaken = (state.postcardsTaken || 0) + 1;
  const tier = settlementTier(state);
  if (!el.postcardcaption.value) {
    el.postcardcaption.placeholder = `${tier.name} · ${SEASONS[seasonOf(state)].name} · Day ${state.day} — Mosslight`;
  }
  el.postcardsheet.hidden = false;
  refreshPostcard();
  checkProgress();
  refreshUi(true);
  saveState(state);
}

el.phototime.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-time]');
  if (!b) return;
  audio.tick();
  state.timeMode = b.dataset.time;
  refreshPhotoBar();
});
el.photoweather.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-weather]');
  if (!b) return;
  audio.tick();
  state.weatherOverride = Number(b.dataset.weather);
  refreshPhotoBar();
});
el.photopause.addEventListener('click', () => {
  audio.tick();
  state.speed = state.speed === 0 ? (prePhotoSpeed || 1) : 0;
  refreshPhotoBar();
  refreshUi(true);
});
el.photosnap.addEventListener('click', openPostcard);
el.photoexit.addEventListener('click', () => { audio.tick(); exitPhotoMode(); });

el.postcardcaption.addEventListener('input', refreshPostcard);
el.postcardframe.addEventListener('change', refreshPostcard);
el.downloadpostcard.addEventListener('click', () => {
  audio.tick();
  refreshPostcard();
  const a = document.createElement('a');
  a.href = lastPostcardUrl;
  a.download = `mosslight-day-${state.day}.png`;
  a.click();
});
el.closepostcard.addEventListener('click', () => {
  audio.tick();
  el.postcardsheet.hidden = true;
});

/* --------------------------------------------------------------- controls */

function cancelSlotMode() {
  if (state.tool === 'interact') {
    toggleInteractMode(false);
    return;
  }
  const isMove = Boolean(moveFromTile() || moveFromLegacySlot() >= 0 || slotToolType());
  if (!isMove && !buildType() && !String(state.tool).startsWith('town:')) return;
  state.tool = isMove ? moveReturnTool : 'seed';
  buildHover = -1;
  el.tileinfo.hidden = true;
  refreshUi(true);
}

el.rotatebuild.addEventListener('click', rotatePlacement);
el.cancelbuild.addEventListener('click', () => { audio.tick(); cancelSlotMode(); });
el.rotleft.addEventListener('click', () => { audio.tick(); cam.targetYaw -= Math.PI / 4; });
el.rotright.addEventListener('click', () => { audio.tick(); cam.targetYaw += Math.PI / 4; });
el.resetcam.addEventListener('click', () => { audio.tick(); resetCamera(); });
el.photobtn.addEventListener('click', () => (photoMode ? exitPhotoMode() : enterPhotoMode()));
el.studiobtn.addEventListener('click', () => {
  audio.tick();
  closeInspector();
  closeAllSheets();
  disarmReset();
  el.studiosheet.hidden = false;
  refreshStudio();
});
el.closestudio.addEventListener('click', () => { audio.tick(); disarmReset(); el.studiosheet.hidden = true; });
el.musicbtn.addEventListener('click', () => {
  audio.toggleMusic();
  audio.tick();
  syncAudioBtns();
});
el.mutebtn.addEventListener('click', () => {
  audio.toggleMute();
  audio.tick();
  syncAudioBtns();
});

el.shopbtn.addEventListener('click', () => {
  audio.tick();
  closeInspector();
  closeAllSheets();
  el.sheet.hidden = false;
  el.tileinfo.hidden = true;
  refreshShop();
});
el.closebtn.addEventListener('click', () => { audio.tick(); el.sheet.hidden = true; });

for (const sheetEl of [el.sheet, el.studiosheet, el.postcardsheet, el.almanacsheet]) {
  sheetEl.addEventListener('click', (e) => {
    if (e.target === sheetEl) {
      disarmReset();
      sheetEl.hidden = true;
    }
  });
}

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') closeAllSheets();
    return;
  }

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    doRedo();
    return;
  }

  if (e.key === 'Escape') {
    if (anySheetOpen()) { disarmReset(); closeAllSheets(); }
    else if (photoMode) exitPhotoMode();
    else if (!el.inspector.hidden) closeInspector();
    else cancelSlotMode();
    return;
  }
  if (anySheetOpen() || e.metaKey || e.ctrlKey || e.altKey) return;

  const k = e.key.toLowerCase();
  if (k === 'q' || e.key === 'ArrowLeft') { audio.tick(); cam.targetYaw -= Math.PI / 4; }
  else if (k === 'e' || e.key === 'ArrowRight') { audio.tick(); cam.targetYaw += Math.PI / 4; }
  else if (k === 'r') { audio.tick(); resetCamera(); }
  else if (k === 'm') { audio.toggleMute(); audio.tick(); syncAudioBtns(); }
  else if (k === 'n') { audio.toggleMusic(); audio.tick(); syncAudioBtns(); }
  else if (k === 'p') {
    if (photoMode) exitPhotoMode();
    else enterPhotoMode();
  }
  if (photoMode) return;

  if (k === 'i') {
    toggleInteractMode();
  } else if (k === 'b') {
    audio.tick();
    if (state.tool === 'interact') state.tool = defaultToolForTab(state.tab);
    state.brush = !state.brush;
    refreshUi(true);
  } else if (k === 't') {
    rotatePlacement();
  } else if (k === 'j') {
    openAlmanac();
  } else if (k === 'g') {
    audio.tick();
    closeInspector();
    disarmReset();
    el.studiosheet.hidden = false;
    refreshStudio();
  } else if (e.key === ' ') {
    e.preventDefault();
    audio.tick();
    state.speed = state.speed === 0 ? 1 : 0;
    refreshUi(true);
    setHint(state.speed === 0 ? 'Simulation paused.' : 'Simulation resumed.');
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const order = ['farm', 'roads', 'decor', 'town', 'terrain'];
    const next = order[(order.indexOf(state.tab) + 1) % order.length];
    selectDockTab(next);
  } else if (/^[1-9]$/.test(e.key)) {
    const idx = Number(e.key) - 1;
    const btn = el.seedbar.children[idx];
    if (btn) btn.click();
  }
});

/* ------------------------------------------------------------------- loop */

function dampCamera(dt) {
  const k = 1 - Math.exp(-dt * 0.014);
  cam.yaw += (cam.targetYaw - cam.yaw) * k;
  cam.pitch += (cam.targetPitch - cam.pitch) * k;
  cam.zoom += (cam.targetZoom - cam.zoom) * k;
  cam.panX += (cam.targetPanX - cam.panX) * k;
  cam.panZ += (cam.targetPanZ - cam.panZ) * k;
}

let lastDynEventKey = state.dynamicEvent ? `${state.dynamicEvent.type}:${Math.round(state.dynamicEvent.startedAt || 0)}` : '';
let lastEventResultAt = state.lastEventResult?.at ?? -1;
let lastChallengeTick = -1;
let lastBuildEventId = state.buildScript?.log?.length ? Math.max(...state.buildScript.log.map((e) => e.id || 0)) : 0;

function frame(now) {
  const dt = Math.min(600, now - (frame.last || now));
  frame.last = now;
  advance(state, dt);
  dampCamera(dt);

  const dynKey = state.dynamicEvent ? `${state.dynamicEvent.type}:${Math.round(state.dynamicEvent.startedAt || 0)}` : '';
  if (dynKey !== lastDynEventKey) {
    lastDynEventKey = dynKey;
    if (state.dynamicEvent?.type) announceDynamicEvent(state.dynamicEvent.type);
  }

  const eventResult = state.lastEventResult;
  if (eventResult && eventResult.at !== lastEventResultAt) {
    lastEventResultAt = eventResult.at;
    const name = EVENTS[eventResult.type]?.name || 'Island event';
    const amount = state.sandbox ? 0 : eventResult.amount;
    if (eventResult.success) {
      audio.chime();
      setHint(`${name} complete!${amount ? ` +${amount}◎ bonus.` : ' Sandbox challenge complete.'}`);
    } else {
      audio.tick();
      setHint(`${name} missed.${amount ? ` −${amount}◎.` : ' Sandbox has no penalty.'}`);
    }
    const p = world.worldPosOfTile(eventResult.x ?? 4, eventResult.y ?? 4);
    world.spawnFx('text', p, { text: eventResult.success ? `★${amount ? ` +${amount}◎` : ''}` : `…${amount ? ` −${amount}◎` : ''}` });
  }

  const challengeInfo = dynamicEventInfo(state);
  const challengeSecond = challengeInfo?.kind === 'challenge' ? Math.ceil(challengeInfo.remainingMs / 1000) : 0;
  if (challengeInfo?.kind === 'challenge' && !state.sandbox && state.speed !== 0 && challengeSecond <= 5 && challengeSecond !== lastChallengeTick) {
    audio.tick();
  }
  lastChallengeTick = challengeSecond;

  const buildLog = state.buildScript?.log || [];
  const lastBuild = buildLog[buildLog.length - 1];
  if (lastBuild && (lastBuild.id || 0) > lastBuildEventId) {
    lastBuildEventId = lastBuild.id || 0;
    setHint(lastBuild.text);
    if (Number.isInteger(lastBuild.x) && Number.isInteger(lastBuild.y)) {
      const p = world.worldPosOfTile(lastBuild.x, lastBuild.y);
      world.pulseTile(lastBuild.x, lastBuild.y, 'plant');
      world.spawnFx('puff', p, { color: '#d8c8a4' });
    } else if (Number.isInteger(lastBuild.slot)) {
      world.spawnFx('ring', world.worldPosOfSlot(lastBuild.slot));
    }
    audio.build();
  }

  if (state.day > lastDay) {
    lastDay = state.day;
    const ev = eventOf(state);
    if (state.lastIncome > 0) {
      audio.morning();
      const slotEntry = Object.entries(state.buildings).find(([, b]) => b && (b.type === 'coop' || b.type === 'barn' || b.type === 'dairy'));
      const anchor = slotEntry ? world.worldPosOfSlot(Number(slotEntry[0])) : world.worldPosOfTile(4, 4);
      world.spawnFx('text', anchor, { text: `+${state.lastIncome}◎` });
      const evMsg = ev ? ` ${EVENTS[ev].name} today!` : '';
      setHint(`Good morning! Farm & town earned +${state.lastIncome} coins.${evMsg}`);
    } else if (ev) {
      setHint(`${EVENTS[ev].name}! ${EVENTS[ev].desc}`);
    }
  }

  world.render(state, cam, now, {
    hover,
    buildMode: null,
    buildHover,
    moveFrom: moveFromSlot(),
    placementRotation,
  });

  uiClock += dt;
  if (uiClock > 200) {
    uiClock = 0;
    const t = timeOfDay(state);
    const night = t < 0.16 || t > 0.88 ? 1 : 0;
    audio.updateAmbience(weatherOf(state) === 2, { season: seasonOf(state), night });
    refreshUi(false);
    if (hintTimer > 0) {
      hintTimer -= 200;
      if (hintTimer <= 0) el.hint.classList.remove('show');
    }
  }

  saveTimer += dt;
  if (saveTimer > 4000) {
    saveTimer = 0;
    saveState(state);
  }

  requestAnimationFrame(frame);
}

buildDock();
buildShop();
buildStudio();
resize();
refreshUi(true);
setHint(loadedFromLink
  ? 'Loaded shared farm from link! Orbit, explore, or customize freely.'
  : 'Drag to rotate, scroll to zoom. Plant, sculpt hills up to 10, or build a town!');
if (loadedFromLink) el.hint.classList.add('show');
window.mosslightDebug = {
  state, world, cam, applyPreset, expandLand, extendLandCell, carveSeaCell, landCellCount, frontierCells, nextExtendCost,
  tileAt, advance, tapTile, landmarkClusters, joinedClusterForTile, rotateBuilding,
  toggleInteractMode, openTileInspector,
  previewVisible: () => itemPreview.isVisible(),
  listVisibleActors: () => world.listVisibleActors(),
  beginDragActor: (kind, id) => world.beginDragActor(kind, id),
  moveDragActor: (kind, id, pos, valid) => world.moveDragActor(kind, id, pos, valid),
  endDragActor: (kind, id, pos, valid) => world.endDragActor(kind, id, pos, valid, state, performance.now()),
  buildScriptInfo, blueprintPreview, startBuildScript, advanceBuildScript,
  snapshotState, restoreSnapshot, saveState, triggerDynamicEvent, dynamicEventInfo,
};
setTimeout(() => {
  const t = state.tiles.find((ti) => ti.crop);
  if (!t && state.harvested === 0) el.hint.classList.add('show');
}, 200);
window.addEventListener('pagehide', () => saveState(state));
requestAnimationFrame(frame);
