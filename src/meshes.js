import * as THREE from '../vendor/three.module.min.js';
import { CROPS, STEP_H, tileHeight } from './content.js';
import { rng32 } from './sketch.js';
import { makeAwning, makeCurvedAwning, makeGableRoof, makeLantern, makeVine, makeWindow } from './details.js';
import { PATTERN_TEX } from './patterns.js';

export const HALF = 4.5;
export const INK_COLOR = 0x3d261c;

function makeToonGradient() {
  const data = new Uint8Array([
    102, 102, 102, 255,
    194, 194, 194, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  return tex;
}

/* Directional gouache brush grain instead of flat paper noise: horizontal
 * brush bands, soft pigment dabs and light speckles, multiplied over the
 * material colour so it must stay bright. */
function makePaperTexture() {
  const size = 128;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(size * size * 4).fill(244), size, size, THREE.RGBAFormat);
    tex.needsUpdate = true;
    tex.userData = { shared: true };
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  const rand = rng32(0x91a3c);
  for (let i = 0; i < 64; i++) {
    const y = rand() * size;
    const h = 2 + rand() * 11;
    const alpha = 0.05 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.5
      ? `rgba(90, 70, 45, ${alpha})`
      : `rgba(255, 255, 255, ${alpha * 1.5})`;
    ctx.fillRect(0, y, size, h);
  }
  for (let i = 0; i < 40; i++) {
    const r = 6 + rand() * 22;
    ctx.fillStyle = `rgba(120, 96, 66, ${0.02 + rand() * 0.05})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.03 + rand() * 0.08})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  return tex;
}

function makeGlowTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255, 224, 130, 0.92)');
  g.addColorStop(0.45, 'rgba(255, 206, 105, 0.38)');
  g.addColorStop(1, 'rgba(255, 206, 105, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.userData = { shared: true };
  return tex;
}

export const TOON_GRAD = makeToonGradient();
export const PAPER_TEX = makePaperTexture();
export const GLOW_TEX = makeGlowTexture();

export const INK_MAT = new THREE.LineBasicMaterial({
  color: INK_COLOR,
  transparent: true,
  opacity: 0.62,
});
INK_MAT.userData = { shared: true };

export const INK_SOFT_MAT = new THREE.LineBasicMaterial({
  color: INK_COLOR,
  transparent: true,
  opacity: 0.42,
});
INK_SOFT_MAT.userData = { shared: true };

/* Pull arbitrary game colours toward the warm ochre / brick / olive range so
 * mixed palettes read as one painted world. Cached: colour set is small. */
const HARMONIZED = new Map();

export function harmonize(color) {
  const key = typeof color === 'string' ? color : `#${new THREE.Color(color).getHexString()}`;
  const hit = HARMONIZED.get(key);
  if (hit) return hit;
  const c = new THREE.Color(key);
  const hsl = {};
  c.getHSL(hsl);
  let h = hsl.h * 360;
  if (h > 55 && h < 170) h = 76 + (h - 55) * 0.12;
  else if (h >= 170 && h <= 265) h = 186 + (h - 170) * 0.12;
  c.setHSL((h % 360) / 360, hsl.s * 0.84, THREE.MathUtils.clamp(hsl.l, 0.26, 0.88));
  const out = `#${c.getHexString()}`;
  HARMONIZED.set(key, out);
  return out;
}

export function toonMat(color, extra = {}) {
  const m = new THREE.MeshToonMaterial({
    color: harmonize(color),
    gradientMap: TOON_GRAD,
    map: PAPER_TEX,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    ...extra,
  });
  return m;
}

/* Pattern maps (shingles, plaster, timber…) carry most of the surface detail.
 * Blend each one with the gouache brush grain so that detail reads as painted
 * instead of tiled. Cached: the pattern set is small. */
const BLENDED_TEX = new Map();

function blendPattern(patternName, strength = 0.65, repeat = 2) {
  const key = `${patternName}|${strength}|${repeat}`;
  const hit = BLENDED_TEX.get(key);
  if (hit) return hit;
  const source = PATTERN_TEX[patternName];
  if (typeof document === 'undefined') return source;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const grain = PAPER_TEX.image;
  if (grain) {
    ctx.globalAlpha = 0.85;
    ctx.drawImage(grain, 0, 0, size, size);
  }

  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = strength;
  if (source?.image) ctx.drawImage(source.image, 0, 0, size, size);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  BLENDED_TEX.set(key, tex);
  return tex;
}

export function patternMat(color, pattern, extra = {}) {
  return toonMat(color, { map: blendPattern(pattern), ...extra });
}

/* One shared sepia rind for every big volume: the gouache silhouette is a
 * thick warm outline, not a crisp ink edge. */
export const HULL_MAT = new THREE.MeshBasicMaterial({
  color: INK_COLOR,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.76,
  depthWrite: true,
});
HULL_MAT.userData = { shared: true };

/* Wobble, per-face pigment jitter and the sepia rind, replacing the crisp ink
 * line pass: the silhouette does the outlining now. */
export function addInk(mesh, { threshold = 22, soft = false, tint = 0.075 } = {}) {
  if (!mesh?.geometry?.attributes?.position) return mesh;
  let geo = mesh.geometry;
  if (geo.userData?.shared) {
    geo = geo.clone();
    geo.userData = { ...geo.userData, shared: false };
    mesh.geometry = geo;
  }
  if (!geo.boundingBox) geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim > 0.14) {
    wobbleGeom(geo, rng32(0x2b1f3d + geo.attributes.position.count), Math.min(0.016, maxDim * 0.015));
    geo.computeBoundingBox();
  }

  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (tint > 0 && mats.some((mat) => mat?.isMeshToonMaterial)) {
    tintGeom(geo, rng32(0x7a11c + geo.attributes.position.count), tint);
    const next = mats.map((mat) => {
      if (!mat?.isMeshToonMaterial || mat.vertexColors) return mat;
      const cloned = mat.clone();
      cloned.vertexColors = true;
      cloned.userData = { ...cloned.userData, shared: false };
      return cloned;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  }

  const flat = mats.some((mat) => mat?.isMeshBasicMaterial
    || (mat?.transparent && (mat.opacity ?? 1) < 0.95));
  if (maxDim > 0.2 && !flat) {
    const hullGeo = geo.clone();
    const centre = hullGeo.boundingBox.getCenter(new THREE.Vector3());
    hullGeo.translate(-centre.x, -centre.y, -centre.z);
    const hull = new THREE.Mesh(hullGeo, HULL_MAT);
    const thickness = THREE.MathUtils.clamp(maxDim * 0.014, 0.006, 0.024);
    hull.scale.setScalar(1 + (thickness * 2) / maxDim);
    hull.position.copy(centre);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.renderOrder = -1;
    hull.userData = { isHull: true };
    mesh.add(hull);
  }
  return mesh;
}

export function wobbleGeom(geom, rand, amp = 0.04) {
  const pos = geom.attributes.position;
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let off = map.get(k);
    if (!off) {
      off = [(rand() - 0.5) * amp, (rand() - 0.5) * amp * 0.7, (rand() - 0.5) * amp];
      map.set(k, off);
    }
    pos.setXYZ(i, x + off[0], y + off[1], z + off[2]);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Per-face pigment jitter, for a hand-mixed paint feel. Indexed geometry gets
 * per-vertex mottling, non-indexed gets per-triangle patches.
 */
export function tintGeom(geom, rand, amount = 0.075) {
  if (!geom?.attributes?.position) return geom;
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const patch = () => [
    1 + (rand() - 0.5) * 2 * amount,
    1 + (rand() - 0.5) * 2 * amount * 0.85,
    1 + (rand() - 0.5) * 2 * amount * 0.8,
  ];
  if (geom.index) {
    for (let i = 0; i < pos.count; i++) {
      const [r, g, b] = patch();
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      const [r, g, b] = patch();
      for (let k = 0; k < 3 && i + k < pos.count; k++) {
        colors[(i + k) * 3] = r;
        colors[(i + k) * 3 + 1] = g;
        colors[(i + k) * 3 + 2] = b;
      }
    }
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
    if (o.material) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of list) {
        if (mat && !mat.userData?.shared) mat.dispose();
      }
    }
  });
}

export function clearGroup(group) {
  while (group.children.length) {
    const ch = group.children[0];
    group.remove(ch);
    disposeObject3D(ch);
  }
}

/* Soft sepia contact shadow: a fixed ground patch instead of a cast shadow, so
 * small props stay grounded without costing a shadow map pass. */
function makeContactTexture() {
  const size = 128;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size, THREE.RGBAFormat);
    tex.needsUpdate = true;
    tex.userData = { shared: true };
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(48, 38, 26, 0.62)');
  g.addColorStop(0.5, 'rgba(48, 38, 26, 0.2)');
  g.addColorStop(1, 'rgba(48, 38, 26, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  return tex;
}

const CONTACT_TEX = makeContactTexture();
const CONTACT_MATS = new Map();

export function makeContactShadow(width, depth = width, opacity = 0.24) {
  const key = opacity.toFixed(2);
  let mat = CONTACT_MATS.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: CONTACT_TEX,
      transparent: true,
      opacity,
      depthWrite: false,
      color: 0xffffff,
    });
    mat.userData = { shared: true };
    CONTACT_MATS.set(key, mat);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

export function makeGlowDisc(radius = 0.9, color = 0xffdc7a) {
  const mat = new THREE.MeshBasicMaterial({
    map: GLOW_TEX || undefined,
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.06;
  m.visible = false;
  return m;
}

export function makeSwingDoor(material, w, h, d = 0.04) {
  const pivot = new THREE.Group();
  const recess = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.08, h * 1.08), toonMat('#44382f'));
  recess.position.set(w * 0.5, 0, -0.024);
  pivot.add(recess);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  leaf.position.set(w * 0.5, 0, 0);
  leaf.castShadow = true;
  addInk(leaf, { soft: true });
  pivot.add(leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(Math.min(0.014, w * 0.1), 5, 4), toonMat('#e7bc63'));
  knob.position.set(w * 0.82, -0.02, d * 0.62);
  pivot.add(knob);
  return pivot;
}

export function halfOf(gridSize = 10) {
  return (gridSize - 1) / 2;
}

export function gridToWorld(gx, gy, elevH = 0, gridSize = 10) {
  const half = halfOf(gridSize);
  return new THREE.Vector3(gx - half, elevH * STEP_H, gy - half);
}

export function cellHeight(gx, gy, gridSize = 10) {
  if (gx <= -1 && gy <= -1) return 2.5;
  if (gx >= gridSize && gy >= -1 && gy <= 0) return -0.55;
  if (gx >= 0 && gx < gridSize && gy >= 0 && gy < gridSize) return tileHeight(gx, gy, gridSize);
  if (gx + gy <= 4 && gx <= 4 && gy <= 4) return 2;
  if (gx >= gridSize - 3 && gy <= 4) return 0;
  return 1;
}

/* ------------------------------------------------------------------- trees */

export function makeTree3D(rand, gx, gy, size, mats, gridSize = 10) {
  const elev = cellHeight(Math.round(gx), Math.round(gy), gridSize);
  const p = gridToWorld(gx, gy, elev, gridSize);
  const group = new THREE.Group();
  group.position.copy(p);
  group.userData.swayPhase = rand() * Math.PI * 2;

  const trunkH = 0.56 * size;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * size, 0.1 * size, trunkH, 6),
    mats.trunk,
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  addInk(trunk, { threshold: 28, soft: true });
  group.add(trunk);

  const blobs = 3 + ((rand() * 2) | 0);
  for (let i = 0; i < blobs; i++) {
    const r = (0.26 + rand() * 0.14) * size;
    const geom = wobbleGeom(new THREE.IcosahedronGeometry(r, 1), rand, 0.08 * size);
    const puff = new THREE.Mesh(geom, i % 2 === 0 ? mats.canopy : mats.canopyAlt);
    puff.position.set(
      (rand() - 0.5) * 0.3 * size,
      trunkH + (0.12 + rand() * 0.22) * size,
      (rand() - 0.5) * 0.3 * size,
    );
    puff.scale.y = 0.85;
    puff.castShadow = true;
    puff.receiveShadow = true;
    addInk(puff, { threshold: 26, soft: true });
    group.add(puff);
  }
  return group;
}

