import * as THREE from '../../vendor/three.module.min.js';
import {
  ANIMALS, BUILDINGS, BUILDING_ORDER, CROPS, CROP_ORDER, DECORS, DECOR_ORDER,
  ROAD_ORDER, STACKABLE_TOWN_TYPES, TOWN_BUILDINGS, UPGRADES,
} from '../content.js';
import {
  makeAnimalMesh, makeBirdMesh, makeBuilding3D, makeCrop3D, makeDecor3D,
  makeUpgradeProp3D, makeVillagerMesh,
} from '../meshes.js';
import {
  makeBoat3D, makeBridge3D, makeLandmarkBlock3D, makeMarketRow3D, makeRowboat3D,
  makeRowHouse3D, makeTownBuilding3D, makeWeddingArch3D,
} from '../town_meshes.js';
import { frameAsset } from './gouache.js';
import { applyAssetFixes } from './patches.js';
import { makeCoopRebuild, makePlazaRebuild } from './rebuilds.js';

/* Any material will do: the gouache pass repaints every surface anyway. */
const WIN = new THREE.MeshBasicMaterial({ color: 0xe8dec0 });
WIN.userData = { shared: true };
const SEASON = 0;

const townCtx = (floors, extra = {}) => ({
  rowhouse: false, adjacentSame: 0, nearPath: false, nearSquare: false,
  nearChapel: false, h: 1, pathMask: 0, stackMask: 0, skybridgeMask: 0,
  joinedMask: 0, marketMask: 0, palette: 0, ...extra, floors,
});

/* Cluster scenarios: the same joined builders the game uses, fed a known
 * arrangement so rows, corners and mixed neighbours can be reviewed. */
const CLUSTER_SHAPES = {
  pair: [{ x: 0, y: 0 }, { x: 1, y: 0 }],
  row: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
  column: [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }],
  corner: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
  square: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
};

function clusterCells(type, shape, { floors = 2, level = 3, palette = 0, types = null } = {}) {
  const pick = (v, i) => (Array.isArray(v) ? v[i % v.length] : v);
  return CLUSTER_SHAPES[shape].map((p, i) => ({
    x: p.x, y: p.y,
    type: types ? types[i % types.length] : type,
    level, floors: pick(floors, i), palette: pick(palette, i),
    rotation: 0, damaged: false,
  }));
}

function clusterVariant(builder, type, shape, opts, label) {
  return {
    label,
    build: () => {
      const cells = clusterCells(type, shape, opts);
      return builder(cells, cells[0], WIN, SEASON);
    },
  };
}

/* Stack House neighbours render as one mesh per tile, so a joined state needs
 * the whole little cluster: each tile extended toward the ones it touches. */
function stackCluster(cells, floors = 3) {
  const group = new THREE.Group();
  for (const cell of cells) {
    const built = makeTownBuilding3D('block', 3, townCtx(floors, {
      stackMask: cell.mask || 0,
      skybridgeMask: cell.bridge || 0,
      palette: cell.palette || 0,
    }), WIN, SEASON);
    built.group.position.set(cell.x, 0, cell.y);
    group.add(built.group);
  }
  return { group };
}

const STACK_LAYOUTS = {
  row: [
    { x: -1, y: 0, mask: 2 },
    { x: 0, y: 0, mask: 10 },
    { x: 1, y: 0, mask: 8 },
  ],
  corner: [
    { x: 0, y: 0, mask: 6 },
    { x: 1, y: 0, mask: 8 },
    { x: 0, y: 1, mask: 1 },
  ],
  cross: [
    { x: 0, y: 0, mask: 15 },
    { x: 1, y: 0, mask: 8 },
    { x: -1, y: 0, mask: 2 },
    { x: 0, y: 1, mask: 1 },
    { x: 0, y: -1, mask: 4 },
  ],
  bridgeEast: [
    { x: 0, y: 0, bridge: 2 },
    { x: 2, y: 0, bridge: 0 },
  ],
  bridgeSouth: [
    { x: 0, y: 0, bridge: 4 },
    { x: 0, y: 2, bridge: 0 },
  ],
};

