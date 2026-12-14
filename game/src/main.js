// Cloudhook — Fishing the Sky Sea.
//
// You keep a dock on a floating island above an endless sea of cloud.
// Sky-fish swim inside the cloud itself: cast a bobber into a bright
// pool, jig it through three cloud layers, strike on the flash, then
// fight the fish against wind gusts and its own dash pattern. Four
// spots, eighteen species, a tackle shop, quests, and a Sky Atlas to
// complete — capped by the Sky Whale in the Ember Updraft.
//
// Controls: mouse aims, hold/release casts, A/D walks the dock and
// leans in a fight, W/S jigs the lure, Space/click strikes and reels.
// URL: ?seed=N fixes the sky, ?shot=cast|fight|shop|atlas stages a
// screenshot scene, ?bot=N auto-plays N casts and reports the result.

import { SPOTS, SPECIES, RARITY, RARITY_COLORS, BAITS, RODS, LINES, WEATHERS, QUESTS } from './data.js';
import { ensureAudio, setWind, sfx } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Seeded RNG (mulberry32) so ?seed= reproduces a sky exactly.
let rngState = (parseInt(params.get('seed') || '185', 10) >>> 0) || 1;
function rnd() {
  rngState |= 0; rngState = (rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + rnd() * (b - a);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const POOLS = [ // bright pools in the cloud sea: x, y, rx, ry, depth bonus
  { x: 430, y: 585, rx: 150, ry: 34 },
  { x: 720, y: 625, rx: 190, ry: 40 },
  { x: 1010, y: 580, rx: 165, ry: 36 },
  { x: 1180, y: 650, rx: 130, ry: 32 },
];
const DOCK_Y = 452;

const G = {
  mode: 'idle', // idle | charging | flying | waiting | strike | fight | landed
  time: 0, dayT: 0.06, // 0 dawn, .25 day, .5 dusk, .75 night (full cycle ~4 min)
  spot: 0, weather: WEATHERS[1], weatherT: 55,
  wind: 0, gust: 0, gustT: 4,
  coins: 60, score: 0, streak: 0, bestStreak: 0,
  catches: 0, perfects: 0, heaviest: 0, rarePlus: 0, whale: 0,
  rod: 0, line: 0, bait: 'crumb',
  baits: { crumb: 12, feather: 3, dewberry: 2, stormfly: 0, moonmoth: 0, embergrub: 0 },
  atlas: {}, // speciesId -> {count, best}
  questsDone: {},
  playerX: 215, aim: -0.62, power: 0, powerDir: 1,
  bobber: null, lureLayer: 1, shadows: [], particles: [], ripples: [], birds: [],
  fight: null, lastCatch: null, message: '', messageT: 0,
  panel: null, bot: null, shake: 0,
};
for (let i = 0; i < 7; i++) G.birds.push({ x: rr(0, W), y: rr(70, 230), s: rr(0.6, 1.3), v: rr(14, 30) });

const $ = (id) => document.getElementById(id);
function toast(text, color = '#ffe9b8') {
  const el = $('toast'); el.textContent = text; el.style.color = color; el.style.opacity = 1;
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.style.opacity = 0; }, 2600);
}
function hint(text) { $('hint').textContent = text; }

function phase() { // 0 dawn 1 day 2 dusk 3 night
  return Math.floor(((G.dayT % 1) + 1) % 1 * 4);
}
const PHASES = [['◐', 'Dawn'], ['☀', 'Day'], ['◑', 'Dusk'], ['☾', 'Night']];

function refreshHud() {
  $('hud-coins').textContent = `🪙 ${G.coins}`;
  $('hud-score').textContent = `Score ${G.score}`;
  $('hud-spot').textContent = SPOTS[G.spot].name;
  $('hud-weather').textContent = `${G.weather.icon} ${G.weather.name}`;
  const [icon, name] = PHASES[phase()];
  $('hud-clock').textContent = `${icon} ${name}`;
  const w = G.wind + G.gust;
  $('hud-wind').textContent = `Wind ${w >= 0 ? '→' : '←'} ${Math.abs(w).toFixed(1)}`;
  document.querySelectorAll('#baitbar button').forEach((b) => {
    const bait = BAITS.find((x) => x.id === b.dataset.bait);
    b.textContent = `${bait.name} ×${G.baits[bait.id]}`;
    b.classList.toggle('sel', G.bait === bait.id);
  });
  document.querySelectorAll('#spotbar button').forEach((b, i) => {
    b.textContent = G.coins >= SPOTS[i].unlock || G.spot === i || G.unlocked?.[i]
      ? SPOTS[i].name : `🔒 ${SPOTS[i].name} ${SPOTS[i].unlock}🪙`;
    b.classList.toggle('sel', G.spot === i);
  });
}
G.unlocked = [true, false, false, false];

function buildBars() {
  const bb = $('baitbar');
  BAITS.forEach((bait, i) => {
    const b = document.createElement('button');
    b.dataset.bait = bait.id;
    b.title = `${bait.blurb} (key ${i + 1})`;
    b.onclick = () => { ensureAudio(); selectBait(bait.id); };
    bb.appendChild(b);
  });
  const sb = $('spotbar');
  SPOTS.forEach((spot, i) => {
    const b = document.createElement('button');
    b.title = spot.blurb;
    b.onclick = () => { ensureAudio(); travelTo(i); };
    sb.appendChild(b);
  });
}
function selectBait(id) {
  if (G.mode !== 'idle') return;
  G.bait = id; sfx.ui(); refreshHud();
  toast(`${BAITS.find((b) => b.id === id).name} tied on`, '#cfe8ff');
}
function travelTo(i) {
  if (G.mode !== 'idle' && G.mode !== 'landed') { toast('Reel in first!', '#ffb0a0'); return; }
  if (!G.unlocked[i]) {
    if (G.coins < SPOTS[i].unlock) { sfx.error(); toast(`Need ${SPOTS[i].unlock}🪙 to charter a balloon to ${SPOTS[i].name}`, '#ffb0a0'); return; }
    G.coins -= SPOTS[i].unlock; G.unlocked[i] = true;
    toast(`🎈 Balloon chartered — ${SPOTS[i].name} unlocked!`, '#a8ffc8'); sfx.quest();
  }
  G.spot = i; G.shadows = []; spawnShadows(); sfx.ui(); refreshHud();
  hint(SPOTS[i].blurb);
}

// ---------- input ----------
const keys = {};
let mouse = { x: 700, y: 300, down: false };
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener('mousedown', () => { ensureAudio(); mouse.down = true; pressAction(); });
window.addEventListener('mouseup', () => { mouse.down = false; releaseAction(); });
window.addEventListener('keydown', (e) => {
  ensureAudio();
  if (e.repeat) return;
  keys[e.key.toLowerCase()] = true;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); pressAction(); }
  if (k >= '1' && k <= '6') selectBait(BAITS[Number(k) - 1].id);
  if (k === 'b') togglePanel('shop');
  if (k === 'g') togglePanel('atlas');
  if (k === 'q') togglePanel('quests');
  if (k === 'h') togglePanel('help');
  if (k === 'escape') closePanel();
  if (k === 'enter' && G.mode === 'landed') dismissCatch();
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
  if (e.key === ' ') releaseAction();
});
document.querySelectorAll('#hud nav button').forEach((b) => {
  b.onclick = () => { ensureAudio(); togglePanel(b.dataset.panel); };
});
$('panel-close').onclick = closePanel;