/* ----------------------------------------------------------------- cottage */

export function makeCottage3D(rand, mats, winMat, gridSize = 10) {
  const p = gridToWorld(-1.45, -1.35, 2.5, gridSize);
  const group = new THREE.Group();
  group.position.copy(p);
  group.rotation.y = Math.PI * 0.25;

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.94), mats.wall);
  body.position.y = 0.36;
  body.castShadow = true;
  body.receiveShadow = true;
  addInk(body);
  group.add(body);

  const roof = makeGableRoof(1.3, 1.0, 0.62, mats.roof, toonMat('#6e553e'), mats.wall);
  roof.position.y = 0.72;
  group.add(roof);

  const snowCapGeom = new THREE.ConeGeometry(0.94, 0.36, 4);
  snowCapGeom.rotateY(Math.PI / 4);
  const snowCap = new THREE.Mesh(snowCapGeom, toonMat('#f3f6f7'));
  snowCap.position.y = 0.72 + 0.45;
  snowCap.scale.set(0.98, 1, 0.84);
  snowCap.visible = false;
  addInk(snowCap, { soft: true });
  group.add(snowCap);

  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.18), mats.stone);
  chim.position.set(0.32, 1.05, -0.18);
  chim.castShadow = true;
  addInk(chim);
  group.add(chim);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.04), mats.wood);
  door.position.set(-0.18, 0.21, 0.48);
  addInk(door);
  group.add(door);

  const win1 = makeWindow(0.2, 0.2, winMat, toonMat('#6e553e'), toonMat('#6e553e'));
  win1.position.set(0.25, 0.38, 0.48);
  group.add(win1);

  const windowBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.08), toonMat('#c9795d'));
  windowBox.position.set(0.25, 0.23, 0.5);
  addInk(windowBox, { soft: true });
  group.add(windowBox);
  for (let i = 0; i < 3; i++) {
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.045, 0),
      toonMat(i === 1 ? '#e7bc63' : '#e9a8b8'),
    );
    bloom.position.set(0.15 + i * 0.1, 0.29, 0.52);
    group.add(bloom);
  }

  const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.22), winMat);
  win2.position.set(0.6, 0.38, 0.02);
  addInk(win2);
  group.add(win2);

  const glowDisc = makeGlowDisc(1.25);
  glowDisc.position.set(0, 0.03, 0.15);
  group.add(glowDisc);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.3, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.65;
  hitbox.userData = { kind: 'cottage' };
  group.add(hitbox);

  const smoke = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mats.smoke);
    group.add(s);
    smoke.push({ mesh: s, phaseOffset: i / 4 });
  }

  return { group, smoke, snowCap, glowDisc, hitbox, chimneyTop: new THREE.Vector3(0.32, 1.32, -0.18) };
}

/* ------------------------------------------------------------------- crops */

export function makeCrop3D(key, ripe, rnd) {
  const rand = rng32((rnd || 1) + (ripe ? 91 : 17));
  const def = CROPS[key];
  const group = new THREE.Group();
  const leafMat = toonMat(def.leaf);
  const fruitMat = toonMat(def.fruit);

  if (key === 'carrot') {
    const rootH = ripe ? 0.28 : 0.12;
    const root = new THREE.Mesh(
      new THREE.ConeGeometry(ripe ? 0.08 : 0.045, rootH, 6),
      fruitMat,
    );
    root.rotation.x = Math.PI;
    root.position.y = ripe ? 0.14 : 0.06;
    root.castShadow = true;
    addInk(root, { soft: true });
    group.add(root);

    for (let i = 0; i < (ripe ? 4 : 3); i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.4;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.03), leafMat);
      leaf.position.set(Math.cos(a) * 0.05, rootH + 0.1, Math.sin(a) * 0.05);
      leaf.rotation.set(Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4);
      leaf.castShadow = true;
      addInk(leaf, { soft: true });
      group.add(leaf);
    }
  } else if (key === 'wheat') {
    const count = ripe ? 5 : 3;
    const stalkMat = toonMat(ripe ? '#d8c274' : def.leaf);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.5;
      const dist = i === 0 ? 0 : 0.12;
      const h = ripe ? 0.52 : 0.34;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, h, 5), stalkMat);
      stalk.position.set(Math.cos(a) * dist, h / 2, Math.sin(a) * dist);
      stalk.rotation.z = (rand() - 0.5) * 0.18;
      stalk.castShadow = true;
      group.add(stalk);
      if (ripe) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 3, 5), fruitMat);
        ear.position.set(stalk.position.x, h + 0.05, stalk.position.z);
        ear.rotation.z = stalk.rotation.z * 1.4;
        ear.castShadow = true;
        addInk(ear, { soft: true });
        group.add(ear);
      }
    }
  } else if (key === 'berry') {
    const bushR = ripe ? 0.24 : 0.17;
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        wobbleGeom(new THREE.IcosahedronGeometry(bushR * (i === 0 ? 1 : 0.78), 1), rand, 0.03),
        leafMat,
      );
      puff.position.set((rand() - 0.5) * 0.14, bushR * 0.8 + i * 0.04, (rand() - 0.5) * 0.14);
      puff.castShadow = true;
      addInk(puff, { threshold: 28, soft: true });
      group.add(puff);
    }
    if (ripe) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rand() * 0.3;
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.046, 0), fruitMat);
        b.position.set(Math.cos(a) * 0.21, 0.16 + (i % 2) * 0.1, Math.sin(a) * 0.21);
        addInk(b, { soft: true });
        group.add(b);
      }
    }
  } else if (key === 'pumpkin') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand();
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 6), leafMat);
      leaf.position.set(Math.cos(a) * 0.18, 0.03, Math.sin(a) * 0.18);
      group.add(leaf);
    }
    const r = ripe ? 0.22 : 0.1;
    const gourd = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), ripe ? fruitMat : leafMat);
    gourd.scale.set(1.15, 0.78, 1.15);
    gourd.position.y = r * 0.72;
    gourd.castShadow = true;
    addInk(gourd, { threshold: 24, soft: true });
    group.add(gourd);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.1, 5), leafMat);
    stem.position.y = r * 1.48;
    group.add(stem);
  } else {
    const h = ripe ? 0.62 : 0.38;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.034, h, 6), leafMat);
    stalk.position.y = h / 2;
    stalk.castShadow = true;
    group.add(stalk);

    for (let i = 0; i < 2; i++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.08), leafMat);
      leaf.position.set(i === 0 ? 0.08 : -0.08, h * (0.38 + i * 0.2), 0);
      leaf.rotation.z = i === 0 ? 0.35 : -0.35;
      group.add(leaf);
    }

    if (ripe) {
      const head = new THREE.Group();
      head.position.set(0, h + 0.03, 0);
      head.rotation.x = 0.28;
      const center = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), toonMat('#7a532c'));
      center.rotation.x = Math.PI / 2;
      addInk(center, { soft: true });
      head.add(center);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.025), fruitMat);
        pet.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0);
        pet.rotation.z = a - Math.PI / 2;
        head.add(pet);
      }
      group.add(head);
    }
  }

  let sparkle = null;
  let sparkleBaseY = 0;
  if (ripe) {
    sparkleBaseY = key === 'sun' ? 0.85 : 0.56;
    sparkle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.065, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe88c }),
    );
    sparkle.position.set(0.14, sparkleBaseY, 0.08);
    group.add(sparkle);
  }

  return { group, sparkle, sparkleBaseY };
}

/* ------------------------------------------------------------- grid decors */

