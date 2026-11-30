import * as THREE from '../vendor/three.module.min.js';
import { rng32 } from './sketch.js';

function canvasTexture(draw, seed) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  draw(ctx, rng32(seed));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  return tex;
}

const shingles = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#b9b9b9';
  ctx.lineWidth = 2.6;
  for (let y = 12; y < 128; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
    for (let x = (y / 18) % 2 ? 8 : 20; x < 128; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
    }
  }
}, 0x51a7e);

const plaster = canvasTexture((ctx, rand) => {
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#ebebeb' : '#d4d4d4';
    ctx.fillRect(rand() * 128, rand() * 128, 1 + rand() * 3, 1 + rand() * 2);
  }
}, 0xb1a5e);

const brick = canvasTexture((ctx) => {
  ctx.strokeStyle = '#c2c2c2';
  ctx.lineWidth = 2.6;
  for (let y = 16; y < 128; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
    for (let x = (y / 22) % 2 ? 10 : 34; x < 128; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
}, 0xc1a7e);

const cobbles = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 2.6;
  for (let y = 6; y < 128; y += 18) {
    for (let x = 6 + (rand() * 8); x < 128; x += 24) {
      ctx.beginPath();
      ctx.roundRect(x, y, 17, 13, 5);
      ctx.stroke();
    }
  }
}, 0xd1a7e);

const timber = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 2.2;
  for (let x = 8; x < 128; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x - 3, 40, x + 4, 80, x, 128);
    ctx.stroke();
  }
}, 0xe1a7e);

const stripes = canvasTexture((ctx) => {
  ctx.fillStyle = '#d2d2d2';
  for (let x = 0; x < 128; x += 24) ctx.fillRect(x, 0, 12, 128);
}, 0xf1a7e);

const thatch = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#dedede';
  ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + rand() * 8, y + 12 + rand() * 6);
    ctx.stroke();
  }
}, 0x101a7e);

const stone = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#dedede';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 80; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 5 + rand() * 10, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }
}, 0x111a7e);

const glass = canvasTexture((ctx) => {
  ctx.strokeStyle = '#eeeeee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, 96);
  ctx.lineTo(84, 12);
  ctx.moveTo(48, 112);
  ctx.lineTo(116, 32);
  ctx.stroke();
}, 0x121a7e);

const grass = canvasTexture((ctx, rand) => {
  ctx.strokeStyle = '#d2d2d2';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 420; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const len = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - len);
    ctx.stroke();
  }
}, 0x201a7e);

export const PATTERN_TEX = {
  shingles,
  plaster,
  brick,
  cobbles,
  timber,
  stripes,
  thatch,
  stone,
  glass,
  grass,
};
