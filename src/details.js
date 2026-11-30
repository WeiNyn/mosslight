import * as THREE from '../vendor/three.module.min.js';

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeGableRoof(w, d, h, roofMat, trimMat) {
  const g = new THREE.Group();
  const angle = Math.atan2(h, d * 0.5);
  const slope = Math.hypot(d * 0.5, h);
  for (const side of [-1, 1]) {
    const plane = mesh(new THREE.BoxGeometry(w + 0.1, 0.045, slope * 1.06), roofMat, 0, h * 0.5, side * d * 0.25);
    plane.rotation.x = side * angle;
    g.add(plane);
    const eave = mesh(new THREE.BoxGeometry(w + 0.16, 0.045, 0.055), trimMat, 0, h * 0.06, side * d * 0.52);
    g.add(eave);
  }
  g.add(mesh(new THREE.BoxGeometry(w + 0.14, 0.05, 0.08), trimMat, 0, h + 0.02, 0));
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
