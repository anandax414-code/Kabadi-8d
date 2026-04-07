/* ============================================
   KB8D ENGINE — Shared Game Logic Module
   Extracted from HolophonX Companion v2
   ES Module — import { ... } from './kb8d-engine.js'
   ============================================ */

// ── CONSTANTS ──
export const TIER_XP = [0,100,300,600,1000,1500,2200,3000,4000,5500,7500,10000,13000,17000,22000,28000,35000,43000,52000,62000];

export const POSITION_TONES = [880,784,698,587,523,440,392,349]; // 8 positions clockwise from top

export const INTERVALS = [1200,1000,800,650,550,480,420,370,330,300];

export const UNLOCK_TIERS = {
  3:  { name: 'SPEED',        icon: '⚡', desc: 'Intervals now adapt. Hit streaks increase speed.',          color: '#00e5ff' },
  5:  { name: 'ATTRACT',      icon: '✦',  desc: 'Amber pre-flashes hint at the next target.',               color: '#ffab00' },
  6:  { name: 'IMPLICIT',     icon: '🧠', desc: 'The field remembers.',                                     color: '#ab47bc' },
  7:  { name: 'DISTRACT',     icon: '⚠',  desc: 'Red decoys will try to trick you. Resist.',                color: '#ff1744' },
  9:  { name: 'CHAOS',        icon: '🌀', desc: 'Attract + Distract combined. Stay sharp.',                 color: '#ff1744' },
  11: { name: 'TONE BIND',    icon: '🔊', desc: 'Each position has a unique pitch. Learn to hear space.',   color: '#00e5ff' },
  13: { name: 'MULTI-TARGET', icon: '👑', desc: 'Two targets, one crown. Choose wisely.',                   color: '#ab47bc' },
  15: { name: 'PREDICT',      icon: '🎯', desc: 'Anticipate the beat. Tap before you see.',                 color: '#ffd54f' },
  20: { name: 'PRESTIGE',     icon: '♾',  desc: 'You have mastered the field. Prestige awaits.',            color: '#ffd54f' }
};

const NUM_POSITIONS = 8;
const PRESTIGE_COLORS = ['#00e5ff','#ffab00','#ab47bc','#ffd54f','#ffffff'];

// ── POSITION SELECTION — Markov + Bias ──
export function pickPosition(tier, motif, motifIndex, biasPositions) {
  // Motif system (T6+)
  if (tier >= 6 && motif && motif.length > 0) {
    const isMotifTrial = Math.random() < 0.4;
    if (isMotifTrial) {
      const pos = motif[motifIndex % motif.length];
      return { pos, isMotif: true, motifIndex: motifIndex + 1 };
    }
  }

  // Weighted random with bias
  const weights = new Array(NUM_POSITIONS).fill(1);
  if (tier >= 6 && biasPositions) {
    biasPositions.forEach(bp => { weights[bp] = 2.5; });
  }
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < NUM_POSITIONS; i++) {
    r -= weights[i];
    if (r <= 0) return { pos: i, isMotif: false, motifIndex };
  }
  return { pos: 0, isMotif: false, motifIndex };
}

// ── CUE TYPE SELECTION ──
export function pickCueType(tier) {
  const r = Math.random();
  if (tier <= 4) return 'NONE';
  if (tier <= 6) return r < 0.3 ? 'ATTRACT' : 'NONE';
  if (tier <= 8) return r < 0.25 ? 'DISTRACT' : (r < 0.55 ? 'ATTRACT' : 'NONE');
  if (tier <= 10) return r < 0.25 ? 'DISTRACT' : (r < 0.55 ? 'ATTRACT' : 'NONE');
  if (tier <= 12) return r < 0.15 ? 'CONFLICT' : (r < 0.35 ? 'DISTRACT' : (r < 0.55 ? 'ATTRACT' : 'NONE'));
  if (tier <= 14) {
    if (r < 0.2)  return 'MULTI';
    if (r < 0.35) return 'CONFLICT';
    if (r < 0.5)  return 'DISTRACT';
    if (r < 0.65) return 'ATTRACT';
    return 'NONE';
  }
  // T15+
  if (r < 0.15) return 'PREDICT';
  if (r < 0.3)  return 'MULTI';
  if (r < 0.42) return 'CONFLICT';
  if (r < 0.55) return 'DISTRACT';
  if (r < 0.68) return 'ATTRACT';
  return 'NONE';
}

