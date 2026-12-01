import * as THREE from '../vendor/three.module.min.js';

/* Shared sepia rind for every closed volume: the gouache silhouette is a thick
 * warm outline, not a crisp ink edge. Flat planes get nothing. */
const HULL_MAT = new THREE.MeshBasicMaterial({
  color: 0x3d261c,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.74,
  depthWrite: true,
});
HULL_MAT.userData = { shared: true };

const SIZE = new THREE.Vector3();

function ink(mesh) {
  const geo = mesh.geometry;
  if (!geo?.attributes?.position) return mesh;
  if (!geo.boundingBox) geo.computeBoundingBox();
  geo.boundingBox.getSize(SIZE);
  const maxDim = Math.max(SIZE.x, SIZE.y, SIZE.z);
  const minDim = Math.min(SIZE.x, SIZE.y, SIZE.z);
  if (maxDim <= 0.2 || minDim <= 0.015) return mesh;
  if (mesh.material?.isMeshBasicMaterial) return mesh;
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
  return mesh;
}

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return ink(m);
}

export function quad(a, b, c, d, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

export function tri(a, b, c, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

export function makeGableRoof(w, d, h, roofMat, trimMat, gableMat = roofMat) {
  const g = new THREE.Group();
  const hw = w * 0.5;
  const hd = d * 0.5;
  g.add(quad([-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, h, 0], roofMat));
  g.add(quad([hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, h, 0], roofMat));
  g.add(tri([hw, h, 0], [hw, 0, hd], [hw, 0, -hd], gableMat));
  g.add(tri([-hw, h, 0], [-hw, 0, -hd], [-hw, 0, hd], gableMat));
  for (const z of [-hd, hd]) {
    const eave = mesh(new THREE.BoxGeometry(w + 0.08, 0.035, 0.04), trimMat, 0, 0.02, z);
    g.add(eave);
  }
  g.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.04, 0.05), trimMat, 0, h + 0.01, 0));
  return g;
}

export function makeDormer(wallMat, roofMat, winMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.18, 0.16, 0.15), wallMat, 0, 0.08, 0));
  const roof = mesh(new THREE.BoxGeometry(0.24, 0.04, 0.21), roofMat, 0, 0.18, 0);
  roof.rotation.z = 0.08;
  g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.09, 0.02), winMat, 0, 0.09, 0.085));
  return g;
}

export function makeWindow(w, h, winMat, frameMat, shutterMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.02), frameMat));
  g.add(mesh(new THREE.BoxGeometry(w, h, 0.03), winMat, 0, 0, 0.015));
  g.add(mesh(new THREE.BoxGeometry(0.012, h, 0.02), frameMat, 0, 0, 0.035));
  g.add(mesh(new THREE.BoxGeometry(w, 0.012, 0.02), frameMat, 0, 0, 0.035));
  if (shutterMat) {
    g.add(mesh(new THREE.BoxGeometry(w * 0.28, h + 0.05, 0.025), shutterMat, -w * 0.66, 0, 0.015));
    g.add(mesh(new THREE.BoxGeometry(w * 0.28, h + 0.05, 0.025), shutterMat, w * 0.66, 0, 0.015));
  }
  return g;
}

function archShape(w, h) {
  const r = w * 0.5;
  const y = h * 0.5 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-r, -h * 0.5);
  shape.lineTo(r, -h * 0.5);
  shape.lineTo(r, y);
  shape.absarc(0, y, r, 0, Math.PI, false);
  shape.lineTo(-r, -h * 0.5);
  return shape;
}

export function makeArchedWindow(w, h, winMat, frameMat, shutterMat) {
  const g = new THREE.Group();
  const frameGeom = new THREE.ExtrudeGeometry(archShape(w + 0.06, h + 0.06), { depth: 0.02, bevelEnabled: false });
  const glassGeom = new THREE.ExtrudeGeometry(archShape(w, h), { depth: 0.03, bevelEnabled: false });
  frameGeom.translate(0, 0, -0.01);
  glassGeom.translate(0, 0, 0.01);
  g.add(mesh(frameGeom, frameMat), mesh(glassGeom, winMat));
  g.add(mesh(new THREE.BoxGeometry(0.012, h - w * 0.4, 0.02), frameMat, 0, -w * 0.1, 0.04));
  g.add(mesh(new THREE.BoxGeometry(w, 0.012, 0.02), frameMat, 0, -h * 0.12, 0.04));
  if (shutterMat) {
    for (const side of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(w * 0.26, h * 0.82, 0.025), shutterMat, side * w * 0.68, -h * 0.04, 0.01));
    }
  }
  return g;
}

