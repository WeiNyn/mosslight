import * as THREE from '../vendor/three.module.min.js';
import { ROAD_TYPES } from './content.js';
import {
  addInk, disposeObject3D, makeBuilding3D, makeContactShadow, makeCrop3D, makeDecor3D, toonMat,
} from './meshes.js';
import { makeTownBuilding3D } from './town_meshes.js';
import { itemIcon } from './icons.js';

const SEASON_TILE = [
  { grass: '#a4b268', cliff: '#c4a27a', soil: '#a9744f', water: '#5f95a0' },
  { grass: '#99aa60', cliff: '#c4a27a', soil: '#ad7b53', water: '#5f95a0' },
  { grass: '#c2a769', cliff: '#c4a27a', soil: '#9d6a46', water: '#5f95a0' },
  { grass: '#e2e6df', cliff: '#c6c0b0', soil: '#9a9284', water: '#a9c8d3' },
];

const PREVIEW_TOWN_CTX = {
  floors: 1,
  h: 1,
  palette: 0,
  rowhouse: false,
  adjacentSame: 0,
  nearPath: false,
  nearSquare: false,
  nearChapel: false,
  pathMask: 0,
  stackMask: 0,
  skybridgeMask: 0,
  joinedMask: 0,
  marketMask: 0,
};

function baseTileBlock(topColor, cliffColor, w = 0.96, h = 0.1, d = 0.96) {
  const group = new THREE.Group();
  const cliff = new THREE.Mesh(
    new THREE.BoxGeometry(w, h * 0.72, d),
    toonMat(cliffColor),
  );
  cliff.position.y = h * 0.36;
  cliff.receiveShadow = true;
  addInk(cliff, { soft: true });
  group.add(cliff);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.01, h * 0.34, d + 0.01),
    toonMat(topColor),
  );
  cap.position.y = h * 0.85;
  cap.receiveShadow = true;
  addInk(cap, { soft: true });
  group.add(cap);

  const shadow = makeContactShadow(w * 1.18, d * 1.18, 0.2);
  shadow.position.y = 0.002;
  group.add(shadow);
  return group;
}