export function makeDecor3D(key, neighbors, seasonIdx, winMat) {
  const group = new THREE.Group();
  let glowDisc = null;
  let waterMesh = null;
  let animFlame = null;

  if (key === 'path') {
    const stoneMat = toonMat(seasonIdx === 3 ? '#dcdad2' : '#d6c8ae');
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 7), stoneMat);
    center.position.y = 0.025;
    center.receiveShadow = true;
    addInk(center, { soft: true });
    group.add(center);

    const arms = [
      [neighbors.n, 0, -0.3],
      [neighbors.s, 0, 0.3],
      [neighbors.w, -0.3, 0],
      [neighbors.e, 0.3, 0],
    ];
    for (const [on, ax, az] of arms) {
      if (!on) continue;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.045, 6), stoneMat);
      st.position.set(ax, 0.022, az);
      st.receiveShadow = true;
      addInk(st, { soft: true });
      group.add(st);
    }
  } else if (key === 'road_cobble') {
    const cobMat = toonMat(seasonIdx === 3 ? '#cfd4d6' : '#aba498');
    const curbMat = toonMat(seasonIdx === 3 ? '#e4e7e8' : '#d7cebe');
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.048, 0.7), cobMat);
    deck.position.y = 0.024;
    deck.receiveShadow = true;
    addInk(deck, { soft: true });
    group.add(deck);

    const armSpecs = [
      [neighbors.n, 0, -0.4, 0.66, 0.22],
      [neighbors.s, 0, 0.4, 0.66, 0.22],
      [neighbors.w, -0.4, 0, 0.22, 0.66],
      [neighbors.e, 0.4, 0, 0.22, 0.66],
    ];
    for (const [on, ax, az, bw, bd] of armSpecs) {
      if (on) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.046, bd), cobMat);
        seg.position.set(ax, 0.023, az);
        seg.receiveShadow = true;
        group.add(seg);
      } else {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(ax === 0 ? 0.68 : 0.07, 0.068, az === 0 ? 0.68 : 0.07),
          curbMat,
        );
        curb.position.set(ax * 0.9, 0.034, az * 0.9);
        addInk(curb, { soft: true });
        group.add(curb);
      }
    }
    for (const [cx, cz] of [[-0.14, -0.14], [0.14, -0.1], [-0.1, 0.14], [0.16, 0.15]]) {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.16), curbMat);
      stone.position.set(cx, 0.05, cz);
      group.add(stone);
    }
  } else if (key === 'road_dirt') {
    const dirtMat = toonMat(seasonIdx === 3 ? '#b5a896' : '#bf9769');
    const pebMat = toonMat('#9e8c76');
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.032, 9), dirtMat);
    center.position.y = 0.016;
    center.receiveShadow = true;
    group.add(center);
    for (const [on, ax, az] of [[neighbors.n, 0, -0.32], [neighbors.s, 0, 0.32], [neighbors.w, -0.32, 0], [neighbors.e, 0.32, 0]]) {
      if (!on) continue;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.03, 7), dirtMat);
      seg.position.set(ax, 0.015, az);
      seg.receiveShadow = true;
      group.add(seg);
    }
    for (const [px, pz] of [[-0.24, -0.22], [0.25, 0.21], [-0.22, 0.24]]) {
      const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), pebMat);
      peb.scale.y = 0.5;
      peb.position.set(px, 0.025, pz);
      group.add(peb);
    }
  } else if (key === 'road_boardwalk') {
    const woodMat = toonMat('#b08254');
    const postMat = toonMat('#7a5738');
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), postMat);
    frame.position.y = 0.03;
    frame.receiveShadow = true;
    group.add(frame);
    for (let i = -2; i <= 2; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.1), woodMat);
      plank.position.set(0, 0.072, i * 0.13);
      plank.receiveShadow = true;
      addInk(plank, { soft: true });
      group.add(plank);
    }
    for (const [on, ax, az, bw, bd] of [
      [neighbors.n, 0, -0.4, 0.6, 0.2],
      [neighbors.s, 0, 0.4, 0.6, 0.2],
      [neighbors.w, -0.4, 0, 0.2, 0.6],
      [neighbors.e, 0.4, 0, 0.2, 0.6],
    ]) {
      if (!on) continue;
      const ext = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.055, bd), woodMat);
      ext.position.set(ax, 0.055, az);
      ext.receiveShadow = true;
      addInk(ext, { soft: true });
      group.add(ext);
    }
    for (const [bx, bz] of [[-0.31, -0.31], [0.31, -0.31], [-0.31, 0.31], [0.31, 0.31]]) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 6), postMat);
      bol.position.set(bx, 0.08, bz);
      addInk(bol, { soft: true });
      group.add(bol);
    }
  } else if (key === 'road_brick') {
    const brickMat = toonMat(seasonIdx === 3 ? '#c48f82' : '#b86a56');
    const trimMat = toonMat(seasonIdx === 3 ? '#e4e7e8' : '#e6dcc8');
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.72), brickMat);
    base.position.y = 0.025;
    base.receiveShadow = true;
    addInk(base, { soft: true });
    group.add(base);
    for (const [on, ax, az, bw, bd] of [
      [neighbors.n, 0, -0.4, 0.66, 0.22],
      [neighbors.s, 0, 0.4, 0.66, 0.22],
      [neighbors.w, -0.4, 0, 0.22, 0.66],
      [neighbors.e, 0.4, 0, 0.22, 0.66],
    ]) {
      if (on) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.048, bd), brickMat);
        seg.position.set(ax, 0.024, az);
        seg.receiveShadow = true;
        group.add(seg);
      } else {
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(ax === 0 ? 0.72 : 0.06, 0.06, az === 0 ? 0.72 : 0.06),
          trimMat,
        );
        edge.position.set(ax * 0.88, 0.03, az * 0.88);
        group.add(edge);
      }
    }
  } else if (key === 'flowerbed') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.76), toonMat('#9c7c58'));
    box.position.y = 0.06;
    box.castShadow = true;
    box.receiveShadow = true;
    addInk(box, { soft: true });
    group.add(box);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), toonMat('#6d9b46'));
    bed.position.y = 0.11;
    group.add(bed);
    const cols = seasonIdx === 2
      ? ['#e2823c', '#e9c34a', '#d4535f']
      : seasonIdx === 3
        ? ['#eef2f4', '#b7cfe0', '#e9c34a']
        : ['#e9a8b8', '#e9c34a', '#c9b3e8'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.21 : 0.12;
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), toonMat(cols[i % cols.length]));
      fl.position.set(Math.cos(a) * r, 0.17 + (i % 2) * 0.03, Math.sin(a) * r);
      addInk(fl, { soft: true });
      group.add(fl);
    }
  } else if (key === 'tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.44, 6), toonMat('#8c6844'));
    trunk.position.y = 0.22;
    trunk.castShadow = true;
    addInk(trunk, { soft: true });
    group.add(trunk);

    const leafCol = seasonIdx === 3 ? '#d8e0d8' : seasonIdx === 2 ? '#c98842' : '#7aa856';
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), toonMat(leafCol));
    crown.position.y = 0.56;
    crown.scale.y = 0.86;
    crown.castShadow = true;
    addInk(crown, { threshold: 26, soft: true });
    group.add(crown);

    const accentCol = seasonIdx === 0 ? '#f2b8c6' : seasonIdx === 3 ? '#f4f7f8' : '#d4535f';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const f = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), toonMat(accentCol));
      f.position.set(Math.cos(a) * 0.24, 0.52 + (i % 2) * 0.1, Math.sin(a) * 0.24);
      group.add(f);
    }
  } else if (key === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 6), toonMat('#7a5738'));
    trunk.position.y = 0.17;
    trunk.castShadow = true;
    addInk(trunk, { soft: true });
    group.add(trunk);
    const pineCol = seasonIdx === 3 ? '#6d8f78' : '#4f7a53';
    for (let t = 0; t < 3; t++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3 - t * 0.065, 0.34 - t * 0.04, 7), toonMat(pineCol));
      cone.position.y = 0.42 + t * 0.22;
      cone.castShadow = true;
      addInk(cone, { soft: true });
      group.add(cone);
      if (seasonIdx === 3) {
        const snow = new THREE.Mesh(new THREE.ConeGeometry(0.24 - t * 0.055, 0.12, 7), toonMat('#f3f6f7'));
        snow.position.y = 0.5 + t * 0.22;
        group.add(snow);
      }
    }
  } else if (key === 'palm') {
    const trunkMat = toonMat('#a67e53');
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.05 - s * 0.006, 0.065 - s * 0.006, 0.22, 6), trunkMat);
      seg.position.set(s * 0.035, 0.1 + s * 0.2, 0);
      seg.rotation.z = -s * 0.08;
      seg.castShadow = true;
      addInk(seg, { soft: true });
      group.add(seg);
    }
    const frondMat = toonMat(seasonIdx === 3 ? '#88ab82' : '#6ea64d');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.11), frondMat);
      frond.position.set(0.11 + Math.cos(a) * 0.18, 0.84, Math.sin(a) * 0.18);
      frond.rotation.y = -a;
      frond.rotation.z = -0.35;
      frond.castShadow = true;
      addInk(frond, { soft: true });
      group.add(frond);
    }
    for (let c = 0; c < 2; c++) {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.042, 5, 4), toonMat('#7a5330'));
      nut.position.set(0.08 + c * 0.06, 0.77, c * 0.05 - 0.02);
      group.add(nut);
    }
  } else if (key === 'hedge') {
    const leafMat = toonMat(seasonIdx === 3 ? '#b7cbb8' : seasonIdx === 2 ? '#8b9e56' : '#689949');
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.56), leafMat);
    center.position.y = 0.18;
    center.castShadow = true;
    center.receiveShadow = true;
    addInk(center, { soft: true });
    group.add(center);
    for (const [on, ax, az, bw, bd] of [
      [neighbors.n, 0, -0.35, 0.52, 0.3],
      [neighbors.s, 0, 0.35, 0.52, 0.3],
      [neighbors.w, -0.35, 0, 0.3, 0.52],
      [neighbors.e, 0.35, 0, 0.3, 0.52],
    ]) {
      if (!on) continue;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.34, bd), leafMat);
      arm.position.set(ax, 0.17, az);
      arm.castShadow = true;
      addInk(arm, { soft: true });
      group.add(arm);
    }
    if (seasonIdx <= 1) {
      for (const [fx, fz] of [[-0.14, 0.12], [0.15, -0.1]]) {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04, 0), toonMat('#e9a8b8'));
        fl.position.set(fx, 0.37, fz);
        group.add(fl);
      }
    }
  } else if (key === 'fence_wood') {
    const woodMat = toonMat('#efe5d2');
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.11), woodMat);
    post.position.y = 0.18;
    post.castShadow = true;
    addInk(post, { soft: true });
    group.add(post);
    const armDirs = [
      [neighbors.n, 0, -0.25, 0.05, 0.5],
      [neighbors.s, 0, 0.25, 0.05, 0.5],
      [neighbors.w, -0.25, 0, 0.5, 0.05],
      [neighbors.e, 0.25, 0, 0.5, 0.05],
    ];
    let any = false;
    for (const [on, ax, az, rw, rd] of armDirs) {
      if (!on) continue;
      any = true;
      for (const ry of [0.12, 0.26]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.045, rd), woodMat);
        rail.position.set(ax, ry, az);
        addInk(rail, { soft: true });
        group.add(rail);
      }
      const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), woodMat);
      midPost.position.set(ax * 1.4, 0.16, az * 1.4);
      addInk(midPost, { soft: true });
      group.add(midPost);
    }
    if (!any) {
      for (const ry of [0.12, 0.26]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.05), woodMat);
        rail.position.y = ry;
        addInk(rail, { soft: true });
        group.add(rail);
      }
    }
  } else if (key === 'lantern') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.08, 6), toonMat('#8e8578'));
    base.position.y = 0.04;
    addInk(base, { soft: true });
    group.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.58, 6), toonMat('#5e5245'));
    post.position.y = 0.36;
    post.castShadow = true;
    addInk(post, { soft: true });
    group.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), winMat);
    lamp.position.y = 0.7;
    addInk(lamp, { soft: true });
    group.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.09, 4), toonMat('#5e5245'));
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 0.82;
    group.add(cap);

    glowDisc = makeGlowDisc(1.1);
    glowDisc.position.y = 0.025;
    group.add(glowDisc);
  } else if (key === 'campfire') {
    const stoneMat = toonMat('#9e9588');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), stoneMat);
      st.scale.y = 0.65;
      st.position.set(Math.cos(a) * 0.23, 0.04, Math.sin(a) * 0.23);
      addInk(st, { soft: true });
      group.add(st);
    }
    const logMat = toonMat('#6e4e34');
    for (const rot of [0.4, -0.4, 1.5]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 5), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = rot;
      log.position.y = 0.05;
      group.add(log);
    }
    animFlame = new THREE.Group();
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), new THREE.MeshBasicMaterial({ color: 0xf47b35 }));
    f1.position.y = 0.16;
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), new THREE.MeshBasicMaterial({ color: 0xffd55a }));
    f2.position.set(0.02, 0.17, 0.01);
    animFlame.add(f1, f2);
    group.add(animFlame);

    glowDisc = makeGlowDisc(1.25, 0xffaa44);
    glowDisc.position.y = 0.03;
    group.add(glowDisc);
  } else if (key === 'bench') {
    const woodMat = toonMat('#a67b52');
    for (const lx of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.24), toonMat('#6e5c4c'));
      leg.position.set(lx, 0.08, 0);
      group.add(leg);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.24), woodMat);
    seat.position.set(0, 0.17, 0);
    seat.castShadow = true;
    addInk(seat, { soft: true });
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.045), woodMat);
    back.position.set(0, 0.28, -0.1);
    back.rotation.x = -0.14;
    back.castShadow = true;
    addInk(back, { soft: true });
    group.add(back);
  } else if (key === 'picnic') {
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.02, 0.68), toonMat('#e27362'));
    cloth.position.y = 0.01;
    addInk(cloth, { soft: true });
    group.add(cloth);
    const woodMat = toonMat('#a67b52');
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.3), woodMat);
    top.position.y = 0.2;
    top.castShadow = true;
    addInk(top, { soft: true });
    group.add(top);
    for (const bx of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.19, 0.24), toonMat('#7a5738'));
      leg.position.set(bx, 0.1, 0);
      group.add(leg);
    }
    for (const bz of [-0.22, 0.22]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.1), woodMat);
      bench.position.set(0, 0.11, bz);
      group.add(bench);
    }
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.11), toonMat('#cfa162'));
    basket.position.set(0.08, 0.26, 0);
    addInk(basket, { soft: true });
    group.add(basket);
  } else if (key === 'gazebo') {
    const woodMat = toonMat('#9c7c58');
    for (const px of [-0.28, 0.28]) {
      for (const pz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.055), woodMat);
        post.position.set(px, 0.28, pz);
        post.castShadow = true;
        addInk(post, { soft: true });
        group.add(post);
      }
    }
    for (const bx of [-0.28, 0, 0.28]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.64), woodMat);
      beam.position.set(bx, 0.58, 0);
      addInk(beam, { soft: true });
      group.add(beam);
    }
    const vine = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.54), toonMat('#6d9b46'));
    vine.position.y = 0.63;
    addInk(vine, { soft: true });
    group.add(vine);
    for (let f = 0; f < 5; f++) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), toonMat(f % 2 === 0 ? '#e9a8b8' : '#e9c34a'));
      fl.position.set((f - 2) * 0.13, 0.67, (f % 2 === 0 ? 0.18 : -0.18));
      group.add(fl);
    }
  } else if (key === 'statue') {
    const stoneMat = toonMat('#d5ccbc');
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), stoneMat);
    plinth.position.y = 0.08;
    plinth.castShadow = true;
    addInk(plinth, { soft: true });
    group.add(plinth);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 8), stoneMat);
    ped.position.y = 0.33;
    addInk(ped, { soft: true });
    group.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.09, 0.08, 8), stoneMat);
    bowl.position.y = 0.52;
    addInk(bowl, { soft: true });
    group.add(bowl);
    const figure = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), toonMat('#e9c34a'));
    figure.position.y = 0.66;
    addInk(figure, { soft: true });
    group.add(figure);
  } else if (key === 'well_decor') {
    const stoneMat = toonMat('#cfc6b6');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.26, 8), stoneMat);
    base.position.y = 0.13;
    base.castShadow = true;
    addInk(base, { soft: true });
    group.add(base);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 8), toonMat('#7cb8cb'));
    water.position.y = 0.24;
    group.add(water);
    for (const px of [-0.19, 0.19]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), toonMat('#8c6844'));
      p.position.set(px, 0.4, 0);
      group.add(p);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.19, 4), toonMat('#b8684a'));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.64;
    addInk(roof, { soft: true });
    group.add(roof);
  } else if (key === 'boulder') {
    const rockMat = toonMat(seasonIdx === 3 ? '#c6ccd0' : '#a8a296');
    for (const [rx, rz, r] of [[-0.14, 0.06, 0.19], [0.16, -0.08, 0.14], [0.06, 0.18, 0.1]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
      rock.scale.y = 0.72;
      rock.position.set(rx, r * 0.45, rz);
      rock.castShadow = true;
      addInk(rock, { soft: true });
      group.add(rock);
    }
    const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), toonMat('#6d9b46'));
    fern.position.set(0.02, 0.06, -0.15);
    group.add(fern);
  } else if (key === 'signpost') {
    const woodMat = toonMat('#8c6844');
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.56, 6), woodMat);
    post.position.y = 0.28;
    post.castShadow = true;
    addInk(post, { soft: true });
    group.add(post);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.035), toonMat('#dfc496'));
    b1.position.set(0.08, 0.48, 0);
    b1.rotation.y = 0.2;
    addInk(b1, { soft: true });
    group.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.035), toonMat('#dfc496'));
    b2.position.set(-0.07, 0.36, 0.02);
    b2.rotation.y = -0.35;
    addInk(b2, { soft: true });
    group.add(b2);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), winMat);
    lamp.position.set(0, 0.6, 0);
    group.add(lamp);
    glowDisc = makeGlowDisc(0.85);
    glowDisc.position.y = 0.025;
    group.add(glowDisc);
  } else if (key === 'haystack') {
    const hayMat = toonMat('#e2c06e');
    for (const [hx, hy, hz, ry] of [[-0.14, 0.1, 0.04, 0], [0.14, 0.1, -0.05, 0.3], [0, 0.26, 0, -0.2]]) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8), hayMat);
      bale.rotation.z = Math.PI / 2;
      bale.rotation.y = ry;
      bale.position.set(hx, hy, hz);
      bale.castShadow = true;
      addInk(bale, { soft: true });
      group.add(bale);
    }
  } else if (key === 'brook') {
    const wMat = toonMat(seasonIdx === 3 ? '#b8d4e3' : '#7cb8cb', { transparent: true, opacity: 0.88 });
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.64), wMat);
    center.position.y = 0.015;
    group.add(center);
    waterMesh = center;

    const stoneMat = toonMat('#b6ac99');
    for (const [sx, sz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
      const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), stoneMat);
      peb.scale.y = 0.55;
      peb.position.set(sx, 0.045, sz);
      group.add(peb);
    }

    const arms = [
      [neighbors.n, 0, -0.34, 0.54, 0.32],
      [neighbors.s, 0, 0.34, 0.54, 0.32],
      [neighbors.w, -0.34, 0, 0.32, 0.54],
      [neighbors.e, 0.34, 0, 0.32, 0.54],
    ];
    for (const [on, ax, az, bw, bd] of arms) {
      if (!on) continue;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.058, bd), wMat);
      seg.position.set(ax, 0.015, az);
      group.add(seg);
    }
  }

  return { group, glowDisc, waterMesh, animFlame };
}