function pressAction() {
  if (G.panel) return;
  if (G.mode === 'idle') {
    if (G.baits[G.bait] <= 0) { sfx.error(); toast(`Out of ${BAITS.find((b) => b.id === G.bait).name} — buy more in Tackle (B)`, '#ffb0a0'); return; }
    G.mode = 'charging'; G.power = 0; G.powerDir = 1;
  } else if (G.mode === 'waiting') {
    strike(false);
  } else if (G.mode === 'strike') {
    strike(true);
  } else if (G.mode === 'landed') {
    dismissCatch();
  }
}
function releaseAction() {
  if (G.mode === 'charging') castLine();
}
const reeling = () => mouse.down || keys[' '];

// ---------- casting & the wait ----------
function rodTip() {
  const lean = G.mode === 'fight' ? (keys['a'] || keys['arrowleft'] ? -0.25 : keys['d'] || keys['arrowright'] ? 0.25 : 0) : 0;
  const ang = G.mode === 'idle' || G.mode === 'charging' ? G.aim : -0.85 + lean;
  return { x: G.playerX + 26 + Math.cos(ang) * 118, y: DOCK_Y - 62 + Math.sin(ang) * 118, ang };
}

function castLine() {
  G.baits[G.bait]--;
  const tip = rodTip();
  const speed = 330 + G.power * 640;
  G.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(G.aim) * speed, vy: Math.sin(G.aim) * speed,
    layer: 1, sink: 0,
  };
  G.mode = 'flying';
  G.shadows.forEach((s) => { s.state = 'roam'; s.interest = 0; });
  sfx.cast(); refreshHud();
  hint('Wind bends the cast…');
}

function poolAt(x, y) {
  return POOLS.find((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1) || null;
}

function speciesWeight(sp) {
  if (sp.spot !== G.spot) return 0;
  let w = [100, 55, 26, 11, 4.5, 1.6][sp.rarity];
  w *= 0.15 + sp.hours[phase()];
  if (sp.bait === G.bait) w *= 3.2;
  if (sp.layer === G.lureLayer) w *= 2.6; else if (Math.abs(sp.layer - G.lureLayer) === 1) w *= 0.8; else w *= 0.25;
  if (sp.rarity >= 2) w *= G.weather.rare;
  if (G.weather.id === 'aurora' && sp.rarity >= 3) w *= 1.8;
  return w;
}
function rollSpecies() {
  const table = SPECIES.map((sp) => [sp, speciesWeight(sp)]).filter(([, w]) => w > 0);
  let total = table.reduce((a, [, w]) => a + w, 0);
  let roll = rnd() * total;
  for (const [sp, w] of table) { roll -= w; if (roll <= 0) return sp; }
  return table[0][0];
}

function spawnShadows() {
  G.shadows = [];
  for (let i = 0; i < 9; i++) {
    const pool = pick(POOLS);
    const sp = rollSpecies();
    G.shadows.push({
      sp, x: pool.x + rr(-pool.rx * 0.8, pool.rx * 0.8), y: pool.y + rr(-pool.ry * 0.5, pool.ry * 0.6),
      dir: rnd() < 0.5 ? -1 : 1, speed: rr(16, 42), phase: rr(0, 6.28),
      state: 'roam', interest: 0, nibbles: 0, timer: 0,
    });
  }
}

function updateFlying(dt) {
  const b = G.bobber;
  b.vy += 620 * dt;
  b.vx += (G.wind + G.gust) * 55 * dt; // the sky pushes back
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.y >= 560 && b.vy > 0) {
    const pool = poolAt(b.x, clamp(b.y, 545, 690));
    b.y = pool ? pool.y + rr(-8, 10) : clamp(b.y, 560, 665);
    b.x = clamp(b.x, 330, 1245);
    G.mode = 'waiting';
    G.waitT = 0;
    G.inPool = !!pool;
    G.lureLayer = 1;
    splash(b.x, b.y, pool ? 22 : 8);
    sfx.splash();
    hint(pool
      ? 'In a pool! W/S jigs the lure between cloud layers. Strike on the ❗'
      : 'Thick cloud — few fish here. Click to reel in and recast, or wait.');
    // The nearest few shadows notice the splash.
    G.shadows.sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x));
    G.shadows.slice(0, G.inPool ? 4 : 1).forEach((s) => { s.state = 'curious'; s.timer = rr(0.6, 2.6); });
  }
  if (b.x > W + 40 || b.y > H + 40) { G.mode = 'idle'; G.bobber = null; hint('Cast lost to the wind. Aim with the mouse, hold to charge.'); }
}

function updateWaiting(dt) {
  G.waitT += dt;
  const b = G.bobber;
  b.sink = Math.sin(G.time * 2.2) * 2.5;
  if (keys['w'] || keys['arrowup']) G.lureLayer = clamp(G.lureLayer - dt * 1.6, 0, 2);
  if (keys['s'] || keys['arrowdown']) G.lureLayer = clamp(G.lureLayer + dt * 1.6, 0, 2);
  for (const s of G.shadows) {
    if (s.state === 'roam') {
      s.x += s.dir * s.speed * dt;
      if (s.x < 340 || s.x > 1230) s.dir *= -1;
      s.y += Math.sin(G.time * 1.4 + s.phase) * 6 * dt;
    } else if (s.state === 'curious') {
      s.timer -= dt;
      const tx = b.x + Math.sin(G.time * 0.9 + s.phase) * 46;
      const ty = b.y + 16 + Math.cos(G.time * 0.7 + s.phase) * 10;
      s.x = lerp(s.x, tx, dt * 1.5); s.y = lerp(s.y, ty, dt * 1.5);
      s.dir = tx >= s.x ? 1 : -1;
      if (s.timer <= 0) {
        // Does this fish want this bait, at this layer, at this hour?
        const desire = speciesWeight(s.sp) / 52;
        if (rnd() < clamp(desire, 0.06, 0.92)) {
          s.state = 'nibbling'; s.nibbles = 1 + Math.floor(rnd() * 3); s.timer = rr(0.7, 1.5);
        } else { s.state = 'roam'; s.dir = rnd() < 0.5 ? -1 : 1; }
      }
    } else if (s.state === 'nibbling') {
      s.x = lerp(s.x, b.x, dt * 3); s.y = lerp(s.y, b.y + 14, dt * 3);
      s.timer -= dt;
      if (s.timer <= 0) {
        s.nibbles--;
        ripple(b.x, b.y); sfx.nibble();
        b.dip = 1;
        if (s.nibbles <= 0) {
          s.state = 'biting';
          G.mode = 'strike'; G.strikeT = 0; G.striker = s;
          sfx.strike();
          hint('❗ STRIKE! Click or Space — fast for PERFECT!');
        } else s.timer = rr(0.55, 1.25);
      }
    }
  }
  if (b.dip) b.dip = Math.max(0, b.dip - dt * 4);
  // Fresh shadows keep drifting in while you wait.
  G.curiousT = (G.curiousT || 0) - dt;
  if (G.curiousT <= 0) {
    G.curiousT = 5;
    if (!G.shadows.some((s) => s.state === 'nibbling')) {
      G.shadows.filter((s) => s.state === 'roam')
        .sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))
        .slice(0, 2).forEach((s) => { s.state = 'curious'; s.timer = rr(0.4, 1.6); });
    }
  }
  if (G.waitT > 26) { toast('The pool goes quiet… reel in and try another layer.', '#cfe8ff'); reelIn(); }
}