const ROW_TYPES = ['cottage', 'block'];
const MARKET_TYPES = ['stall', 'cafe', 'shop', 'inn'];
const LANDMARK_TYPES = ['chapel', 'church', 'tower', 'townhall'];

const links = (on) => ({
  n: on, s: on, w: on, e: on,
  mask: on ? 15 : 0,
  count: on ? 4 : 0,
  brookMask: 0,
  pathMask: on ? 15 : 0,
});

const linkedDecor = new Set([
  'path', 'road_cobble', 'road_dirt', 'road_boardwalk', 'road_brick',
  'hedge', 'fence_wood', 'brook',
]);

function cropEntry(key, i) {
  const def = CROPS[key];
  return {
    id: `crop-${key}`,
    name: def.name,
    note: 'Field crop, spring palette. Ripe state shows fruit and sparkle.',
    variants: [
      { label: 'Ripe', build: () => makeCrop3D(key, true, i + 3) },
      { label: 'Growing', build: () => makeCrop3D(key, false, i + 3) },
    ],
  };
}

function farmEntry(key) {
  const def = BUILDINGS[key];
  return {
    id: `ring-${key}`,
    name: def.name,
    note: key === 'coop'
      ? `${def.desc} Lv 3 tidied: floating weathervane gone, hatch framed, roof shingled. Fourth view is a production-detail rebuild.`
      : `${def.desc} Lv 3 has the floating weathervane and the shared door canopy removed.`,
    variants: [
      { label: 'Lv 1', build: () => makeBuilding3D(key, 0, 1, false, WIN, false) },
      { label: 'Lv 3', build: () => makeBuilding3D(key, 0, 3, false, WIN, false) },
      ...(key === 'coop' ? [{ label: 'Demo rebuild', build: () => makeCoopRebuild() }] : []),
    ],
  };
}