/* --------------------------------------------------------------- buildings */

function addSnowRoofCap(group, y, w, d) {
  const cap = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.64, 0.24, 4), toonMat('#f3f6f7'));
  cap.rotation.y = Math.PI / 4;
  cap.scale.set(w, 1, d);
  cap.position.y = y;
  cap.visible = false;
  addInk(cap, { soft: true });
  group.add(cap);
  return cap;
}

export function makeBuilding3D(type, slotId, level, isMerged, winMat, ghost = false) {
  const group = new THREE.Group();
  const baseMat = (c) => toonMat(c, ghost ? { transparent: true, opacity: 0.55 } : {});

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.6, 0.05, 10),
    baseMat('#c7a77e'),
  );
  pad.position.y = 0.025;
  pad.receiveShadow = true;
  if (!ghost) addInk(pad, { soft: true });
  group.add(pad);

  const anim = { type, slotId, doors: [] };
  const addDoor = (mat, x, y, z, w, h, d = 0.04) => {
    const pivot = makeSwingDoor(mat, w, h, d);
    pivot.position.set(x - w * 0.5, y, z);
    group.add(pivot);
    anim.doors.push(pivot);
    return pivot;
  };
  let snowCap = null;
  let glowDisc = null;

  if (type === 'barn') {
    const bw = level >= 3 ? 0.94 : level >= 2 ? 0.88 : 0.84;
    const bh = level >= 3 ? 0.68 : level >= 2 ? 0.62 : 0.56;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.72), baseMat('#c9795d'));
    body.position.y = 0.04 + bh * 0.5;
    body.castShadow = !ghost;
    body.receiveShadow = true;
    if (!ghost) addInk(body);
    group.add(body);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.6, 0.44, 4), baseMat('#a85845'));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(bw / 0.74, 1, 0.98);
    roof.position.y = bh + 0.25;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, bh + 0.4, bw * 1.15, 0.88);

    addDoor(baseMat('#f6ecdc'), 0, 0.21, 0.37, 0.32, 0.34);

    if (!ghost) {
      const braceMat = baseMat('#f6ecdc');
      for (const rot of [-0.72, 0.72]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.35, 0.02), braceMat);
        brace.position.set(0, 0.21, 0.4);
        brace.rotation.z = rot;
        group.add(brace);
      }
    }

    const loft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.04), ghost ? baseMat('#ffe28a') : winMat);
    loft.position.set(0, bh + 0.04, 0.34);
    group.add(loft);

    // Lv2: Attached cylindrical grain silo
    if (level >= 2) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.78, 8), baseMat('#efe2c8'));
      silo.position.set(0.46, 0.43, -0.14);
      silo.castShadow = !ghost;
      if (!ghost) addInk(silo, { soft: true });
      group.add(silo);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), baseMat('#c9795d'));
      dome.position.set(0.46, 0.82, -0.14);
      if (!ghost) addInk(dome, { soft: true });
      group.add(dome);
    }
    // Lv3: Twin silo + roof cupola + front porch awning
    if (level >= 3) {
      const silo2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.72, 8), baseMat('#efe2c8'));
      silo2.position.set(-0.46, 0.4, -0.14);
      silo2.castShadow = !ghost;
      if (!ghost) addInk(silo2, { soft: true });
      group.add(silo2);
      const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), baseMat('#c9795d'));
      dome2.position.set(-0.46, 0.76, -0.14);
      if (!ghost) addInk(dome2, { soft: true });
      group.add(dome2);
      const cupola = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), baseMat('#f6ecdc'));
      cupola.position.y = bh + 0.48;
      if (!ghost) addInk(cupola, { soft: true });
      group.add(cupola);
      const cupRoof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 4), baseMat('#a85845'));
      cupRoof.rotation.y = Math.PI / 4;
      cupRoof.position.y = bh + 0.64;
      group.add(cupRoof);
    }
  } else if (type === 'mill') {
    const th = level >= 3 ? 1.24 : level >= 2 ? 1.1 : 0.98;
    if (level >= 2) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.34, 8), baseMat('#c7beae'));
      base.position.y = 0.2;
      base.castShadow = !ghost;
      if (!ghost) addInk(base);
      group.add(base);
    }
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, th, 8), baseMat('#f0e3c7'));
    tower.position.y = 0.04 + th * 0.5;
    tower.castShadow = !ghost;
    tower.receiveShadow = true;
    if (!ghost) addInk(tower);
    group.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(level >= 3 ? 0.36 : 0.33, 0.4, 8), baseMat(level >= 3 ? '#b76f50' : '#9c7c58'));
    cap.position.y = th + 0.22;
    cap.castShadow = !ghost;
    if (!ghost) addInk(cap);
    group.add(cap);
    if (!ghost) {
      snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.22, 8), toonMat('#f3f6f7'));
      snowCap.position.y = th + 0.32;
      snowCap.visible = false;
      addInk(snowCap, { soft: true });
      group.add(snowCap);
    }

    if (level >= 2) {
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.06, 8), baseMat('#8c6945'));
      gallery.position.y = th * 0.6;
      if (!ghost) addInk(gallery, { soft: true });
      group.add(gallery);
    }
    if (level >= 3) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.44), baseMat('#dfd3bd'));
      wing.position.set(0.36, 0.23, -0.08);
      wing.castShadow = !ghost;
      if (!ghost) addInk(wing);
      group.add(wing);
      const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.24, 4), baseMat('#b76f50'));
      wingRoof.rotation.y = Math.PI / 4;
      wingRoof.position.set(0.36, 0.54, -0.08);
      group.add(wingRoof);
    }

    addDoor(baseMat('#a0724c'), 0, 0.17, 0.36, 0.18, 0.28, 0.05);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), ghost ? baseMat('#ffe28a') : winMat);
    win.position.set(0, th * 0.58, 0.29);
    group.add(win);

    const hub = new THREE.Group();
    hub.position.set(0, th * 0.88, 0.3);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6), baseMat('#8c6945'));
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);

    const woodMat = baseMat('#8c6945');
    const sailMat = baseMat('#fbf5e7');
    const sailCount = level >= 3 ? 6 : 4;
    const sailLen = level >= 2 ? 0.64 : 0.56;
    for (let i = 0; i < sailCount; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI * 2) / sailCount;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.035, sailLen, 0.03), woodMat);
      spar.position.y = sailLen * 0.5;
      arm.add(spar);
      const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.15, sailLen * 0.72, 0.015), sailMat);
      canvas.position.set(0.09, sailLen * 0.6, 0.01);
      if (!ghost) addInk(canvas, { soft: true });
      arm.add(canvas);
      hub.add(arm);
    }
    group.add(hub);
    anim.sails = hub;
  } else if (type === 'bakery') {
    const h1 = level >= 2 ? 0.44 : 0.52;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, h1, 0.68), baseMat('#eed9b4'));
    body.position.y = 0.04 + h1 * 0.5;
    body.castShadow = !ghost;
    body.receiveShadow = true;
    if (!ghost) addInk(body);
    group.add(body);

    let topY = 0.04 + h1;
    if (level >= 2) {
      const h2 = level >= 3 ? 0.42 : 0.32;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.78, h2, 0.62), baseMat('#f6ebd4'));
      upper.position.y = topY + h2 * 0.5;
      upper.castShadow = !ghost;
      if (!ghost) addInk(upper);
      group.add(upper);
      for (const tx of [-0.36, 0, 0.36]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.04, h2, 0.64), baseMat('#8c6844'));
        beam.position.set(tx, topY + h2 * 0.5, 0);
        group.add(beam);
      }
      topY += h2;
    }

    const roofGeom = new THREE.ConeGeometry(0.66, 0.4, 4);
    roofGeom.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeom, baseMat('#c97855'));
    roof.scale.set(1.06, 1, 0.9);
    roof.position.y = topY + 0.2;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, topY + 0.32, 0.95, 0.8);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.15), baseMat('#c9866a'));
    chim.position.set(0.24, topY + 0.22, -0.14);
    if (!ghost) addInk(chim);
    group.add(chim);

    if (level >= 2) {
      const oven = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.28, 7), baseMat('#c9866a'));
      oven.position.set(-0.44, 0.18, -0.06);
      if (!ghost) addInk(oven, { soft: true });
      group.add(oven);
    }
    if (level >= 3) {
      const chim2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.13), baseMat('#c9866a'));
      chim2.position.set(-0.22, topY + 0.2, 0.1);
      if (!ghost) addInk(chim2, { soft: true });
      group.add(chim2);
      const cart = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), baseMat('#b98c65'));
      cart.position.set(-0.2, 0.11, 0.45);
      if (!ghost) addInk(cart, { soft: true });
      group.add(cart);
    }

    addDoor(baseMat('#9f7048'), -0.2, 0.19, 0.35, 0.2, 0.32);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.04), ghost ? baseMat('#ffe28a') : winMat);
    win.position.set(0.16, 0.28, 0.35);
    group.add(win);

    for (let i = 0; i < (level >= 2 ? 5 : 4); i++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.04, 0.2),
        baseMat(i % 2 === 0 ? '#e0b072' : '#fbf5e7'),
      );
      strip.position.set((level >= 2 ? -0.02 : 0.03) + i * 0.085, 0.42, 0.42);
      strip.rotation.x = 0.38;
      group.add(strip);
    }

    if (!ghost) {
      const smoke = [];
      const smokeMat = toonMat('#faf6ee', { transparent: true, opacity: 0.65 });
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 0), smokeMat);
        group.add(s);
        smoke.push({ mesh: s, phaseOffset: i / 3 });
      }
      anim.smoke = smoke;
    }
  } else if (type === 'coop') {
    const stiltMat = baseMat('#8c6844');
    for (const sx of [-0.24, 0.24]) {
      for (const sz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.05), stiltMat);
        leg.position.set(sx, 0.09, sz);
        group.add(leg);
      }
    }
    const cw = level >= 2 ? 0.72 : 0.58;
    const ch = level >= 3 ? 0.52 : level >= 2 ? 0.44 : 0.36;
    const body = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.52), baseMat('#c99f72'));
    body.position.y = 0.14 + ch * 0.5;
    body.castShadow = !ghost;
    body.receiveShadow = true;
    if (!ghost) addInk(body);
    group.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(cw * 0.8, 0.3, 4), baseMat('#9f6948'));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.14 + ch + 0.15;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, 0.14 + ch + 0.23, cw * 1.15, 0.68);

    if (level >= 2) {
      // Fenced chicken run out front
      for (const fx of [-0.38, 0.38]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), stiltMat);
        p.position.set(fx, 0.12, 0.44);
        group.add(p);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.03), stiltMat);
      rail.position.set(0, 0.18, 0.44);
      group.add(rail);
    }
    if (level >= 3) {
      const nestBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.28), baseMat('#dfb886'));
      nestBox.position.set(-0.44, 0.26, 0);
      if (!ghost) addInk(nestBox, { soft: true });
      group.add(nestBox);
    }

    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.04), baseMat('#5b4330'));
    hole.position.set(0, 0.28, 0.27);
    group.add(hole);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.28), baseMat('#a87d52'));
    ramp.position.set(0, 0.11, 0.36);
    ramp.rotation.x = 0.55;
    group.add(ramp);

    if (!ghost) {
      const chickens = [];
      const nChick = level >= 3 ? 5 : level >= 2 ? 4 : 3;
      for (let i = 0; i < nChick; i++) {
        const chMesh = new THREE.Group();
        const col = i === 1 ? '#e2b77d' : i === 4 ? '#c96f4a' : '#fbf6ea';
        const cb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), toonMat(col));
        cb.scale.set(1.2, 0.9, 0.9);
        cb.position.y = 0.065;
        cb.castShadow = true;
        addInk(cb, { soft: true });
        chMesh.add(cb);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 5), toonMat(col));
        head.position.set(0.06, 0.115, 0);
        chMesh.add(head);
        const comb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.02), toonMat('#d4535f'));
        comb.position.set(0.06, 0.155, 0);
        chMesh.add(comb);
        group.add(chMesh);
        chickens.push({ group: chMesh, head, idx: i });
      }
      anim.chickens = chickens;
    }
  } else if (type === 'apiary') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.64), baseMat('#b98c65'));
    deck.position.set(0, 0.05, 0);
    deck.receiveShadow = true;
    if (!ghost) addInk(deck, { soft: true });
    group.add(deck);

    const hiveCount = level >= 3 ? 5 : level >= 2 ? 4 : 3;
    for (let h = 0; h < hiveCount; h++) {
      const hx = (h - (hiveCount - 1) / 2) * (hiveCount >= 5 ? 0.18 : 0.22);
      const hz = h >= 3 ? 0.08 : -0.06;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22 + (h === 1 ? 0.06 : 0), 0.16), baseMat(h % 2 === 1 ? '#f0cf6e' : '#f4e4b8'));
      box.position.set(hx, 0.19, hz);
      box.castShadow = !ghost;
      if (!ghost) addInk(box, { soft: true });
      group.add(box);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 4), baseMat('#c98652'));
      cap.rotation.y = Math.PI / 4;
      cap.position.set(hx, h === 1 ? 0.36 : 0.33, hz);
      if (!ghost) addInk(cap, { soft: true });
      group.add(cap);
    }

    if (level >= 2) {
      for (const px of [-0.38, 0.38]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.045), baseMat('#8c6844'));
        post.position.set(px, 0.32, -0.2);
        group.add(post);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.38), baseMat(level >= 3 ? '#e6be53' : '#9c7c58'));
      roof.position.set(0, 0.62, -0.1);
      roof.rotation.x = 0.14;
      if (!ghost) addInk(roof, { soft: true });
      group.add(roof);
    }
    if (level >= 3) {
      const honeyStand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.18), baseMat('#d9a84e'));
      honeyStand.position.set(0.32, 0.16, 0.22);
      if (!ghost) addInk(honeyStand, { soft: true });
      group.add(honeyStand);
    }

    const planter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.14), baseMat('#8a6544'));
    planter.position.set(-0.08, 0.1, 0.2);
    group.add(planter);
    for (let f = 0; f < 4; f++) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04, 0), baseMat(f % 2 === 0 ? '#e9c34a' : '#d4535f'));
      fl.position.set(-0.22 + f * 0.1, 0.16, 0.2);
      group.add(fl);
    }

    if (!ghost) {
      const bees = [];
      const beeMat = toonMat('#f2c84b');
      const nBees = level >= 3 ? 8 : level >= 2 ? 6 : 4;
      for (let i = 0; i < nBees; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), beeMat);
        group.add(b);
        bees.push({ mesh: b, ph: i * 1.1, r: 0.24 + (i % 3) * 0.08 });
      }
      anim.bees = bees;
    }
  } else if (type === 'greenhouse') {
    const frameMat = baseMat('#f4ead5');
    const glassMat = toonMat('#bfe2de', { transparent: true, opacity: ghost ? 0.35 : 0.56 });

    const gw = level >= 3 ? 0.98 : 0.88;
    const gh = level >= 2 ? 0.54 : 0.44;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.06, 0.12, 0.82), baseMat('#a89e8c'));
    curb.position.y = 0.08;
    curb.castShadow = !ghost;
    curb.receiveShadow = true;
    if (!ghost) addInk(curb);
    group.add(curb);

    const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 0.74), glassMat);
    glassWalls.position.y = 0.14 + gh * 0.5;
    if (!ghost) addInk(glassWalls, { soft: true });
    group.add(glassWalls);

    const roofGeom = new THREE.ConeGeometry(0.7, 0.38, 4);
    roofGeom.rotateY(Math.PI / 4);
    const glassRoof = new THREE.Mesh(roofGeom, glassMat);
    glassRoof.scale.set(gw / 0.78, 1, 0.92);
    glassRoof.position.y = 0.14 + gh + 0.18;
    if (!ghost) addInk(glassRoof, { soft: true });
    group.add(glassRoof);

    if (level >= 2) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
      dome.position.y = 0.14 + gh + 0.24;
      if (!ghost) addInk(dome, { soft: true });
      group.add(dome);
    }
    if (level >= 3) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.42), glassMat);
      wing.position.set(0.52, 0.31, 0);
      if (!ghost) addInk(wing, { soft: true });
      group.add(wing);
      const indoorTree = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), baseMat('#6d9b46'));
      indoorTree.position.set(0, 0.36, 0);
      group.add(indoorTree);
    }

    for (const mx of [-gw * 0.48, gw * 0.48]) {
      for (const mz of [-0.36, 0.36]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, gh + 0.04, 0.05), frameMat);
        post.position.set(mx, 0.15 + gh * 0.5, mz);
        group.add(post);
      }
    }

    const bedMat = baseMat('#6d9b46');
    for (const bz of [-0.15, 0.15]) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.16), bedMat);
      bed.position.set(0, 0.2, bz);
      group.add(bed);
    }
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), ghost ? baseMat('#ffe28a') : winMat);
    lantern.position.set(0, 0.52, 0);
    group.add(lantern);
  } else if (type === 'dairy') {
    const dw = level >= 2 ? 0.92 : 0.84;
    const dh = level >= 3 ? 0.58 : level >= 2 ? 0.52 : 0.46;
    const body = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.68), baseMat('#f1eadc'));
    body.position.y = 0.04 + dh * 0.5;
    body.castShadow = !ghost;
    body.receiveShadow = true;
    if (!ghost) addInk(body);
    group.add(body);

    const roofGeom = new THREE.ConeGeometry(0.68, 0.38, 4);
    roofGeom.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeom, baseMat('#728ea3'));
    roof.scale.set(dw / 0.78, 1, 0.92);
    roof.position.y = 0.04 + dh + 0.19;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, 0.04 + dh + 0.3, dw * 1.12, 0.82);

    if (level >= 2) {
      const porch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.38), baseMat('#efe2c8'));
      porch.position.set(0.46, 0.2, -0.08);
      if (!ghost) addInk(porch, { soft: true });
      group.add(porch);
    }
    if (level >= 3) {
      const bellGable = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.2), baseMat('#f1eadc'));
      bellGable.position.y = dh + 0.4;
      if (!ghost) addInk(bellGable, { soft: true });
      group.add(bellGable);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), baseMat('#b8a894'));
      chim.position.set(-0.24, dh + 0.3, -0.14);
      group.add(chim);
    }

    addDoor(baseMat('#9c7c58'), -0.14, 0.19, 0.35, 0.24, 0.3);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.04), ghost ? baseMat('#ffe28a') : winMat);
    win.position.set(0.2, 0.3, 0.35);
    group.add(win);

    for (let i = 0; i < (level >= 2 ? 3 : 2); i++) {
      const churn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.16, 7), baseMat('#d7dde0'));
      churn.position.set(0.14 + i * 0.13, 0.12, 0.44);
      if (!ghost) addInk(churn, { soft: true });
      group.add(churn);
    }
  } else if (type === 'orchard') {
    const oh = level >= 3 ? 0.62 : level >= 2 ? 0.54 : 0.48;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, oh, 0.64), baseMat('#c28c63'));
    body.position.y = 0.04 + oh * 0.5;
    body.castShadow = !ghost;
    body.receiveShadow = true;
    if (!ghost) addInk(body);
    group.add(body);

    const roofGeom = new THREE.ConeGeometry(0.66, 0.4, 4);
    roofGeom.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeom, baseMat('#a95f4a'));
    roof.scale.set(1.08, 1, 0.9);
    roof.position.y = 0.04 + oh + 0.2;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, 0.04 + oh + 0.32, 0.94, 0.8);

    const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), baseMat('#8a603e'));
    vat.position.set(0.22, 0.15, 0.4);
    if (!ghost) addInk(vat, { soft: true });
    group.add(vat);

    if (level >= 2) {
      const vat2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 8), baseMat('#8a603e'));
      vat2.position.set(0.46, 0.15, 0.22);
      if (!ghost) addInk(vat2, { soft: true });
      group.add(vat2);
    }
    if (level >= 3) {
      const still = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), baseMat('#d99a4a'));
      still.position.set(-0.44, 0.22, 0.05);
      if (!ghost) addInk(still, { soft: true });
      group.add(still);
    }

    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), baseMat('#b98c65'));
    crate.position.set(-0.2, 0.1, 0.4);
    group.add(crate);
    for (let a = 0; a < 3; a++) {
      const apple = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), baseMat('#d4535f'));
      apple.position.set(-0.25 + a * 0.055, 0.18, 0.4);
      group.add(apple);
    }
  } else if (type === 'boathouse') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.84), baseMat('#9c7c58'));
    deck.position.y = 0.06;
    deck.receiveShadow = true;
    if (!ghost) addInk(deck, { soft: true });
    group.add(deck);

    const ch = level >= 3 ? 0.58 : level >= 2 ? 0.5 : 0.42;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.68, ch, 0.58), baseMat('#8ab0c2'));
    cabin.position.set(0, 0.1 + ch * 0.5, -0.06);
    cabin.castShadow = !ghost;
    if (!ghost) addInk(cabin);
    group.add(cabin);

    const roofGeom = new THREE.ConeGeometry(0.56, 0.32, 4);
    roofGeom.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeom, baseMat('#617d8c'));
    roof.scale.set(1.08, 1, 0.92);
    roof.position.set(0, 0.1 + ch + 0.16, -0.06);
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (!ghost) snowCap = addSnowRoofCap(group, 0.1 + ch + 0.25, 0.82, 0.72);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.04), ghost ? baseMat('#ffe28a') : winMat);
    win.position.set(0, 0.34, 0.24);
    group.add(win);

    const boat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.16), baseMat('#c9945d'));
    boat.position.set(0, 0.12, 0.38);
    if (!ghost) addInk(boat, { soft: true });
    group.add(boat);

    if (level >= 2) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.44, 5), baseMat('#8c6844'));
      mast.position.set(0.02, 0.34, 0.38);
      group.add(mast);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), baseMat('#fbf5e7'));
      sail.position.set(0.08, 0.38, 0.38);
      group.add(sail);
    }
    if (level >= 3) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 7), baseMat('#f4e8d2'));
      turret.position.set(0.32, 0.72, -0.18);
      if (!ghost) addInk(turret, { soft: true });
      group.add(turret);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 7), ghost ? baseMat('#ffe28a') : winMat);
      lamp.position.set(0.32, 0.94, -0.18);
      group.add(lamp);
    }
  } else if (type === 'belltower') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, level >= 2 ? 0.26 : 0.14, 0.72), baseMat('#d5ccbc'));
    plinth.position.y = level >= 2 ? 0.16 : 0.11;
    plinth.receiveShadow = true;
    if (!ghost) addInk(plinth);
    group.add(plinth);

    const postH = level >= 3 ? 0.88 : level >= 2 ? 0.78 : 0.68;
    const postMat = baseMat('#9c7c58');
    for (const px of [-0.22, 0.22]) {
      for (const pz of [-0.22, 0.22]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, postH, 0.07), postMat);
        post.position.set(px, (level >= 2 ? 0.28 : 0.18) + postH * 0.5, pz);
        post.castShadow = !ghost;
        if (!ghost) addInk(post, { soft: true });
        group.add(post);
      }
    }

    const bell = new THREE.Mesh(new THREE.ConeGeometry(level >= 2 ? 0.16 : 0.14, 0.22, 8), baseMat('#e2b84a'));
    bell.position.y = (level >= 2 ? 0.28 : 0.18) + postH * 0.66;
    if (!ghost) addInk(bell, { soft: true });
    group.add(bell);
    anim.bell = bell;

    const roofY = (level >= 2 ? 0.28 : 0.18) + postH + 0.18;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.4, 4), baseMat('#b8684a'));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = roofY;
    roof.castShadow = !ghost;
    if (!ghost) addInk(roof);
    group.add(roof);
    if (level >= 3) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 4), baseMat('#d79b3f'));
      spire.rotation.y = Math.PI / 4;
      spire.position.y = roofY + 0.34;
      if (!ghost) addInk(spire, { soft: true });
      group.add(spire);
    }
    if (!ghost) snowCap = addSnowRoofCap(group, roofY + 0.11, 0.74, 0.74);
  }

  // Upgrade level details (Lv 2 stone trim + planter; Lv 3 golden weathervane / spire)
  if (!ghost && level >= 2) {
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.07, 10), baseMat('#d5ccbc'));
    trim.position.y = 0.06;
    addInk(trim, { soft: true });
    group.add(trim);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.1), baseMat('#6d9b46'));
    box.position.set(0, 0.1, 0.44);
    group.add(box);
  }
  if (!ghost && level >= 3) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 5), baseMat('#d79b3f'));
    mast.position.y = type === 'mill' || type === 'belltower' ? 1.66 : 1.24;
    group.add(mast);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), baseMat('#f5cb5c'));
    star.position.y = mast.position.y + 0.14;
    addInk(star, { soft: true });
    group.add(star);
  }
  if (!ghost && isMerged) {
    const canopy = makeAwning(0.62, 0.22, baseMat('#c9795d'), baseMat('#f6ecdc'));
    canopy.position.set(0, 0.66, 0.4);
    group.add(canopy);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), baseMat('#e7bc63'));
    banner.position.set(0, 0.56, 0.43);
    addInk(banner, { soft: true });
    group.add(banner);
    for (const x of [-0.24, 0.24]) {
      const lantern = makeLantern(baseMat('#e7bc63'));
      lantern.position.set(x, 0.38, 0.43);
      group.add(lantern);
    }
  }

  if (!ghost && ['bakery', 'dairy', 'coop', 'belltower'].includes(type)) {
    const awning = makeCurvedAwning(0.42, 0.13, baseMat('#a85845'), baseMat('#f6ecdc'));
    awning.position.set(type === 'bakery' || type === 'dairy' ? -0.18 : 0, 0.42, 0.43);
    group.add(awning);
  }
  if (!ghost && ['bakery', 'dairy', 'greenhouse', 'boathouse'].includes(type)) {
    const vine = makeVine(0.42, baseMat('#6f9658'), baseMat('#6e553e'));
    vine.position.set(0.3, 0.08, 0.37);
    group.add(vine);
  }

  if (!ghost) {
    glowDisc = makeGlowDisc(0.95);
    glowDisc.position.y = 0.055;
    group.add(glowDisc);
  }

  return { group, anim, snowCap, glowDisc };
}