function strike(onTime) {
  if (G.mode === 'waiting') { // struck at a nibble (or nothing)
    const nib = G.shadows.find((s) => s.state === 'nibbling');
    if (nib) { nib.state = 'roam'; nib.dir = -nib.dir; toast('Too eager — you spooked it!', '#ffb0a0'); }
    reelIn();
    return;
  }
  if (!onTime) return;
  const s = G.striker;
  const perfect = G.strikeT < 0.32;
  const sp = s.sp;
  const weightBias = perfect ? 1.35 : 1.0;
  const kg = clamp(rr(sp.kg[0], sp.kg[1]) * weightBias, sp.kg[0], sp.kg[1] * 1.25);
  G.fight = {
    sp, kg, perfect,
    dist: clamp(Math.abs(G.bobber.x - G.playerX) / 26, 9, 34),
    stamina: 55 + kg * 9 + sp.rarity * 16,
    maxStamina: 55 + kg * 9 + sp.rarity * 16,
    tension: 34, slackT: 0, hotT: 0,
    surgeT: rr(2.2, 4.2), surge: 0, surgeDir: 1, tell: 0,
    x: G.bobber.x, y: G.bobber.y, jumpT: 0,
  };
  G.mode = 'fight';
  G.shadows = G.shadows.filter((x) => x !== s);
  if (perfect) { G.perfects++; toast('⭐ PERFECT STRIKE!', '#ffd94a'); sfx.perfect(); }
  else toast('Hooked!', '#a8ffc8');
  hint('HOLD mouse/Space to reel. Ease off in surges (⚠), lean A/D against the dash!');
}

function reelIn() {
  G.mode = 'idle'; G.bobber = null; G.striker = null;
  G.shadows.forEach((s) => { if (s.state !== 'roam') s.state = 'roam'; });
  hint('Aim with the mouse · hold to charge · release to cast. A/D walks the dock.');
}

// ---------- the fight ----------
function updateFight(dt) {
  const f = G.fight;
  const rod = RODS[G.rod], line = LINES[G.line];
  const pull = 14 + f.kg * 2.6 + f.sp.rarity * 5;
  // Surge cycle: telegraph, then a violent dash in a direction.
  f.surgeT -= dt;
  if (f.surgeT <= 0 && f.surge <= 0) {
    f.tell = 0.65; f.surgeT = rr(2.4, 4.6) / (f.sp.fight === 'dasher' ? 1.7 : 1);
    f.surgeDir = rnd() < 0.5 ? -1 : 1;
    sfx.surge();
  }
  if (f.tell > 0) {
    f.tell -= dt;
    if (f.tell <= 0) { f.surge = f.sp.fight === 'brute' ? 1.5 : 0.95; splash(f.x, f.y, 16); }
  }
  const surging = f.surge > 0;
  if (surging) f.surge -= dt;
  const lean = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);
  const leanBonus = surging && lean === -f.surgeDir ? 0.45 : 1;
  const windLoad = Math.abs(G.wind + G.gust) * 2.2;

  if (reeling()) {
    const gain = (pull * (surging ? 2.1 : 1) * leanBonus + windLoad) * rod.tension / line.strength;
    f.tension += gain * dt * 1.55;
    const speed = rod.power * (f.tension > 78 ? 1.1 : 3.1) * (surging ? 0.25 : 1);
    f.dist -= speed * dt;
    f.stamina -= dt * (f.tension >= 38 && f.tension <= 82 ? 13 : 5);
    if (rnd() < dt * 14) sfx.reel();
    f.slackT = 0;
  } else {
    f.tension -= 46 * dt;
    f.dist += dt * (surging ? 3.4 : 0.7) * (f.sp.fight === 'diver' ? 1.5 : 1);
    f.stamina -= dt * 1.6;
    if (f.tension < 7) f.slackT += dt; else f.slackT = 0;
  }
  if (f.sp.fight === 'spinner' && rnd() < dt * 0.5) f.jumpT = 0.7;
  if (f.jumpT > 0) f.jumpT -= dt;
  f.tension = clamp(f.tension, 0, 112);
  if (f.tension >= 100) f.hotT += dt; else f.hotT = Math.max(0, f.hotT - dt * 2);
  // Fish position rides the line between dock and its distance.
  const targetX = G.playerX + 60 + f.dist * 26 + (surging ? f.surgeDir * 46 : Math.sin(G.time * 2.1) * 18);
  f.x = lerp(f.x, clamp(targetX, 330, 1245), dt * 3.2);
  f.y = lerp(f.y, 600 + Math.sin(G.time * 2.6) * 12, dt * 2.5);
  if (rnd() < dt * 6) ripple(f.x, f.y);

  if (f.hotT > 0.55) return loseFish('💥 The line snapped under the strain!');
  if (f.slackT > 1.6) return loseFish('The hook slipped free in the slack…');
  if (f.dist <= 0.4 || f.stamina <= 0) return landFish();
  if (f.dist > 42) return loseFish('It ran beyond the cloud edge and was gone.');
}

function loseFish(why) {
  toast(why, '#ffb0a0'); sfx.snap(); G.streak = 0; G.shake = 6;
  G.fight = null; reelIn(); refreshHud();
  if (G.bot) G.bot.lost++;
}

function landFish() {
  const f = G.fight, sp = f.sp;
  const value = Math.round(sp.value * (0.55 + f.kg / sp.kg[1]) * (f.perfect ? 1.25 : 1));
  const points = Math.round(value * 2 + f.kg * 30 + sp.rarity * 120 + (f.perfect ? 150 : 0));
  G.coins += value; G.score += points;
  G.catches++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
  G.heaviest = Math.max(G.heaviest, f.kg);
  if (sp.rarity >= 2) G.rarePlus++;
  if (sp.id === 'skywhale') G.whale++;
  const rec = G.atlas[sp.id] || { count: 0, best: 0 };
  const isNew = rec.count === 0;
  rec.count++; rec.best = Math.max(rec.best, f.kg);
  G.atlas[sp.id] = rec;
  G.lastCatch = { sp, kg: f.kg, value, points, perfect: f.perfect, isNew };
  G.mode = 'landed'; G.fight = null; G.bobber = null;
  splash(G.playerX + 90, DOCK_Y + 40, 26);
  sfx.land(sp.rarity); setTimeout(() => sfx.coin(), 350);
  showCatchCard(); checkQuests(); refreshHud();
  if (G.bot) { G.bot.caught++; G.bot.kg += f.kg; }
}

// ---------- particles ----------
function splash(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y, vx: rr(-90, 90), vy: rr(-190, -40), life: rr(0.4, 0.9), t: 0,
      r: rr(1.6, 4.2), color: 'rgba(235,248,255,0.9)',
    });
  }
  ripple(x, y);
}
function ripple(x, y) { G.ripples.push({ x, y, t: 0 }); }
function sparkle(x, y, color) {
  for (let i = 0; i < 14; i++) {
    G.particles.push({ x, y, vx: rr(-70, 70), vy: rr(-120, 10), life: rr(0.5, 1.1), t: 0, r: rr(1.4, 3.4), color });
  }
}