function buildToolDiorama(key, seasonIdx) {
  const pal = SEASON_TILE[seasonIdx] || SEASON_TILE[0];
  const group = new THREE.Group();

  if (key === 'compost') {
    group.add(baseTileBlock(pal.soil, pal.cliff));
    const mound = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.24, 7),
      toonMat('#785338'),
    );
    mound.position.y = 0.22;
    addInk(mound, { soft: true });
    group.add(mound);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.18, 5), toonMat('#669648'));
    stem.position.y = 0.36;
    group.add(stem);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.07), toonMat('#7eb158'));
      leaf.position.set(s * 0.07, 0.43, 0);
      leaf.rotation.z = s * 0.38;
      addInk(leaf, { soft: true });
      group.add(leaf);
    }
    return { group, elevDeg: 33 };
  }

  if (key === 'feed') {
    group.add(baseTileBlock(pal.grass, pal.cliff));
    const trough = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.34), toonMat('#9f6e44'));
    trough.position.y = 0.18;
    addInk(trough, { soft: true });
    group.add(trough);
    const grain = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), toonMat('#e7be5d'));
    grain.scale.set(1.15, 0.52, 0.72);
    grain.position.y = 0.26;
    addInk(grain, { soft: true });
    group.add(grain);
    return { group, elevDeg: 33 };
  }

  if (key === 'raise' || key === 'lower' || key === 'level') {
    group.add(baseTileBlock(pal.grass, pal.cliff));
    const blockH = key === 'raise' ? 0.36 : key === 'level' ? 0.16 : 0.06;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.76, blockH, 0.76), toonMat(pal.cliff));
    step.position.y = 0.1 + blockH * 0.5;
    addInk(step, { soft: true });
    group.add(step);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.78), toonMat(pal.grass));
    cap.position.y = 0.1 + blockH + 0.025;
    addInk(cap, { soft: true });
    group.add(cap);
    if (key === 'raise' || key === 'lower') {
      const arrowMat = toonMat(key === 'raise' ? '#6f8f58' : '#6593a8');
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 6), arrowMat);
      cone.position.y = 0.1 + blockH + 0.23;
      if (key === 'lower') cone.rotation.x = Math.PI;
      addInk(cone, { soft: true });
      group.add(cone);
    }
    return { group, elevDeg: 32 };
  }

  if (key === 'grass') {
    group.add(baseTileBlock(pal.grass, pal.cliff));
    for (const [gx, gz, h] of [[-0.2, -0.15, 0.18], [0.16, -0.1, 0.22], [-0.04, 0.16, 0.2], [0.22, 0.18, 0.15]]) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 4), toonMat('#77a255'));
      blade.position.set(gx, 0.1 + h * 0.5, gz);
      addInk(blade, { soft: true });
      group.add(blade);
    }
    return { group, elevDeg: 34 };
  }

  if (key === 'extend') {
    const sea = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.06, 1.06),
      toonMat(pal.water, { transparent: true, opacity: 0.88 }),
    );
    sea.position.y = 0.03;
    group.add(sea);
    const island = baseTileBlock(pal.grass, pal.cliff, 0.64, 0.16, 0.64);
    island.position.y = 0.04;
    group.add(island);
    return { group, elevDeg: 34 };
  }

  if (key === 'carve') {
    const sea = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.06, 1.04),
      toonMat(pal.water, { transparent: true, opacity: 0.9 }),
    );
    sea.position.y = 0.03;
    group.add(sea);
    const edge = baseTileBlock(pal.grass, pal.cliff, 0.44, 0.15, 0.96);
    edge.position.set(-0.26, 0.02, 0);
    group.add(edge);
    return { group, elevDeg: 34 };
  }

  /* clear */
  group.add(baseTileBlock(pal.grass, pal.cliff));
  const markMat = toonMat('#c96352');
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.075), markMat);
    bar.position.y = 0.15;
    bar.rotation.y = angle;
    addInk(bar, { soft: true });
    group.add(bar);
  }
  return { group, elevDeg: 35 };
}

function buildItemModel(kind, key, seasonIdx, winMat) {
  const pal = SEASON_TILE[seasonIdx] || SEASON_TILE[0];
  if (kind === 'tool') return buildToolDiorama(key, seasonIdx);

  const root = new THREE.Group();

  if (kind === 'seed') {
    root.add(baseTileBlock(pal.soil, pal.cliff));
    const crop = makeCrop3D(key, true, 3).group;
    crop.position.y = 0.1;
    root.add(crop);
    return { group: root, elevDeg: 32 };
  }

  if (kind === 'decor') {
    root.add(baseTileBlock(pal.grass, pal.cliff));
    const isRoad = ROAD_TYPES.includes(key);
    const isLinear = key === 'hedge' || key === 'fence_wood' || key === 'brook';
    const nb = isRoad
      ? { n: true, s: true, w: false, e: false, mask: 5, count: 2, brookMask: 0, pathMask: 5 }
      : isLinear
        ? { n: false, s: false, w: true, e: true, mask: 10, count: 2, brookMask: key === 'brook' ? 10 : 0, pathMask: 0 }
        : { n: false, s: false, w: false, e: false, mask: 0, count: 0, brookMask: 0, pathMask: 0 };
    const decor = makeDecor3D(key, nb, seasonIdx, winMat).group;
    decor.position.y = 0.1;
    root.add(decor);
    const flat = isRoad || key === 'flowerbed' || key === 'brook' || key === 'picnic';
    return { group: root, elevDeg: flat ? 38 : 30 };
  }

  if (kind === 'town') {
    root.add(baseTileBlock(pal.grass, pal.cliff));
    const town = makeTownBuilding3D(key, 1, PREVIEW_TOWN_CTX, winMat, seasonIdx).group;
    town.position.y = 0.1;
    root.add(town);
    return { group: root, elevDeg: 29 };
  }

  if (kind === 'farm') {
    root.add(baseTileBlock(pal.grass, pal.cliff, 1.12, 0.1, 1.12));
    const bldg = makeBuilding3D(key, 0, 1, false, winMat, false).group;
    bldg.position.y = 0.1;
    root.add(bldg);
    return { group: root, elevDeg: 29 };
  }

  return buildToolDiorama('clear', seasonIdx);
}