/* ----------------------------------------------------------- upgrade props */

export function makeUpgradeProp3D(id) {
  const g = new THREE.Group();
  const anim = {};

  if (id === 'well') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.28, 8), toonMat('#cfc6b6'));
    base.position.y = 0.14;
    base.castShadow = true;
    addInk(base, { soft: true });
    g.add(base);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 8), toonMat('#7cb8cb'));
    water.position.y = 0.25;
    g.add(water);
    for (const px of [-0.2, 0.2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), toonMat('#8c6844'));
      p.position.set(px, 0.42, 0);
      g.add(p);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 4), toonMat('#b8684a'));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.68;
    addInk(roof, { soft: true });
    g.add(roof);
  } else if (id === 'barrel') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.32, 8), toonMat('#9c744c'));
    barrel.position.y = 0.16;
    barrel.castShadow = true;
    addInk(barrel, { soft: true });
    g.add(barrel);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.04, 8), toonMat('#665a4e'));
    hoop.position.y = 0.24;
    g.add(hoop);
    const topWater = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 8), toonMat('#7cb8cb'));
    topWater.position.y = 0.32;
    g.add(topWater);
  } else if (id === 'scarecrow') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.56, 5), toonMat('#8c6844'));
    post.position.y = 0.28;
    post.castShadow = true;
    g.add(post);
    const arms = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), toonMat('#8c6844'));
    arms.position.y = 0.42;
    g.add(arms);
    const coat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 6), toonMat('#728ea3'));
    coat.position.y = 0.36;
    addInk(coat, { soft: true });
    g.add(coat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), toonMat('#e2b144'));
    head.position.y = 0.56;
    addInk(head, { soft: true });
    g.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 7), toonMat('#b88948'));
    hat.position.y = 0.65;
    addInk(hat, { soft: true });
    g.add(hat);
  } else if (id === 'sprinkler') {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.24, 6), toonMat('#7c878c'));
    pipe.position.y = 0.12;
    g.add(pipe);
    const rotor = new THREE.Group();
    rotor.position.y = 0.25;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.025), toonMat('#d9a84e'));
    rotor.add(arm);
    g.add(rotor);
    anim.rotor = rotor;
  }
  return { group: g, anim };
}