// ---------- quests ----------
function questProgress(q) {
  switch (q.kind) {
    case 'catch': return G.catches;
    case 'perfect': return G.perfects;
    case 'species': return Object.keys(G.atlas).length;
    case 'weight': return G.heaviest;
    case 'rarity': return G.rarePlus;
    case 'whale': return G.whale;
    default: return 0;
  }
}
function checkQuests() {
  for (const q of QUESTS) {
    if (!G.questsDone[q.id] && questProgress(q) >= q.goal) {
      G.questsDone[q.id] = true;
      G.coins += q.reward;
      toast(`🧭 Quest complete: ${q.text} (+${q.reward}🪙)`, '#a8ffc8');
      sfx.quest();
      if (q.id === 'q8') toast('🏆 THE SKY WHALE IS YOURS — Atlas legend complete!', '#ffd94a');
    }
  }
}

// ---------- panels ----------
function togglePanel(name) {
  if (G.panel === name) return closePanel();
  G.panel = name;
  $('panel').classList.remove('hidden');
  ({ shop: renderShop, atlas: renderAtlas, quests: renderQuests, help: renderHelp })[name]();
  sfx.ui();
}
function closePanel() { G.panel = null; $('panel').classList.add('hidden'); }

function renderShop() {
  $('panel-title').textContent = '🛒 Tackle Shop';
  let html = `<p>Coins: <b>🪙 ${G.coins}</b> · Rod: <b>${RODS[G.rod].name}</b> · Line: <b>${LINES[G.line].name}</b></p><h3>Bait (one per cast)</h3>`;
  for (const bait of BAITS) {
    const favoured = SPECIES.filter((s) => s.bait === bait.id).map((s) => s.name).join(', ');
    html += `<div class="shoprow"><div class="grow"><b>${bait.name}</b> — have ×${G.baits[bait.id]}
      <small>${bait.blurb} Loved by: ${favoured}.</small></div>
      <button data-buy-bait="${bait.id}">Buy 5 · ${bait.price * 5}🪙</button></div>`;
  }
  html += '<h3>Rods (reel speed & tension control)</h3>';
  RODS.forEach((rod, i) => {
    html += `<div class="shoprow"><div class="grow"><b>${rod.name}</b>${i === G.rod ? ' — equipped' : ''}
      <small>${rod.blurb} Power ×${rod.power}, tension ×${rod.tension}.</small></div>
      ${i > G.rod ? `<button data-buy-rod="${i}" ${G.coins < rod.price ? 'disabled' : ''}>Buy · ${rod.price}🪙</button>` : ''}</div>`;
  });
  html += '<h3>Lines (how much strain before the snap)</h3>';
  LINES.forEach((line, i) => {
    html += `<div class="shoprow"><div class="grow"><b>${line.name}</b>${i === G.line ? ' — equipped' : ''}
      <small>${line.blurb} Strength ×${line.strength}.</small></div>
      ${i > G.line ? `<button data-buy-line="${i}" ${G.coins < line.price ? 'disabled' : ''}>Buy · ${line.price}🪙</button>` : ''}</div>`;
  });
  $('panel-body').innerHTML = html;
  $('panel-body').querySelectorAll('[data-buy-bait]').forEach((b) => b.onclick = () => {
    const bait = BAITS.find((x) => x.id === b.dataset.buyBait);
    if (G.coins < bait.price * 5) { sfx.error(); return; }
    G.coins -= bait.price * 5; G.baits[bait.id] += 5; sfx.coin(); renderShop(); refreshHud();
  });
  $('panel-body').querySelectorAll('[data-buy-rod]').forEach((b) => b.onclick = () => {
    const rod = RODS[Number(b.dataset.buyRod)];
    if (G.coins < rod.price) { sfx.error(); return; }
    G.coins -= rod.price; G.rod = Number(b.dataset.buyRod); sfx.quest(); renderShop(); refreshHud();
  });
  $('panel-body').querySelectorAll('[data-buy-line]').forEach((b) => b.onclick = () => {
    const line = LINES[Number(b.dataset.buyLine)];
    if (G.coins < line.price) { sfx.error(); return; }
    G.coins -= line.price; G.line = Number(b.dataset.buyLine); sfx.quest(); renderShop(); refreshHud();
  });
}

function renderAtlas() {
  const known = Object.keys(G.atlas).length;
  $('panel-title').textContent = `📖 Sky Atlas — ${known}/${SPECIES.length} species`;
  let html = '<p>Every species you land is recorded here with your heaviest catch. Fish keep hours: some only rise at dawn, some only under the moon. Match the bait and the cloud layer (W/S while waiting).</p><div class="atlasgrid">';
  for (const sp of SPECIES) {
    const rec = G.atlas[sp.id];
    const baitName = BAITS.find((b) => b.id === sp.bait).name;
    const layerName = ['surface skim', 'mid-cloud', 'deep cloud'][sp.layer];
    html += rec
      ? `<div class="atlascard"><canvas width="150" height="64" data-fish="${sp.id}"></canvas>
         <b style="color:${RARITY_COLORS[sp.rarity]}">${sp.name}</b> · ${RARITY[sp.rarity]}<br>
         ${SPOTS[sp.spot].name} · ${layerName}<br>Loves ${baitName} · fights as a ${sp.fight}<br>
         Caught ×${rec.count} · best ${rec.best.toFixed(2)} kg</div>`
      : `<div class="atlascard unknown"><canvas width="150" height="64" data-fish="${sp.id}" data-sil="1"></canvas>
         <b>???</b> · ${RARITY[sp.rarity]}<br>${SPOTS[sp.spot].name} · ${layerName}<br>
         Hint: try ${baitName}. Fight style unknown.</div>`;
  }
  $('panel-body').innerHTML = html + '</div>';
  $('panel-body').querySelectorAll('canvas[data-fish]').forEach((c) => {
    const sp = SPECIES.find((s) => s.id === c.dataset.fish);
    drawFish(c.getContext('2d'), 75, 34, 52, 1, sp, !!c.dataset.sil, 1.2);
  });
}

function renderQuests() {
  $('panel-title').textContent = '🧭 Dock Quests';
  let html = `<p>Catches ${G.catches} · perfect strikes ${G.perfects} · heaviest ${G.heaviest.toFixed(2)} kg · best streak ${G.bestStreak} · score ${G.score}</p>`;
  for (const q of QUESTS) {
    const done = G.questsDone[q.id];
    const prog = questProgress(q);
    const shown = q.kind === 'weight' ? `${prog.toFixed(1)}/${q.goal} kg` : `${Math.min(prog, q.goal)}/${q.goal}`;
    html += `<div class="questrow ${done ? 'done' : ''}"><div class="grow">
      <b>${done ? '✅' : '⬜'} ${q.text}</b><small>Progress ${shown}</small></div>
      <b>${done ? 'paid' : `+${q.reward}🪙`}</b></div>`;
  }
  html += '<p>Finish them all — the last one is the Sky Whale of the Ember Updraft.</p>';
  $('panel-body').innerHTML = html;
}

