import * as THREE from '../../vendor/three.module.min.js';
import { environmentTexture, grainTex, hullOutline, inkLine } from './kit.js';

function rampTexture(values) {
  const data = new Uint8Array(values.length * 4);
  values.forEach((v, i) => {
    const c = Math.round(Math.min(1, Math.max(0, v)) * 255);
    data[i * 4] = c;
    data[i * 4 + 1] = c;
    data[i * 4 + 2] = c;
    data[i * 4 + 3] = 255;
  });
  const tex = new THREE.DataTexture(data, values.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/*
 * Five candidate art directions. Same asset kit is built from each one; only
 * palette, material response, silhouette softness, outline and lighting change.
 */
export const STYLES = [
  {
    id: 'paper',
    index: '01',
    name: 'Paper Diorama',
    tagline: 'The current Mosslight look, tightened: toon ramp, fine ink, warm paper.',
    notes: [
      'Two-stop toon ramp with a 1px ink edge on every volume.',
      'Cream paper tint and speckled grain on all surfaces.',
      'Warm sun, cool sky bounce, soft-baked contact shadows.',
    ],
    bg: 'radial-gradient(120% 90% at 50% 18%, #fdf8ea 0%, #edf2e2 62%, #dde8d2 100%)',
    swatches: ['#f7edda', '#a8c281', '#c9795d', '#8a6a4a', '#86bccb', '#4b443b'],
    palette: {
      grass: '#a8c281', grassDeep: '#8fae6b', soil: '#b98d63', soilDeep: '#9a6f4a', stone: '#d3c7b4',
      wall: '#f7edda', wallAlt: '#eeddc4', roof: '#c9795d', roofAlt: '#b56650',
      wood: '#8a6a4a', leaf: '#7fa05c', leafDeep: '#97b76b', water: '#86bccb',
      bloom: '#e9a7a3', bloomAlt: '#e7bc63', glass: '#f2c877', accent: '#d9a441',
    },
    look: {
      shader: 'toon', ramp: [0.62, 1], texture: 'paper',
      corner: 0.03, bevelSegments: 2, wobble: 0,
      outline: { kind: 'lines', color: '#4b443b', opacity: 0.6 },
      contact: 0.18, glass: 'lit', glow: false, env: false, shadowRadius: 3,
    },
    lights: {
      hemi: ['#fff8e6', '#cfb892', 0.86],
      sun: ['#fff4dc', 1.15, [-4, 9, 4]],
      fill: ['#dce8ee', 0.26, [5, 3, -4]],
      ambient: 0.06,
    },
    tone: { mode: 'none', exposure: 1 },
  },
  {
    id: 'clay',
    index: '02',
    name: 'Soft Clay',
    tagline: 'LittleCity pastel: rounded volumes, satin matte, no outlines, deep AO.',
    notes: [
      'Every box is a rounded extrude — no sharp corner anywhere.',
      'High-key mint / blush / cream palette with soft image-based light.',
      'Outlines removed; form reads from bevel highlights and contact shadow.',
    ],
    bg: 'radial-gradient(120% 90% at 50% 14%, #f2fbfd 0%, #dcf0f2 55%, #cfe7e4 100%)',
    swatches: ['#fdf8ef', '#b7dba8', '#93c6c9', '#c2a184', '#f3b7ae', '#a9d8e0'],
    palette: {
      grass: '#aedaa0', grassDeep: '#9ccb8d', soil: '#dcc5a6', soilDeep: '#c3a887', stone: '#e2dcd1',
      wall: '#fdf8ef', wallAlt: '#f4e9db', roof: '#85c0c7', roofAlt: '#73b2ba',
      wood: '#c2a184', leaf: '#8fc98a', leafDeep: '#a6d79c', water: '#9cd3de',
      bloom: '#f3b7ae', bloomAlt: '#f6d6a0', glass: '#f8d79b', accent: '#eaa98f',
    },
    look: {
      shader: 'standard', ramp: null, texture: null,
      corner: 0.16, bevelSegments: 5, wobble: 0,
      outline: { kind: 'none' },
      contact: 0.32, glass: 'bright', glow: false, env: true, envIntensity: 0.8,
      roughness: 0.94, lift: 0.06, shadowRadius: 7,
    },
    lights: {
      hemi: ['#eaf6ff', '#e3d4ba', 1.45],
      sun: ['#fff6ea', 2.4, [-4.5, 9, 4.5]],
      fill: ['#dfeaf2', 0.5, [5, 4, -4]],
      ambient: 0.12,
    },
    tone: { mode: 'none', exposure: 1 },
    env: ['#f7fdff', '#f1e9da', '#c7b49a'],
  },
  {
    id: 'storybook',
    index: '03',
    name: 'Storybook Gouache',
    tagline: 'Painted picture-book: wobbled geometry, brush grain, sepia rind.',
    notes: [
      'Vertices nudged a touch so no edge is machine-straight.',
      'Ochre / brick / olive palette with directional brush texture.',
      'Thick warm hull outline instead of crisp ink.',
      'Per-face pigment jitter plus a painted stage vignette.',
    ],
    bg: 'radial-gradient(120% 90% at 50% 16%, #fbf1da 0%, #f1e0c2 60%, #e6d3b1 100%)',
    swatches: ['#f4e4c3', '#aab771', '#b8574a', '#7a5334', '#6f9fa8', '#4a3026'],
    palette: {
      grass: '#a4b268', grassDeep: '#8e9e56', soil: '#a9744f', soilDeep: '#7f5236', stone: '#c6b18d',
      wall: '#f2e0b8', wallAlt: '#e8d29f', roof: '#b04a3c', roofAlt: '#8d3a30',
      wood: '#6f4a2d', leaf: '#6a8c4c', leafDeep: '#85a35c', water: '#5f95a0',
      bloom: '#e39a34', bloomAlt: '#d07a45', glass: '#f0c268', accent: '#d99a34',
    },
    look: {
      shader: 'toon', ramp: [0.4, 0.76, 1], texture: 'paint',
      corner: 0.075, bevelSegments: 3, wobble: 0.028, tint: 0.075,
      outline: { kind: 'hull', color: '#3d261c', thickness: 0.026, opacity: 0.78 },
      contact: 0.26, glass: 'lit', glow: false, env: false, shadowRadius: 3,
    },
    lights: {
      hemi: ['#fdf0d0', '#b99f7d', 0.86],
      sun: ['#ffeec2', 1.2, [-4, 8, 4.5]],
      fill: ['#b9d3cf', 0.24, [5, 3, -4]],
      ambient: 0.05,
    },
    tone: { mode: 'none', exposure: 1 },
  },
  {
    id: 'toy',
    index: '04',
    name: 'Toy Plastic',
    tagline: 'Glossy collectible: clearcoated candy colours, bright rim, crisp shadow.',
    notes: [
      'Clearcoat plastic with a cool rim light for candy specular.',
      'Saturated coral / mint / sky palette, white trim everywhere.',
      'Rounded caps on roofs and foliage; shadow kept tight and dark.',
    ],
    bg: 'radial-gradient(120% 90% at 50% 12%, #eefaff 0%, #e2f4ff 45%, #fbe9f6 100%)',
    swatches: ['#fffaf3', '#8ddb98', '#ff8b6b', '#52c6e8', '#ffd45e', '#4b3a34'],
    palette: {
      grass: '#63c97e', grassDeep: '#4fbb6b', soil: '#cf9f6d', soilDeep: '#b07f52', stone: '#efe7d6',
      wall: '#fffaf1', wallAlt: '#ffe3cf', roof: '#f45c3f', roofAlt: '#d94d33',
      wood: '#e8b37c', leaf: '#3fc074', leafDeep: '#5cd489', water: '#22b8e0',
      bloom: '#ffd048', bloomAlt: '#ff8fb0', glass: '#bff0ff', accent: '#ffd166',
    },
    look: {
      shader: 'physical', ramp: null, texture: null,
      corner: 0.1, bevelSegments: 5, wobble: 0,
      outline: { kind: 'none' },
      contact: 0.32, glass: 'bright', glow: false, env: true, envIntensity: 0.4,
      roughness: 0.46, clearcoat: 0.4, clearcoatRoughness: 0.3, lift: 0.02, shadowRadius: 2,
    },
    lights: {
      hemi: ['#eef9ff', '#f6e6d5', 0.95],
      sun: ['#fffaf2', 1.75, [-4, 9, 4.5]],
      fill: ['#bfefff', 0.95, [6, 5, -5]],
      ambient: 0.05,
    },
    tone: { mode: 'aces', exposure: 1.0 },
    env: ['#eaf9ff', '#fff3f8', '#d9c6b0'],
  },
  {
    id: 'dusk',
    index: '05',
    name: 'Dusk Woodblock',
    tagline: 'Night poster print: three-stop ramp, indigo rind, windows that glow.',
    notes: [
      'Three-stop posterised ramp — shadows go to a dark teal, not grey.',
      'Deep indigo hull outline holds the silhouette against the dusk.',
      'Emissive windows, lantern glow and warm point lights for contrast.',
    ],
    bg: 'radial-gradient(120% 90% at 50% 12%, #3a4a5e 0%, #25303e 55%, #151c26 100%)',
    swatches: ['#ecdcc0', '#5c7a63', '#b9543f', '#ffcf7a', '#43604d', '#1a2030'],
    palette: {
      grass: '#5c7a63', grassDeep: '#4d6957', soil: '#4a3f39', soilDeep: '#332c29', stone: '#6d716c',
      wall: '#ecdcc0', wallAlt: '#dcc9a9', roof: '#b9543f', roofAlt: '#8f4030',
      wood: '#5b4433', leaf: '#43604d', leafDeep: '#52705a', water: '#2f5f6d',
      bloom: '#e0a35a', bloomAlt: '#c4794e', glass: '#ffcf7a', accent: '#ffbe6a',
    },
    look: {
      shader: 'toon', ramp: [0.18, 0.52, 1], texture: 'paper',
      corner: 0.035, bevelSegments: 2, wobble: 0,
      outline: { kind: 'hull', color: '#1a2030', thickness: 0.016, opacity: 1 },
      contact: 0.5, glass: 'glow', glow: true, env: false, shadowRadius: 2,
    },
    lights: {
      hemi: ['#7f95b4', '#241f28', 0.72],
      sun: ['#a9c1ff', 0.95, [-4, 9, 4]],
      fill: ['#7d93c9', 0.3, [5, 3, -5]],
      ambient: 0.1,
      points: [
        { color: '#ffbe6a', intensity: 14, distance: 4.2, at: [-0.52, 1.0, 1.42] },
        { color: '#ffb45c', intensity: 8, distance: 3.2, at: [-1.3, 0.9, 0.85] },
      ],
    },
    tone: { mode: 'none', exposure: 1 },
  },
];

/* Build per-card material system + outline policy from a style entry. */
export function materialize(style, renderer) {
  const { palette, look } = style;
  const ramp = look.ramp ? rampTexture(look.ramp) : null;
  const grain = look.texture ? grainTex(look.texture) : null;
  const cache = new Map();
  const pmremCache = new Map();
  const env = look.env ? environmentTexture(renderer, ...style.env, pmremCache) : null;
  const inkColor = new THREE.Color(look.outline?.color || '#4b443b');

  const isHex = (key) => typeof key === 'string' && key.startsWith('#');
  const resolve = (key) => (isHex(key) ? key : palette[key] || '#ff00ff');

  function baseParams(key, map) {
    return {
      color: new THREE.Color(resolve(key)),
      map: map || null,
    };
  }

  function mat(key, extra = {}) {
    const cacheKey = extra.map ? `${key}|${extra.map.uuid}` : key;
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    let m;
    const map = extra.map || grain;

    const vertexColors = Boolean(look.tint);
    if (key === 'glass' && look.glass === 'glow') {
      m = new THREE.MeshBasicMaterial({ color: new THREE.Color(resolve('glass')) });
    } else if (look.shader === 'toon') {
      m = new THREE.MeshToonMaterial({ ...baseParams(key, map), gradientMap: ramp, vertexColors });
    } else if (look.shader === 'physical') {
      m = new THREE.MeshPhysicalMaterial({
        ...baseParams(key, map),
        roughness: look.roughness ?? 0.4,
        metalness: 0,
        clearcoat: look.clearcoat ?? 0.8,
        clearcoatRoughness: look.clearcoatRoughness ?? 0.25,
        envMapIntensity: look.envIntensity ?? 0.9,
        vertexColors,
        emissive: new THREE.Color(resolve(key)).multiplyScalar(look.lift ?? 0.04),
      });
    } else {
      m = new THREE.MeshStandardMaterial({
        ...baseParams(key, map),
        roughness: look.roughness ?? 0.9,
        metalness: 0,
        envMapIntensity: look.envIntensity ?? 0.8,
        vertexColors,
        emissive: new THREE.Color(resolve(key)).multiplyScalar(look.lift ?? 0.05),
      });
    }

    if (key === 'glass' && look.glass === 'bright' && look.shader !== 'toon') {
      m.emissive = new THREE.Color(resolve('glass')).multiplyScalar(0.35);
      m.roughness = 0.25;
    }

    m.userData.shared = true;
    cache.set(cacheKey, m);
    return m;
  }

  function dress(mesh, opts = {}) {
    mesh.castShadow = opts.shadow !== false;
    mesh.receiveShadow = opts.shadow !== false;
    const kind = look.outline?.kind;
    if (opts.outline === false || kind === 'none') return mesh;
    if (kind === 'lines') {
      inkLine(mesh, inkColor, look.outline.opacity ?? 0.55, 27);
    } else {
      hullOutline(mesh, inkColor, look.outline.thickness ?? 0.014, look.outline.opacity ?? 1);
    }
    return mesh;
  }

  return {
    id: style.id,
    mats: mat,
    dress,
    env,
    corner: look.corner,
    bevelSegments: look.bevelSegments,
    wobble: look.wobble,
    contact: look.contact,
    tint: look.tint ?? 0,
    ink: new THREE.Color(look.outline?.color || '#4b443b'),
    glow: look.glow,
    glassGlow: look.glass === 'glow',
  };
}