function townEntry(key) {
  const def = TOWN_BUILDINGS[key];
  const variants = [
    { label: '1 floor', build: () => makeTownBuilding3D(key, 1, townCtx(1), WIN, SEASON) },
  ];
  if (def.maxFloors > 1 || STACKABLE_TOWN_TYPES.includes(key)) {
    variants.push({
      label: 'Stacked',
      build: () => makeTownBuilding3D(key, 3, townCtx(3), WIN, SEASON),
    });
  }
  const maxFloors = def.maxFloors || 1;
  if (maxFloors > 3) {
    variants.push({
      label: `Stacked · ${maxFloors} floors`,
      build: () => makeTownBuilding3D(key, maxFloors, townCtx(maxFloors), WIN, SEASON),
    });
  }

  if (key === 'block') {
    for (const [label, layout] of [
      ['Joined · row', 'row'],
      ['Joined · corner', 'corner'],
      ['Joined · cross', 'cross'],
      ['Skybridge · east', 'bridgeEast'],
      ['Skybridge · south', 'bridgeSouth'],
    ]) {
      variants.push({ label, build: () => stackCluster(STACK_LAYOUTS[layout]) });
    }
  }

  const scenario = (builder, type, shape, opts, label) => {
    variants.push(clusterVariant(builder, type, shape, opts, label));
  };

  if (LANDMARK_TYPES.includes(key)) {
    scenario(makeLandmarkBlock3D, key, 'pair', undefined, 'Block · 2 tiles');
    scenario(makeLandmarkBlock3D, key, 'row', undefined, 'Block · 3 tiles');
    scenario(makeLandmarkBlock3D, key, 'column', undefined, 'Block · depth 3');
    scenario(makeLandmarkBlock3D, key, 'corner', undefined, 'Block · L corner');
    scenario(makeLandmarkBlock3D, key, 'square', undefined, 'Block · 2×2');
  } else if (ROW_TYPES.includes(key)) {
    scenario(makeRowHouse3D, key, 'pair', undefined, 'Row · 2 tiles');
    scenario(makeRowHouse3D, key, 'row', undefined, 'Row · 3 tiles');
    scenario(makeRowHouse3D, key, 'column', { floors: [2, 3, 2] }, 'Row · depth 3');
    scenario(makeRowHouse3D, key, 'corner', { floors: [3, 2, 2] }, 'Row · L corner');
    scenario(makeRowHouse3D, key, 'square', { floors: [2, 3, 3, 2] }, 'Row · 2×2');
    scenario(makeRowHouse3D, key, 'row', { floors: [1, 3, 2], palette: [0, 2, 4] }, 'Row · stepped heights');
    scenario(makeRowHouse3D, key, 'row', { types: ['cottage', 'block', 'cottage'], palette: [0, 3, 1] }, 'Row · mixed types');
  } else if (MARKET_TYPES.includes(key)) {
    scenario(makeMarketRow3D, key, 'pair', undefined, 'Market · 2 tiles');
    scenario(makeMarketRow3D, key, 'row', undefined, 'Market · 3 tiles');
    scenario(makeMarketRow3D, 'stall', 'row', { floors: 1 }, 'Market · stall row');
    scenario(makeMarketRow3D, key, 'row', { types: ['stall', 'cafe', 'shop'], palette: [0, 1, 2] }, 'Market · mixed row');
    scenario(makeMarketRow3D, key, 'corner', { types: ['inn', 'cafe', 'shop'] }, 'Market · L corner');
    scenario(makeMarketRow3D, key, 'square', { types: ['cafe', 'shop', 'stall', 'inn'], palette: [0, 2, 4, 1] }, 'Market · 2×2');
    scenario(makeMarketRow3D, key, 'row', { types: ['cafe', 'shop', 'inn'], floors: [1, 3, 2] }, 'Market · stepped');
  }

  if (key === 'fountain') {
    variants.push({ label: 'Terraced plaza', build: () => makePlazaRebuild() });
  }
  const joinable = LANDMARK_TYPES.includes(key) || ROW_TYPES.includes(key) || MARKET_TYPES.includes(key);
  const stackNote = key === 'block'
    ? ' Stack and join views: 1/3/5 floors, joined row, corner, cross, and east/south skybridges.'
    : maxFloors > 3
      ? ` Stack views at 1, 3 and ${maxFloors} floors.`
      : '';
  const note = key === 'fountain'
    ? `${def.desc} Terraced plaza is a proposed multi-level rebuild.`
    : `${def.desc}${stackNote}${joinable ? ' Joined scenario views cover 2-tile, three-tile, depth, L-corner, 2×2 and mixed-height or mixed-type clusters.' : ''}`;
  return { id: `town-${key}`, name: def.name, note, variants };
}

function decorEntry(key) {
  const def = DECORS[key];
  const neighbors = links(linkedDecor.has(key));
  return {
    id: `decor-${key}`,
    name: def.name,
    note: def.desc,
    variants: [
      { label: 'Placed', build: () => makeDecor3D(key, neighbors, SEASON, WIN) },
    ],
  };
}

