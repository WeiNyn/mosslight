import * as THREE from '../../vendor/three.module.min.js';

/*
 * Demo rebuilds: production-bar geometry for assets whose game mesh is too
 * plain to judge the gouache direction. These live in the library only; the
 * game keeps its current meshes until a direction is signed off.
 */

const mat = (color) => new THREE.MeshLambertMaterial({ color });

function add(parent, geo, color, x, y, z, rot = null) {
  const mesh = new THREE.Mesh(geo, mat(color));
  mesh.position.set(x, y, z);
  if (rot) mesh.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function gableRoof(parent, width, depth, rise, baseY, colors) {
  const group = new THREE.Group();
  group.position.y = baseY;
  parent.add(group);

  const slope = Math.hypot(width / 2, rise);
  const angle = Math.atan2(rise, width / 2);
  const nx = Math.sin(angle);
  const ny = Math.cos(angle);

  for (const side of [-1, 1]) {
    add(group, new THREE.BoxGeometry(slope + 0.04, 0.07, depth), colors.roof,
      side * width / 4, rise / 2, 0, { z: -side * angle });
    add(group, new THREE.BoxGeometry(0.06, 0.07, depth), colors.trim,
      side * (width / 2 - 0.01), -0.025, 0);

    for (let i = 1; i <= 2; i++) {
      const t = i / 3;
      add(group, new THREE.BoxGeometry(0.05, 0.018, depth - 0.02), colors.roofDark,
        side * (width / 2) * t + side * nx * 0.05,
        rise * (1 - t) + ny * 0.05,
        0, { z: -side * angle });
    }
  }

  add(group, new THREE.BoxGeometry(0.1, 0.08, depth + 0.02), colors.roofDark, 0, rise + 0.01, 0);

  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2 + 0.1, 0);
    shape.lineTo(width / 2 - 0.1, 0);
    shape.lineTo(0, rise - 0.03);
    shape.closePath();
    const gable = add(group, new THREE.ShapeGeometry(shape), colors.wall, 0, 0, side * (depth / 2 - 0.03));
    gable.rotation.y = side === 1 ? 0 : Math.PI;
  }
}

function hen(parent, x, z, ry) {
  const g = new THREE.Group();
  g.position.set(x, 0.05, z);
  g.rotation.y = ry;
  parent.add(g);

  const body = add(g, new THREE.SphereGeometry(0.062, 8, 6), '#fbf2de', 0, 0.06, 0);
  body.scale.set(1.15, 0.9, 1);
  add(g, new THREE.SphereGeometry(0.034, 7, 5), '#fbf2de', 0.05, 0.12, 0);
  add(g, new THREE.ConeGeometry(0.016, 0.035, 4), '#e79b3c', 0.083, 0.115, 0, { z: -Math.PI / 2 });
  add(g, new THREE.BoxGeometry(0.018, 0.022, 0.014), '#c4584a', 0.05, 0.155, 0);
  for (const side of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.012, 0.05, 0.012), '#d8a24a', side * 0.025, 0.018, 0.02);
  }
  add(g, new THREE.BoxGeometry(0.05, 0.01, 0.04), '#e8dcc0', 0.02, 0.052, 0.0);
}