export function makeBayWindow(w, h, d, wallMat, winMat, frameMat, roofMat) {
  const g = new THREE.Group();
  const bay = mesh(new THREE.BoxGeometry(w, h, d), wallMat, 0, 0, d * 0.5);
  g.add(bay);
  const win = makeArchedWindow(w * 0.68, h * 0.72, winMat, frameMat, null);
  win.position.z = d + 0.008;
  g.add(win);
  const span = Math.max(w, d) * 1.05;
  const cap = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.32, 4), roofMat, 0, h * 0.5 + h * 0.16, d * 0.5);
  cap.rotation.y = Math.PI / 4;
  cap.scale.set(w / span, 1, d / span);
  g.add(cap);
  return g;
}

export function makeTurret(r, h, wallMat, roofMat, winMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 8), wallMat, 0, h * 0.5, 0));
  g.add(mesh(new THREE.ConeGeometry(r * 1.22, h * 0.55, 8), roofMat, 0, h + h * 0.27, 0));
  g.add(mesh(new THREE.BoxGeometry(r * 0.34, h * 0.32, 0.03), winMat, 0, h * 0.62, r + 0.01));
  return g;
}

export function makeChimneyPots(material) {
  const g = new THREE.Group();
  for (const x of [-0.045, 0.045]) {
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.08, 6), material, x, 0.04, 0));
  }
  return g;
}

export function makeBanner(clothMat, poleMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.3, 5), poleMat, 0, 0.15, 0));
  const cloth = mesh(new THREE.BoxGeometry(0.11, 0.16, 0.012), clothMat, 0.07, 0.2, 0);
  cloth.rotation.z = -0.05;
  g.add(cloth);
  return g;
}

export function makeRoseWindow(r, frameMat, glassMat) {
  const g = new THREE.Group();
  const glass = mesh(new THREE.CircleGeometry(r * 0.94, 12), glassMat);
  glass.position.z = -0.006;
  g.add(glass);
  g.add(mesh(new THREE.TorusGeometry(r, 0.018, 4, 12), frameMat));
  for (let i = 0; i < 4; i++) {
    const spoke = mesh(new THREE.BoxGeometry(0.012, r * 1.7, 0.012), frameMat, 0, 0, 0.012);
    spoke.rotation.z = (i / 4) * Math.PI;
    g.add(spoke);
  }
  g.add(mesh(new THREE.CircleGeometry(r * 0.16, 8), frameMat, 0, 0, 0.018));
  return g;
}

export function makeCross(size, material) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(size * 0.24, size, size * 0.16), material));
  g.add(mesh(new THREE.BoxGeometry(size * 0.78, size * 0.22, size * 0.16), material, 0, size * 0.18, 0));
  return g;
}

export function makeClockFace(r, faceMat, handMat) {
  const g = new THREE.Group();
  const face = mesh(new THREE.CylinderGeometry(r, r, 0.025, 12), faceMat);
  face.rotation.x = Math.PI / 2;
  g.add(face);
  for (let i = 0; i < 4; i++) {
    const mark = mesh(new THREE.BoxGeometry(0.012, r * 0.18, 0.01), handMat, 0, r * 0.68, 0.018);
    mark.rotation.z = (i / 4) * Math.PI * 2;
    g.add(mark);
  }
  const hour = mesh(new THREE.BoxGeometry(0.014, r * 0.42, 0.012), handMat, 0, r * 0.18, 0.024);
  hour.rotation.z = -0.6;
  const minute = mesh(new THREE.BoxGeometry(0.01, r * 0.62, 0.012), handMat, 0, r * 0.28, 0.026);
  minute.rotation.z = 1.1;
  g.add(hour, minute, mesh(new THREE.SphereGeometry(0.016, 6, 5), handMat, 0, 0, 0.03));
  return g;
}

