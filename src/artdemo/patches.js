import * as THREE from '../../vendor/three.module.min.js';

/*
 * Library-only corrections for game meshes that read wrong at review size.
 * These are deliberately kept out of the game builders until approved.
 */

function removeFloatingVane(group) {
  const doomed = [];
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const p = obj.geometry?.parameters;
    if (!p) return;
    const isMast = p.radiusTop === 0.015 && p.radiusBottom === 0.015 && p.height === 0.26;
    const isStar = obj.geometry.type === 'OctahedronGeometry' && p.radius === 0.065 && obj.position.y > 1;
    if (isMast || isStar) doomed.push(obj);
  });
  for (const mesh of doomed) mesh.parent?.remove(mesh);
}

function removeCurvedAwnings(group) {
  const doomed = [];
  group.traverse((obj) => {
    if (!obj.isGroup || obj.parent !== group) return;
    const canopy = obj.children.find((child) => (
      child.isMesh
      && child.geometry?.type === 'SphereGeometry'
      && child.geometry.parameters?.thetaLength === Math.PI / 2
    ));
    if (canopy) doomed.push(obj);
  });
  for (const grp of doomed) grp.parent?.remove(grp);
}

/* The generic Lv2 planter assumes a deep front wall; on the coop it hangs in
 * the run. Remove it and dress the chicken hatch with a proper door frame. */
function detailCoop(group) {
  const doomed = [];
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const p = obj.geometry?.parameters;
    if (!p) return;
    if (p.width === 0.28 && p.height === 0.08 && p.depth === 0.1) doomed.push(obj);
  });
  for (const mesh of doomed) mesh.parent?.remove(mesh);

  const wood = new THREE.MeshLambertMaterial({ color: '#7a5334' });
  const frame = new THREE.Group();
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.03), wood);
    post.position.set(side * 0.0925, 0.28, 0.285);
    frame.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.03), wood);
  lintel.position.set(0, 0.405, 0.285);
  frame.add(lintel);
  const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 6), wood);
  perch.rotation.z = Math.PI / 2;
  perch.position.set(0, 0.2, 0.33);
  frame.add(perch);
  group.add(frame);
}

/* Stacked landmarks are bare tiers: add a base plinth, corner quoins, a
 * cornice per tier, and a real ground-floor entrance with steps. */
function dressStackedLandmark(group, type) {
  const tiers = [];
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const p = obj.geometry?.parameters;
    if (p?.width === 0.74 && p?.height === 0.32 && p?.depth === 0.74) {
      tiers.push(obj.position.y);
    }
  });
  if (!tiers.length) return;

  const tierH = 0.34;
  const baseBottom = Math.min(...tiers) - 0.16;
  const stone = new THREE.MeshLambertMaterial({ color: '#d3c7b4' });
  const stoneDark = new THREE.MeshLambertMaterial({ color: '#b8ab94' });
  const wood = new THREE.MeshLambertMaterial({ color: '#6f4c30' });
  const doorMat = new THREE.MeshLambertMaterial({ color: '#3f2c22' });
  const gold = new THREE.MeshLambertMaterial({ color: '#e2b84a' });

  const put = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  put(new THREE.BoxGeometry(0.9, 0.055, 0.9), stoneDark, 0, baseBottom + 0.027, 0);

  for (const y of tiers) {
    const top = y + tierH / 2;
    put(new THREE.BoxGeometry(0.84, 0.035, 0.84), stone, 0, top - 0.018, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        put(new THREE.BoxGeometry(0.06, tierH - 0.02, 0.06), stone,
          sx * 0.36, y, sz * 0.36);
      }
    }
  }

  const front = 0.38;
  put(new THREE.BoxGeometry(0.3, 0.36, 0.04), wood, 0, baseBottom + 0.2, front);
  put(new THREE.BoxGeometry(0.22, 0.3, 0.035), doorMat, 0, baseBottom + 0.18, front + 0.025);
  put(new THREE.BoxGeometry(0.36, 0.035, 0.08), wood, 0, baseBottom + 0.39, front + 0.01);
  put(new THREE.BoxGeometry(0.4, 0.05, 0.16), stone, 0, baseBottom + 0.026, front + 0.16);
  put(new THREE.BoxGeometry(0.34, 0.04, 0.12), stone, 0, baseBottom + 0.07, front + 0.1);
  for (const sx of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.026, 0.03, 0.09, 6), gold, sx * 0.24, baseBottom + 0.14, front + 0.03);
  }

  if (type === 'townhall') {
    const doomed = [];
    group.traverse((obj) => {
      if (obj.isGroup && obj.children.some((child) => child.isLineSegments)) doomed.push(obj);
    });
    for (const grp of doomed) grp.parent?.remove(grp);
  }

  // street props were lifted with the building; drop the ones that now float
  const clutter = [];
  group.traverse((obj) => {
    const p = obj.geometry?.parameters;
    if (obj.isMesh && p) {
      if (p.radiusTop === 0.018 && p.height === 0.2) clutter.push(obj);
      else if (p.width === 0.16 && p.height === 0.1 && p.depth === 0.025) clutter.push(obj);
      else if (obj.geometry.type === 'OctahedronGeometry' && p.radius === 0.026) clutter.push(obj);
      else if (p.width === 0.38 && p.height === 0.045 && p.depth === 0.13) clutter.push(obj);
      else if (p.radiusTop === 0.065 && p.height === 0.09) clutter.push(obj);
    }
  });
  for (const obj of clutter) obj.parent?.remove(obj);
}

/* Ring-building roofs are plain cones: give them shingle courses. */
function tagConeRoofs(group) {
  group.traverse((obj) => {
    if (!obj.isMesh || obj.geometry?.type !== 'ConeGeometry') return;
    const p = obj.geometry.parameters;
    if (p.radius < 0.3) return;
    obj.userData.pattern = 'shingles';
  });
}

export function applyAssetFixes(id, group, variant = '') {
  if (id.startsWith('ring-')) {
    removeFloatingVane(group);
    tagConeRoofs(group);
    removeCurvedAwnings(group);
    if (id === 'ring-coop') detailCoop(group);
    return;
  }
  if (variant.startsWith('Stacked')) {
    if (id === 'town-townhall') dressStackedLandmark(group, 'townhall');
    else if (id === 'town-church' || id === 'town-chapel') dressStackedLandmark(group, 'church');
    else if (id === 'town-tower') dressStackedLandmark(group, 'tower');
  }
}