/* ----------------------------------------------------- combo & merge props */

export function makeComboProp3D(id) {
  const g = new THREE.Group();
  if (id === 'grain') {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.56, 8), toonMat('#dfd3bd'));
    silo.position.set(-0.12, 0.28, 0);
    silo.castShadow = true;
    addInk(silo, { soft: true });
    g.add(silo);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), toonMat('#c9795d'));
    dome.position.set(-0.12, 0.56, 0);
    addInk(dome, { soft: true });
    g.add(dome);
    const cart = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), toonMat('#a67b52'));
    cart.position.set(0.16, 0.1, 0.04);
    cart.castShadow = true;
    addInk(cart, { soft: true });
    g.add(cart);
  } else if (id === 'flour') {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.18, 7), toonMat('#f0e3c7'));
    table.position.y = 0.09;
    addInk(table, { soft: true });
    g.add(table);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 5), toonMat('#8c6945'));
    pole.position.y = 0.28;
    g.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 6), toonMat('#e0b072'));
    umb.position.y = 0.52;
    umb.castShadow = true;
    addInk(umb, { soft: true });
    g.add(umb);
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), toonMat('#d89c52'));
    loaf.scale.set(1.3, 0.7, 0.9);
    loaf.position.set(0.05, 0.2, 0.04);
    g.add(loaf);
  } else if (id === 'flock') {
    const trough = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.14), toonMat('#9c7c58'));
    trough.position.set(0, 0.05, 0);
    trough.castShadow = true;
    addInk(trough, { soft: true });
    g.add(trough);
    const water = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.1), toonMat('#8bc0cf'));
    water.position.set(0, 0.095, 0);
    g.add(water);
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 7), toonMat('#e0c07a'));
    bale.rotation.z = Math.PI / 2;
    bale.position.set(-0.2, 0.1, -0.14);
    addInk(bale, { soft: true });
    g.add(bale);
  } else if (id === 'nectar') {
    for (const px of [-0.18, 0.18]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), toonMat('#9c7c58'));
      post.position.set(px, 0.23, 0);
      addInk(post, { soft: true });
      g.add(post);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), toonMat('#9c7c58'));
    top.position.set(0, 0.46, 0);
    addInk(top, { soft: true });
    g.add(top);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.12), toonMat('#6d9b46'));
    leaf.position.set(0, 0.51, 0);
    g.add(leaf);
    for (let f = 0; f < 3; f++) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), toonMat(f === 1 ? '#e9c34a' : '#e9a8b8'));
      fl.position.set((f - 1) * 0.13, 0.53, 0.05);
      g.add(fl);
    }
  } else if (id === 'orchard') {
    const stall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.24), toonMat('#b98c65'));
    stall.position.y = 0.1;
    stall.castShadow = true;
    addInk(stall, { soft: true });
    g.add(stall);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.28), toonMat('#e6be53'));
    canopy.position.set(0, 0.42, 0);
    canopy.rotation.x = 0.18;
    addInk(canopy, { soft: true });
    g.add(canopy);
    for (const jx of [-0.1, 0.04]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6), toonMat('#e9a838'));
      jar.position.set(jx, 0.24, 0);
      g.add(jar);
    }
  } else if (id === 'pasture') {
    for (const fx of [-0.22, 0.22]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), toonMat('#9c7c58'));
      p.position.set(fx, 0.12, 0);
      g.add(p);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.04), toonMat('#9c7c58'));
    rail.position.y = 0.18;
    g.add(rail);
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 7), toonMat('#e0c07a'));
    bale.rotation.z = Math.PI / 2;
    bale.position.set(0, 0.11, 0.16);
    addInk(bale, { soft: true });
    g.add(bale);
  } else if (id === 'butter') {
    const cart = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), toonMat('#f0e3c7'));
    cart.position.y = 0.11;
    addInk(cart, { soft: true });
    g.add(cart);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8), toonMat('#e9c34a'));
    wheel.position.set(0, 0.21, 0);
    addInk(wheel, { soft: true });
    g.add(wheel);
  } else if (id === 'cider') {
    for (const bx of [-0.11, 0.11]) {
      const keg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8), toonMat('#9c6844'));
      keg.rotation.z = Math.PI / 2;
      keg.position.set(bx, 0.11, 0);
      addInk(keg, { soft: true });
      g.add(keg);
    }
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.04), toonMat('#d4535f'));
    sign.position.set(0, 0.28, -0.06);
    addInk(sign, { soft: true });
    g.add(sign);
  } else if (id === 'chime') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.56, 6), toonMat('#9c7c58'));
    post.position.y = 0.28;
    g.add(post);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), toonMat('#9c7c58'));
    bar.position.y = 0.54;
    g.add(bar);
    for (let i = 0; i < 3; i++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16 + (i % 2) * 0.05, 5), toonMat('#e9c34a'));
      tube.position.set((i - 1) * 0.09, 0.42, 0);
      g.add(tube);
    }
  }
  return g;
}