function renderHelp() {
  $('panel-title').textContent = '❓ How to fish the sky';
  $('panel-body').innerHTML = `
  <p>You keep a dock above a sea of cloud. Sky-fish swim <b>inside</b> the cloud;
  the bright pools are where it runs thin enough to fish.</p>
  <h3>Cast</h3>
  <p><kbd>A</kbd>/<kbd>D</kbd> walk the dock. Mouse aims the rod — hold <kbd>Mouse</kbd> or
  <kbd>Space</kbd> to charge power, release to cast. <b>Wind bends the cast</b> (top bar);
  gust fronts will shove a light cast sideways, so aim upwind.</p>
  <h3>Wait &amp; strike</h3>
  <p>Fish shadows circle the bobber. <kbd>W</kbd>/<kbd>S</kbd> jigs your lure between
  three cloud layers — surface, mid, deep — and each species lives in one.
  Nibbles dip the bobber; on the <b>❗</b> click or press <kbd>Space</kbd> fast:
  under 0.32 s is a <b>PERFECT</b> strike (heavier fish, bonus coins). Striking at a
  nibble spooks the fish.</p>
  <h3>Fight</h3>
  <p><b>Hold</b> to reel, release to ease. Keep tension in the <span style="color:#7ad88a">green band</span>
  to drain stamina fast. A <b>⚠</b> telegraphs a surge — ease off and lean
  <kbd>A</kbd>/<kbd>D</kbd> <b>against</b> the dash arrow. Red tension snaps the line;
  long slack slips the hook. Dashers surge often, divers run deep, spinners jump,
  brutes just pull.</p>
  <h3>Grow</h3>
  <p>Sell catches automatically for coins. Buy bait, rods and lines in
  <kbd>B</kbd> Tackle, charter balloons to Storm Reef, Moonlit Hollow and the
  Ember Updraft, fill the <kbd>G</kbd> Atlas (18 species), and clear
  <kbd>Q</kbd> quests. Weather and the hour change what bites: aurora veils and
  light rain wake the rare ones. Keys <kbd>1</kbd>–<kbd>6</kbd> swap bait.</p>`;
}

function showCatchCard() {
  const c = G.lastCatch;
  const card = $('catchcard');
  card.innerHTML = `
    <div class="rarity" style="color:${RARITY_COLORS[c.sp.rarity]}">${RARITY[c.sp.rarity].toUpperCase()}${c.isNew ? ' · NEW ATLAS ENTRY!' : ''}</div>
    <h2>${c.sp.name}</h2>
    <canvas width="300" height="110"></canvas>
    <p><b>${c.kg.toFixed(2)} kg</b> · sold for <b>🪙 ${c.value}</b> · +${c.points} score</p>
    <p>${c.perfect ? '⭐ Perfect strike bonus included.' : `Streak ×${G.streak} — keep it alive!`}</p>
    <button id="catch-ok">Cast again (Enter)</button>`;
  card.classList.remove('hidden');
  drawFish(card.querySelector('canvas').getContext('2d'), 150, 56, 92, 1, c.sp, false, G.time);
  $('catch-ok').onclick = dismissCatch;
  hint('Landed! Enter or click to cast again.');
}
function dismissCatch() {
  if (G.mode !== 'landed') return;
  $('catchcard').classList.add('hidden');
  reelIn();
  spawnShadows();
}

// ---------- drawing ----------
function skyColors() {
  const spot = SPOTS[G.spot];
  const night = phase() === 3;
  if (G.spot === 2 || night) return ['#0a1030', '#24305e', '#4a5a96'];
  return spot.sky;
}

