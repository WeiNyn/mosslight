import * as THREE from '../../vendor/three.module.min.js';
import { STYLES, materialize } from './styles.js';
import { ALL_ENTRIES, CATEGORIES, buildReviewAsset } from './library.js';
import { disposeReviewGroup, placeOrbitCamera } from './gouache.js';

const STYLE = STYLES.find((s) => s.id === 'storybook');
const THUMB_SIZE = 448;
const STORE_KEY = 'mosslight.art.reviewed.v1';

const known = new Set(ALL_ENTRIES.map((entry) => entry.id));
const reviewed = new Set(loadReviewed().filter((id) => known.has(id)));
const thumbs = new Map();
let current = -1;
let currentVariant = 0;
let motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadReviewed() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveReviewed() {
  localStorage.setItem(STORE_KEY, JSON.stringify([...reviewed]));
}

/* ------------------------------------------------------------- rendering */

function makeLights(style) {
  const group = new THREE.Group();
  const [sky, ground, hemiIntensity] = style.lights.hemi;
  group.add(new THREE.HemisphereLight(sky, ground, hemiIntensity));
  group.add(new THREE.AmbientLight(0xffffff, style.lights.ambient ?? 0));

  const [sunColor, sunIntensity, sunPos] = style.lights.sun;
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.set(...sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = style.look.shadowRadius ?? 3;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.02;
  const cam = sun.shadow.camera;
  cam.left = -3;
  cam.right = 3;
  cam.top = 3;
  cam.bottom = -3;
  cam.near = 0.5;
  cam.far = 24;
  cam.updateProjectionMatrix();
  group.add(sun, sun.target);

  if (style.lights.fill) {
    const [fillColor, fillIntensity, fillPos] = style.lights.fill;
    const fill = new THREE.DirectionalLight(fillColor, fillIntensity);
    fill.position.set(...fillPos);
    group.add(fill);
  }
  return group;
}

const built = materialize(STYLE, null);

const thumbCanvas = document.createElement('canvas');
thumbCanvas.width = THUMB_SIZE;
thumbCanvas.height = THUMB_SIZE;
const thumbRenderer = new THREE.WebGLRenderer({ canvas: thumbCanvas, antialias: true, alpha: true });
thumbRenderer.setClearAlpha(0);
thumbRenderer.setPixelRatio(1);
thumbRenderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
thumbRenderer.shadowMap.enabled = true;
thumbRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
thumbRenderer.toneMapping = STYLE.tone.mode === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
thumbRenderer.toneMappingExposure = STYLE.tone.exposure;

const thumbScene = new THREE.Scene();
thumbScene.add(makeLights(STYLE));
const thumbCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);

function renderThumb(entry) {
  const framed = buildReviewAsset(entry, 0, built);
  thumbScene.add(framed.group);
  placeOrbitCamera(thumbCamera, 0.85, framed.target, framed.halfHeight, 1, framed.elevation);
  thumbRenderer.render(thumbScene, thumbCamera);
  const url = thumbCanvas.toDataURL('image/png');
  thumbScene.remove(framed.group);
  disposeReviewGroup(framed.group);
  return url;
}

/* ------------------------------------------------------------------ page */

const libraryEl = document.querySelector('#library');
const progressEl = document.querySelector('#progress');
const filterBtn = document.querySelector('#filter');
const resetBtn = document.querySelector('#reset');

function updateProgress() {
  progressEl.textContent = `${reviewed.size} / ${ALL_ENTRIES.length} reviewed`;
  document.body.classList.toggle('review-complete', reviewed.size === ALL_ENTRIES.length);
}

function renderGrid() {
  libraryEl.textContent = '';
  for (const cat of CATEGORIES) {
    const section = document.createElement('section');
    section.className = 'cat';
    section.dataset.cat = cat.id;

    const head = document.createElement('div');
    head.className = 'cat-head';
    head.innerHTML = `
      <div>
        <h2>${cat.label}</h2>
        <p>${cat.blurb}</p>
      </div>
      <span class="cat-count">${cat.entries.length} pieces</span>`;
    section.append(head);

    const grid = document.createElement('div');
    grid.className = 'grid';

    for (const entry of cat.entries) {
      const button = document.createElement('button');
      button.className = 'thumb';
      button.type = 'button';
      button.dataset.id = entry.id;
      button.setAttribute('aria-label', `Inspect ${entry.name}`);
      button.innerHTML = `
        <span class="thumb-img"><img alt="" loading="lazy" decoding="async" /></span>
        <span class="thumb-name">${entry.name}</span>
        <span class="thumb-tag">${entry.variants.length > 1 ? `${entry.variants.length} views` : entry.variants[0].label}</span>
        <span class="thumb-check" aria-hidden="true">✓</span>`;
      const img = button.querySelector('img');
      img.alt = `${entry.name}, Storybook Gouache preview`;
      const url = thumbs.get(entry.id);
      if (url) img.src = url;
      if (reviewed.has(entry.id)) button.classList.add('is-reviewed');
      button.addEventListener('click', () => openEntry(entry.id));
      grid.append(button);
    }

    section.append(grid);
    libraryEl.append(section);
  }
  applyFilter();
  updateProgress();
}

