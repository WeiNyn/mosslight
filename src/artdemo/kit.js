import * as THREE from '../../vendor/three.module.min.js';

/* ------------------------------------------------------------- helpers */

export function rng32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const textureCache = new Map();

function canvasTexture(size, paint, { repeat = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  paint(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* Multiplied over material colour, so keep values bright. */
export function grainTex(kind = 'paper') {
  const key = `grain:${kind}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const tex = canvasTexture(128, (ctx, size) => {
    const rand = rng32(kind === 'paint' ? 0x91a3c : 0x5eed17);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    if (kind === 'paint') {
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
    } else {
      for (let i = 0; i < 3400; i++) {
        const v = 226 + Math.floor(rand() * 29);
        ctx.fillStyle = `rgba(${v}, ${v - 6}, ${v - 14}, ${0.25 + rand() * 0.5})`;
        ctx.fillRect(rand() * size, rand() * size, 1, 1);
      }
      for (let i = 0; i < 90; i++) {
        ctx.strokeStyle = `rgba(120, 100, 74, ${0.03 + rand() * 0.05})`;
        ctx.lineWidth = 0.7;
        const x = rand() * size;
        const y = rand() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rand() * 12 - 6, y + rand() * 12 - 6);
        ctx.stroke();
      }
    }
  }, { repeat: 3 });

  textureCache.set(key, tex);
  return tex;
}

export function shadowTex() {
  if (textureCache.has('shadow')) return textureCache.get('shadow');
  const tex = canvasTexture(128, (ctx, size) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(48, 38, 26, 0.62)');
    g.addColorStop(0.5, 'rgba(48, 38, 26, 0.2)');
    g.addColorStop(1, 'rgba(48, 38, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set('shadow', tex);
  return tex;
}

export function glowTex() {
  if (textureCache.has('glow')) return textureCache.get('glow');
  const tex = canvasTexture(128, (ctx, size) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255, 236, 190, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 200, 120, 0.4)');
    g.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set('glow', tex);
  return tex;
}

/* ------------------------------------------------------------- geometry */

/**
 * Box with rounded edges on every side. Extruded rounded rectangle plus a
 * bevel, so silhouette and rims both read soft.
 */
export function roundedBox(w, h, d, r = 0.12, segs = 4) {
  const b = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  if (b <= 0.004) return new THREE.BoxGeometry(w, h, d);

  const iw = w - b * 2;
  const ih = h - b * 2;
  const ir = Math.max(0.001, Math.min(b, iw / 2 - 1e-3, ih / 2 - 1e-3));
  const x = -iw / 2;
  const y = -ih / 2;

  const shape = new THREE.Shape();
  shape.moveTo(x + ir, y);
  shape.lineTo(x + iw - ir, y);
  shape.quadraticCurveTo(x + iw, y, x + iw, y + ir);
  shape.lineTo(x + iw, y + ih - ir);
  shape.quadraticCurveTo(x + iw, y + ih, x + iw - ir, y + ih);
  shape.lineTo(x + ir, y + ih);
  shape.quadraticCurveTo(x, y + ih, x, y + ih - ir);
  shape.lineTo(x, y + ir);
  shape.quadraticCurveTo(x, y, x + ir, y);

  const depth = Math.max(0.001, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: segs,
    curveSegments: segs,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function wobbleGeom(geom, rand, amp = 0.02) {
  const pos = geom.attributes.position;
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let off = seen.get(key);
    if (!off) {
      off = [(rand() - 0.5) * amp, (rand() - 0.5) * amp * 0.8, (rand() - 0.5) * amp];
      seen.set(key, off);
    }
    pos.setXYZ(i, x + off[0], y + off[1], z + off[2]);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Per-face pigment jitter, for a hand-mixed paint feel. Indexed geometry
 * gets per-vertex mottling, non-indexed gets per-triangle patches.
 */
export function tintGeom(geom, rand, amount = 0.05) {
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

/* ------------------------------------------------------------- outlines */

export function inkLine(mesh, color, opacity = 0.5, threshold = 26) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), mat);
  lines.renderOrder = 1;
  lines.userData.inkShared = false;
  mesh.add(lines);
  return lines;
}

/**
 * Inverted-hull outline. Geometry is recentred, then uniformly scaled about
 * its own centre as a child, so every hard edge gets a soft rind.
 */
export function hullOutline(mesh, color, thickness = 0.02, opacity = 1) {
  const geo = mesh.geometry.clone();
  geo.computeBoundingBox();
  const centre = geo.boundingBox.getCenter(new THREE.Vector3());
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  geo.translate(-centre.x, -centre.y, -centre.z);
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: true,
  });
  const hull = new THREE.Mesh(geo, mat);
  hull.scale.setScalar(1 + (thickness * 2) / maxDim);
  hull.position.copy(centre);
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.renderOrder = -1;
  mesh.add(hull);
  return hull;
}

export function blobShadow(width, depth = width, opacity = 0.24) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
    color: 0xffffff,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

/* Equirect gradient used for soft image-based lighting. */
export function environmentTexture(renderer, sky, horizon, ground, pmremCache) {
  if (pmremCache.has('env')) return pmremCache.get('env');
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, sky);
  g.addColorStop(0.52, horizon);
  g.addColorStop(0.56, ground);
  g.addColorStop(1, ground);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  pmremCache.set('env', rt.texture);
  return rt.texture;
}