export const CATEGORIES = [
  {
    id: 'crops',
    label: 'Crops',
    blurb: 'Five field crops in ripe and growing states.',
    entries: CROP_ORDER.map(cropEntry),
  },
  {
    id: 'farm',
    label: 'Farm buildings',
    blurb: 'The ten ring buildings at Lv 1 and Lv 3. Twin (merged) is excluded — its only visual is a bolt-on canopy that reads as a bridge and needs a redesign.',
    entries: BUILDING_ORDER.map(farmEntry),
  },
  {
    id: 'town',
    label: 'Town buildings',
    blurb: 'Seventeen town types. Stackable ones show 1 floor, 3 floors and max floors, plus joined row, corner, cross and skybridge states for the Stack House. Joinable ones add 2-tile, three-tile, depth, L-corner, 2×2 and mixed-height or mixed-type cluster views. Path-triggered stoops are off — they were the floating door covers.',
    entries: Object.keys(TOWN_BUILDINGS).map(townEntry),
  },
  {
    id: 'decor',
    label: 'Decor & nature',
    blurb: 'Ground tiles, plants, lights, and small props. Linked pieces render in a cross.',
    entries: [
      ...ROAD_ORDER.map(decorEntry),
      { id: 'decor-bridge', name: DECORS.bridge.name, note: DECORS.bridge.desc, variants: [{ label: 'Placed', build: () => makeBridge3D({ brookMask: 5, pathMask: 5 }, SEASON) }] },
      ...DECOR_ORDER.filter((key) => !ROAD_ORDER.includes(key)).map(decorEntry),
    ],
  },
  {
    id: 'animals',
    label: 'Animals',
    blurb: 'Farm livestock and wild visitors. The coop hen has no standalone model — it lives inside the Coop mesh.',
    entries: Object.keys(ANIMALS)
      .filter((key) => key !== 'chicken')
      .map((key) => ({
        id: `animal-${key}`,
        name: ANIMALS[key].name,
        note: ANIMALS[key].desc,
        variants: [{
          label: 'Idle',
          build: () => (key === 'bird' ? makeBirdMesh('#d4535f') : makeAnimalMesh(key)),
        }],
      })),
  },
  {
    id: 'people',
    label: 'Villagers',
    blurb: 'Three resident looks: casual, noble, and child.',
    entries: [
      { id: 'villager-casual', name: 'Villager · casual', note: 'Default resident tunic and hat.', variants: [{ label: 'Casual', build: () => makeVillagerMesh('#7d9a6a', { outfit: 'casual' }) }] },
      { id: 'villager-noble', name: 'Villager · noble', note: 'Formal coat for festivals and weddings.', variants: [{ label: 'Noble', build: () => makeVillagerMesh('#8a6f9e', { outfit: 'noble', hatColor: '#e8d7a2' }) }] },
      { id: 'villager-child', name: 'Villager · child', note: 'Shorter silhouette, same rig.', variants: [{ label: 'Child', build: () => makeVillagerMesh('#c98f6d', { outfit: 'child' }) }] },
    ],
  },
  {
    id: 'boats',
    label: 'Boats',
    blurb: 'Harbour traffic and the little pond rowboat.',
    entries: [
      { id: 'boat-fishing', name: 'Fishing boat', note: 'Harbour launch with cabin and mast.', variants: [{ label: 'Fishing', build: () => makeBoat3D('fishing') }] },
      { id: 'boat-sail', name: 'Sailboat', note: 'White sail, striped hull.', variants: [{ label: 'Sailboat', build: () => makeBoat3D('sailboat') }] },
      { id: 'boat-ship', name: 'Cargo ship', note: 'Trade port visitor.', variants: [{ label: 'Ship', build: () => makeBoat3D('ship') }] },
      { id: 'boat-row', name: 'Rowboat', note: 'Tiny wooden dinghy for ponds and brooks.', variants: [{ label: 'Rowboat', build: () => makeRowboat3D() }] },
    ],
  },
  {
    id: 'props',
    label: 'Props & upgrades',
    blurb: 'Farm upgrades and celebration props.',
    entries: [
      ...Object.keys(UPGRADES).map((key) => ({
        id: `upgrade-${key}`,
        name: UPGRADES[key].name,
        note: UPGRADES[key].desc,
        variants: [{ label: 'Placed', build: () => makeUpgradeProp3D(key) }],
      })),
      { id: 'prop-wedding', name: 'Wedding arch', note: 'Celebration prop for island weddings.', variants: [{ label: 'Arch', build: () => makeWeddingArch3D() }] },
    ],
  },
];

export const ALL_ENTRIES = CATEGORIES.flatMap((cat) =>
  cat.entries.map((entry) => ({ ...entry, category: cat.id, categoryLabel: cat.label })),
);

export function buildReviewAsset(entry, variantIndex, built) {
  const variant = entry.variants[Math.min(variantIndex, entry.variants.length - 1)];
  const raw = variant.build();
  applyAssetFixes(entry.id, raw.group || raw, variant.label);
  const framed = frameAsset(raw, built);
  framed.entry = entry;
  framed.variant = variant;
  return framed;
}