async function generateThumbs() {
  let done = 0;
  progressEl.textContent = `Rendering previews · 0 / ${ALL_ENTRIES.length}`;
  for (const entry of ALL_ENTRIES) {
    try {
      thumbs.set(entry.id, renderThumb(entry));
    } catch (error) {
      console.error('preview failed', entry.id, error);
    }
    done += 1;
    progressEl.textContent = `Rendering previews · ${done} / ${ALL_ENTRIES.length}`;
    const button = libraryEl.querySelector(`.thumb[data-id="${entry.id}"] img`);
    if (button) button.src = thumbs.get(entry.id);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  updateProgress();
}

function applyFilter() {
  const hideReviewed = filterBtn.getAttribute('aria-pressed') === 'true';
  for (const button of libraryEl.querySelectorAll('.thumb')) {
    const hidden = hideReviewed && reviewed.has(button.dataset.id);
    button.classList.toggle('is-hidden', hidden);
  }
}

/* --------------------------------------------------------------- details */

const inspector = document.querySelector('#inspector');
const detailCanvas = document.querySelector('#detail');
const detailCat = document.querySelector('#i-cat');
const detailName = document.querySelector('#i-name');
const detailNote = document.querySelector('#i-note');
const detailHeight = document.querySelector('#i-height');
const detailFootprint = document.querySelector('#i-footprint');
const variantRow = document.querySelector('#i-variants');
const prevBtn = document.querySelector('#i-prev');
const nextBtn = document.querySelector('#i-next');
const reviewedBtn = document.querySelector('#i-reviewed');
const closeBtn = document.querySelector('.inspector-close');

const detailRenderer = new THREE.WebGLRenderer({ canvas: detailCanvas, antialias: true, alpha: true });
detailRenderer.setClearAlpha(0);
detailRenderer.shadowMap.enabled = true;
detailRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
detailRenderer.toneMapping = STYLE.tone.mode === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
detailRenderer.toneMappingExposure = STYLE.tone.exposure;

const detailScene = new THREE.Scene();
detailScene.add(makeLights(STYLE));
const detailCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);

let detail = null;
let detailYaw = 0.85;
let dragging = false;
let dragX = 0;

function resizeDetail() {
  const rect = detailCanvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  detailRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  detailRenderer.setSize(w, h, false);
  if (detail) {
    placeOrbitCamera(detailCamera, detailYaw, detail.framed.target, detail.framed.halfHeight, w / h, detail.framed.elevation);
  }
}

function buildDetail(variantIndex) {
  if (detail) {
    detailScene.remove(detail.framed.group);
    disposeReviewGroup(detail.framed.group);
  }
  const entry = ALL_ENTRIES[current];
  currentVariant = Math.min(variantIndex, entry.variants.length - 1);
  const framed = buildReviewAsset(entry, currentVariant, built);
  detail = { framed };
  detailScene.add(framed.group);
  detailYaw = 0.85;
  const rect = detailCanvas.parentElement.getBoundingClientRect();
  placeOrbitCamera(detailCamera, detailYaw, framed.target, framed.halfHeight, rect.width / rect.height, framed.elevation);

  detailHeight.textContent = `${framed.height.toFixed(2)} units tall`;
  detailFootprint.textContent = `${framed.footprint.toFixed(2)} units wide`;

  for (const chip of variantRow.querySelectorAll('button')) {
    chip.classList.toggle('is-on', Number(chip.dataset.index) === currentVariant);
  }
}

function fillInspector() {
  const entry = ALL_ENTRIES[current];
  detailCat.textContent = entry.categoryLabel;
  detailName.textContent = entry.name;
  detailNote.textContent = entry.note;

  variantRow.textContent = '';
  entry.variants.forEach((variant, index) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.index = String(index);
    chip.textContent = variant.label;
    chip.addEventListener('click', () => buildDetail(index));
    variantRow.append(chip);
  });

  const isReviewed = reviewed.has(entry.id);
  reviewedBtn.textContent = isReviewed ? 'Reviewed ✓' : 'Mark reviewed';
  reviewedBtn.classList.toggle('is-on', isReviewed);
  prevBtn.disabled = current === 0;
  nextBtn.disabled = current === ALL_ENTRIES.length - 1;
}