function drawSky() {
  const [top, mid, low] = skyColors();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars when dark.
  if (phase() === 3 || G.spot === 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 380;
      const tw = 0.5 + 0.5 * Math.sin(G.time * 2 + i);
      ctx.globalAlpha = 0.35 + 0.6 * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Sun or moon riding the day cycle.
  const ang = ((G.dayT % 1) - 0.02) * Math.PI * 2;
  const sx = 640 + Math.cos(ang) * 520, sy = 330 - Math.sin(ang) * 250;
  const isMoon = phase() === 3;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
  glow.addColorStop(0, isMoon ? 'rgba(220,230,255,0.95)' : 'rgba(255,236,180,0.95)');
  glow.addColorStop(0.25, isMoon ? 'rgba(170,190,255,0.35)' : 'rgba(255,190,110,0.4)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, 130, 0, 7); ctx.fill();
  ctx.fillStyle = isMoon ? '#eef2ff' : '#fff3c8';
  ctx.beginPath(); ctx.arc(sx, sy, isMoon ? 30 : 38, 0, 7); ctx.fill();
  if (isMoon) { ctx.fillStyle = 'rgba(180,195,230,0.5)'; ctx.beginPath(); ctx.arc(sx - 10, sy - 6, 7, 0, 7); ctx.arc(sx + 12, sy + 10, 5, 0, 7); ctx.fill(); }
  // Aurora veil weather paints ribbons.
  if (G.weather.id === 'aurora') {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 32) {
        const y = 90 + band * 42 + Math.sin(x / 180 + G.time * 0.7 + band) * 26;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ['rgba(90,255,180,0.35)', 'rgba(150,110,255,0.3)', 'rgba(90,200,255,0.28)'][band];
      ctx.lineWidth = 20 - band * 4; ctx.stroke();
    }
  }
  // Distant floating islands (parallax silhouettes).
  const drift = (G.time * 4) % 1400;
  for (let i = 0; i < 5; i++) {
    const x = ((i * 330 + 120 - drift * (0.3 + i * 0.12)) % 1400 + 1400) % 1400 - 80;
    const y = 150 + (i % 3) * 74 + Math.sin(G.time * 0.4 + i * 2) * 5;
    drawIsland(x, y, 0.55 + (i % 3) * 0.22, 'rgba(30,42,80,0.55)', 'rgba(46,74,60,0.6)');
  }
  // Birds.
  ctx.strokeStyle = 'rgba(20,28,52,0.8)'; ctx.lineWidth = 2.4;
  for (const b of G.birds) {
    const flap = Math.sin(G.time * 9 + b.x * 0.05) * 5 * b.s;
    ctx.beginPath();
    ctx.moveTo(b.x - 11 * b.s, b.y + flap);
    ctx.quadraticCurveTo(b.x, b.y - 4 * b.s, b.x + 11 * b.s, b.y + flap);
    ctx.stroke();
  }
}

function drawIsland(x, y, s, rock, grass) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(-90, 0); ctx.lineTo(90, 0); ctx.lineTo(38, 58); ctx.lineTo(6, 104); ctx.lineTo(-30, 62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = grass;
  ctx.beginPath(); ctx.ellipse(0, -2, 92, 17, 0, 0, 7); ctx.fill();
  ctx.fillRect(-4, -42, 7, 40);
  ctx.beginPath(); ctx.arc(0, -56, 24, 0, 7); ctx.fill();
  ctx.restore();
}

function drawCloudSea() {
  const spot = SPOTS[G.spot];
  // Back cloud bank.
  ctx.fillStyle = spot.cloud;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 16; i++) {
    const x = (i * 97 + Math.sin(G.time * 0.16 + i) * 14) % (W + 160) - 80;
    ctx.beginPath(); ctx.ellipse(x, 548 + (i % 3) * 16, 105, 34, 0, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pools of thin cloud where the fish show through.
  for (const p of POOLS) {
    const g = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, p.rx);
    g.addColorStop(0, spot.pool); g.addColorStop(0.75, spot.pool + 'cc'); g.addColorStop(1, spot.pool + '00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * 0.92, p.ry * 0.85, 0, 0.3, 2.6); ctx.stroke();
  }
  // Fish shadows under the cloud surface.
  for (const s of G.shadows) {
    ctx.globalAlpha = s.state === 'roam' ? 0.4 : 0.75;
    drawFish(ctx, s.x, s.y, 30 + s.sp.rarity * 5, s.dir, s.sp, true, G.time + s.phase);
    ctx.globalAlpha = 1;
    if (s.state === 'nibbling') {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('· · ·', s.x, s.y - 30);
    }
  }
  // Front cloud puffs rolling over the pool edges.
  ctx.fillStyle = spot.cloud;
  for (let i = 0; i < 18; i++) {
    const x = ((i * 83 + G.time * (6 + G.wind * 3)) % (W + 200) + W + 200) % (W + 200) - 100;
    const y = 648 + (i % 4) * 20;
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.ellipse(x, y, 92, 30, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 46, y - 14, 56, 24, 0, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Weather dressing.
  if (G.weather.id === 'lightrain') {
    ctx.strokeStyle = 'rgba(200,230,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (i * 61.7 + G.time * 260) % W, y = (i * 47.3 + G.time * 430) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
  }
  if (Math.abs(G.wind + G.gust) > 1.1) { // wind streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    const dir = Math.sign(G.wind + G.gust);
    for (let i = 0; i < 12; i++) {
      const x = ((i * 149 + G.time * 330 * dir) % (W + 240) + W + 240) % (W + 240) - 120;
      const y = 120 + (i * 53) % 420;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 54, y + Math.sin(G.time * 3 + i) * 4); ctx.stroke();
    }
  }
}

// One fish painter for shadows, the fight, the Atlas and the catch card.
function drawFish(c, x, y, size, dir, sp, silhouette, t) {
  c.save(); c.translate(x, y); c.scale(dir, 1);
  const wig = Math.sin(t * 7) * 0.14;
  const body = silhouette ? 'rgba(18,34,66,0.9)' : sp.body;
  const fin = silhouette ? 'rgba(18,34,66,0.9)' : sp.fin;
  c.fillStyle = fin;
  // Tail.
  c.save(); c.translate(-size * 0.82, 0); c.rotate(wig);
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(-size * 0.52, -size * 0.42); c.lineTo(-size * 0.38, 0);
  c.lineTo(-size * 0.52, size * 0.42); c.closePath(); c.fill();
  c.restore();
  // Body by shape family.
  c.fillStyle = body;
  c.beginPath();
  if (sp.shape === 'eel') c.ellipse(0, 0, size * 1.15, size * 0.26, 0, 0, 7);
  else if (sp.shape === 'ray') { c.moveTo(size, 0); c.quadraticCurveTo(0, -size * 0.85, -size * 0.9, 0); c.quadraticCurveTo(0, size * 0.85, size, 0); }
  else if (sp.shape === 'round') c.ellipse(0, 0, size * 0.85, size * 0.62, 0, 0, 7);
  else if (sp.shape === 'whale') c.ellipse(0, 0, size * 1.25, size * 0.55, 0, 0, 7);
  else c.ellipse(0, 0, size, size * 0.44, 0, 0, 7);
  c.fill();
  if (!silhouette) {
    // Belly light, stripes, gill, eye.
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.ellipse(size * 0.08, size * 0.2, size * 0.72, size * 0.26, 0, 0, 7); c.fill();
    c.strokeStyle = fin; c.lineWidth = Math.max(2, size * 0.07);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(size * (0.28 - i * 0.3), 0, size * 0.34, -1.1, 1.1);
      c.stroke();
    }
    c.fillStyle = fin; // dorsal + pectoral fins
    c.beginPath(); c.moveTo(-size * 0.1, -size * 0.4); c.lineTo(size * 0.25, -size * 0.78); c.lineTo(size * 0.42, -size * 0.38); c.closePath(); c.fill();
    c.save(); c.translate(size * 0.25, size * 0.22); c.rotate(0.7 + wig);
    c.beginPath(); c.ellipse(0, 0, size * 0.3, size * 0.13, 0, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(size * 0.62, -size * 0.13, size * 0.13, 0, 7); c.fill();
    c.fillStyle = '#14203c'; c.beginPath(); c.arc(size * 0.66, -size * 0.13, size * 0.07, 0, 7); c.fill();
    c.strokeStyle = 'rgba(20,32,60,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.arc(size * 0.88, size * 0.08, size * 0.1, 0.4, 2.2); c.stroke();
    if (sp.rarity >= 3) { // rare fish sparkle
      c.fillStyle = RARITY_COLORS[sp.rarity];
      for (let i = 0; i < 4; i++) {
        const px = Math.sin(t * 3 + i * 1.7) * size * 0.8, py = Math.cos(t * 2.4 + i * 2.1) * size * 0.5;
        c.beginPath(); c.arc(px, py, 2.6, 0, 7); c.fill();
      }
    }
  }
  c.restore();
}

function drawDockAndPlayer() {
  // Home island + dock planks.
  drawIsland(150, DOCK_Y + 6, 1.55, '#4a3a5e', '#3f7a52');
  ctx.fillStyle = '#7a5230';
  for (let i = 0; i < 7; i++) ctx.fillRect(120 + i * 34, DOCK_Y - 4, 31, 9);
  ctx.fillStyle = '#5e3d22';
  ctx.fillRect(150, DOCK_Y + 4, 10, 44); ctx.fillRect(320, DOCK_Y + 4, 10, 40);
  // Lantern post + crate + bucket.
  ctx.fillStyle = '#4a3220'; ctx.fillRect(112, DOCK_Y - 96, 7, 94);
  const lampGlow = ctx.createRadialGradient(116, DOCK_Y - 104, 2, 116, DOCK_Y - 104, 46);
  lampGlow.addColorStop(0, 'rgba(255,214,140,0.95)'); lampGlow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lampGlow; ctx.beginPath(); ctx.arc(116, DOCK_Y - 104, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd98c'; ctx.fillRect(108, DOCK_Y - 114, 16, 20);
  ctx.strokeStyle = '#4a3220'; ctx.strokeRect(108, DOCK_Y - 114, 16, 20);
  ctx.fillStyle = '#8a6238'; ctx.fillRect(84, DOCK_Y - 34, 34, 30);
  ctx.strokeStyle = '#5e3d22'; ctx.strokeRect(84, DOCK_Y - 34, 34, 30);
  ctx.beginPath(); ctx.moveTo(84, DOCK_Y - 34); ctx.lineTo(118, DOCK_Y - 4); ctx.stroke();

  // The angler: scarf blowing in the wind, rod in both hands.
  const x = G.playerX, y = DOCK_Y - 4;
  const bob = Math.sin(G.time * 2) * 1.6;
  const wind = G.wind + G.gust;
  ctx.strokeStyle = '#2c3a5e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - 38 + bob); ctx.lineTo(x - 9, y); ctx.stroke(); // legs
  ctx.beginPath(); ctx.moveTo(x, y - 38 + bob); ctx.lineTo(x + 12, y); ctx.stroke();
  ctx.strokeStyle = '#c85a3a'; ctx.lineWidth = 15; // coat
  ctx.beginPath(); ctx.moveTo(x, y - 72 + bob); ctx.lineTo(x + 2, y - 36 + bob); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; // head
  ctx.beginPath(); ctx.arc(x + 3, y - 86 + bob, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c6e8a'; // hat
  ctx.beginPath(); ctx.ellipse(x + 3, y - 95 + bob, 19, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 3, y - 97 + bob, 11, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 6; // scarf streaming downwind
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 74 + bob);
  ctx.quadraticCurveTo(x - 26 + wind * 9, y - 70 + Math.sin(G.time * 6) * 4, x - 48 + wind * 16, y - 60 + Math.sin(G.time * 6 + 1) * 7);
  ctx.stroke();
  // Arms to the rod grip, then the rod itself (bends under tension).
  const tip = rodTip();
  const bend = G.mode === 'fight' ? G.fight.tension / 100 * 34 : G.mode === 'charging' ? G.power * 16 : 4;
  ctx.strokeStyle = '#a04a30'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x + 4, y - 66 + bob); ctx.lineTo(x + 26, y - 58 + bob); ctx.stroke();
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x + 18, y - 54 + bob);
  ctx.quadraticCurveTo((x + 26 + tip.x) / 2, (y - 62 + tip.y) / 2 + bend * 0.4, tip.x, tip.y + bend);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd8'; ctx.beginPath(); ctx.arc(x + 30, y - 50 + bob, 6, 0, 7); ctx.fill(); // reel
  return { tipX: tip.x, tipY: tip.y + bend };
}

function drawLineAndBobber(tip) {
  let tx = null, ty = null;
  if (G.mode === 'flying' || G.mode === 'waiting' || G.mode === 'strike') { tx = G.bobber.x; ty = G.bobber.y; }
  if (G.mode === 'fight') { tx = G.fight.x; ty = G.fight.y - (G.fight.jumpT > 0 ? Math.sin((0.7 - G.fight.jumpT) / 0.7 * Math.PI) * 74 : 0); }
  if (tx === null) return;
  const slack = G.mode === 'fight' ? clamp(1 - G.fight.tension / 70, 0, 1) * 46 : 30;
  ctx.strokeStyle = 'rgba(240,248,255,0.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + tx) / 2, Math.max(tip.tipY, ty) + slack, tx, ty);
  ctx.stroke();
  if (G.mode === 'fight') {
    const f = G.fight;
    const jumpY = f.jumpT > 0 ? Math.sin((0.7 - f.jumpT) / 0.7 * Math.PI) * 74 : 0;
    drawFish(ctx, f.x, f.y - jumpY, 34 + f.kg * 2.2, f.surgeDir, f.sp, false, G.time);
    if (f.tell > 0) {
      ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.surgeDir > 0 ? '⚠ →' : '⚠ ←', f.x, f.y - 64);
    }
  } else {
    const b = G.bobber;
    const dip = (b.dip || 0) * 7;
    ctx.fillStyle = '#e83a3a'; ctx.beginPath(); ctx.arc(b.x, b.y + dip - 3, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y + dip - 3, 7, 0, Math.PI); ctx.fill();
    if (G.mode === 'waiting' || G.mode === 'strike') {
      // Lure hanging at its cloud layer under the bobber.
      const ly = b.y + 14 + G.lureLayer * 17;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(b.x, b.y + 4); ctx.lineTo(b.x, ly); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffd94a'; ctx.beginPath(); ctx.arc(b.x, ly, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(10,16,34,0.65)';
      ctx.beginPath(); ctx.roundRect(b.x + 14, b.y - 34, 118, 22, 7); ctx.fill();
      ctx.fillStyle = '#eaf2ff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`layer: ${['surface', 'mid-cloud', 'deep'][Math.round(G.lureLayer)]}`, b.x + 21, b.y - 19);
    }
    if (G.mode === 'strike') {
      const s = 1 + Math.sin(G.time * 18) * 0.16;
      ctx.save(); ctx.translate(b.x, b.y - 58); ctx.scale(s, s);
      ctx.fillStyle = '#ffd94a'; ctx.strokeStyle = '#a86400'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a3c00'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('!', 0, 12);
      ctx.restore();
    }
  }
}

function drawMeters() {
  if (G.mode === 'charging') {
    const x = G.playerX - 70, y = DOCK_Y - 196;
    ctx.fillStyle = 'rgba(10,16,34,0.7)'; ctx.beginPath(); ctx.roundRect(x, y, 190, 30, 9); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + 190, 0);
    grad.addColorStop(0, '#7ad88a'); grad.addColorStop(0.65, '#ffd94a'); grad.addColorStop(1, '#ff5a4a');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(x + 4, y + 4, 182 * G.power, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`POWER ${Math.round(G.power * 100)}%`, x + 95, y + 20);
    // Aim guide: dotted arc preview, bent by the current wind.
    const tip = rodTip();
    let px = tip.x, py = tip.y;
    let vx = Math.cos(G.aim) * (330 + G.power * 640), vy = Math.sin(G.aim) * (330 + G.power * 640);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 26; i++) {
      vy += 620 * 0.055; vx += (G.wind + G.gust) * 55 * 0.055;
      px += vx * 0.055; py += vy * 0.055;
      if (py > 575) break;
      ctx.beginPath(); ctx.arc(px, py, 3, 0, 7); ctx.fill();
    }
  }
  if (G.mode === 'fight') {
    const f = G.fight;
    const x = 390, y = 62, wdt = 500;
    ctx.fillStyle = 'rgba(10,16,34,0.78)'; ctx.beginPath(); ctx.roundRect(x - 14, y - 14, wdt + 28, 92, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${f.sp.name} · ${f.kg.toFixed(2)} kg · ${f.dist.toFixed(1)} m`, x, y + 4);
    // Tension bar with the green band.
    ctx.fillStyle = '#3a4666'; ctx.beginPath(); ctx.roundRect(x, y + 14, wdt, 18, 6); ctx.fill();
    ctx.fillStyle = 'rgba(122,216,138,0.55)'; ctx.fillRect(x + wdt * 0.38, y + 14, wdt * 0.44, 18);
    ctx.fillStyle = f.tension > 82 ? '#ff5a4a' : f.tension >= 38 ? '#7ad88a' : '#5ab8ff';
    ctx.beginPath(); ctx.roundRect(x, y + 14, wdt * clamp(f.tension, 0, 100) / 100, 18, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12.5px sans-serif';
    ctx.fillText('TENSION — keep it green, red snaps, empty slips', x, y + 46);
    // Stamina bar.
    ctx.fillStyle = '#3a4666'; ctx.beginPath(); ctx.roundRect(x, y + 52, wdt, 12, 5); ctx.fill();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.roundRect(x, y + 52, wdt * clamp(f.stamina / f.maxStamina, 0, 1), 12, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('FISH STAMINA', x, y + 76);
  }
  // Ripples + particles.
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - r.t / 1.1)})`; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 12 + r.t * 58, 4 + r.t * 15, 0, 0, 7); ctx.stroke();
  }
  for (const p of G.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- simulation ----------
function update(dt) {
  G.time += dt;
  if (G.shotFrozen) return; // screenshot presets hold their staged scene
  G.dayT += dt / 240;
  // Weather turns every ~55 s; gusts arrive in fronts.
  G.weatherT -= dt;
  if (G.weatherT <= 0) {
    G.weatherT = rr(45, 70);
    G.weather = pick(WEATHERS);
    toast(`${G.weather.icon} Weather: ${G.weather.name}`, '#cfe8ff');
    refreshHud();
  }
  G.gustT -= dt;
  if (G.gustT <= 0) { G.gustT = rr(3.5, 8); G.gustTarget = rr(-1, 1) * G.weather.wind * SPOTS[G.spot].windBase * 1.7; }
  G.gust = lerp(G.gust, G.gustTarget || 0, dt * 0.8);
  G.wind = Math.sin(G.time * 0.11) * G.weather.wind * SPOTS[G.spot].windBase;
  setWind(Math.abs(G.wind + G.gust));
  for (const b of G.birds) { b.x += (b.v + G.wind * 9) * dt; if (b.x > W + 30) { b.x = -30; b.y = rr(70, 230); } }
  G.particles = G.particles.filter((p) => (p.t += dt) < p.life);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; }
  G.ripples = G.ripples.filter((r) => (r.t += dt) < 1.1);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 22);

  if (G.bot) botStep(dt);
  if (G.panel) return;

  if (G.mode === 'idle' || G.mode === 'charging') {
    if (keys['a'] || keys['arrowleft']) G.playerX = clamp(G.playerX - 165 * dt, 150, 330);
    if (keys['d'] || keys['arrowright']) G.playerX = clamp(G.playerX + 165 * dt, 150, 330);
    const tipBase = { x: G.playerX + 26, y: DOCK_Y - 62 };
    G.aim = clamp(Math.atan2(mouse.y - tipBase.y, mouse.x - tipBase.x), -1.25, -0.12);
  }
  if (G.mode === 'charging') {
    G.power += G.powerDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.mode === 'flying') updateFlying(dt);
  else if (G.mode === 'waiting') updateWaiting(dt);
  else if (G.mode === 'strike') {
    G.strikeT += dt;
    if (G.strikeT > 0.95) { toast('It spat the bait and vanished…', '#ffb0a0'); reelIn(); }
  } else if (G.mode === 'fight') updateFight(dt);
  if (Math.floor(G.time * 4) !== update._hudTick) { update._hudTick = Math.floor(G.time * 4); refreshHud(); }
}