export function makeCoopRebuild() {
  const g = new THREE.Group();
  const colors = {
    wall: '#caa077',
    wallAlt: '#b98d63',
    roof: '#a5644a',
    roofDark: '#8d5138',
    trim: '#6f4c30',
    dark: '#3f2c22',
    stone: '#c6b18d',
    green: '#7d9a5a',
    straw: '#d8b678',
  };

  const bodyW = 0.74;
  const bodyD = 0.54;
  const bodyH = 0.6;
  const baseY = 0.14;

  add(g, new THREE.CylinderGeometry(0.5, 0.54, 0.05, 12), colors.stone, 0, 0.025, 0);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.06, baseY, 0.06), colors.trim,
        sx * (bodyW / 2 - 0.08), baseY / 2, sz * (bodyD / 2 - 0.08));
    }
  }

  add(g, new THREE.BoxGeometry(bodyW, bodyH, bodyD), colors.wall, 0, baseY + bodyH / 2, 0);

  // plank siding
  for (let i = 0; i < 4; i++) {
    const y = baseY + 0.1 + i * 0.12;
    add(g, new THREE.BoxGeometry(bodyW + 0.01, 0.012, bodyD + 0.01), colors.wallAlt, 0, y, 0);
  }

  // corner boards
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.045, bodyH, 0.045), colors.trim,
        sx * (bodyW / 2 - 0.01), baseY + bodyH / 2, sz * (bodyD / 2 - 0.01));
    }
  }

  // hatch: recess, frame, ramp, perch
  add(g, new THREE.BoxGeometry(0.18, 0.22, 0.03), colors.dark, 0, baseY + 0.16, bodyD / 2 + 0.005);
  for (const side of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.025, 0.26, 0.035), colors.trim,
      side * 0.1025, baseY + 0.16, bodyD / 2 + 0.016);
  }
  add(g, new THREE.BoxGeometry(0.23, 0.03, 0.035), colors.trim, 0, baseY + 0.30, bodyD / 2 + 0.016);
  add(g, new THREE.BoxGeometry(0.165, 0.02, 0.2), colors.wallAlt, 0, 0.14, bodyD / 2 + 0.1, { x: 0.5 });
  const perch = add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), colors.trim, 0, baseY + 0.055, bodyD / 2 + 0.07);
  perch.rotation.z = Math.PI / 2;

  // nest box on the left flank
  add(g, new THREE.BoxGeometry(0.22, 0.2, 0.26), colors.straw, -(bodyW / 2 + 0.09), 0.16, -0.04);
  add(g, new THREE.BoxGeometry(0.14, 0.1, 0.02), colors.dark, -(bodyW / 2 + 0.09), 0.17, 0.085);

  // little run fence to the right
  const fenceX = [0.12, 0.3, 0.46];
  for (const x of fenceX) {
    add(g, new THREE.BoxGeometry(0.035, 0.22, 0.035), colors.trim, x, 0.11, 0.46);
  }
  for (const y of [0.09, 0.17]) {
    add(g, new THREE.BoxGeometry(0.36, 0.022, 0.022), colors.wallAlt, 0.29, y, 0.46);
  }

  // feed trough
  add(g, new THREE.BoxGeometry(0.2, 0.07, 0.1), colors.green, -0.22, 0.11, 0.44);
  add(g, new THREE.BoxGeometry(0.17, 0.02, 0.075), '#e9d9ae', -0.22, 0.148, 0.44);

  gableRoof(g, bodyW + 0.18, bodyD + 0.12, 0.22, baseY + bodyH, colors);

  hen(g, 0.24, 0.4, 2.4);
  hen(g, 0.02, 0.38, 2.8);
  hen(g, -0.3, 0.4, 3.2);

  return { group: g };
}

/* Terraced plaza: the fountain building has no stack state in the game, so
 * this is a proposal for what a multi-level plaza could look like. */
export function makePlazaRebuild() {
  const g = new THREE.Group();
  const stone = '#d3c7b4';
  const stoneDark = '#b8ab94';
  const water = '#6f9fae';
  const gold = '#e2b84a';
  const green = '#7d9a5a';
  const bloom = '#e3a04a';

  add(g, new THREE.CylinderGeometry(0.62, 0.66, 0.07, 8), stoneDark, 0, 0.035, 0);
  add(g, new THREE.CylinderGeometry(0.46, 0.5, 0.12, 8), stone, 0, 0.13, 0);
  add(g, new THREE.CylinderGeometry(0.5, 0.48, 0.025, 8), stoneDark, 0, 0.2, 0);

  // front steps
  for (let i = 0; i < 2; i++) {
    add(g, new THREE.BoxGeometry(0.26, 0.05, 0.12), stone, 0, 0.055 + i * 0.06, 0.5 - i * 0.1);
  }

  // balustrade posts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue;
    add(g, new THREE.CylinderGeometry(0.015, 0.018, 0.08, 6), stoneDark,
      Math.cos(a) * 0.44, 0.245, Math.sin(a) * 0.44);
  }

  // tiered fountain
  add(g, new THREE.CylinderGeometry(0.24, 0.26, 0.1, 12), stone, 0, 0.25, 0);
  add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 12), water, 0, 0.31, 0);
  add(g, new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8), stoneDark, 0, 0.39, 0);
  add(g, new THREE.CylinderGeometry(0.14, 0.15, 0.06, 10), stone, 0, 0.48, 0);
  add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.015, 10), water, 0, 0.515, 0);
  add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.1, 6), stoneDark, 0, 0.56, 0);
  add(g, new THREE.SphereGeometry(0.035, 8, 6), gold, 0, 0.63, 0);

  // planters at the corners
  for (const [px, pz] of [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.3], [0.34, 0.3]]) {
    add(g, new THREE.CylinderGeometry(0.06, 0.05, 0.08, 6), stoneDark, px, 0.24, pz);
    add(g, new THREE.IcosahedronGeometry(0.055, 0), green, px, 0.3, pz);
    add(g, new THREE.IcosahedronGeometry(0.026, 0), bloom, px + 0.03, 0.33, pz + 0.01);
  }

  return { group: g };
}