export function makeMergeProp3D(dist) {
  const g = new THREE.Group();
  const half = Math.max(0.4, dist * 0.42);
  for (const sx of [-half, half]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), toonMat('#9c7c58'));
    post.position.set(sx, 0.31, 0);
    addInk(post, { soft: true });
    g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.12, 0.07, 0.08), toonMat('#9c7c58'));
  beam.position.set(0, 0.62, 0);
  addInk(beam, { soft: true });
  g.add(beam);
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), toonMat('#e9c34a'));
  crest.position.set(0, 0.72, 0);
  addInk(crest, { soft: true });
  g.add(crest);
  return g;
}

export function makeClothesline3D(dist) {
  const g = new THREE.Group();
  const half = Math.max(0.35, dist * 0.36);
  for (const sx of [-half, half]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), toonMat('#8c6844'));
    post.position.set(sx, 0.25, 0);
    g.add(post);
  }
  const rope = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.014, 0.014), toonMat('#d5ccbc'));
  rope.position.y = 0.45;
  g.add(rope);
  const cols = ['#fbf5e7', '#e9a8b8', '#8bc0cf', '#e9c34a'];
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.015), toonMat(cols[i % cols.length]));
    cloth.position.set(-half + t * half * 2, 0.37, 0);
    g.add(cloth);
  }
  return g;
}

export function makePatchProp3D(cropKey, isAutumnNight) {
  const g = new THREE.Group();
  if (cropKey === 'pumpkin' && isAutumnNight) {
    const jack = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toonMat('#f29c38'));
    jack.scale.set(1.1, 0.85, 1.1);
    jack.position.y = 0.12;
    addInk(jack, { soft: true });
    g.add(jack);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.18), new THREE.MeshBasicMaterial({ color: 0xffe478 }));
    glow.position.y = 0.13;
    g.add(glow);
    return g;
  }
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), toonMat('#8c6844'));
  post.position.y = 0.16;
  g.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.03), toonMat('#f0e3c7'));
  board.position.y = 0.3;
  addInk(board, { soft: true });
  g.add(board);
  const badge = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), toonMat(CROPS[cropKey]?.fruit || '#7d9c53'));
  badge.position.set(0, 0.3, 0.02);
  g.add(badge);
  return g;
}

/* ----------------------------------------------------- villagers & animals */

export function makeVillagerMesh(tunicColor, opts = {}) {
  const {
    outfit = 'casual',
    skinColor = '#f2d3a8',
    hatColor = '#dfc074',
    accentColor = '#d4535f',
    lantern = false,
    sack = false,
    rod = false,
  } = opts;
  const g = new THREE.Group();
  const isChild = outfit === 'child';
  const scale = isChild ? 0.95 : 1.22;

  const fig = new THREE.Group();
  fig.scale.setScalar(scale);
  g.add(fig);

  const parts = {};
  const skinMat = toonMat(skinColor);
  const trouserMat = toonMat(outfit === 'noble' || outfit === 'groom' ? '#4a5260' : '#6e553e');
  const shoeMat = toonMat('#4e3d2f');

  function limb(parent, geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const tunicMat = toonMat(
    outfit === 'baker' ? '#fbf6ea'
      : outfit === 'firefighter' ? '#c94a3f'
        : outfit === 'bride' ? '#fbf7f2'
          : outfit === 'groom' ? '#3a4252'
            : outfit === 'sailor' ? '#f6f3ea'
              : tunicColor,
  );
  const body = new THREE.Mesh(
    outfit === 'bride' || outfit === 'noble'
      ? new THREE.CylinderGeometry(0.048, 0.082, 0.2, 7)
      : new THREE.CapsuleGeometry(0.055, 0.11, 3, 6),
    tunicMat,
  );
  body.position.y = 0.13;
  body.castShadow = true;
  addInk(body, { soft: true });
  fig.add(body);

  // Articulated arms: shoulder pivot -> sleeve -> hand.
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.062, 0.195, 0);
    const sleeve = limb(arm, new THREE.CapsuleGeometry(0.018, 0.055, 2, 5), tunicMat, 0, -0.04, 0);
    addInk(sleeve, { soft: true });
    limb(arm, new THREE.SphereGeometry(0.017, 5, 4), skinMat, 0, -0.088, 0.004);
    fig.add(arm);
    parts[side < 0 ? 'armL' : 'armR'] = arm;
  }

  // Articulated legs: hip pivot -> trouser -> shoe.
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.03, 0.065, 0);
    const trouser = limb(leg, new THREE.CapsuleGeometry(0.019, 0.05, 2, 5), trouserMat, 0, -0.04, 0);
    addInk(trouser, { soft: true });
    limb(leg, new THREE.BoxGeometry(0.038, 0.018, 0.06), shoeMat, 0, -0.086, 0.014);
    fig.add(leg);
    parts[side < 0 ? 'legL' : 'legR'] = leg;
  }

  // Outfit-specific details
  if (outfit === 'farmer') {
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), toonMat('#537396'));
    bib.position.set(0, 0.12, 0.01);
    fig.add(bib);
  } else if (outfit === 'gardener') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.025), toonMat('#e9dfc7'));
    apron.position.set(0, 0.11, 0.052);
    fig.add(apron);
  } else if (outfit === 'sailor') {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.035, 7), toonMat('#466b91'));
    stripe.position.y = 0.14;
    fig.add(stripe);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.11), toonMat('#466b91'));
    collar.position.set(0, 0.2, -0.01);
    fig.add(collar);
  } else if (outfit === 'baker') {
    const neckerchief = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.03, 7), toonMat('#d4535f'));
    neckerchief.position.y = 0.2;
    fig.add(neckerchief);
  } else if (outfit === 'firefighter') {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 7), toonMat('#f2c84b'));
    stripe.position.y = 0.11;
    fig.add(stripe);
  } else if (outfit === 'groom') {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.02), toonMat('#d4535f'));
    tie.position.set(0, 0.2, 0.055);
    fig.add(tie);
  } else if (outfit === 'bride') {
    const bouquet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), toonMat('#e9a8b8'));
    bouquet.position.set(0.04, 0.14, 0.065);
    fig.add(bouquet);
  } else if (outfit === 'noble') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.03), toonMat(accentColor));
    cape.position.set(0, 0.14, -0.05);
    fig.add(cape);
  }

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.26;
  fig.add(headPivot);
  limb(headPivot, new THREE.SphereGeometry(0.052, 7, 6), skinMat, 0, 0, 0);
  for (const ex of [-0.02, 0.02]) {
    limb(headPivot, new THREE.SphereGeometry(0.007, 4, 3), toonMat('#4b443b'), ex, 0.008, 0.049);
  }
  parts.head = headPivot;
  parts.torso = body;

  // Hats by outfit
  if (outfit === 'baker') {
    const toqueBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 7), toonMat('#fbf6ea'));
    toqueBase.position.y = 0.055;
    headPivot.add(toqueBase);
    const toquePuff = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 5), toonMat('#fbf6ea'));
    toquePuff.position.y = 0.095;
    addInk(toquePuff, { soft: true });
    headPivot.add(toquePuff);
  } else if (outfit === 'sailor') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.046, 0.035, 7), toonMat('#f6f3ea'));
    cap.position.y = 0.05;
    addInk(cap, { soft: true });
    headPivot.add(cap);
  } else if (outfit === 'firefighter') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), toonMat('#e2b144'));
    helm.position.y = 0.02;
    addInk(helm, { soft: true });
    headPivot.add(helm);
  } else if (outfit === 'groom') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.015, 8), toonMat('#323742'));
    brim.position.y = 0.045;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.07, 8), toonMat('#323742'));
    top.position.y = 0.085;
    headPivot.add(brim, top);
  } else if (outfit === 'bride') {
    const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 4, 8), toonMat('#f5cb5c'));
    tiara.rotation.x = Math.PI / 2;
    tiara.position.y = 0.05;
    const veil = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.18, 6),
      toonMat('#ffffff', { transparent: true, opacity: 0.72 }),
    );
    veil.position.set(0, -0.03, -0.04);
    veil.rotation.x = 0.25;
    headPivot.add(tiara, veil);
  } else if (outfit === 'child') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 6, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), toonMat(accentColor));
    cap.position.y = 0.01;
    fig.add(cap);
  } else if (outfit === 'noble') {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.03, 7), toonMat(accentColor));
    beret.position.set(0.01, 0.05, 0);
    beret.rotation.z = -0.15;
    addInk(beret, { soft: true });
    headPivot.add(beret);
  } else {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.055, 8), toonMat(hatColor));
    hat.position.y = 0.05;
    addInk(hat, { soft: true });
    headPivot.add(hat);
  }

  let lanternMesh = null;
  if (lantern) {
    lanternMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.038, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe07a }),
    );
    lanternMesh.position.set(0.08, 0.14, 0.06);
    lanternMesh.visible = false;
    fig.add(lanternMesh);
  }
  if (sack) {
    const sackMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), toonMat('#f0e3c7'));
    sackMesh.scale.set(0.9, 1.25, 0.9);
    sackMesh.position.set(-0.07, 0.2, -0.02);
    addInk(sackMesh, { soft: true });
    fig.add(sackMesh);
  }
  const seedSackMesh = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), toonMat('#dfc496'));
  seedSackMesh.scale.set(0.9, 1.2, 0.9);
  seedSackMesh.position.set(0.07, 0.15, 0.03);
  seedSackMesh.visible = false;
  addInk(seedSackMesh, { soft: true });
  fig.add(seedSackMesh);

  const scarfMesh = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 4, 8), toonMat(accentColor));
  scarfMesh.rotation.x = Math.PI / 2;
  scarfMesh.position.y = 0.21;
  scarfMesh.visible = false;
  fig.add(scarfMesh);

  const umbrellaMesh = new THREE.Group();
  const uStick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 4), toonMat('#6e553e'));
  uStick.position.set(0.06, 0.28, 0.02);
  const uCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.07, 7), toonMat(accentColor));
  uCanopy.position.set(0.06, 0.42, 0.02);
  addInk(uCanopy, { soft: true });
  umbrellaMesh.add(uStick, uCanopy);
  umbrellaMesh.visible = false;
  fig.add(umbrellaMesh);

  let rodMesh = null;
  if (rod) {
    rodMesh = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.45, 5), toonMat('#8c6844'));
    pole.rotation.x = Math.PI / 3;
    pole.position.set(0.08, 0.24, 0.18);
    rodMesh.add(pole);
    rodMesh.visible = false;
    fig.add(rodMesh);
  }

  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 6, 5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.18;
  g.add(hitbox);

  return { group: g, hitbox, parts, lanternMesh, rodMesh, seedSackMesh, scarfMesh, umbrellaMesh };
}

export function makeBirdMesh(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), toonMat(color));
  body.scale.set(0.9, 0.85, 1.3);
  body.position.y = 0.04;
  addInk(body, { soft: true });
  g.add(body);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.04, 4), toonMat('#e79b3c'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.045, 0.06);
  g.add(beak);
  const lw = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.04), toonMat(color));
  lw.position.set(-0.045, 0.05, 0);
  const rw = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.04), toonMat(color));
  rw.position.set(0.045, 0.05, 0);
  g.add(lw, rw);
  return { group: g, lw, rw };
}