function frame(now) {
  const dt = clamp((now - (frame._last || now)) / 1000, 0, 0.05);
  frame._last = now;
  const scale = G.bot ? 6 : 1;
  for (let i = 0; i < scale; i++) update(dt);
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake), rr(-G.shake, G.shake));
  drawSky();
  drawCloudSea();
  const tip = drawDockAndPlayer();
  drawLineAndBobber(tip);
  drawMeters();
  ctx.restore();
  requestAnimationFrame(frame);
}

// ---------- bot (autoplay demo / headless proof) ----------
function botStep() {
  const bot = G.bot;
  if (bot.done) return;
  if (Math.floor(G.time) !== bot._tick) {
    bot._tick = Math.floor(G.time);
    $('botlog').textContent = `BOT casts=${bot.casts}/${bot.target} caught=${bot.caught} lost=${bot.lost} mode=${G.mode} t=${Math.floor(G.time)}s`;
  }
  if (G.mode === 'landed') { dismissCatch(); return; }
  if (G.mode === 'idle') {
    if (bot.casts >= bot.target) return finishBot();
    if (G.baits[G.bait] <= 0) {
      const stocked = BAITS.find((b) => G.baits[b.id] > 0);
      if (!stocked) return finishBot();
      G.bait = stocked.id;
    }
    // Aim upwind at the middle pool, charge to a mid power.
    mouse.x = 900; mouse.y = 130;
    G.aim = -0.72;
    pressAction();
  } else if (G.mode === 'charging') {
    if (G.power >= 0.55 + (bot.casts % 4) * 0.09) { bot.casts++; castLine(); }
  } else if (G.mode === 'waiting') {
    G.lureLayer = [0, 1, 2, 1][bot.casts % 4];
  } else if (G.mode === 'strike') {
    strike(true);
  } else if (G.mode === 'fight') {
    const f = G.fight;
    // Reel in the green, ease off surges, lean against the dash.
    mouse.down = f.tension < 74 && !(f.surge > 0 && f.tension > 45);
    keys['a'] = f.surgeDir > 0; keys['d'] = f.surgeDir < 0;
    if (f.tension < 16) mouse.down = true;
  }
  if (G.mode !== 'fight') { keys['a'] = keys['d'] = false; if (G.mode !== 'charging') mouse.down = false; }
}
function finishBot() {
  const bot = G.bot;
  bot.done = true; mouse.down = false; keys['a'] = keys['d'] = false;
  const species = Object.keys(G.atlas).length;
  const text = `BOT casts=${bot.casts} caught=${bot.caught} lost=${bot.lost} ` +
    `kg=${bot.kg.toFixed(2)} coins=${G.coins} score=${G.score} species=${species} perfects=${G.perfects}`;
  const el = $('botlog');
  el.style.display = 'block';
  el.textContent = text;
  document.title = text;
  window.__botResult = text;
  hint(text);
}