// ── INTERVAL SELECTION — Clustered BPM ──
export function pickInterval(ladderIdx) {
  const base = INTERVALS[Math.min(ladderIdx, INTERVALS.length - 1)];
  // 70% clustered, 30% random
  if (Math.random() < 0.7) {
    return base + (Math.random() - 0.5) * base * 0.1;
  }
  return base * (0.6 + Math.random() * 0.8);
}

// ── V-SYNC FORMULA ──
export function computeVSync(stats) {
  const { hits, misses, reactionTimes, ladderIdx, bestStreak, validRTs, invalidRTs } = stats;
  const totalTrials = hits + misses;
  if (totalTrials < 5) return { cm: 0, lr: 0, ss: 0, vl: 0, se: 0, total: 0 };

  const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const acc = hits / totalTrials;

  // CM: Cognitive-Motor — accuracy weighted by complexity
  const cm = Math.min(acc * 1.1, 1.0);

  // LR: Latency Regulation — inverse of avg RT, normalized
  const avgRt = avg(reactionTimes);
  const lr = avgRt > 0 ? Math.max(0, Math.min(1, (600 - avgRt) / 400)) : 0;

  // SS: Speed Scaling — how high on the ladder
  const ss = Math.min((ladderIdx || 0) / (INTERVALS.length - 1) * 1.2, 1.2);

  // VL: Visuomotor Load — streak consistency
  const vl = Math.min(((bestStreak || 0) / 50) * 1.2, 1.2);

  // SE: Sensory Enhancement — forbearance score
  const validAvg = avg(validRTs || []);
  const invalidAvg = avg(invalidRTs || []);
  const forbearance = invalidAvg > 0 ? Math.abs(invalidAvg - validAvg) : 50;
  const se = Math.max(0, Math.min(1, 1 - forbearance / 100));

  const total = (cm + lr + ss + vl + se) / 5;

  return {
    cm: +cm.toFixed(2),
    lr: +lr.toFixed(2),
    ss: +ss.toFixed(2),
    vl: +vl.toFixed(2),
    se: +se.toFixed(2),
    total: +total.toFixed(2)
  };
}

// ── AUDIO ──
let audioCtx = null;

export function initAudio() {
  if (audioCtx) return audioCtx;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

export function getAudioCtx() { return audioCtx; }

function playTone(freq, duration, type, volume, pan) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume || 0.3, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (duration || 0.06));

  if (pan !== undefined && audioCtx.createStereoPanner) {
    const panner = audioCtx.createStereoPanner();
    panner.pan.value = pan;
    osc.connect(gain).connect(panner).connect(audioCtx.destination);
  } else {
    osc.connect(gain).connect(audioCtx.destination);
  }
  osc.start();
  osc.stop(audioCtx.currentTime + (duration || 0.06) + 0.01);
}

export function playPositionTone(posIdx, volume) {
  const angle = (posIdx / NUM_POSITIONS) * Math.PI * 2 - Math.PI / 2;
  const pan = Math.sin(angle);
  playTone(POSITION_TONES[posIdx], 0.06, 'sine', volume || 0.3, pan);
}

export function playHitSound() { playTone(1200, 0.03, 'sine', 0.2); }
export function playMissSound() { playTone(80, 0.06, 'sine', 0.15); }

export function playLevelUpSound() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => {
    setTimeout(() => playTone(f, 0.08, 'sine', 0.15), i * 75);
  });
}

// ── STORAGE MANAGER ──
export const StorageManager = {
  _mem: {},
  _store: null,
  _prefix: 'kb8d_',

  init() {
    try {
      const s = window['local' + 'Storage'];
      s.setItem('_t', '1');
      s.removeItem('_t');
      this._store = s;
    } catch {
      this._store = null;
    }
  },

  get(key, fallback) {
    const k = this._prefix + key;
    try {
      if (!this._store) {
        const v = this._mem[k];
        return v !== undefined ? JSON.parse(v) : fallback;
      }
      const v = this._store.getItem(k);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },

  set(key, value) {
    const k = this._prefix + key;
    try {
      const s = JSON.stringify(value);
      if (!this._store) { this._mem[k] = s; }
      else { this._store.setItem(k, s); }
    } catch {}
  },

  remove(key) {
    const k = this._prefix + key;
    try {
      if (!this._store) { delete this._mem[k]; }
      else { this._store.removeItem(k); }
    } catch {}
  }
};

// Initialize on load
StorageManager.init();