export function createItemPreview(popoverEl) {
  if (!popoverEl) {
    return { show() {}, hide() {}, isVisible: () => false };
  }

  const canvas = popoverEl.querySelector('.ip-canvas');
  const fallbackEl = popoverEl.querySelector('.ip-fallback');
  const titleEl = popoverEl.querySelector('.ip-title');
  const costEl = popoverEl.querySelector('.ip-cost');
  const tagsEl = popoverEl.querySelector('.ip-tags');
  const descEl = popoverEl.querySelector('.ip-desc');

  const winMat = new THREE.MeshBasicMaterial({ color: 0xe8dec0 });
  winMat.userData = { shared: true };

  let renderer = null;
  let webglFailed = false;
  let scene = null;
  let camera = null;
  let hemiLight = null;
  let sunLight = null;
  let fillLight = null;
  let turntable = null;
  let activeModel = null;
  let activeSig = '';
  let activeButton = null;
  let rafId = 0;
  let lastTick = 0;
  let currentYaw = 0.62;
  let currentElevDeg = 32;
  let currentTarget = new THREE.Vector3(0, 0.3, 0);
  let currentHalfHeight = 0.85;

  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  function showFallback(spec) {
    if (canvas) canvas.hidden = true;
    if (fallbackEl) {
      fallbackEl.hidden = false;
      fallbackEl.innerHTML = itemIcon(spec.kind, spec.key);
    }
  }

  function showCanvas() {
    if (canvas) canvas.hidden = false;
    if (fallbackEl) fallbackEl.hidden = true;
  }

  function ensureRenderer() {
    if (webglFailed) return false;
    if (renderer) return true;
    if (!canvas) {
      webglFailed = true;
      return false;
    }
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
      renderer.setClearAlpha(0);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = false;
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        webglFailed = true;
        stopLoop();
      });

      scene = new THREE.Scene();
      hemiLight = new THREE.HemisphereLight(0xfdf0d0, 0xb99f7d, 0.94);
      scene.add(hemiLight);

      sunLight = new THREE.DirectionalLight(0xffeec2, 0.62);
      sunLight.position.set(6, 10, 7);
      scene.add(sunLight);

      fillLight = new THREE.DirectionalLight(0xb9d3cf, 0.30);
      fillLight.position.set(-7, 4, -5);
      scene.add(fillLight);

      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
      turntable = new THREE.Group();
      scene.add(turntable);
      return true;
    } catch {
      webglFailed = true;
      renderer = null;
      return false;
    }
  }

  function syncLighting(seasonIdx) {
    if (!hemiLight) return;
    if (seasonIdx === 3) {
      hemiLight.color.set('#f3f7f8');
      hemiLight.groundColor.set('#c7c4ba');
    } else {
      hemiLight.color.set('#fdf0d0');
      hemiLight.groundColor.set('#b99f7d');
    }
  }

  function frameCamera() {
    if (!renderer || !camera || !canvas) return;
    const cssW = Math.max(120, canvas.clientWidth || 188);
    const cssH = Math.max(90, canvas.clientHeight || 126);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(cssW, cssH, false);

    const aspect = cssW / cssH;
    const elev = THREE.MathUtils.degToRad(currentElevDeg);
    const fit = Math.max(currentHalfHeight, currentHalfHeight / Math.max(aspect, 0.85));
    camera.left = -fit * aspect;
    camera.right = fit * aspect;
    camera.top = fit;
    camera.bottom = -fit;
    camera.updateProjectionMatrix();

    const radius = 14;
    camera.position.set(
      currentTarget.x + Math.sin(currentYaw) * Math.cos(elev) * radius,
      currentTarget.y + Math.sin(elev) * radius,
      currentTarget.z + Math.cos(currentYaw) * Math.cos(elev) * radius,
    );
    camera.lookAt(currentTarget);
  }

  function renderFrame() {
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTick = 0;
  }

  function tick(now) {
    rafId = 0;
    if (popoverEl.hidden || document.hidden || webglFailed) return;
    if (lastTick > 0 && turntable) {
      const dt = Math.min(0.08, Math.max(0, (now - lastTick) / 1000));
      turntable.rotation.y += dt * 0.55;
      renderFrame();
    }
    lastTick = now;
    if (!reducedMotion()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function startLoop() {
    if (rafId || popoverEl.hidden || reducedMotion() || document.hidden || webglFailed) return;
    lastTick = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function positionPopover(anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    const cardW = popoverEl.offsetWidth || 204;
    const rawLeft = rect.left + rect.width * 0.5 - cardW * 0.5;
    const left = Math.max(8, Math.min(window.innerWidth - cardW - 8, rawLeft));
    const bottom = Math.max(12, window.innerHeight - rect.top + 10);
    const arrowX = Math.max(16, Math.min(cardW - 16, rect.left + rect.width * 0.5 - left));
    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.bottom = `${Math.round(bottom)}px`;
    popoverEl.style.setProperty('--arrow-x', `${Math.round(arrowX)}px`);
  }

  function setModel(spec, seasonIdx) {
    const sig = `${spec.kind}:${spec.key}:${seasonIdx}`;
    if (!ensureRenderer()) {
      showFallback(spec);
      return;
    }
    showCanvas();
    syncLighting(seasonIdx);

    if (activeSig !== sig || !activeModel) {
      if (activeModel) {
        turntable.remove(activeModel);
        disposeObject3D(activeModel);
        activeModel = null;
      }
      const built = buildItemModel(spec.kind, spec.key, seasonIdx, winMat);
      activeModel = built.group;
      currentElevDeg = built.elevDeg;

      const box = new THREE.Box3().setFromObject(activeModel);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      activeModel.position.set(-center.x, -box.min.y, -center.z);

      const elevRad = THREE.MathUtils.degToRad(currentElevDeg);
      const diagXZ = Math.hypot(size.x, size.z);
      const projH = size.y * Math.cos(elevRad) + diagXZ * Math.sin(elevRad) * 0.72;
      const projW = diagXZ;
      currentHalfHeight = Math.max(projH * 0.5, projW * 0.38, 0.42) * 1.18;
      currentTarget.set(0, size.y * 0.45, 0);

      turntable.rotation.y = 0;
      turntable.add(activeModel);
      activeSig = sig;
    }

    frameCamera();
    renderFrame();
  }

  function show(anchorEl, spec, meta, seasonIdx = 0) {
    if (!anchorEl || !spec?.kind || !spec?.key) return;
    activeButton = anchorEl;

    if (titleEl) titleEl.textContent = meta?.title || spec.key;
    if (costEl) costEl.textContent = meta?.cost || '';
    if (descEl) descEl.textContent = meta?.desc || '';
    if (tagsEl) {
      tagsEl.innerHTML = '';
      const tags = Array.isArray(meta?.tags) ? meta.tags.filter(Boolean) : [];
      tagsEl.hidden = tags.length === 0;
      for (const tag of tags) {
        const span = document.createElement('span');
        span.className = 'ip-tag';
        span.textContent = tag;
        tagsEl.appendChild(span);
      }
    }

    popoverEl.hidden = false;
    positionPopover(anchorEl);
    setModel(spec, seasonIdx);
    startLoop();
  }

  function hide() {
    stopLoop();
    activeButton = null;
    popoverEl.hidden = true;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (!popoverEl.hidden && activeButton) startLoop();
  });

  return {
    show,
    hide,
    isVisible: () => !popoverEl.hidden,
  };
}
