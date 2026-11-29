const MUTE_KEY = 'chill-farm-mute';
const MUSIC_KEY = 'chill-farm-music';

function readBool(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function saveBool(key, val) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val ? '1' : '0');
  } catch {
    /* ignore storage errors */
  }
}

// Seasonal pentatonic scales (frequencies in Hz)
const SEASON_SCALES = [
  // Spring: bright C major pentatonic
  [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
  // Summer: warm F lydian-pentatonic
  [261.63, 329.63, 349.23, 392.00, 440.00, 523.25, 659.25, 698.46],
  // Autumn: gentle D minor pentatonic
  [220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25, 587.33],
  // Winter: airy high fifths & open fourths
  [293.66, 329.63, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00],
];

export function createAudio() {
  let ctx = null;
  let master = null;
  let rainNode = null;
  let rainGain = null;
  let muted = readBool(MUTE_KEY, false);
  let musicOn = readBool(MUSIC_KEY, true);
  let hidden = false;
  let lastRainy = false;
  let lastSeason = 0;
  let lastNight = 0;

  let nextNoteAt = 0;
  let noteStep = 0;
  let nextBirdAt = 0;
  let nextCricketAt = 0;

  function AudioCtor() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const Ctor = AudioCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted || hidden ? 0 : 0.16;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  function syncMasterGain() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const target = muted || hidden ? 0 : 0.16;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(target, now, 0.04);
  }

  function canPlay() {
    return Boolean(!muted && !hidden && ctx && master && ctx.state === 'running');
  }

  function unlock() {
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().then(() => {
        syncMasterGain();
        updateAmbience(lastRainy, { season: lastSeason, night: lastNight });
      }).catch(() => {});
    } else {
      syncMasterGain();
    }
  }

  function tone(freq, { type = 'sine', start = 0, dur = 0.14, gain = 0.25, endFreq = null, attack = 0.012 } = {}) {
    if (!canPlay()) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function pianoNote(freq, { start = 0, dur = 2.1, gain = 0.09 } = {}) {
    if (!canPlay()) return;
    const t0 = ctx.currentTime + start;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2600, freq * 4.2), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), t0 + dur * 0.7);
    lp.connect(master);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(lp);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    osc1.connect(g);
    osc1.start(t0);
    osc1.stop(t0 + dur + 0.04);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, t0);
    const g2 = ctx.createGain();
    g2.gain.value = 0.16;
    osc2.connect(g2);
    g2.connect(g);
    osc2.start(t0);
    osc2.stop(t0 + dur + 0.04);
  }

  function noiseBurst({ start = 0, dur = 0.09, filterFreq = 800, q = 1.2, gain = 0.12 } = {}) {
    if (!canPlay()) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const g = ctx.createGain();
    const t0 = ctx.currentTime + start;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function ensureRainLayer() {
    if (!ctx || !master || rainNode) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 380;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;

    rainGain = ctx.createGain();
    rainGain.gain.value = 0;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(rainGain);
    rainGain.connect(master);
    src.start();
    rainNode = src;
  }

  function stepGenerativeMusic(nowMs, season, night) {
    if (!musicOn || !canPlay()) return;
    if (!nextNoteAt) {
      nextNoteAt = nowMs + 900;
      return;
    }
    if (nowMs < nextNoteAt) return;

    const scale = SEASON_SCALES[season % SEASON_SCALES.length];
    const phrase = [0, 2, 4, 5, 4, 3, 2, 1];
    const idx = (phrase[noteStep % phrase.length] + (Math.random() < 0.35 ? 1 : 0)) % scale.length;
    const freq = scale[idx] * (night > 0.5 ? 0.5 : 1);
    const dur = night > 0.5 ? 2.6 : 2.1;
    const gain = night > 0.5 ? 0.065 : 0.085;

    pianoNote(freq, { dur, gain });
    if (noteStep % 4 === 0) {
      const harm = scale[(idx + 2) % scale.length] * 0.5;
      pianoNote(harm, { start: 0.22, dur: dur + 0.3, gain: gain * 0.72 });
    }
    noteStep += 1;
    const pause = (night > 0.5 ? 2800 : 1900) + Math.random() * 2200;
    nextNoteAt = nowMs + pause;
  }

  function stepNatureAmbience(nowMs, rainy, season, night) {
    if (!canPlay() || rainy || season === 3) return;
    if (night < 0.35) {
      if (!nextBirdAt) nextBirdAt = nowMs + 3200;
      if (nowMs >= nextBirdAt) {
        const base = 1750 + Math.random() * 550;
        tone(base, { type: 'sine', start: 0, dur: 0.09, gain: 0.035, endFreq: base * 1.18 });
        tone(base * 1.15, { type: 'sine', start: 0.11, dur: 0.11, gain: 0.032, endFreq: base * 0.96 });
        nextBirdAt = nowMs + 6500 + Math.random() * 6500;
      }
    } else if (night > 0.55) {
      if (!nextCricketAt) nextCricketAt = nowMs + 2200;
      if (nowMs >= nextCricketAt) {
        for (let k = 0; k < 3; k++) {
          tone(3400 + k * 60, { type: 'sine', start: k * 0.065, dur: 0.04, gain: 0.018 });
        }
        nextCricketAt = nowMs + 2800 + Math.random() * 2600;
      }
    }
  }

  function updateAmbience(rainy, env = {}) {
    lastRainy = Boolean(rainy);
    if (typeof env.season === 'number') lastSeason = env.season;
    if (typeof env.night === 'number') lastNight = env.night;
    if (!ctx || !master) return;
    if (lastRainy && !rainNode && !muted && !hidden) {
      ensureRainLayer();
    }
    if (rainGain) {
      const target = lastRainy && !muted && !hidden && ctx.state === 'running' ? 0.035 : 0;
      const now = ctx.currentTime;
      rainGain.gain.cancelScheduledValues(now);
      rainGain.gain.setTargetAtTime(target, now, 0.35);
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    stepGenerativeMusic(nowMs, lastSeason, lastNight);
    stepNatureAmbience(nowMs, lastRainy, lastSeason, lastNight);
  }

  function plant() {
    const jitter = 0.94 + Math.random() * 0.12;
    tone(290 * jitter, { type: 'triangle', dur: 0.1, gain: 0.22, endFreq: 195 * jitter });
    tone(135, { type: 'sine', dur: 0.06, gain: 0.14, endFreq: 85 });
  }

  function water() {
    tone(420, { type: 'sine', start: 0, dur: 0.075, gain: 0.16, endFreq: 690 });
    tone(520, { type: 'sine', start: 0.045, dur: 0.08, gain: 0.14, endFreq: 840 });
    tone(660, { type: 'sine', start: 0.09, dur: 0.07, gain: 0.1, endFreq: 980 });
    noiseBurst({ start: 0.02, dur: 0.14, filterFreq: 1400, q: 0.8, gain: 0.09 });
  }

  function harvest(yieldN = 1) {
    const notes = yieldN >= 3 ? [523.25, 659.25, 783.99, 880] : [523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      tone(f, { type: 'sine', start: i * 0.055, dur: 0.24, gain: 0.22 });
    });
  }

  function compost() {
    tone(210, { type: 'triangle', dur: 0.12, gain: 0.2, endFreq: 165 });
    noiseBurst({ start: 0.01, dur: 0.11, filterFreq: 620, q: 1.0, gain: 0.1 });
  }

  function decor() {
    tone(330, { type: 'triangle', dur: 0.1, gain: 0.18, endFreq: 440 });
    tone(494, { type: 'sine', start: 0.04, dur: 0.14, gain: 0.14 });
  }

  function feed() {
    [520, 640, 760].forEach((f, i) => {
      tone(f, { type: 'sine', start: i * 0.045, dur: 0.09, gain: 0.14 });
    });
    noiseBurst({ start: 0.02, dur: 0.08, filterFreq: 1600, q: 1.5, gain: 0.06 });
  }

  function build() {
    tone(110, { type: 'triangle', dur: 0.14, gain: 0.24, endFreq: 72 });
    [261.63, 329.63, 392.0].forEach((f, i) => {
      tone(f, { type: 'triangle', start: 0.03 + i * 0.035, dur: 0.26, gain: 0.16 });
    });
  }

  function upgrade() {
    [329.63, 440, 523.25, 659.25].forEach((f, i) => {
      tone(f, { type: 'triangle', start: i * 0.05, dur: 0.24, gain: 0.18 });
    });
  }

  function merge() {
    [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
      tone(f, { type: 'sine', start: i * 0.065, dur: 0.34, gain: 0.2 });
    });
  }

  function demolish() {
    tone(190, { type: 'triangle', start: 0, dur: 0.15, gain: 0.2, endFreq: 95 });
    noiseBurst({ start: 0.02, dur: 0.16, filterFreq: 450, q: 0.9, gain: 0.12 });
  }

  function combo() {
    [523.25, 659.25, 783.99, 880.0, 1046.5].forEach((f, i) => {
      tone(f, { type: 'sine', start: i * 0.06, dur: 0.3, gain: 0.2 });
    });
  }

  function morning() {
    tone(392.0, { type: 'sine', start: 0, dur: 0.28, gain: 0.18 });
    tone(587.33, { type: 'sine', start: 0.12, dur: 0.36, gain: 0.18 });
  }

  function chime() {
    tone(659.25, { type: 'sine', start: 0, dur: 0.5, gain: 0.16 });
    tone(987.77, { type: 'sine', start: 0.06, dur: 0.65, gain: 0.12 });
  }

  function shutter() {
    noiseBurst({ start: 0, dur: 0.045, filterFreq: 2400, q: 1.4, gain: 0.14 });
    tone(880, { type: 'triangle', start: 0.02, dur: 0.06, gain: 0.1, endFreq: 660 });
  }

  function sculpt(dir) {
    const f0 = dir > 0 ? 155 : 220;
    const f1 = dir > 0 ? 235 : 140;
    tone(f0, { type: 'triangle', dur: 0.14, gain: 0.22, endFreq: f1 });
    noiseBurst({ start: 0.01, dur: 0.09, filterFreq: 520, q: 1.0, gain: 0.09 });
  }

  function thunder() {
    noiseBurst({ start: 0, dur: 0.22, filterFreq: 1600, q: 0.7, gain: 0.2 });
    noiseBurst({ start: 0.14, dur: 0.7, filterFreq: 180, q: 0.6, gain: 0.28 });
    tone(72, { type: 'sawtooth', start: 0.08, dur: 0.5, gain: 0.14, endFreq: 42 });
  }

  function douse() {
    noiseBurst({ start: 0, dur: 0.28, filterFreq: 1200, q: 0.9, gain: 0.18 });
    tone(520, { type: 'sine', start: 0.04, dur: 0.12, gain: 0.16, endFreq: 780 });
    tone(660, { type: 'sine', start: 0.1, dur: 0.14, gain: 0.16, endFreq: 980 });
  }

  function wedding() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
      tone(f, { type: 'sine', start: i * 0.12, dur: 0.42, gain: 0.18 });
    });
  }

  function party() {
    [392.0, 493.88, 587.33, 659.25, 783.99].forEach((f, i) => {
      tone(f, { type: 'triangle', start: i * 0.075, dur: 0.22, gain: 0.16 });
    });
  }

  function foghorn() {
    tone(110, { type: 'sawtooth', start: 0, dur: 0.65, gain: 0.12, endFreq: 104, attack: 0.08 });
    tone(165, { type: 'triangle', start: 0.02, dur: 0.6, gain: 0.1, endFreq: 158, attack: 0.08 });
  }

  function repair() {
    tone(180, { type: 'triangle', start: 0, dur: 0.07, gain: 0.2, endFreq: 120 });
    tone(210, { type: 'triangle', start: 0.11, dur: 0.07, gain: 0.2, endFreq: 140 });
    tone(523.25, { type: 'sine', start: 0.2, dur: 0.2, gain: 0.16 });
  }

  function stack(floors = 2) {
    const base = 260 + floors * 45;
    tone(base, { type: 'triangle', start: 0, dur: 0.1, gain: 0.18, endFreq: base * 1.25 });
    tone(base * 1.5, { type: 'sine', start: 0.05, dur: 0.16, gain: 0.15 });
  }

  function animal(species) {
    if (species === 'duck') {
      tone(340, { type: 'sawtooth', start: 0, dur: 0.09, gain: 0.1, endFreq: 250 });
      tone(360, { type: 'sawtooth', start: 0.11, dur: 0.11, gain: 0.1, endFreq: 260 });
    } else if (species === 'chicken') {
      tone(620, { type: 'triangle', start: 0, dur: 0.06, gain: 0.15, endFreq: 480 });
      tone(680, { type: 'triangle', start: 0.075, dur: 0.07, gain: 0.15, endFreq: 520 });
    } else if (species === 'cow') {
      tone(135, { type: 'sawtooth', start: 0, dur: 0.34, gain: 0.11, endFreq: 108, attack: 0.05 });
    } else if (species === 'sheep') {
      tone(320, { type: 'triangle', start: 0, dur: 0.12, gain: 0.14, endFreq: 290 });
      tone(300, { type: 'triangle', start: 0.13, dur: 0.14, gain: 0.13, endFreq: 265 });
    } else if (species === 'pig') {
      tone(220, { type: 'sawtooth', start: 0, dur: 0.08, gain: 0.1, endFreq: 290 });
      tone(240, { type: 'sawtooth', start: 0.1, dur: 0.09, gain: 0.1, endFreq: 180 });
    } else if (species === 'horse') {
      tone(420, { type: 'triangle', start: 0, dur: 0.14, gain: 0.14, endFreq: 580 });
      tone(490, { type: 'triangle', start: 0.15, dur: 0.18, gain: 0.12, endFreq: 340 });
    } else if (species === 'goat') {
      tone(380, { type: 'sawtooth', start: 0, dur: 0.16, gain: 0.09, endFreq: 340 });
    } else if (species === 'goose') {
      tone(290, { type: 'sawtooth', start: 0, dur: 0.14, gain: 0.11, endFreq: 240 });
      tone(310, { type: 'sawtooth', start: 0.16, dur: 0.14, gain: 0.11, endFreq: 250 });
    } else if (species === 'seagull') {
      tone(1120, { type: 'triangle', start: 0, dur: 0.12, gain: 0.1, endFreq: 1480 });
      tone(1280, { type: 'triangle', start: 0.14, dur: 0.15, gain: 0.09, endFreq: 980 });
    } else if (species === 'turtle') {
      tone(260, { type: 'sine', start: 0, dur: 0.08, gain: 0.12, endFreq: 360 });
    } else if (species === 'alpaca') {
      tone(310, { type: 'sine', start: 0, dur: 0.18, gain: 0.13, endFreq: 350, attack: 0.04 });
    } else if (species === 'dog') {
      tone(290, { type: 'triangle', start: 0, dur: 0.08, gain: 0.18, endFreq: 440 });
      tone(330, { type: 'triangle', start: 0.11, dur: 0.08, gain: 0.18, endFreq: 480 });
    } else if (species === 'cat') {
      tone(580, { type: 'sine', start: 0, dur: 0.22, gain: 0.15, endFreq: 420, attack: 0.04 });
    } else if (species === 'frog') {
      tone(190, { type: 'triangle', start: 0, dur: 0.07, gain: 0.15, endFreq: 310 });
      tone(210, { type: 'triangle', start: 0.09, dur: 0.08, gain: 0.14, endFreq: 340 });
    } else if (species === 'bird') {
      tone(1650, { type: 'sine', start: 0, dur: 0.07, gain: 0.08, endFreq: 2100 });
      tone(1850, { type: 'sine', start: 0.08, dur: 0.08, gain: 0.08, endFreq: 2300 });
    } else if (species === 'fox') {
      tone(660, { type: 'triangle', start: 0, dur: 0.09, gain: 0.12, endFreq: 920 });
    } else {
      tone(480, { type: 'sine', start: 0, dur: 0.1, gain: 0.12, endFreq: 560 });
    }
  }

  function tick() {
    tone(620, { type: 'triangle', dur: 0.04, gain: 0.09, endFreq: 480 });
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    saveBool(MUTE_KEY, muted);
    if (!muted) unlock();
    syncMasterGain();
    updateAmbience(lastRainy);
    return muted;
  }

  function isMusicOn() {
    return musicOn;
  }

  function toggleMusic() {
    musicOn = !musicOn;
    saveBool(MUSIC_KEY, musicOn);
    if (musicOn) nextNoteAt = 0;
    return musicOn;
  }

  function setHidden(nextHidden) {
    hidden = Boolean(nextHidden);
    syncMasterGain();
    updateAmbience(lastRainy);
  }

  return {
    unlock,
    plant,
    water,
    harvest,
    compost,
    decor,
    feed,
    build,
    upgrade,
    merge,
    demolish,
    combo,
    morning,
    chime,
    shutter,
    sculpt,
    thunder,
    douse,
    wedding,
    party,
    foghorn,
    repair,
    stack,
    animal,
    tick,
    updateAmbience,
    isMuted,
    toggleMute,
    isMusicOn,
    toggleMusic,
    setHidden,
  };
}