// ---------- screenshot presets & boot ----------
function stageShot(name) {
  G.shotFrozen = true;
  G.coins = 840; G.score = 1240; G.catches = 9; G.streak = 3;
  G.baits = { crumb: 9, feather: 6, dewberry: 5, stormfly: 4, moonmoth: 3, embergrub: 2 };
  G.atlas = {
    puffminnow: { count: 4, best: 0.44 }, dawnperch: { count: 3, best: 1.42 },
    kitesmelt: { count: 2, best: 0.98 }, cloudcarp: { count: 1, best: 4.6 },
    sunfin: { count: 1, best: 0.71 }, gustpike: { count: 1, best: 3.9 },
  };
  if (name === 'cast') {
    G.dayT = 0.05; G.weather = WEATHERS[1]; G.gust = 0.8; G.gustTarget = 0.8;
    mouse.x = 980; mouse.y = 120; G.aim = -0.68;
    G.mode = 'charging'; G.power = 0.72;
    hint('Aim with the mouse · hold to charge · release to cast. Wind bends the arc!');
  } else if (name === 'fight') {
    G.spot = 1; G.unlocked[1] = true; G.dayT = 0.52; G.weather = WEATHERS[2];
    G.gust = 1.6; G.gustTarget = 1.6; G.bait = 'stormfly';
    const sp = SPECIES.find((s) => s.id === 'thunderbass');
    G.fight = {
      sp, kg: 6.84, perfect: true, dist: 13.5, stamina: 62, maxStamina: 118,
      tension: 66, slackT: 0, hotT: 0, surgeT: 2, surge: 0, surgeDir: 1, tell: 0.5,
      x: 760, y: 598, jumpT: 0,
    };
    G.mode = 'fight';
    hint('⚠ Surge coming — ease off and lean A against the dash!');
  } else if (name === 'shop') {
    G.dayT = 0.3; togglePanel('shop');
  } else if (name === 'atlas') {
    G.dayT = 0.78; G.spot = 2; G.unlocked[2] = true; togglePanel('atlas');
  }
  refreshHud();
}

buildBars();
spawnShadows();
refreshHud();
hint('Aim with the mouse · hold to charge · release to cast into a bright pool. H for help.');
const shot = params.get('shot');
if (shot) stageShot(shot);
const botN = parseInt(params.get('bot') || '0', 10);
if (botN > 0) {
  G.bot = { target: botN, casts: 0, caught: 0, lost: 0, kg: 0, done: false };
  $('botlog').style.display = 'block';
  $('botlog').textContent = `BOT fishing ${botN} casts…`;
}
window.__cloudhook = G; // handy for headless tests
requestAnimationFrame(frame);
