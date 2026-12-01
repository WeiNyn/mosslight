import * as THREE from '../../vendor/three.module.min.js';
import { PATTERN_TEX } from '../patterns.js';
import { blobShadow, grainTex, hullOutline, rng32, tintGeom, wobbleGeom } from './kit.js';

/*
 * Converts an existing game mesh group to the Storybook Gouache system:
 * drops the ink line pass, repaints every surface with the gouache material
 * factory, nudges vertices, jitters pigment per face, and adds the sepia rind.
 */
/*
 * Pattern maps (shingles, plaster, timber…) carry most of the game's surface
 * detail. Blend each one with the gouache brush grain so that detail survives
 * the repaint instead of being flattened away.
 */
const PATTERNS = Object.values(PATTERN_TEX);
const blended = new Map();

function blendPattern(source, strength = 0.65, repeat = 2) {
  const key = `${source.uuid}|${strength}|${repeat}`;
  if (blended.has(key)) return blended.get(key);
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const grain = grainTex('paint').image;
  if (grain) {
    ctx.globalAlpha = 0.85;
    ctx.drawImage(grain, 0, 0, size, size);
    ctx.globalAlpha = 1;
  }

  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = strength;
  if (source.image) ctx.drawImage(source.image, 0, 0, size, size);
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
  blended.set(key, tex);
  return tex;
}

function patternTexture(map, strength = 0.65, repeat = 2) {
  return PATTERNS.includes(map) ? blendPattern(map, strength, repeat) : null;
}

/* Pull arbitrary game colours toward the warm ochre / brick / olive range. */
export function harmonize(color) {
  const c = color.clone();
  const hsl = {};
  c.getHSL(hsl);
  let h = hsl.h * 360;
  if (h > 55 && h < 170) h = 76 + (h - 55) * 0.12;
  else if (h >= 170 && h <= 265) h = 186 + (h - 170) * 0.12;
  c.setHSL((h % 360) / 360, hsl.s * 0.84, THREE.MathUtils.clamp(hsl.l, 0.26, 0.88));
  return `#${c.getHexString()}`;
}

export function gouacheize(root, built, seed = 1) {
  const rand = rng32(seed);
  const lines = [];
  const meshes = [];
  const hidden = [];
  root.traverse((obj) => {
    // live-game sepia hulls would otherwise be repainted as glass or doubled
    if (obj.isLineSegments) lines.push(obj);
    else if (obj.isMesh && (obj.userData?.isHull || obj.material?.side === THREE.BackSide)) lines.push(obj);
    else if (obj.isMesh) meshes.push(obj);
  });
  for (const line of lines) line.parent?.remove(line);

  for (const mesh of meshes) {
    if (!mesh.visible) {
      hidden.push(mesh);
      continue;
    }
    const original = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (original.every((mat) => !mat || mat.visible === false)) {
      hidden.push(mesh);
      continue;
    }
    const converted = [];
    let hide = false;

    for (const mat of original) {
      if (!mat || mat.visible === false) {
        converted.push(mat);
        continue;
      }
      if (mat.isMeshBasicMaterial && mat.map) { hide = true; break; }
      if (mat.transparent && (mat.opacity ?? 1) < 0.45) { hide = true; break; }
      const pattern = mat.map
        ? patternTexture(mat.map)
        : mesh.userData.pattern
          ? patternTexture(PATTERN_TEX[mesh.userData.pattern], 1, 3)
          : null;
      const next = mat.isMeshBasicMaterial
        ? built.mats('glass')
        : built.mats(harmonize(mat.color), pattern ? { map: pattern } : {});
      converted.push(next);
    }

    if (hide) {
      hidden.push(mesh);
      continue;
    }

    mesh.material = Array.isArray(mesh.material) ? converted : converted[0];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const mat of original) if (mat && !mat.userData?.shared) mat.dispose();

    const geo = mesh.geometry.clone();
    geo.computeBoundingBox();
    const size = geo.boundingBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 0.14) wobbleGeom(geo, rand, Math.min(0.008, maxDim * 0.007));
    tintGeom(geo, rand, 0.075);

    mesh.geometry.dispose();
    mesh.geometry = geo;

    if (maxDim > 0.2) {
      const thickness = THREE.MathUtils.clamp(maxDim * 0.013, 0.005, 0.022);
      hullOutline(mesh, built.ink, thickness, 0.72);
    }
  }

  for (const mesh of hidden) {
    mesh.parent?.remove(mesh);
  }

  return root;
}

/*
 * Wraps a raw game mesh in a review frame: centred, resting on a clay disc,
 * with a grounding shadow and camera fitting data.
 */
export function frameAsset(raw, built, { plinth = 'stone' } = {}) {
  const model = new THREE.Group();
  model.add(raw.group || raw);
  gouacheize(model, built, 0x9e3779b9);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const lift = 0.05;
  model.position.set(-center.x, -box.min.y + lift, -center.z);

  const radius = Math.max(size.x, size.z) * 0.54 + 0.04;

  const baseGeo = new THREE.CylinderGeometry(radius, radius * 0.94, 0.05, 32);
  tintGeom(baseGeo, rng32(0x51ee), 0.05);
  const base = new THREE.Mesh(baseGeo, built.mats(plinth));
  base.position.y = lift / 2;
  base.receiveShadow = true;
  base.castShadow = true;

  const shadow = blobShadow(radius * 3.0, radius * 3.0, 0.18);
  shadow.position.y = -0.004;

  const group = new THREE.Group();
  group.add(base, model, shadow);

  const halfHeight = Math.max(size.y * 0.7, radius * 1.3) + 0.04;

  // centre the projection, not the world origin: the disc reaches much
  // further down-screen than the model reaches up
  const elevRad = THREE.MathUtils.degToRad(33);
  const top = size.y * Math.cos(elevRad);
  const bottom = 0.025 * Math.cos(elevRad) - radius * Math.sin(elevRad);
  const targetY = THREE.MathUtils.clamp((top + bottom) / 2, 0.02, Math.max(size.y, 0.05));

  return {
    group,
    halfHeight,
    target: new THREE.Vector3(0, targetY, 0),
    height: size.y,
    footprint: Math.max(size.x, size.z),
    elevation: halfHeight < 0.5 ? 26 : 33,
  };
}

export function placeOrbitCamera(camera, yaw, target, halfHeight, aspect, elevDeg = 33) {
  const elev = THREE.MathUtils.degToRad(elevDeg);
  const fit = Math.max(halfHeight, halfHeight / Math.max(aspect, 0.8));
  camera.left = -fit * aspect;
  camera.right = fit * aspect;
  camera.top = fit;
  camera.bottom = -fit;
  camera.updateProjectionMatrix();

  const radius = 16;
  camera.position.set(
    target.x + Math.sin(yaw) * Math.cos(elev) * radius,
    target.y + Math.sin(elev) * radius,
    target.z + Math.cos(yaw) * Math.cos(elev) * radius,
  );
  camera.lookAt(target);
}

export function disposeReviewGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry && !obj.geometry.userData?.shared) obj.geometry.dispose();
    const list = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const mat of list) {
      if (mat && !mat.userData?.shared) mat.dispose();
    }
  });
}
