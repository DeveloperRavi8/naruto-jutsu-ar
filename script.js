/* ============================================
   NARUTO JUTSU PLAYER — Core Engine
   ============================================ */
'use strict';

// ---- DOM References ----
const launchScreen = document.getElementById('launch-screen');
const startBtn     = document.getElementById('start-btn');
const errorScreen  = document.getElementById('error-screen');
const errorMsg     = document.getElementById('error-msg');
const retryBtn     = document.getElementById('retry-btn');
const videoEl      = document.getElementById('video-el');
const webcamCanvas = document.getElementById('webcam-canvas');
const wcCtx        = webcamCanvas.getContext('2d');
const threeCanvas  = document.getElementById('threejs-canvas');
const fpsCounter   = document.getElementById('fps-counter');
const jutsuNameEl  = document.getElementById('jutsu-name');
const screenFlash  = document.getElementById('screen-flash');

// ---- State ----
let W = window.innerWidth, H = window.innerHeight;
let handsResults = null, faceResults = null, poseResults = null;
let smoothedHandLandmarks = [null, null];
let smoothedFaceLandmarks = null;
let smoothedPoseLandmarks = null;
const LERP_FACTOR = 0.35;
let activeJutsu = null;
let cooldowns = {};
const COOLDOWN_MS = 2000;
let holdTimers = {};
let sharinganActive = false, mangekyoActive = false;
let cloneData = null;
let susanooData = null;
let fps = 0, frameCount = 0, lastFpsTime = performance.now();
let maxParticles = 300;
let particles = [];
let audioCtx = null;
let poseAvailable = true, faceAvailable = true;

// ---- Three.js Setup ----
const renderer = new THREE.WebGLRenderer({ canvas: threeCanvas, alpha: true, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(W, H);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, W, 0, H, 0.1, 1000);
camera.position.z = 500;

window.addEventListener('resize', () => {
  W = window.innerWidth; H = window.innerHeight;
  renderer.setSize(W, H);
  camera.right = W; camera.bottom = H;
  camera.updateProjectionMatrix();
  webcamCanvas.width = W; webcamCanvas.height = H;
});

// ---- Utility Functions ----
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpLandmarks(prev, curr, t) {
  if (!prev) return curr.map(p => ({ ...p }));
  return curr.map((p, i) => ({
    x: lerp(prev[i]?.x ?? p.x, p.x, t),
    y: lerp(prev[i]?.y ?? p.y, p.y, t),
    z: lerp(prev[i]?.z ?? p.z, p.z, t),
    visibility: p.visibility
  }));
}
function dist(a, b) { return Math.hypot((a.x - b.x) * W, (a.y - b.y) * H); }
function palmCenter(lm) {
  const ids = [0, 5, 9, 13, 17];
  let x = 0, y = 0;
  ids.forEach(i => { x += lm[i].x; y += lm[i].y; });
  return { x: (x / 5) * W, y: (y / 5) * H };
}
function isFingerOpen(lm, tip, pip) { return lm[tip].y < lm[pip].y; }
function countOpenFingers(lm) {
  let c = 0;
  if (isFingerOpen(lm, 8, 6)) c++;
  if (isFingerOpen(lm, 12, 10)) c++;
  if (isFingerOpen(lm, 16, 14)) c++;
  if (isFingerOpen(lm, 20, 18)) c++;
  // Thumb
  if (Math.abs(lm[4].x - lm[3].x) > Math.abs(lm[3].x - lm[2].x) * 0.8) c++;
  return c;
}
function isFist(lm) { return countOpenFingers(lm) <= 1; }
function canActivate(name) {
  if (cooldowns[name] && Date.now() - cooldowns[name] < COOLDOWN_MS) return false;
  return true;
}
function setCooldown(name) { cooldowns[name] = Date.now(); }
function startHold(name, dur, cb) {
  if (!holdTimers[name]) holdTimers[name] = { start: Date.now(), dur, cb, fired: false };
  const t = holdTimers[name];
  if (!t.fired && Date.now() - t.start >= t.dur) { t.fired = true; t.cb(); }
}
function resetHold(name) { delete holdTimers[name]; }

// ---- Jutsu Name Display ----
let jutsuNameTimeout = null;
function showJutsuName(name, cssClass) {
  jutsuNameEl.textContent = name;
  jutsuNameEl.className = 'hud show ' + cssClass;
  clearTimeout(jutsuNameTimeout);
  jutsuNameTimeout = setTimeout(() => { jutsuNameEl.className = 'hud'; }, 1800);
}

// ---- Flash ----
function flashScreen(color) {
  screenFlash.style.background = color;
  screenFlash.classList.remove('flash');
  void screenFlash.offsetWidth;
  screenFlash.classList.add('flash');
}

// ---- Audio System (Web Audio API) ----
function initAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
function playSound(type) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const g = audioCtx.createGain();
  g.connect(audioCtx.destination);
  
  if (type === 'rasengan') {
    const o = audioCtx.createOscillator(); o.type = 'sine'; o.frequency.value = 220;
    o.connect(g); g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 1.5);
    o.start(now); o.stop(now + 1.5);
  } else if (type === 'chidori') {
    const buf = audioCtx.createBufferSource();
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.3));
    buf.buffer = buffer; buf.connect(g); g.gain.value = 0.12; buf.start(now);
  } else if (type === 'fireball') {
    const buf = audioCtx.createBufferSource();
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.6, audioCtx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(i / 800) * Math.exp(-i / (d.length * 0.4));
    buf.buffer = buffer;
    const flt = audioCtx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 600;
    buf.connect(flt); flt.connect(g); g.gain.value = 0.18; buf.start(now);
  } else if (type === 'clone') {
    const o = audioCtx.createOscillator(); o.type = 'sine'; o.frequency.value = 800;
    o.frequency.exponentialRampToValueAtTime(200, now + 0.15);
    o.connect(g); g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    o.start(now); o.stop(now + 0.2);
  } else if (type === 'sharingan') {
    const o = audioCtx.createOscillator(); o.type = 'sine'; o.frequency.value = 80;
    o.connect(g); g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
    o.start(now); o.stop(now + 0.8);
  } else if (type === 'mangekyo') {
    const o = audioCtx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50;
    const o2 = audioCtx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 35;
    o.connect(g); o2.connect(g); g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 1.2);
    o.start(now); o.stop(now + 1.2); o2.start(now); o2.stop(now + 1.2);
  } else if (type === 'amaterasu') {
    const buf = audioCtx.createBufferSource();
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.8, audioCtx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5 * Math.exp(-i / (d.length * 0.5));
    buf.buffer = buffer;
    const dist = audioCtx.createWaveShaperNode();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = (i * 2) / 256 - 1; curve[i] = (Math.PI + 200) * x / (Math.PI + 200 * Math.abs(x)); }
    dist.curve = curve;
    buf.connect(dist); dist.connect(g); g.gain.value = 0.12; buf.start(now);
  } else if (type === 'susanoo') {
    const o = audioCtx.createOscillator(); o.type = 'sine'; o.frequency.value = 55;
    const o2 = audioCtx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 110;
    o.connect(g); o2.connect(g); g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.01, now + 2);
    o.start(now); o.stop(now + 2); o2.start(now); o2.stop(now + 2);
  }
}