function openEntry(id) {
  current = ALL_ENTRIES.findIndex((entry) => entry.id === id);
  if (current < 0) return;
  fillInspector();
  buildDetail(0);
  inspector.hidden = false;
  document.body.classList.add('has-inspector');
  resizeDetail();
  closeBtn.focus();
}

function closeInspector() {
  inspector.hidden = true;
  document.body.classList.remove('has-inspector');
  if (detail) {
    detailScene.remove(detail.framed.group);
    disposeReviewGroup(detail.framed.group);
    detail = null;
  }
}

function step(delta) {
  const next = current + delta;
  if (next < 0 || next >= ALL_ENTRIES.length) return;
  current = next;
  fillInspector();
  buildDetail(0);
}

function toggleReviewed() {
  const entry = ALL_ENTRIES[current];
  if (reviewed.has(entry.id)) reviewed.delete(entry.id);
  else reviewed.add(entry.id);
  saveReviewed();
  const button = libraryEl.querySelector(`.thumb[data-id="${entry.id}"]`);
  if (button) button.classList.toggle('is-reviewed', reviewed.has(entry.id));
  fillInspector();
  applyFilter();
  updateProgress();
}

closeBtn.addEventListener('click', closeInspector);
inspector.addEventListener('click', (e) => {
  if (e.target === inspector) closeInspector();
});
prevBtn.addEventListener('click', () => step(-1));
nextBtn.addEventListener('click', () => step(1));
reviewedBtn.addEventListener('click', toggleReviewed);

window.addEventListener('keydown', (event) => {
  if (inspector.hidden) return;
  if (event.key === 'Escape') closeInspector();
  else if (event.key === 'ArrowLeft') step(-1);
  else if (event.key === 'ArrowRight') step(1);
  else if (event.key === 'r' || event.key === 'R') toggleReviewed();
});

detailCanvas.addEventListener('pointerdown', (event) => {
  dragging = true;
  dragX = event.clientX;
  detailCanvas.setPointerCapture(event.pointerId);
});
detailCanvas.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  detailYaw -= (event.clientX - dragX) * 0.009;
  dragX = event.clientX;
});
const endDrag = (event) => {
  if (!dragging) return;
  dragging = false;
  if (detailCanvas.hasPointerCapture?.(event.pointerId)) detailCanvas.releasePointerCapture(event.pointerId);
};
detailCanvas.addEventListener('pointerup', endDrag);
detailCanvas.addEventListener('pointercancel', endDrag);

new ResizeObserver(() => {
  if (!inspector.hidden) resizeDetail();
}).observe(detailCanvas.parentElement);

filterBtn.addEventListener('click', () => {
  const on = filterBtn.getAttribute('aria-pressed') === 'true';
  filterBtn.setAttribute('aria-pressed', String(!on));
  filterBtn.textContent = on ? 'Hide reviewed' : 'Showing unreviewed';
  applyFilter();
});

resetBtn.addEventListener('click', () => {
  reviewed.clear();
  saveReviewed();
  for (const button of libraryEl.querySelectorAll('.thumb.is-reviewed')) button.classList.remove('is-reviewed');
  fillInspectorIfOpen();
  applyFilter();
  updateProgress();
});

function fillInspectorIfOpen() {
  if (!inspector.hidden) fillInspector();
}

const motionBtn = document.querySelector('#motion');
if (motionBtn) {
  motionBtn.setAttribute('aria-pressed', String(!motionOn));
  motionBtn.textContent = motionOn ? 'Pause motion' : 'Play motion';
  motionBtn.addEventListener('click', () => {
    motionOn = !motionOn;
    motionBtn.setAttribute('aria-pressed', String(!motionOn));
    motionBtn.textContent = motionOn ? 'Pause motion' : 'Play motion';
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!inspector.hidden && detail) {
    if (motionOn && !dragging) detailYaw += dt * 0.24;
    const rect = detailCanvas.parentElement.getBoundingClientRect();
    placeOrbitCamera(detailCamera, detailYaw, detail.framed.target, detail.framed.halfHeight, rect.width / Math.max(1, rect.height), detail.framed.elevation);
    detailRenderer.render(detailScene, detailCamera);
  }
  requestAnimationFrame(frame);
}

renderGrid();
updateProgress();
generateThumbs();
requestAnimationFrame(frame);
