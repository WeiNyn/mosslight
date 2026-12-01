import * as THREE from '../../vendor/three.module.min.js';
import { STYLES, materialize } from './styles.js';
import { buildDiorama } from './assets.js';

const VIEW = 8.6;
const TARGET = new THREE.Vector3(0, -0.05, 0);
const cards = [];
let motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function cardMarkup(style) {
  return `
    <div class="stage" style="background:${style.bg}">
      <canvas aria-label="${style.name} asset set preview"></canvas>
      <span class="setnum">${style.index}</span>
      <button class="zoom" type="button" aria-expanded="false">Enlarge</button>
    </div>
    <div class="meta">
      <div class="meta-head">
        <h2>${style.name}</h2>
        <span class="tag">Set ${style.index}</span>
      </div>
      <p class="tagline">${style.tagline}</p>
      <ul class="notes">${style.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
      <div class="swatches" aria-label="Palette">
        ${style.swatches.map((c) => `<span style="--c:${c}" title="${c}"></span>`).join('')}
      </div>
    </div>`;
}

function makeCard(style, root) {
  const card = document.createElement('article');
  card.className = `card card-${style.id}`;
  card.innerHTML = cardMarkup(style);
  root.append(card);

  const stage = card.querySelector('.stage');
  const canvas = card.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearAlpha(0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = style.tone.mode === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = style.tone.exposure;

  const scene = new THREE.Scene();
  const built = materialize(style, renderer);
  scene.environment = built.env;
  scene.add(buildDiorama(built, style));

  const [sky, ground, hemiIntensity] = style.lights.hemi;
  scene.add(new THREE.HemisphereLight(sky, ground, hemiIntensity));
  scene.add(new THREE.AmbientLight(0xffffff, style.lights.ambient ?? 0));

  const [sunColor, sunIntensity, sunPos] = style.lights.sun;
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.set(...sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = style.look.shadowRadius ?? 4;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.02;
  const shadowCam = sun.shadow.camera;
  shadowCam.left = -5;
  shadowCam.right = 5;
  shadowCam.top = 5;
  shadowCam.bottom = -5;
  shadowCam.near = 0.5;
  shadowCam.far = 30;
  shadowCam.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);

  if (style.lights.fill) {
    const [fillColor, fillIntensity, fillPos] = style.lights.fill;
    const fill = new THREE.DirectionalLight(fillColor, fillIntensity);
    fill.position.set(...fillPos);
    scene.add(fill);
  }

  for (const p of style.lights.points || []) {
    const point = new THREE.PointLight(p.color, p.intensity, p.distance ?? 4);
    point.position.set(...p.at);
    scene.add(point);
  }

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const state = {
    card,
    stage,
    renderer,
    scene,
    camera,
    yaw: 0.85,
    spinning: !motionPaused,
    dragging: false,
    visible: true,
  };

  function placeCamera() {
    const elev = THREE.MathUtils.degToRad(34);
    const radius = 16;
    camera.position.set(
      TARGET.x + Math.sin(state.yaw) * Math.cos(elev) * radius,
      TARGET.y + Math.sin(elev) * radius,
      TARGET.z + Math.cos(state.yaw) * Math.cos(elev) * radius,
    );
    camera.lookAt(TARGET);
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const halfHeight = Math.max(VIEW * 0.384, (VIEW * 0.47) / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver((entries) => {
    state.visible = entries.some((e) => e.isIntersecting);
  }, { threshold: 0.01 }).observe(stage);

  let dragX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    card.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    state.yaw -= (e.clientX - dragX) * 0.009;
    dragX = e.clientX;
  });
  const endDrag = (e) => {
    if (!state.dragging) return;
    state.dragging = false;
    if (canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    card.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const zoom = card.querySelector('.zoom');
  zoom.addEventListener('click', () => toggleFocus(card, zoom));

  state.placeCamera = placeCamera;
  state.resize = resize;
  state.zoomButton = zoom;
  cards.push(state);
  placeCamera();
  resize();
  return state;
}

function toggleFocus(card, button) {
  const focused = card.classList.contains('is-focus');
  if (focused) {
    card.classList.remove('is-focus');
    document.body.classList.remove('has-focus');
    const state = cards.find((c) => c.card === card);
    if (state) state.spinning = !motionPaused;
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Enlarge';
  } else {
    for (const other of document.querySelectorAll('.card.is-focus')) {
      other.classList.remove('is-focus');
      const otherButton = other.querySelector('.zoom');
      otherButton.setAttribute('aria-expanded', 'false');
      otherButton.textContent = 'Enlarge';
    }
    card.classList.add('is-focus');
    document.body.classList.add('has-focus');
    const state = cards.find((c) => c.card === card);
    if (state) { state.yaw = 0.85; state.spinning = false; }
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Close';
  }
}

function boot() {
  const root = document.querySelector('#sets');
  for (const style of STYLES) makeCard(style, root);

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = document.querySelector('.card.is-focus');
    if (open) toggleFocus(open, open.querySelector('.zoom'));
  });

  const motion = document.querySelector('#motion');
  if (motionPaused) {
    for (const c of cards) c.spinning = false;
    motion.setAttribute('aria-pressed', 'true');
    motion.textContent = 'Play motion';
  }
  motion.addEventListener('click', () => {
    motionPaused = !motionPaused;
    for (const c of cards) c.spinning = !motionPaused;
    motion.setAttribute('aria-pressed', String(motionPaused));
    motion.textContent = motionPaused ? 'Play motion' : 'Pause motion';
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const c of cards) {
      if (!c.visible) continue;
      if (c.spinning && !c.dragging) c.yaw += dt * 0.17;
      c.placeCamera();
      c.renderer.render(c.scene, c.camera);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