function animalLegs(group, spots, mat, w, h, d = w) {
  const legs = [];
  for (const [x, z] of spots) {
    const pivot = new THREE.Group();
    pivot.position.set(x, h * 0.5, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = -h * 0.5;
    mesh.castShadow = true;
    pivot.add(mesh);
    group.add(pivot);
    legs.push(pivot);
  }
  return legs;
}

export function makeAnimalMesh(species) {
  const g = new THREE.Group();
  const parts = {};

  if (species === 'duck') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), toonMat('#fbf7ec'));
    body.scale.set(1.3, 0.8, 0.9);
    body.position.y = 0.05;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), toonMat('#fbf7ec'));
    head.position.set(0.085, 0.115, 0);
    addInk(head, { soft: true });
    g.add(head);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.036), toonMat('#e79b3c'));
    bill.position.set(0.13, 0.105, 0);
    g.add(bill);
  } else if (species === 'cow') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.34), toonMat('#faf6ee'));
    body.position.y = 0.18;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.12), toonMat('#5e5044'));
    spot.position.set(0, 0.2, 0.02);
    g.add(spot);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.13), toonMat('#faf6ee'));
    head.position.set(0, 0.25, 0.22);
    addInk(head, { soft: true });
    g.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), toonMat('#e9b4b0'));
    snout.position.set(0, 0.21, 0.29);
    g.add(snout);
    parts.legs = animalLegs(g, [[-0.07, -0.11], [0.07, -0.11], [-0.07, 0.11], [0.07, 0.11]], toonMat('#5e5044'), 0.045, 0.11, 0.045);
    parts.head = head;
  } else if (species === 'sheep') {
    const woolMat = toonMat('#faf6ea');
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), woolMat);
    body.scale.set(0.95, 0.85, 1.2);
    body.position.y = 0.15;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), toonMat('#5e5044'));
    head.position.set(0, 0.19, 0.16);
    addInk(head, { soft: true });
    g.add(head);
    parts.legs = animalLegs(g, [[-0.06, -0.08], [0.06, -0.08], [-0.06, 0.08], [0.06, 0.08]], toonMat('#5e5044'), 0.035, 0.09, 0.035);
    parts.head = head;
  } else if (species === 'dog') {
    const fur = toonMat('#c9864c');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 3, 6), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.11;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), fur);
    head.position.set(0, 0.17, 0.12);
    addInk(head, { soft: true });
    g.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.025), fur);
    tail.position.set(0, 0.16, -0.11);
    tail.rotation.x = -0.5;
    g.add(tail);
    parts.tail = tail;
    parts.head = head;
    parts.legs = animalLegs(g, [[-0.04, -0.07], [0.04, -0.07], [-0.04, 0.07], [0.04, 0.07]], fur, 0.022, 0.07, 0.022);
  } else if (species === 'cat') {
    const fur = toonMat('#d99b56');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.09, 3, 6), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.08;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), fur);
    head.position.set(0, 0.13, 0.09);
    addInk(head, { soft: true });
    g.add(head);
    for (const ex of [-0.025, 0.025]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.035, 3), fur);
      ear.position.set(ex, 0.18, 0.09);
      g.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.12, 5), fur);
    tail.position.set(0, 0.14, -0.09);
    tail.rotation.x = -0.35;
    g.add(tail);
    parts.tail = tail;
    parts.head = head;
    parts.legs = animalLegs(g, [[-0.03, -0.06], [0.03, -0.06], [-0.03, 0.06], [0.03, 0.06]], fur, 0.018, 0.055, 0.018);
  } else if (species === 'rabbit') {
    const fur = toonMat('#ece4d4');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.058, 6, 5), fur);
    body.scale.set(0.85, 0.9, 1.15);
    body.position.y = 0.055;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), fur);
    head.position.set(0, 0.1, 0.055);
    addInk(head, { soft: true });
    g.add(head);
    for (const ex of [-0.018, 0.018]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.05, 2, 4), fur);
      ear.position.set(ex, 0.155, 0.048);
      g.add(ear);
      parts.ears = parts.ears || [];
      parts.ears.push(ear);
    }
    parts.head = head;
    parts.legs = animalLegs(g, [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.04], [0.03, 0.04]], fur, 0.02, 0.05, 0.024);
  } else if (species === 'deer') {
    const fur = toonMat('#b68152');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 3, 6), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.24;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.18, 5), fur);
    neck.position.set(0, 0.34, 0.13);
    neck.rotation.x = 0.3;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), fur);
    head.position.set(0, 0.43, 0.17);
    addInk(head, { soft: true });
    g.add(head);
    for (const ax of [-0.04, 0.04]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 4), toonMat('#dfd3bd'));
      ant.position.set(ax, 0.51, 0.15);
      ant.rotation.z = ax < 0 ? 0.3 : -0.3;
      g.add(ant);
    }
    parts.legs = animalLegs(g, [[-0.045, -0.09], [0.045, -0.09], [-0.045, 0.09], [0.045, 0.09]], fur, 0.028, 0.18, 0.028);
    parts.head = head;
  } else if (species === 'fox') {
    const fur = toonMat('#d9763b');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 3, 6), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.1;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 5), fur);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.14, 0.12);
    addInk(head, { soft: true });
    g.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 5), toonMat('#fbf5e7'));
    tail.rotation.x = -Math.PI / 2.4;
    tail.position.set(0, 0.12, -0.13);
    g.add(tail);
    parts.tail = tail;
    parts.head = head;
    parts.legs = animalLegs(g, [[-0.035, -0.07], [0.035, -0.07], [-0.035, 0.07], [0.035, 0.07]], fur, 0.022, 0.075, 0.022);
  } else if (species === 'frog') {
    const frogMat = toonMat('#72a854');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), frogMat);
    body.scale.set(1.1, 0.75, 1.15);
    body.position.y = 0.036;
    addInk(body, { soft: true });
    g.add(body);
    for (const ex of [-0.022, 0.022]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 5, 4), toonMat('#f2dea0'));
      eye.position.set(ex, 0.068, 0.032);
      g.add(eye);
    }
  } else if (species === 'pig') {
    const pink = toonMat('#efb2b6');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.12, 3, 6), pink);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.12;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), pink);
    head.position.set(0, 0.15, 0.14);
    addInk(head, { soft: true });
    g.add(head);
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.04, 6), toonMat('#e58d94'));
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.14, 0.2);
    g.add(snout);
    for (const ex of [-0.038, 0.038]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 3), pink);
      ear.position.set(ex, 0.21, 0.13);
      g.add(ear);
    }
    parts.legs = animalLegs(g, [[-0.045, -0.07], [0.045, -0.07], [-0.045, 0.07], [0.045, 0.07]], toonMat('#6e553e'), 0.032, 0.07, 0.032);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 4, 7), pink);
    tail.position.set(0, 0.14, -0.14);
    g.add(tail);
    parts.tail = tail;
    parts.head = head;
  } else if (species === 'horse') {
    const coat = toonMat('#a66842');
    const mane = toonMat('#4f382a');
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.34), coat);
    body.position.y = 0.22;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.09), coat);
    neck.position.set(0, 0.34, 0.16);
    neck.rotation.x = 0.35;
    addInk(neck, { soft: true });
    g.add(neck);
    const maneStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.04), mane);
    maneStrip.position.set(0, 0.35, 0.12);
    maneStrip.rotation.x = 0.35;
    g.add(maneStrip);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.09, 0.16), coat);
    head.position.set(0, 0.42, 0.23);
    addInk(head, { soft: true });
    g.add(head);
    parts.legs = animalLegs(g, [[-0.055, -0.11], [0.055, -0.11], [-0.055, 0.11], [0.055, 0.11]], coat, 0.036, 0.16, 0.036);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.035), mane);
    tail.position.set(0, 0.18, -0.19);
    tail.rotation.x = 0.25;
    g.add(tail);
    parts.tail = tail;
    parts.head = head;
  } else if (species === 'goat') {
    const fur = toonMat('#efe9da');
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.24), fur);
    body.position.y = 0.15;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.11, 5), fur);
    neck.position.set(0, 0.22, 0.11);
    neck.rotation.x = 0.25;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.1), fur);
    head.position.set(0, 0.27, 0.15);
    addInk(head, { soft: true });
    g.add(head);
    for (const hx of [-0.025, 0.025]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.075, 4), toonMat('#7a6b5b'));
      horn.position.set(hx, 0.33, 0.12);
      horn.rotation.x = -0.45;
      g.add(horn);
    }
    parts.legs = animalLegs(g, [[-0.04, -0.08], [0.04, -0.08], [-0.04, 0.08], [0.04, 0.08]], toonMat('#7a6b5b'), 0.026, 0.1, 0.026);
    parts.head = head;
  } else if (species === 'goose') {
    const feather = toonMat('#fbf7ec');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), feather);
    body.scale.set(0.9, 0.85, 1.35);
    body.position.y = 0.08;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.14, 6), feather);
    neck.position.set(0, 0.16, 0.09);
    neck.rotation.x = 0.22;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), feather);
    head.position.set(0, 0.23, 0.12);
    addInk(head, { soft: true });
    g.add(head);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.055), toonMat('#e79b3c'));
    bill.position.set(0, 0.22, 0.16);
    g.add(bill);
    parts.head = head;
  } else if (species === 'seagull') {
    const white = toonMat('#fbf9f4');
    const tip = toonMat('#7b8c99');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), white);
    body.scale.set(0.85, 0.8, 1.45);
    body.position.y = 0.05;
    addInk(body, { soft: true });
    g.add(body);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.045, 4), toonMat('#e9b542'));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.055, 0.09);
    g.add(beak);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.055), white);
    lw.position.set(-0.08, 0.06, 0);
    const lTip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.05), tip);
    lTip.position.set(-0.06, 0, 0);
    lw.add(lTip);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.055), white);
    rw.position.set(0.08, 0.06, 0);
    const rTip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.05), tip);
    rTip.position.set(0.06, 0, 0);
    rw.add(rTip);
    g.add(lw, rw);
    parts.lw = lw;
    parts.rw = rw;
  } else if (species === 'turtle') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), toonMat('#5e8c4c'));
    shell.scale.set(1, 0.78, 1.2);
    shell.position.y = 0.025;
    shell.castShadow = true;
    addInk(shell, { soft: true });
    g.add(shell);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), toonMat('#8cb468'));
    head.position.set(0, 0.045, 0.1);
    addInk(head, { soft: true });
    g.add(head);
    parts.flippers = [];
    for (const [fx, fz] of [[-0.06, 0.05], [0.06, 0.05], [-0.06, -0.05], [0.06, -0.05]]) {
      const flip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.03), toonMat('#8cb468'));
      flip.position.set(fx, 0.015, fz);
      g.add(flip);
      parts.flippers.push(flip);
    }
    parts.head = head;
  } else if (species === 'alpaca') {
    const wool = toonMat('#f2e6d0');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.14, 3, 6), wool);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.2;
    body.castShadow = true;
    addInk(body, { soft: true });
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.2, 6), wool);
    neck.position.set(0, 0.34, 0.11);
    addInk(neck, { soft: true });
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 6, 5), wool);
    head.position.set(0, 0.44, 0.13);
    addInk(head, { soft: true });
    g.add(head);
    for (const ex of [-0.026, 0.026]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 4), wool);
      ear.position.set(ex, 0.51, 0.12);
      g.add(ear);
    }
    parts.legs = animalLegs(g, [[-0.045, -0.08], [0.045, -0.08], [-0.045, 0.08], [0.045, 0.08]], toonMat('#d5c2a6'), 0.032, 0.13, 0.032);
    parts.head = head;
  }

  // Invisible generous raycast sphere so clicking small animals feels crisp
  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(species === 'cow' || species === 'deer' || species === 'horse' || species === 'alpaca' ? 0.34 : 0.25, 6, 5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = 0.16;
  g.add(hitbox);

  return { group: g, hitbox, parts };
}
