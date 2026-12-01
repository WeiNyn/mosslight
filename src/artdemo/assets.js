import * as THREE from '../../vendor/three.module.min.js';
import { blobShadow, glowTex, rng32, roundedBox, tintGeom, wobbleGeom } from './kit.js';

const GROUND = 0.18;

/*
 * One asset kit — cottage, shopfront, round tree, pine, bush, fence, path,
 * pond, lantern, villager, crop patch, scatter — built from a style's
 * material system.
 */
export function buildDiorama(built, style) {
  const rand = rng32(0x51e2);
  const root = new THREE.Group();
  const roundDetail = style.look.shader === 'toon' ? 1 : 2;

  const boxGeo = (w, h, d) => roundedBox(w, h, d, built.corner, built.bevelSegments);

  function prep(geo) {
    if (built.wobble > 0) wobbleGeom(geo, rand, built.wobble);
    if (built.tint > 0) tintGeom(geo, rand, built.tint);
    return geo;
  }

  function add(geo, key, parent = root, opts = {}) {
    const mesh = new THREE.Mesh(prep(geo), built.mats(key));
    built.dress(mesh, opts);
    parent.add(mesh);
    return mesh;
  }

  function contactDisc(x, z, size, opacity = built.contact) {
    if (opacity <= 0) return null;
    const disc = blobShadow(size, size * 0.92, opacity);
    disc.position.set(x, GROUND + 0.014, z);
    root.add(disc);
    return disc;
  }

  function glowSprite(parent, x, y, z, size = 0.9) {
    if (!built.glow) return null;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex(),
      color: '#ffbe6a',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    }));
    sprite.scale.set(size, size, 1);
    sprite.position.set(x, y, z);
    parent.add(sprite);
    return sprite;
  }

  function lightPool(x, z, size, parent = root) {
    if (!built.glow) return null;
    const mat = new THREE.MeshBasicMaterial({
      map: glowTex(),
      color: '#ffb45c',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.4,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.8), mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, parent === root ? GROUND + 0.02 : 0.02, z);
    parent.add(pool);
    return pool;
  }

  /* ------------------------------------------------------------- island */

  // soft grounding shadow under the floating diorama
  const under = blobShadow(8.6, 7.4, 0.17);
  under.position.set(0, -0.9, 0);
  root.add(under);

  const bedrock = add(boxGeo(5.3, 0.22, 5.3), 'stone');
  bedrock.position.y = -0.71;

  const lowerSoil = add(boxGeo(5.3, 0.26, 5.3), 'soilDeep');
  lowerSoil.position.y = -0.47;

  const soil = add(boxGeo(5.3, 0.3, 5.3), 'soil');
  soil.position.y = -0.19;

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.5;
    const rock = add(new THREE.IcosahedronGeometry(0.1 + rand() * 0.08, 0), 'stone', root, { outline: false });
    rock.position.set(Math.cos(a) * 2.62, -0.55 - rand() * 0.16, Math.sin(a) * 2.62);
    rock.rotation.set(rand(), rand(), rand());
    rock.scale.set(1, 0.8, 0.6);
  }

  const grass = add(boxGeo(5.38, 0.2, 5.38), 'grass');
  grass.position.y = GROUND / 2;

  for (let i = 0; i < 7; i++) {
    const patch = add(new THREE.CircleGeometry(0.55 + rand() * 0.7, 20), 'grassDeep', root, { outline: false });
    patch.rotation.x = -Math.PI / 2;
    patch.position.set((rand() - 0.5) * 4.0, GROUND + 0.004, (rand() - 0.5) * 4.0);
    patch.receiveShadow = false;
    patch.castShadow = false;
  }

  // rocks tucked along the rim so the slab does not read as a plain plate
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
    const r = 2.54 + rand() * 0.1;
    const rock = add(new THREE.IcosahedronGeometry(0.07 + rand() * 0.07, 0), 'stone', root, { outline: false });
    rock.position.set(Math.cos(a) * r, GROUND + 0.01, Math.sin(a) * r);
    rock.rotation.set(rand(), rand(), rand());
    rock.scale.y = 0.72;
  }

  /* ------------------------------------------------------------- cottage */

  function roofPlane(g, roofW, roofD, rise, y, side) {
    const slopeLen = Math.hypot(roofW / 2, rise);
    const angle = Math.atan2(rise, roofW / 2);
    const plane = add(boxGeo(slopeLen + 0.04, 0.1, roofD), side === 1 ? 'roof' : 'roofAlt', g);
    plane.rotation.z = -side * angle;
    plane.position.set(side * roofW / 4, y + rise / 2, 0);

    const eave = add(boxGeo(0.09, 0.11, roofD + 0.03), 'wood', g);
    eave.position.set(side * (roofW / 2 - 0.02), y - 0.03, 0);

    const nx = side * Math.sin(angle);
    const ny = Math.cos(angle);
    for (let i = 1; i <= 2; i++) {
      const t = i / 3;
      const course = add(boxGeo(0.05, 0.022, roofD - 0.02), 'roofAlt', g);
      course.rotation.z = -side * angle;
      course.position.set(
        side * (roofW / 2) * t + nx * 0.06,
        y + rise * (1 - t) + ny * 0.06,
        0,
      );
    }
  }

  function roofAssembly(parent, spanW, spanD, rise, y, rotY, gableW, gableZ) {
    const g = new THREE.Group();
    g.position.y = y;
    g.rotation.y = rotY;
    parent.add(g);

    roofPlane(g, spanW, spanD, rise, 0, 1);
    roofPlane(g, spanW, spanD, rise, 0, -1);
    const ridge = add(boxGeo(0.15, 0.12, spanD + 0.02), 'roofAlt', g);
    ridge.position.set(0, rise + 0.01, 0);

    const angle = Math.atan2(rise, spanW / 2);
    const slopeLen = Math.hypot(spanW / 2, rise);
    for (const zSide of [-1, 1]) {
      for (const xSide of [-1, 1]) {
        const board = add(boxGeo(slopeLen + 0.06, 0.08, 0.07), 'wood', g);
        board.rotation.z = -xSide * angle;
        board.position.set(xSide * spanW / 4, rise / 2 + 0.04, zSide * (spanD / 2 - 0.015));
      }
      const shape = new THREE.Shape();
      shape.moveTo(-gableW / 2, 0);
      shape.lineTo(gableW / 2, 0);
      shape.lineTo(0, rise);
      shape.closePath();
      const gable = add(new THREE.ShapeGeometry(shape), 'wallAlt', g, { outline: false });
      gable.position.set(0, 0, zSide * (gableZ - 0.004));
      gable.rotation.y = zSide === 1 ? 0 : Math.PI;
    }
    return g;
  }

  function windowUnit(g, x, y, z, w, axis = 'z') {
    const dir = axis === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const out = (d) => new THREE.Vector3(x, y, z).addScaledVector(dir, d);

    const frame = axis === 'z'
      ? add(boxGeo(w + 0.1, w + 0.1, 0.06), 'wood', g)
      : add(boxGeo(0.06, w + 0.1, w + 0.1), 'wood', g);
    frame.position.set(x, y, z);

    const glass = axis === 'z'
      ? add(boxGeo(w, w, 0.04), 'glass', g, { outline: false })
      : add(boxGeo(0.04, w, w), 'glass', g, { outline: false });
    glass.position.copy(out(0.045));

    const hBar = axis === 'z'
      ? add(boxGeo(w, 0.026, 0.02), 'wood', g, { outline: false })
      : add(boxGeo(0.02, 0.026, w), 'wood', g, { outline: false });
    hBar.position.copy(out(0.07));

    const vBar = axis === 'z'
      ? add(boxGeo(0.026, w, 0.02), 'wood', g, { outline: false })
      : add(boxGeo(0.02, w, 0.026), 'wood', g, { outline: false });
    vBar.position.copy(out(0.07));

    return glass;
  }

  function cottage(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = ry;
    root.add(g);
    contactDisc(x, z, 2.5, built.contact * 1.35);

    const w = 1.52;
    const d = 1.14;
    const plinthH = 0.14;
    const bodyH = 0.86;
    const roofBase = plinthH + bodyH;
    const rise = 0.56;
    const roofW = w + 0.2;
    const roofD = d + 0.22;

    const plinth = add(boxGeo(w + 0.18, plinthH, d + 0.18), 'stone', g);
    plinth.position.y = plinthH / 2;

    const body = add(boxGeo(w, bodyH, d), 'wall', g);
    body.position.y = plinthH + bodyH / 2;

    const skirt = add(boxGeo(w + 0.04, 0.12, d + 0.04), 'wallAlt', g);
    skirt.position.y = plinthH + 0.06;

    const cornice = add(boxGeo(w + 0.07, 0.07, d + 0.07), 'wood', g);
    cornice.position.y = plinthH + bodyH - 0.035;

    roofAssembly(g, roofW, roofD, rise, roofBase, 0, w, d / 2);

    // timber corner boards
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = add(boxGeo(0.075, bodyH, 0.075), 'wood', g);
        post.position.set(sx * (w / 2 - 0.015), plinthH + bodyH / 2, sz * (d / 2 - 0.015));
      }
    }

    // dormer poking out of the front slope
    const dormer = new THREE.Group();
    dormer.position.set(0.16, roofBase + 0.2, d / 2 - 0.16);
    g.add(dormer);
    const dormerBody = add(boxGeo(0.34, 0.32, 0.26), 'wall', dormer);
    dormerBody.position.y = 0.16;
    const dormerRoof = add(boxGeo(0.42, 0.09, 0.32), 'roof', dormer);
    dormerRoof.position.y = 0.36;
    dormerRoof.rotation.x = 0.06;
    const dormerWin = add(boxGeo(0.16, 0.16, 0.03), 'glass', dormer, { outline: false });
    dormerWin.position.set(0, 0.18, 0.135);

    const chimney = add(boxGeo(0.2, 0.5, 0.2), 'stone', g);
    chimney.position.set(0.4, roofBase + 0.34, -0.26);
    const chimneyCap = add(boxGeo(0.25, 0.05, 0.25), 'stone', g);
    chimneyCap.position.set(0.4, roofBase + 0.6, -0.26);

    const doorFrame = add(boxGeo(0.4, 0.54, 0.06), 'wood', g);
    doorFrame.position.set(-0.3, 0.39, d / 2 + 0.01);
    const door = add(boxGeo(0.31, 0.46, 0.06), 'roofAlt', g);
    door.position.set(-0.3, 0.35, d / 2 + 0.045);
    const knob = add(new THREE.SphereGeometry(0.023, 8, 6), 'accent', g, { outline: false });
    knob.position.set(-0.19, 0.33, d / 2 + 0.085);
    const step = add(boxGeo(0.44, 0.07, 0.2), 'stone', g);
    step.position.set(-0.3, 0.035, d / 2 + 0.13);

    windowUnit(g, 0.42, 0.64, d / 2 + 0.03, 0.31);
    for (const side of [-1, 1]) {
      const shutter = add(boxGeo(0.09, 0.34, 0.045), 'roofAlt', g);
      shutter.position.set(0.42 + side * 0.235, 0.64, d / 2 + 0.052);
    }
    glowSprite(g, 0.42, 0.64, d / 2 + 0.24, 0.8);

    const planter = add(boxGeo(0.44, 0.1, 0.13), 'wood', g);
    planter.position.set(0.42, 0.43, d / 2 + 0.07);
    lightPool(0.42, d / 2 + 0.75, 1.7, g);
    for (let i = 0; i < 3; i++) {
      const bloom = add(new THREE.IcosahedronGeometry(0.048, 0), i === 1 ? 'bloomAlt' : 'bloom', g, { outline: false });
      bloom.position.set(0.27 + i * 0.12, 0.52, d / 2 + 0.09);
    }

    windowUnit(g, w / 2 + 0.03, 0.64, 0.12, 0.24, 'x');

    const backFrame = add(boxGeo(0.32, 0.32, 0.06), 'wood', g);
    backFrame.position.set(0.18, 0.64, -d / 2 - 0.01);
    const backGlass = add(boxGeo(0.24, 0.24, 0.04), 'glass', g, { outline: false });
    backGlass.position.set(0.18, 0.64, -d / 2 - 0.045);
    for (const side of [-1, 1]) {
      const shutter = add(boxGeo(0.09, 0.34, 0.045), 'roofAlt', g);
      shutter.position.set(0.18 + side * 0.235, 0.64, -d / 2 - 0.052);
    }

    const backDoorFrame = add(boxGeo(0.34, 0.46, 0.05), 'wood', g);
    backDoorFrame.position.set(-0.5, 0.35, -d / 2 - 0.01);
    const backDoor = add(boxGeo(0.26, 0.4, 0.05), 'wood', g);
    backDoor.position.set(-0.5, 0.33, -d / 2 - 0.04);

    for (let i = 0; i < 3; i++) {
      const log = add(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 7), 'wood', g);
      log.rotation.x = Math.PI / 2;
      log.position.set(-0.05 + (i % 2) * 0.1, 0.05 + Math.floor(i / 2) * 0.08, -d / 2 - 0.3);
      log.castShadow = true;
    }

    return g;
  }

  /* --------------------------------------------------------------- shop */

  function shop(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = ry;
    root.add(g);
    contactDisc(x, z, 2.3, built.contact * 1.25);

    const w = 1.54;
    const d = 1.02;
    const bodyH = 1.2;

    const plinth = add(boxGeo(w + 0.16, 0.14, d + 0.16), 'stone', g);
    plinth.position.y = 0.07;

    const body = add(boxGeo(w, bodyH, d), 'wall', g);
    body.position.y = 0.14 + bodyH / 2;

    const top = 0.14 + bodyH;

    const band = add(boxGeo(w + 0.05, 0.07, d + 0.05), 'wood', g);
    band.position.y = 0.14 + bodyH * 0.63;

    const cornice = add(boxGeo(w + 0.07, 0.07, d + 0.07), 'wood', g);
    cornice.position.y = 0.14 + bodyH - 0.035;

    roofAssembly(g, d + 0.22, w + 0.22, 0.42, top, Math.PI / 2, d, w / 2);


    const stripes = 5;
    const stripeW = (w + 0.1) / stripes;
    for (let i = 0; i < stripes; i++) {
      const stripe = add(boxGeo(stripeW, 0.06, 0.56), i % 2 ? 'wall' : 'roofAlt', g);
      stripe.position.set(-w / 2 + stripeW * (i + 0.5) - 0.05, 0.96, d / 2 + 0.28);
      stripe.rotation.x = 0.36;
    }
    for (const side of [-1, 1]) {
      const post = add(boxGeo(0.06, 0.94, 0.06), 'wood', g);
      post.position.set(side * (w / 2 - 0.06), 0.47, d / 2 + 0.5);
    }

    const winFrame = add(boxGeo(w - 0.58, 0.5, 0.06), 'wood', g);
    winFrame.position.set(-0.18, 0.47, d / 2 + 0.01);
    const win = add(boxGeo(w - 0.68, 0.4, 0.04), 'glass', g, { outline: false });
    win.position.set(-0.18, 0.47, d / 2 + 0.05);
    for (const bx of [-0.35, 0.0]) {
      const bar = add(boxGeo(0.025, 0.4, 0.02), 'wood', g, { outline: false });
      bar.position.set(-0.18 + bx, 0.47, d / 2 + 0.075);
    }
    const goods = ['roofAlt', 'leaf', 'bloom'];
    goods.forEach((key, i) => {
      const item = add(boxGeo(0.1, 0.13, 0.06), key, g, { outline: false });
      item.position.set(-0.42 + i * 0.24, 0.34, d / 2 + 0.055);
    });
    glowSprite(g, -0.18, 0.47, d / 2 + 0.26, 0.95);
    lightPool(-0.18, d / 2 + 0.8, 1.9, g);

    for (const px of [-0.5, 0.14]) {
      const boxPlanter = add(boxGeo(0.3, 0.09, 0.12), 'wood', g);
      boxPlanter.position.set(px, 0.76, d / 2 + 0.07);
      for (let i = 0; i < 2; i++) {
        const bloom = add(new THREE.IcosahedronGeometry(0.042, 0), i === 0 ? 'bloom' : 'bloomAlt', g, { outline: false });
        bloom.position.set(px - 0.06 + i * 0.12, 0.83, d / 2 + 0.09);
      }
    }

    const door = add(boxGeo(0.32, 0.62, 0.06), 'roofAlt', g);
    door.position.set(w / 2 - 0.23, 0.45, d / 2 + 0.03);
    const doorFrame = add(boxGeo(0.4, 0.7, 0.05), 'wood', g);
    doorFrame.position.set(w / 2 - 0.23, 0.49, d / 2 + 0.005);
    const knob = add(new THREE.SphereGeometry(0.021, 8, 6), 'accent', g, { outline: false });
    knob.position.set(w / 2 - 0.34, 0.45, d / 2 + 0.07);

    const signPost = add(boxGeo(0.07, 0.64, 0.07), 'wood', g);
    signPost.position.set(0, top + 0.6, d / 2 - 0.2);
    const sign = add(boxGeo(0.62, 0.24, 0.06), 'accent', g);
    sign.position.set(0, top + 0.78, d / 2 - 0.03);
    for (let i = 0; i < 3; i++) {
      const dot = add(new THREE.SphereGeometry(0.03, 7, 6), 'wood', g, { outline: false });
      dot.position.set((i - 1) * 0.17, top + 0.78, d / 2 + 0.01);
    }

    // crates and a barrel outside the door
    const crate1 = add(boxGeo(0.26, 0.24, 0.26), 'wood', g);
    crate1.position.set(w / 2 - 0.12, 0.12, d / 2 + 0.32);
    crate1.rotation.y = 0.3;
    const crate2 = add(boxGeo(0.2, 0.18, 0.2), 'roofAlt', g);
    crate2.position.set(w / 2 - 0.16, 0.33, d / 2 + 0.3);
    crate2.rotation.y = -0.4;
    const barrel = add(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 12), 'wood', g);
    barrel.position.set(-w / 2 - 0.12, 0.13, d / 2 + 0.2);

    const board = add(boxGeo(0.3, 0.4, 0.04), 'accent', g);
    board.position.set(-w / 2 + 0.05, 0.22, d / 2 + 0.55);
    board.rotation.x = 0.18;

    const backWinFrame = add(boxGeo(0.42, 0.34, 0.05), 'wood', g);
    backWinFrame.position.set(-0.1, 0.72, -d / 2 - 0.01);
    const backWin = add(boxGeo(0.34, 0.26, 0.04), 'glass', g, { outline: false });
    backWin.position.set(-0.1, 0.72, -d / 2 - 0.035);

    const backDoor = add(boxGeo(0.3, 0.56, 0.05), 'wood', g);
    backDoor.position.set(0.5, 0.42, -d / 2 - 0.03);
    const backStep = add(boxGeo(0.36, 0.07, 0.18), 'stone', g);
    backStep.position.set(0.5, 0.035, -d / 2 - 0.13);

    return g;
  }

  /* --------------------------------------------------------------- trees */

  function roundTree(x, z, size) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = rand() * Math.PI * 2;
    root.add(g);
    contactDisc(x, z, 1.45 * size, built.contact);

    const trunkH = 0.5 * size;
    const trunk = add(new THREE.CylinderGeometry(0.085 * size, 0.13 * size, trunkH, 7), 'wood', g);
    trunk.position.y = trunkH / 2;

    const blobs = [
      [0, 0.76, 0, 0.52],
      [0.3, 0.6, 0.14, 0.38],
      [-0.28, 0.62, -0.12, 0.36],
      [0.04, 1.06, 0.03, 0.32],
      [-0.04, 0.66, 0.3, 0.3],
      [0.14, 0.92, -0.22, 0.28],
    ];
    blobs.forEach(([bx, by, bz, r], i) => {
      const puff = add(new THREE.IcosahedronGeometry(r * size, roundDetail), i % 2 ? 'leafDeep' : 'leaf', g);
      puff.position.set(bx * size, by * size, bz * size);
      puff.scale.y = 0.92;
      puff.rotation.y = rand() * Math.PI;
    });
    return g;
  }

  function pineTree(x, z, size) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = rand() * Math.PI;
    root.add(g);
    contactDisc(x, z, 1.3 * size, built.contact);

    const trunk = add(new THREE.CylinderGeometry(0.065 * size, 0.1 * size, 0.42 * size, 6), 'wood', g);
    trunk.position.y = 0.21 * size;

    const tiers = [[0.5, 0.42, 0.44], [0.4, 0.36, 0.68], [0.27, 0.3, 0.9]];
    tiers.forEach(([r, h, y], i) => {
      const cone = add(new THREE.ConeGeometry(r * size, h * size, 9), i % 2 ? 'leaf' : 'leafDeep', g);
      cone.position.y = y * size;
    });
  }

  function bush(x, z, size) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = rand() * Math.PI;
    root.add(g);
    contactDisc(x, z, 1.0 * size, built.contact * 0.9);

    const blobs = [[0, 0.22, 0, 0.24], [0.18, 0.17, 0.09, 0.18], [-0.16, 0.18, -0.07, 0.17]];
    blobs.forEach(([bx, by, bz, r], i) => {
      const puff = add(new THREE.IcosahedronGeometry(r * size, roundDetail), i === 1 ? 'leafDeep' : 'leaf', g);
      puff.position.set(bx * size, by * size, bz * size);
      puff.scale.y = 0.85;
    });
    for (let i = 0; i < 3; i++) {
      const bloom = add(new THREE.IcosahedronGeometry(0.038, 0), i === 1 ? 'bloomAlt' : 'bloom', g, { outline: false });
      bloom.position.set((rand() - 0.5) * 0.34 * size, (0.28 + rand() * 0.09) * size, (rand() - 0.5) * 0.34 * size);
    }
  }

  /* --------------------------------------------------------------- props */

  function pond(x, z) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    root.add(g);

    const shore = add(new THREE.CylinderGeometry(0.74, 0.74, 0.04, 28), 'stone', g, { outline: false });
    shore.scale.set(1.28, 1, 0.94);
    shore.position.y = 0.012;

    const water = add(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 28), 'water', g, { outline: false });
    water.scale.set(1.28, 1, 0.94);
    water.position.y = 0.055;

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const stone = add(new THREE.IcosahedronGeometry(0.08 + rand() * 0.05, 0), 'stone', g, { outline: false });
      stone.position.set(Math.cos(a) * (0.72 + rand() * 0.06), 0.06, Math.sin(a) * (0.53 + rand() * 0.05));
      stone.rotation.set(rand(), rand(), rand());
      stone.scale.y = 0.7;
    }

    const lily = add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 10), 'leaf', g, { outline: false });
    lily.position.set(-0.22, 0.07, 0.12);
    const lilyBloom = add(new THREE.IcosahedronGeometry(0.042, 0), 'bloom', g, { outline: false });
    lilyBloom.position.set(-0.22, 0.1, 0.12);
  }

  function pathStone(x, z, ry) {
    const stone = add(boxGeo(0.42, 0.05, 0.32), 'stone', root);
    stone.position.set(x, GROUND + 0.01, z);
    stone.rotation.y = ry;
    stone.castShadow = false;
  }

  function fence(x, z, ry, count) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = ry;
    root.add(g);
    for (let i = 0; i < count; i++) {
      const post = add(boxGeo(0.11, 0.46, 0.11), 'wood', g);
      post.position.set(i * 0.37, 0.23, 0);
      const cap = add(boxGeo(0.14, 0.05, 0.14), 'stone', g);
      cap.position.set(i * 0.37, 0.48, 0);
    }
    for (const y of [0.19, 0.35]) {
      const rail = add(boxGeo(0.37 * (count - 1) + 0.12, 0.06, 0.055), 'wallAlt', g);
      rail.position.set((count - 1) * 0.185, y, 0);
    }
  }

  function lantern(x, z) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = -0.5;
    root.add(g);
    contactDisc(x, z, 0.7, built.contact * 0.8);
    lightPool(x + 0.2, z, 2.4);

    const post = add(boxGeo(0.08, 0.96, 0.08), 'wood', g);
    post.position.y = 0.48;
    const base = add(boxGeo(0.16, 0.08, 0.16), 'stone', g);
    base.position.y = 0.04;
    const arm = add(boxGeo(0.3, 0.06, 0.06), 'wood', g);
    arm.position.set(0.13, 0.96, 0);
    const lamp = add(boxGeo(0.2, 0.24, 0.2), 'glass', g, { outline: false });
    lamp.position.set(0.26, 0.85, 0);
    const cap = add(new THREE.ConeGeometry(0.18, 0.12, 4), 'roofAlt', g);
    cap.position.set(0.26, 1.02, 0);
    cap.rotation.y = Math.PI / 4;
    glowSprite(g, 0.26, 0.85, 0, 1.3);
  }

  function villager(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = ry;
    g.scale.setScalar(1.35);
    root.add(g);

    for (const side of [-1, 1]) {
      const leg = add(boxGeo(0.05, 0.14, 0.055), 'wood', g, { outline: false });
      leg.position.set(side * 0.05, 0.07, 0);
    }
    const body = add(new THREE.CapsuleGeometry(0.1, 0.19, 3, 8), 'accent', g);
    body.position.y = 0.29;
    const head = add(new THREE.SphereGeometry(0.093, 10, 8), 'wall', g);
    head.position.y = 0.47;
    const brim = add(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 10), 'roofAlt', g, { outline: false });
    brim.position.y = 0.51;
    const hat = add(new THREE.ConeGeometry(0.12, 0.1, 8), 'roofAlt', g);
    hat.position.y = 0.56;
    for (const side of [-1, 1]) {
      const arm = add(new THREE.CapsuleGeometry(0.034, 0.11, 2, 6), 'accent', g, { outline: false });
      arm.position.set(side * 0.12, 0.29, 0.01);
      arm.rotation.z = side * 0.2;
    }
  }

  function cropPatch(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = ry;
    root.add(g);

    const bed = add(boxGeo(1.2, 0.12, 0.84), 'soil', g);
    bed.position.y = 0.06;

    for (let row = 0; row < 3; row++) {
      const ridge = add(boxGeo(1.1, 0.06, 0.2), 'soil', g);
      ridge.position.set(0, 0.13, -0.26 + row * 0.26);
    }

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const px = -0.39 + col * 0.26;
        const pz = -0.26 + row * 0.26;
        const leaf = add(new THREE.IcosahedronGeometry(0.095, roundDetail), 'leaf', g, { outline: false });
        leaf.position.set(px, 0.22, pz);
        leaf.scale.y = 0.85;
        const inner = add(new THREE.IcosahedronGeometry(0.06, roundDetail), 'leafDeep', g, { outline: false });
        inner.position.set(px, 0.27, pz);
      }
    }
  }

  function scatter() {
    for (let i = 0; i < 26; i++) {
      const x = (rand() - 0.5) * 4.7;
      const z = (rand() - 0.5) * 4.6;
      const tuft = add(new THREE.ConeGeometry(0.05 + rand() * 0.03, 0.13 + rand() * 0.11, 4), 'grassDeep', root, { outline: false });
      tuft.position.set(x, GROUND + 0.055, z);
      tuft.rotation.z = (rand() - 0.5) * 0.5;
      tuft.castShadow = false;
    }
    for (let i = 0; i < 22; i++) {
      const x = (rand() - 0.5) * 4.7;
      const z = (rand() - 0.5) * 4.6;
      const bloom = add(new THREE.IcosahedronGeometry(0.045, 0), rand() > 0.5 ? 'bloom' : 'bloomAlt', root, { outline: false });
      bloom.position.set(x, GROUND + 0.04, z);
      bloom.castShadow = false;
    }
  }

  /* ---------------------------------------------------------- assemble */

  cottage(-1.45, -0.9, 0.12);
  shop(1.58, -0.25, 0.5);
  roundTree(-2.18, 0.78, 1.1);
  roundTree(2.18, 1.62, 0.95);
  pineTree(2.05, -2.0, 0.95);
  bush(-2.28, -0.55, 1);
  bush(-0.35, -1.95, 0.9);
  pond(-1.35, 1.45);
  fence(-2.15, -2.2, 0, 5);
  lantern(-0.3, 0.42);
  villager(0.5, 1.2, 2.3);
  cropPatch(0.62, 1.78, 0.1);

  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    pathStone(-1.5 + t * 1.7, 0.0 + t * 2.3, 0.35 + t * 0.5);
  }
  pathStone(1.55, 0.5, -0.25);
  pathStone(1.28, 1.02, 0.2);

  scatter();

  return root;
}