export function makeLadder(w, h, material) {
  const g = new THREE.Group();
  for (const x of [-w * 0.5, w * 0.5]) {
    g.add(mesh(new THREE.BoxGeometry(0.018, h, 0.02), material, x, h * 0.5, 0));
  }
  for (let y = 0.08; y < h; y += 0.09) {
    g.add(mesh(new THREE.BoxGeometry(w, 0.014, 0.018), material, 0, y, 0));
  }
  return g;
}

export function makeFlowerBox(woodMat, flowerMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.045, 0.07), woodMat));
  for (const x of [-0.065, 0, 0.065]) {
    g.add(mesh(new THREE.DodecahedronGeometry(0.032, 0), flowerMat, x, 0.05, 0));
  }
  return g;
}

export function makeBalcony(w, d, woodMat, railMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, 0.04, d), woodMat));
  g.add(mesh(new THREE.BoxGeometry(w, 0.035, 0.035), railMat, 0, 0.11, d * 0.45));
  for (const x of [-w * 0.42, 0, w * 0.42]) {
    g.add(mesh(new THREE.BoxGeometry(0.028, 0.2, 0.028), railMat, x, 0.1, d * 0.45));
  }
  return g;
}

export function makeAwning(w, d, roofMat, trimMat) {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(w, 0.04, d), roofMat);
  base.rotation.x = 0.24;
  g.add(base);
  for (let i = 0; i < 6; i++) {
    const stripe = mesh(new THREE.BoxGeometry(w / 9, 0.012, d * 0.95), i % 2 ? trimMat : roofMat);
    stripe.position.set(-w * 0.36 + i * (w * 0.144), 0.03, 0);
    stripe.rotation.x = 0.24;
    g.add(stripe);
  }
  return g;
}

export function makeCurvedAwning(w, d, roofMat, trimMat) {
  const g = new THREE.Group();
  const canopy = mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI, 0, Math.PI * 0.5), roofMat);
  canopy.scale.set(w * 0.5, d * 0.8, d);
  g.add(canopy);
  for (let i = 0; i < 6; i++) {
    const scallop = mesh(new THREE.SphereGeometry(0.028, 5, 4), trimMat);
    const a = 0.14 * Math.PI + (i / 5) * 0.72 * Math.PI;
    scallop.position.set(-Math.cos(a) * w * 0.46, 0.005, Math.sin(a) * d * 0.96);
    scallop.scale.set(1, 0.5, 0.6);
    g.add(scallop);
  }
  return g;
}

export function makeVine(height, leafMat, stemMat) {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector3(Math.sin(i * 1.05) * 0.045, (i / 5) * height, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.008, 4, false), stemMat));
  for (let i = 0; i < 6; i++) {
    const t = 0.12 + i * 0.15;
    const p = curve.getPoint(t);
    const leaf = mesh(new THREE.SphereGeometry(0.026, 5, 4), leafMat);
    leaf.position.set(p.x + (i % 2 ? 0.035 : -0.035), p.y, 0.012);
    leaf.scale.set(1, 0.6, 0.35);
    leaf.rotation.z = i % 2 ? -0.5 : 0.5;
    g.add(leaf);
  }
  return g;
}

export function makeSign(roofMat, goldMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 5), roofMat, 0, 0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(0.17, 0.1, 0.025), roofMat, 0, 0.22, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.027, 0), goldMat, 0, 0.22, 0.02));
  return g;
}

export function makePlanter(flowerMat, potMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.09, 6), potMat));
  for (const x of [-0.035, 0.02, 0.055]) {
    g.add(mesh(new THREE.DodecahedronGeometry(0.035, 0), flowerMat, x, 0.075, 0));
  }
  return g;
}

export function makeCrate(woodMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), woodMat));
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.014, 0.14), woodMat, 0, 0.04, 0));
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.014, 0.14), woodMat, 0, -0.04, 0));
  return g;
}

export function makeBarrel(woodMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.15, 7), woodMat));
  g.add(mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.02, 7), woodMat, 0, 0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.02, 7), woodMat, 0, -0.04, 0));
  return g;
}

export function makeLantern(goldMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.2, 5), goldMat, 0, 0.1, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat, 0, 0.23, 0));
  return g;
}
