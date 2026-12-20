'use strict';

const BANK_STORAGE_KEY = 'zh-practice-bank';
const XP_PER_CORRECT = 25;
const XP_STORAGE_KEY = 'zh-practice-xp';
const ALL_CATEGORIES = '__all__';

// Rangok a 120 kérdéses bankhoz skálázva (kérdésenként 25 XP)
const RANKS = [
  { minXp: 0, name: 'NOVICE', color: 'text-slate-400', bar: 'bg-slate-400' },
  { minXp: 100, name: 'ROOKIE', color: 'text-lime-400', bar: 'bg-lime-400' },
  { minXp: 250, name: 'APPRENTICE', color: 'text-emerald-400', bar: 'bg-emerald-400' },
  { minXp: 500, name: 'ADEPT', color: 'text-teal-400', bar: 'bg-teal-400' },
  { minXp: 800, name: 'SKILLED', color: 'text-cyan-400', bar: 'bg-cyan-400' },
  { minXp: 1200, name: 'VETERAN', color: 'text-sky-400', bar: 'bg-sky-400' },
  { minXp: 1700, name: 'EXPERT', color: 'text-purple-400', bar: 'bg-purple-400' },
  { minXp: 2300, name: 'MASTER', color: 'text-fuchsia-400', bar: 'bg-fuchsia-400' },
  { minXp: 3000, name: 'GRANDMASTER', color: 'text-amber-400', bar: 'bg-amber-400' },
  { minXp: 3800, name: 'LEGEND', color: 'text-orange-400', bar: 'bg-orange-400' },
  { minXp: 4600, name: 'CHAMPION', color: 'text-red-400', bar: 'bg-red-400' },
  { minXp: 5500, name: 'PARAGON', color: 'text-rose-400', bar: 'bg-rose-400' },
  { minXp: 6500, name: 'TITAN', color: 'text-pink-400', bar: 'bg-pink-400' },
  { minXp: 7600, name: 'SOVEREIGN', color: 'text-violet-400', bar: 'bg-violet-400' },
  { minXp: 8800, name: 'ASCENDANT', color: 'text-indigo-400', bar: 'bg-indigo-400' },
  { minXp: 10100, name: 'MYTHIC', color: 'text-blue-400', bar: 'bg-blue-400' },
  { minXp: 11500, name: 'IMMORTAL', color: 'text-green-400', bar: 'bg-green-400' },
  { minXp: 13000, name: 'ETERNAL', color: 'text-yellow-400', bar: 'bg-yellow-400' },
  { minXp: 14600, name: 'CELESTIAL', color: 'text-zinc-300', bar: 'bg-zinc-300' },
  { minXp: 16500, name: 'APEX', color: 'text-neutral-50', bar: 'bg-neutral-50' },
];

const MILESTONE_LABELS = {
  3: '3x STREAK!',
  5: '5x STREAK!',
  10: '10x UNSTOPPABLE!',
  15: '15x HYPERVISOR!',
  20: '20x OVERLORD!',
};

const $ = (id) => document.getElementById(id);

const state = {
  bank: [],            // összes kérdés
  deck: [],            // az aktuális kör kérdései
  idx: 0,
  evaluated: false,
  results: [],         // { question, correct } az aktuális körben
  mcqOrder: [],        // az aktuális MCQ opciók eredeti indexei megjelenítési sorrendben
  xp: Number(localStorage.getItem(XP_STORAGE_KEY)) || 0,
  rankIdx: 0,
  streak: 0,
  controls: [],                    // az aktuális kérdés kitölthető elemei (cloze, select, slot, checkbox)
  dropValues: {},                  // drag & drop: célmező azonosító -> beillesztett érték
  selectedToken: null,             // drag & drop: kattintással kiválasztott token
  activeCategory: ALL_CATEGORIES,  // a futó kör kategóriája
  returnTo: null,                  // 'quiz-card' | 'summary', ha a bank képernyőn vagyunk
};

/* ---------- Segédfüggvények ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function show(id, visible) {
  $(id).classList.toggle('hidden', !visible);
}

/* ---------- Részecskék ---------- */

const canvas = $('particle-canvas');
const ctx = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class GeometricParticle {
  // palette: 'success' | 'error' | 'milestone'
  constructor(x, y, palette) {
    const big = palette === 'milestone';
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = big ? 4.5 + Math.random() * 11 : 3.2 + Math.random() * 7.8;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - (big ? 2.0 : 1.2);
    this.alpha = 1;
    this.decay = big ? 0.012 + Math.random() * 0.014 : 0.018 + Math.random() * 0.018;
    this.gravity = 0.14;
    this.drag = 0.95;
    this.rotation = Math.random() * Math.PI * 2;
    this.vRot = (Math.random() - 0.5) * 0.25;
    this.shape = Math.floor(Math.random() * 3);
    this.size = big ? 3 + Math.random() * 5.5 : 2.5 + Math.random() * 4;
    if (big) {
      const colors = ['#facc15', '#22d3ee', '#10b981', '#c084fc'];
      this.color = colors[Math.floor(Math.random() * colors.length)];
    } else {
      this.color = palette === 'success' ? '#10b981' : '#ef4444';
    }
  }

  update() {
    this.vx *= this.drag;
    this.vy *= this.drag;
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.rotation += this.vRot;
    this.alpha -= this.decay;
  }

  draw(c) {
    c.save();
    c.globalAlpha = Math.max(0, this.alpha);
    c.fillStyle = this.color;
    c.strokeStyle = this.color;
    c.lineWidth = 1.5;
    c.translate(this.x, this.y);
    c.rotate(this.rotation);
    if (this.shape === 0) {
      c.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    } else if (this.shape === 1) {
      c.beginPath();
      c.moveTo(-this.size * 1.4, 0);
      c.lineTo(this.size * 1.4, 0);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(0, 0, this.size * 0.45, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
}

function renderLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw(ctx);
    if (particles[i].alpha <= 0) particles.splice(i, 1);
  }
  requestAnimationFrame(renderLoop);
}
renderLoop();

/* ---------- XP ---------- */

function renderXp(value) {
  $('xp-value').textContent = Math.round(value);
}

function rankIndexForXp(val) {
  let idx = 0;
  RANKS.forEach((r, i) => { if (val >= r.minXp) idx = i; });
  return idx;
}

// Az aktuális rangon belüli haladás a következő rangig (0-100); a legmagasabb rangon 100
function rankProgressPct(idx) {
  const rank = RANKS[idx];
  const next = RANKS[idx + 1];
  if (!next) return 100;
  const pct = Math.round(((state.xp - rank.minXp) / (next.minXp - rank.minXp)) * 100);
  return Math.min(100, Math.max(0, pct));
}

function formatXp(value) {
  return Math.round(value).toLocaleString('hu-HU');
}

/* ---------- Rangok idővonala (felugró ablak) ---------- */

function renderRankTimeline() {
  const idx = rankIndexForXp(state.xp);
  const next = RANKS[idx + 1];
  $('rank-dialog-summary').textContent = next
    ? `${formatXp(state.xp)} XP · jelenlegi rang: ${RANKS[idx].name}`
    : `${formatXp(state.xp)} XP · elérted a legmagasabb rangot (${RANKS[idx].name})`;

  const list = $('rank-timeline');
  list.textContent = '';
  // Csak az elért rangok és a következő rang látszik, a többi zárolva marad
  const lastVisible = Math.min(idx + 1, RANKS.length - 1);
  const lockedCount = RANKS.length - 1 - lastVisible;

  RANKS.slice(0, lastVisible + 1).forEach((rank, i) => {
    const reached = i <= idx;
    const li = el('li', `rank-step${reached ? ' is-reached' : ''}${i === idx ? ' is-current' : ''}`);
    if (i === idx) li.setAttribute('aria-current', 'step');

    // Bal oldali csík: pötty a rang színében, alatta a következő rangig tartó szakasz
    const rail = el('div', 'rank-rail');
    rail.appendChild(el('span', `rank-dot ${rank.bar}`));
    // Szakasz a következő sorig (az utolsó látható rang alatt csak akkor, ha jön zárolt sor)
    if (i < lastVisible || lockedCount > 0) {
      const seg = el('span', 'rank-seg');
      const fill = el('span', `rank-seg-fill ${rank.bar}`);
      fill.style.height = `${i < idx ? 100 : i === idx ? rankProgressPct(idx) : 0}%`;
      seg.appendChild(fill);
      rail.appendChild(seg);
    }

    const info = el('div', 'rank-info');
    const head = el('div', 'flex items-center gap-2 flex-wrap');
    head.appendChild(el('span', `rank-name font-mono text-xs font-bold tracking-[0.14em] ${rank.color}`, rank.name));
    if (i === idx) head.appendChild(el('span', 'rank-current-tag font-mono text-[10px] tracking-widest px-1.5 py-0.5 border', 'JELENLEGI'));
    info.appendChild(head);
    info.appendChild(el('div', 'font-mono text-[11px] text-slate-500 mt-0.5', `${formatXp(rank.minXp)} XP-től`));
    // Csak az első még el nem ért rangnál írjuk ki, mennyi hiányzik
    if (i === idx + 1) {
      info.appendChild(el('div', 'rank-missing font-mono text-[11px] font-bold mt-1', `még ${formatXp(rank.minXp - state.xp)} XP hiányzik`));
    }

    li.append(rail, info);
    list.appendChild(li);
  });

  // Zárolt rangok összevonva: se név, se szín, csak a darabszám
  if (lockedCount > 0) {
    const li = el('li', 'rank-step is-locked');
    const rail = el('div', 'rank-rail');
    rail.appendChild(el('span', 'rank-dot rank-dot-locked'));
    const info = el('div', 'rank-info');
    info.appendChild(el('div', 'rank-name font-mono text-xs font-bold tracking-[0.3em] text-slate-500', '????'));
    info.appendChild(el('div', 'font-mono text-[11px] text-slate-500 mt-0.5', `+${lockedCount} more`));
    li.append(rail, info);
    li.setAttribute('aria-label', `További ${lockedCount} zárolt rang`);
    list.appendChild(li);
  }
}

function openRankDialog() {
  const dialog = $('rank-dialog');
  renderRankTimeline();
  if (!dialog.open) dialog.showModal();
  const current = $('rank-timeline').querySelector('.is-current');
  if (current) current.scrollIntoView({ block: 'center' });
}

$('xp-pill').addEventListener('click', openRankDialog);
$('rank-dialog-close').addEventListener('click', () => $('rank-dialog').close());
// A háttérre (az ablakon kívülre) kattintva bezárul
$('rank-dialog').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

function updateRankUI(leveledUp = false) {
  const idx = rankIndexForXp(state.xp);
  const rank = RANKS[idx];
  const next = RANKS[idx + 1] || null;

  const badge = $('rank-badge');
  badge.textContent = rank.name;
  badge.className = `font-mono text-[9px] sm:text-[10px] font-bold tracking-[0.14em] uppercase truncate ${rank.color}`;

  const pct = rankProgressPct(idx);
  const bar = $('rank-progress-fill');
  bar.style.width = `${pct}%`;
  bar.className = `h-full transition-all duration-300 ${rank.bar}`;

  if (leveledUp) {
    const pill = $('xp-pill');
    pill.classList.remove('rank-flash');
    void pill.offsetWidth;
    pill.classList.add('rank-flash');
    showRankUpBanner(rank.name);
  }
}

function showRankUpBanner(rankName) {
  const banner = el('div', 'xp-popup text-xs sm:text-sm font-mono uppercase tracking-[0.2em] text-cyan-300 bg-[#141414] border border-cyan-400/60 px-3 py-1 rounded', `RANK UP → ${rankName}`);
  banner.style.left = `${window.innerWidth - 130}px`;
  banner.style.top = '78px';
  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 1200);
}

/* ---------- Streak ---------- */

const STREAK_BADGE_BASE = 'self-start mb-3 font-mono text-[11px] font-bold tracking-widest px-2 py-1 border';

/* ---------- Streak háttér (aréna, pokol réteg, hulló számok) ---------- */

const INFERNO_STREAK = 20;          // ettől a streaktől pokol-háttér és piros/narancs számok
const RAIN_SPAWN_INTERVAL_MS = 620;
const RAIN_COLOR_CLASSES = ['rain-neutral', 'rain-cyan', 'rain-gold', 'rain-red', 'rain-orange'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let streakRainInterval = null;

// Háttéreffektek csak akkor, ha van streak, és a kérdéskártya látszik (nem a feltöltő- vagy eredményoldalon)
function streakEffectsActive() {
  return state.streak >= 2 && !$('quiz-card').classList.contains('hidden');
}

function updateArenaBackground() {
  const arena = $('arena-wrapper');
  const inferno = $('inferno-layer');

  if (!streakEffectsActive()) {
    arena.style.setProperty('--arena-t', '0');
    inferno.classList.remove('is-active');
    return;
  }
  if (state.streak >= INFERNO_STREAK) {
    arena.style.setProperty('--arena-t', '1');
    inferno.classList.add('is-active');
    return;
  }
  // 2x és a pokol-küszöb között fokozatosan sötétedő (világos témában szürkülő) háttér
  inferno.classList.remove('is-active');
  const t = Math.min(1, (state.streak - 2) / (INFERNO_STREAK - 3));
  arena.style.setProperty('--arena-t', t.toFixed(3));
}

function rainColorClass() {
  if (state.streak >= INFERNO_STREAK) return Math.random() > 0.4 ? 'rain-red' : 'rain-orange';
  if (state.streak >= 10) return 'rain-gold';
  if (state.streak >= 5) return 'rain-cyan';
  return 'rain-neutral';
}

function spawnFallingStreakNumber() {
  if (!streakEffectsActive() || document.hidden || reducedMotion.matches) return;
  const layer = $('streak-rain-layer');

  const useSyne = Math.random() > 0.45;
  const num = el('span', `falling-streak-num ${useSyne ? 'font-display font-extrabold' : 'font-mono font-bold'} ${rainColorClass()}`,
    `${state.streak}x`);

  // Változó méret, vízszintes pozíció és esési sebesség
  const durationSec = 5.5 + Math.random() * 6.5;
  num.style.fontSize = `${(1.6 + Math.random() * 3.8).toFixed(2)}rem`;
  num.style.left = `${(2 + Math.random() * 92).toFixed(1)}%`;
  num.style.setProperty('--fall-dur', `${durationSec.toFixed(2)}s`);
  num.style.setProperty('--rot-start', `${(Math.random() * 16 - 8).toFixed(1)}deg`);
  num.style.setProperty('--rot-end', `${(Math.random() * 16 - 8).toFixed(1)}deg`);

  layer.appendChild(num);
  setTimeout(() => num.remove(), durationSec * 1000 + 200);
}

function syncStreakRain() {
  const layer = $('streak-rain-layer');

  if (!streakEffectsActive() || reducedMotion.matches) {
    clearInterval(streakRainInterval);
    streakRainInterval = null;
    layer.textContent = '';
    return;
  }

  // A már hulló számok felveszik az aktuális streaket és színt
  layer.querySelectorAll('.falling-streak-num').forEach((node) => {
    node.textContent = `${state.streak}x`;
    node.classList.remove(...RAIN_COLOR_CLASSES);
    node.classList.add(rainColorClass());
  });

  if (!streakRainInterval) {
    // Azonnali indítás néhány elemmel, majd folyamatos utánpótlás
    for (let i = 0; i < 4; i++) setTimeout(spawnFallingStreakNumber, i * 280);
    streakRainInterval = setInterval(spawnFallingStreakNumber, RAIN_SPAWN_INTERVAL_MS);
  }
}

// Ha a felhasználó közben bekapcsolja a csökkentett mozgást, a hullás leáll
reducedMotion.addEventListener('change', syncStreakRain);

function updateStreakVisuals() {
  const card = $('quiz-card');
  const badge = $('streak-badge');
  card.classList.remove('streak-tier-1', 'streak-tier-2', 'streak-tier-3', 'streak-tier-4');
  updateArenaBackground();
  syncStreakRain();

  // A jelvény csak akkor látszik, ha van streak, és a kérdéskártya is látható
  if (state.streak < 2 || card.classList.contains('hidden')) {
    badge.classList.add('hidden');
    return;
  }

  badge.textContent = `${state.streak}x STREAK`;
  if (state.streak >= 15) {
    card.classList.add('streak-tier-4');
    badge.className = `${STREAK_BADGE_BASE} border-red-500/60 bg-red-500/15 text-red-400`;
  } else if (state.streak >= 10) {
    card.classList.add('streak-tier-3');
    badge.className = `${STREAK_BADGE_BASE} border-amber-400/60 bg-amber-400/15 text-amber-300`;
  } else if (state.streak >= 5) {
    card.classList.add('streak-tier-2');
    badge.className = `${STREAK_BADGE_BASE} border-cyan-400/60 bg-cyan-400/15 text-cyan-300`;
  } else {
    card.classList.add('streak-tier-1');
    badge.className = `${STREAK_BADGE_BASE} border-emerald-500/50 bg-emerald-500/10 text-emerald-400`;
  }
}

function isMilestoneStreak(val) {
  return val === 3 || val === 5 || (val >= 10 && val % 5 === 0);
}

function triggerMilestoneAnimation(val) {
  const label = MILESTONE_LABELS[val] || `${val}x STREAK!`;
  const red = val >= 20;
  const mythic = val >= 10 && val < 20;
  const cyan = val >= 5 && val < 10;

  const wave = el('div', 'streak-shockwave');
  wave.style.borderColor = red ? '#ef4444' : mythic ? '#facc15' : cyan ? '#22d3ee' : '#10b981';
  document.body.appendChild(wave);
  setTimeout(() => wave.remove(), 1000);

  const banner = el('div', 'milestone-banner');
  banner.appendChild(el('div', 'font-mono text-[11px] uppercase tracking-[0.35em] text-slate-300 mb-1', 'MILESTONE REACHED'));
  const textColor = red ? 'text-red-400' : mythic ? 'text-amber-300' : cyan ? 'text-cyan-300' : 'text-emerald-400';
  banner.appendChild(el('div', `font-display font-extrabold text-3xl sm:text-5xl ${textColor}`, label));
  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 1500);

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  for (let i = 0; i < 85; i++) particles.push(new GeometricParticle(cx, cy, 'milestone'));
}

function addXp(amount) {
  const start = state.xp;
  const end = start + amount;
  state.xp = end;
  localStorage.setItem(XP_STORAGE_KEY, String(end));

  const newRank = rankIndexForXp(end);
  const leveledUp = newRank > state.rankIdx;
  state.rankIdx = newRank;

  const pill = $('xp-pill');
  pill.classList.add('scale-105');
  setTimeout(() => pill.classList.remove('scale-105'), 280);

  const duration = 380;
  const t0 = performance.now();
  function tick(now) {
    const p = Math.min((now - t0) / duration, 1);
    renderXp(start + (end - start) * p);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  updateRankUI(leveledUp);
}

function showFloatingXp(x, y) {
  const badge = el('div', 'xp-popup text-xl sm:text-2xl', `+${XP_PER_CORRECT} XP`);
  badge.style.left = `${x}px`;
  badge.style.top = `${y}px`;
  document.body.appendChild(badge);
  setTimeout(() => badge.remove(), 1100);
}

/* ---------- Kérdésbank ellenőrzése ---------- */

const PLACEHOLDER_RE = /\[\[(\w+)\]\]/g;

function placeholderIds(template) {
  return [...String(template).matchAll(PLACEHOLDER_RE)].map((m) => m[1]);
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isAnswerValue(v) {
  return (typeof v === 'string' && v.trim() !== '') || (typeof v === 'number' && Number.isFinite(v));
}

function assertUniqueIds(ids, where) {
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`${where}: a(z) [[${dup}]] helyőrző többször szerepel.`);
}

// Minden helyőrzőhöz legyen megoldás, és ne legyen olyan megoldás, amihez nincs helyőrző
function assertKeysMatch(ids, obj, where, what) {
  const missing = ids.find((id) => !Object.prototype.hasOwnProperty.call(obj, id));
  if (missing) throw new Error(`${where}: a(z) [[${missing}]] helyőrzőhöz nincs ${what}.`);
  const extra = Object.keys(obj).find((k) => !ids.includes(k));
  if (extra) throw new Error(`${where}: a(z) "${extra}" ${what} nem szerepel helyőrzőként a szövegben.`);
}

function validateSelects(template, selects, where) {
  if (typeof template !== 'string' || !isPlainObject(selects)) {
    throw new Error(`${where}: hiányzik a template vagy a selects mező.`);
  }
  const ids = placeholderIds(template);
  if (!ids.length) throw new Error(`${where}: a template-ben nincs [[azonosító]] helyőrző.`);
  assertUniqueIds(ids, where);
  assertKeysMatch(ids, selects, where, 'legördülő (selects)');
  ids.forEach((id) => {
    const s = selects[id];
    if (!isPlainObject(s) || !Array.isArray(s.options) || s.options.length < 2 || !s.options.every(isAnswerValue)) {
      throw new Error(`${where}: a(z) [[${id}]] legördülőnek legalább 2 nem üres opció kell.`);
    }
    if (!s.options.map(String).includes(String(s.correct))) {
      throw new Error(`${where}: a(z) [[${id}]] helyes értéke nincs az opciók között.`);
    }
  });
}

function validateQuestion(q, n) {
  if (!q || typeof q.question !== 'string') throw new Error(`A(z) ${n}. kérdés szövege hiányzik.`);
  const where = `A(z) ${n}. kérdés (${q.type})`;

  switch (q.type) {
    case 'mcq':
      if (!Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.correctAnswer) || !q.options[q.correctAnswer]) {
        throw new Error(`A(z) ${n}. feleletválasztós kérdés hibás (options / correctAnswer).`);
      }
      break;

    case 'matching':
      if (!Array.isArray(q.leftItems) || !Array.isArray(q.rightItems) || !q.correctMatches) {
        throw new Error(`A(z) ${n}. párosítós kérdés hibás (leftItems / rightItems / correctMatches).`);
      }
      break;

    case 'cloze_input': {
      if (typeof q.template !== 'string' || !isPlainObject(q.blanks)) {
        throw new Error(`${where}: hiányzik a template vagy a blanks mező.`);
      }
      const ids = placeholderIds(q.template);
      if (!ids.length) throw new Error(`${where}: a template-ben nincs [[azonosító]] helyőrző.`);
      assertUniqueIds(ids, where);
      assertKeysMatch(ids, q.blanks, where, 'megoldás (blanks)');
      ids.forEach((id) => {
        const list = Array.isArray(q.blanks[id]) ? q.blanks[id] : [q.blanks[id]];
        if (!list.length || !list.every(isAnswerValue)) throw new Error(`${where}: a(z) [[${id}]] megoldása üres.`);
      });
      break;
    }

    case 'cloze_select':
      validateSelects(q.template, q.selects, where);
      break;

    case 'composite':
      if (!Array.isArray(q.parts) || !q.parts.length) throw new Error(`${where}: a parts tömb üres vagy hiányzik.`);
      q.parts.forEach((part, pi) => {
        const partWhere = `${where}, ${pi + 1}. rész`;
        if (part && part.kind === 'checkbox') {
          const okOptions = Array.isArray(part.options) && part.options.length >= 2 && part.options.every(
            (o) => isPlainObject(o) && o.id != null && typeof o.text === 'string' && typeof o.correct === 'boolean'
          );
          if (!okOptions) throw new Error(`${partWhere}: a checkbox opciókhoz id, text és logikai (true/false) correct mező kell.`);
        } else if (part && part.kind === 'cloze_select') {
          validateSelects(part.template, part.selects, partWhere);
        } else {
          throw new Error(`${partWhere}: ismeretlen kind: ${part && part.kind}`);
        }
      });
      break;

    case 'drag_drop': {
      if (!Array.isArray(q.bank) || q.bank.length < 2 || !q.bank.every(isAnswerValue)) {
        throw new Error(`${where}: a bank legalább 2 nem üres elemet tartalmazzon.`);
      }
      if (!Array.isArray(q.items) || !q.items.length || !q.items.every((it) => isPlainObject(it) && typeof it.template === 'string')) {
        throw new Error(`${where}: az items tömb elemeinek template mezője kell.`);
      }
      if (!isPlainObject(q.correctDrops)) throw new Error(`${where}: hiányzik a correctDrops mező.`);
      if (q.contextHtml != null && typeof q.contextHtml !== 'string') throw new Error(`${where}: a contextHtml szöveg legyen.`);
      const ids = q.items.flatMap((it) => placeholderIds(it.template));
      if (!ids.length) throw new Error(`${where}: az items szövegeiben nincs [[azonosító]] helyőrző.`);
      assertUniqueIds(ids, where);
      assertKeysMatch(ids, q.correctDrops, where, 'megoldás (correctDrops)');
      const bank = q.bank.map(String);
      const notInBank = ids.find((id) => !bank.includes(String(q.correctDrops[id])));
      if (notInBank) {
        throw new Error(`${where}: a(z) [[${notInBank}]] helyes értéke ("${q.correctDrops[notInBank]}") nincs a bankban.`);
      }
      break;
    }

    default:
      throw new Error(`A(z) ${n}. kérdés típusa ismeretlen: ${q.type}`);
  }
}

/* ---------- Betöltés ---------- */

function initBank(data) {
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('Érvénytelen kérdésbank formátum.');
  }
  data.questions.forEach((q, i) => validateQuestion(q, i + 1));
  state.bank = data.questions;
  buildCategorySelect();
  startRound();
  show('btn-change-bank', true);
}

function showUploadScreen(message = '') {
  // Megjegyezzük, melyik nézetből jöttünk, hogy vissza lehessen térni
  if (!$('quiz-card').classList.contains('hidden')) state.returnTo = 'quiz-card';
  else if (!$('summary').classList.contains('hidden')) state.returnTo = 'summary';
  if (!state.bank.length || !state.deck.length) state.returnTo = null;

  show('quiz-card', false);
  show('summary', false);
  show('load-state', true);
  show('btn-change-bank', state.bank.length > 0);
  show('btn-back-to-quiz', !!state.returnTo);
  updateStreakVisuals();
  $('load-message').textContent = message;

  const sel = $('category-select');
  if (state.returnTo) {
    // Nincs kiválasztott elem, így az aktuális kategória újraválasztása is change eseményt vált ki
    sel.selectedIndex = -1;
  } else {
    $('progress-text').textContent = '00 / 00';
    $('progress-fill').style.width = '0%';
  }
}

function resumeRound() {
  if (!state.returnTo) return false;
  const view = state.returnTo;
  state.returnTo = null;
  $('category-select').value = state.activeCategory;
  show('load-state', false);
  show(view, true);
  updateStreakVisuals();
  if (view === 'quiz-card') updateProgress();
  return true;
}

function loadBank() {
  let saved = null;
  try {
    saved = localStorage.getItem(BANK_STORAGE_KEY);
  } catch (err) {
    console.warn('A localStorage nem elérhető:', err);
  }
  if (!saved) return showUploadScreen();

  try {
    initBank(JSON.parse(saved));
  } catch (err) {
    console.warn('A mentett kérdésbank hibás, törlöm:', err);
    localStorage.removeItem(BANK_STORAGE_KEY);
    showUploadScreen('A mentett kérdésbank hibás volt, tölts fel újat.');
  }
}

function handleBankFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => { $('load-message').textContent = 'A fájl nem olvasható.'; };
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      initBank(data);
      try {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        console.warn('A kérdésbank nem menthető:', err);
      }
    } catch (err) {
      $('load-message').textContent = `Hibás fájl: ${err.message}`;
    }
  };
  reader.readAsText(file, 'utf-8');
}

$('file-input').addEventListener('change', (e) => {
  handleBankFile(e.target.files[0]);
  e.target.value = '';
  e.target.blur(); // a billentyűparancsok a feltöltés után is működjenek
});

const dropZone = $('drop-zone');
['dragenter', 'dragover'].forEach((ev) =>
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add('is-dragover'); }));
['dragleave', 'drop'].forEach((ev) =>
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove('is-dragover'); }));
dropZone.addEventListener('drop', (e) => handleBankFile(e.dataTransfer.files[0]));

/* ---------- AI prompt a kérdésbank generálásához ---------- */

function buildBankPrompt() {
  // A példák ugyanazt a szerkezetet követik, amit a feltöltés ellenőrzése elfogad
  const mcqExample = {
    id: 1,
    type: 'mcq',
    category: 'Nova',
    question: 'Melyik Nova gépkezelési művelet szabadítja fel teljesen a compute node erőforrásait?',
    options: ['Pause', 'Suspend', 'Stop (SHUTOFF)', 'Shelve (SHELVED_OFFLOADED)'],
    correctAnswer: 3,
    explanation: 'Egyedül a Shelve veszi le a példányt a compute node-ról, a többi művelet foglalva tartja az erőforrásokat.',
  };
  const matchingExample = {
    id: 2,
    type: 'matching',
    category: 'OpenStack alapok',
    question: 'Párosítsd az OpenStack szolgáltatásokat az AWS megfelelőjükkel!',
    leftItems: [
      { id: '1', text: 'Keystone' },
      { id: '2', text: 'Glance' },
      { id: '3', text: 'Cinder' },
    ],
    rightItems: [
      { id: 'A', text: 'AWS EBS' },
      { id: 'B', text: 'AWS IAM' },
      { id: 'C', text: 'AWS AMI' },
    ],
    correctMatches: { '1': 'B', '2': 'C', '3': 'A' },
    explanation: 'Keystone = IAM, Glance = AMI, Cinder = EBS.',
  };
  const clozeInputExample = {
    id: 3,
    type: 'cloze_input',
    category: 'Cinder',
    question: 'Egészítsd ki a Cinder kvótaszámítást! (Egy-egy számot vagy szót kell begépelni.)',
    template: 'Egy 100 GB-os volume és a róla készült két snapshot együtt [[g1]] GB-ot foglal a <b>gigabytes</b> kvótából, a <b>snapshots</b> kvótából pedig [[g2]] darabot.',
    blanks: { g1: '300', g2: ['2', 'kettő'] },
    explanation: 'A gigabytes kvóta összeadja a volume-ok és a snapshotok méretét: 100 + 100 + 100 = 300 GB; a snapshot darabszám 2.',
  };
  const clozeSelectExample = {
    id: 4,
    type: 'cloze_select',
    category: 'AWS',
    question: 'Egészítsd ki a mondatot a helyes értékekkel!',
    template: 'Egyetlen EC2 példány SLA-ja [[s1]], a 99,99%-os rendelkezésre álláshoz legalább [[s2]] Availability Zone kell.',
    selects: {
      s1: { options: ['99,5%', '99,9%', '99,95%'], correct: '99,5%' },
      s2: { options: ['1', '2', '3'], correct: '2' },
    },
    explanation: 'Egy példány SLA-ja 99,5%; a 99,99%-hoz legalább két AZ-ben futó példány kell.',
  };
  const compositeExample = {
    id: 5,
    type: 'composite',
    category: 'AWS',
    question: 'Egy EC2 példány hálózati védelmét Security Group és Network ACL adja.',
    parts: [
      {
        kind: 'checkbox',
        label: 'a. Jelöld be a helyes állításokat!',
        options: [
          { id: 'a', text: 'A Security Group állapotkövető (stateful).', correct: true },
          { id: 'b', text: 'A Network ACL állapotkövető (stateful).', correct: false },
          { id: 'c', text: 'A Network ACL állapotmentes (stateless).', correct: true },
        ],
      },
      {
        kind: 'cloze_select',
        label: 'b. Egészítsd ki!',
        template: 'A Security Group [[c1]] szinten, a Network ACL [[c2]] szinten szűr.',
        selects: {
          c1: { options: ['példány', 'alhálózat', 'régió'], correct: 'példány' },
          c2: { options: ['példány', 'alhálózat', 'régió'], correct: 'alhálózat' },
        },
      },
    ],
    explanation: 'Security Group: stateful, példány szintű; Network ACL: stateless, alhálózat szintű.',
  };
  const dragDropExample = {
    id: 6,
    type: 'drag_drop',
    category: 'OpenStack alapok',
    question: 'Húzd a megfelelő OpenStack szolgáltatást a feladatához!',
    contextHtml: 'Egy token többször is felhasználható, és vannak felesleges tokenek is.',
    bank: ['Keystone', 'Glance', 'Nova', 'Cinder', 'Swift', 'Neutron', 'Heat'],
    items: [
      { template: 'a. Azonosítás és tokenkiadás: [[d1]]' },
      { template: 'b. Lemezképek (image) nyilvántartása: [[d2]]' },
      { template: 'c. Tartós blokktároló (volume): [[d3]]' },
    ],
    correctDrops: { d1: 'Keystone', d2: 'Glance', d3: 'Cinder' },
    explanation: 'Keystone: identitás; Glance: image-ek; Cinder: blokktároló.',
  };
  const wrapperExample = {
    title: 'Tárgy neve – Teljes ZH kérdésbank (N kérdés)',
    version: '1.0',
    totalQuestions: 6,
    questions: [mcqExample, matchingExample, clozeInputExample, clozeSelectExample, compositeExample, dragDropExample],
  };

  return [
    'Feladatod: a mellékelt dokumentumokból (jegyzet, előadás, labor anyag) készíts gyakorló kérdésbankot egy kvízalkalmazáshoz.',
    'A kimenet EGYETLEN érvényes JSON legyen, pontosan az alábbi szerkezetben. Az alkalmazás szigorúan ellenőrzi a formátumot, ezért a mezőneveket, típusokat és a szerkezetet pontosan tartsd.',
    '',
    '## Kimeneti formátum',
    'Csak a nyers JSON-t add vissza: ne legyen előtte vagy utána magyarázat, ne használj markdown kódblokkot (```), és ne legyenek benne kommentek vagy záró vesszők.',
    'Szerkezet és példa (a tartalmat cseréld a dokumentumok alapján készült kérdésekre):',
    JSON.stringify(wrapperExample, null, 2),
    '',
    '## Felső szintű mezők',
    '- title: a kérdésbank neve (szöveg).',
    '- version: "1.0" (szöveg).',
    '- totalQuestions: a questions tömb elemszáma (egész szám), pontosan egyezzen a tényleges darabszámmal.',
    '- questions: a kérdések tömbje.',
    '',
    '## Közös mezők minden kérdésnél',
    '- id: egész szám, 1-től kezdve folyamatosan növekvő, nem ismétlődhet.',
    '- type: pontosan a következők egyike: "mcq", "matching", "cloze_input", "cloze_select", "composite", "drag_drop".',
    '- category: rövid témakör-név (szöveg). Használj következetes, ismétlődő kategórianeveket (például a tananyag fejezetei szerint), mert az alkalmazás ezek alapján szűr.',
    '- question: a kérdés szövege.',
    '- explanation: 1-2 mondatos magyarázat, miért helyes a válasz. Mindig legyen kitöltve.',
    '',
    '## "mcq" (feleletválasztós) kérdés',
    '- options: pontosan 4 db, egymástól különböző szöveg (string tömb). A rossz válaszok legyenek hihetők, de egyértelműen hibásak.',
    '- correctAnswer: a helyes opció 0-tól induló indexe (egész szám, 0-3). Ez NEM szöveg és NEM 1-től számozott.',
    '- A helyes válasz helyét változtasd: nagyjából egyenletesen oszoljon el a 0, 1, 2, 3 index között.',
    '- Ne használj "Mindegyik helyes" vagy "Egyik sem" típusú opciót.',
    '',
    '## "matching" (párosítós) kérdés',
    '- leftItems: tömb, elemei {"id": "1", "text": "..."} alakúak. Az id szöveg: "1", "2", "3", ...',
    '- rightItems: tömb, elemei {"id": "A", "text": "..."} alakúak. Az id szöveg: "A", "B", "C", ...',
    '- correctMatches: objektum, a kulcs a bal oldali id, az érték a jobb oldali id (például {"1": "B", "2": "A"}).',
    '- A párosítás pontosan egy-az-egyhez legyen: leftItems és rightItems elemszáma megegyezik (3-5 elem), és minden jobb oldali id pontosan egyszer szerepel a correctMatches értékei között.',
    '- A jobb oldali elemek sorrendje legyen összekeverve, ne ugyanabban a sorrendben álljanak, mint a bal oldaliak.',
    '- A matching kérdésnél NEM kell options és correctAnswer mező, az mcq-nál pedig NEM kell leftItems, rightItems és correctMatches.',
    '',
    '## Helyőrzők és sablonok (a négy kitöltős típushoz)',
    '- A template szövegekben a kitöltendő helyeket [[azonosító]] jelöli, például [[b1]]. Az azonosító csak betűt, számjegyet és aláhúzást tartalmazhat, és kérdésen belül (composite-nál részen belül) nem ismétlődhet.',
    '- Minden helyőrzőhöz pontosan egy megoldás tartozzon, és ne legyen olyan megoldás, amelyhez nincs helyőrző. Az alkalmazás ezt ellenőrzi, és eltérés esetén elutasítja a fájlt.',
    '- A template és a contextHtml mezőben csak ez az egyszerű HTML használható: <sup>, <sub>, <b>, <strong>, <i>, <em>, <u>, <code>, <br>, <span>, <div>, <p>, <ul>, <ol>, <li>. Matematikai változóhoz: <span class="math-var">x</span>. Mátrixhoz: <div class="matrix-bracket" style="grid-template-columns: repeat(OSZLOPSZÁM, 2rem);">...cellák <span>-ekben...</div>. Más címke, attribútum, link, kép vagy script nem jelenik meg.',
    '- A szövegben szereplő <, > és & jelet HTML-ként kell írni (&lt;, &gt;, &amp;), különben a sablon hibásan jelenik meg. A question, explanation, options, label és text mezők sima szövegek, oda ne írj HTML-t.',
    '',
    '## "cloze_input" (begépelős kiegészítés)',
    '- template: a szöveg vagy képlet, a begépelendő helyeken [[azonosító]] helyőrzővel.',
    '- blanks: objektum, kulcs a helyőrző azonosítója, érték a helyes válasz szövegként (például "300"). Ha több megfogalmazás is helyes, adj meg tömböt (például ["2", "kettő"]); az első elem jelenik meg helyes válaszként.',
    '- Az ellenőrzés kis- és nagybetűtől, felesleges szóköztől, valamint számoknál a tizedesvessző/-ponttól független, de egyébként pontos egyezést vár. Ezért rövid, egyértelmű válaszokat kérj (szám, egy szó, rövid kifejezés), és a kérdésben jelezd a formátumot (például mértékegység nélkül, egész szám).',
    '',
    '## "cloze_select" (beágyazott legördülők)',
    '- template: mondat [[azonosító]] helyőrzőkkel.',
    '- selects: objektum, kulcs a helyőrző azonosítója, érték {"options": [...], "correct": "..."}. Az options legalább 2, legfeljebb 6-8 elem, és a correct pontosan (betűre egyezően) szerepeljen az options között.',
    '',
    '## "composite" (több részből álló feladat)',
    '- parts: tömb, a részek sorrendben jelennek meg. Minden résznek van kind és label mezője (a label rövid felirat, például "a. Jelöld be a helyes állításokat!").',
    '- kind "checkbox": options tömb, elemei {"id": "a", "text": "...", "correct": true vagy false}. Több helyes is lehet, és az is, hogy egyik sem helyes. Legalább 3 opció legyen.',
    '- kind "cloze_select": template és selects mező, ugyanúgy, mint a cloze_select típusnál.',
    '- Akkor használd, ha egy közös leírásra (forgatókönyv, konfiguráció, számpélda) több összefüggő kérdés épül.',
    '',
    '## "drag_drop" (tokenek behúzása)',
    '- bank: a behúzható tokenek tömbje (rövid szövegek vagy számok szövegként).',
    '- items: tömb, elemei {"template": "..."}, minden sor egy vagy több [[azonosító]] célmezővel.',
    '- correctDrops: objektum, kulcs a célmező azonosítója, érték a helyes token. Minden helyes token betűre egyezően szerepeljen a bankban.',
    '- Egy token többször is felhasználható. A bankban legyenek felesleges, de hihető tokenek is (a helyes értékek számának legalább kb. 30-50%-a pluszban), hogy ne lehessen kizárásos alapon kitölteni.',
    '- contextHtml: opcionális, a tokenek és a feladatsorok között megjelenő kiegészítő leírás (például egy mátrix vagy táblázatszerű adat).',
    '',
    '## Tartalmi szabályok',
    '- Kizárólag a mellékelt dokumentumok tartalmára támaszkodj. Ne találj ki tényeket, és ne használj külső tudást, ami ellentmond a dokumentumoknak.',
    '- Fedd le egyenletesen a teljes anyagot, minden fontos témakörből legyen kérdés. Ne ismételd ugyanazt a kérdést kicsit átfogalmazva.',
    '- Keverd a nehézségeket: definíciók, összehasonlítások, működési részletek, számolós vagy forgatókönyv-alapú kérdések.',
    '- Ha az előadás és a labor anyag eltér egymástól, érdemes külön kérdést készíteni a különbségre, és a kérdésben jelöld, melyik anyagra vonatkozik.',
    '- Arány: körülbelül 60% "mcq", 10-15% "matching", a maradék 25-30% oszoljon el a "cloze_input", "cloze_select", "composite" és "drag_drop" típusok között. A kitöltős típusokat ott használd, ahol a tartalom indokolja (számolás, képlet, konfigurációs érték, definíció kiegészítése, folyamat lépései, összefüggő forgatókönyv). Ha a dokumentumok nem adnak ilyen anyagot, inkább maradj az mcq és matching típusnál, mint hogy erőltetett kérdéseket gyárts.',
    '- Alapértelmezett darabszám: 60 kérdés, kivéve ha a felhasználó más mennyiséget kér.',
    '- A kérdések és magyarázatok nyelve a dokumentumok nyelve legyen (alapértelmezésben magyar), a szakkifejezéseket hagyd az eredeti angol alakjukban.',
    '',
    '## Nehezen kitalálható válaszok',
    'A cél, hogy a helyes választ ne lehessen formai jegyekből kitalálni, csak a tudás alapján. Ezért:',
    '- Hossz: az opciók hossza hasonló legyen (a leghosszabb és a legrövidebb között legfeljebb kb. 20-25% eltérés). A helyes válasz ne legyen szisztematikusan a leghosszabb, a legrészletesebb vagy a legpontosabban megfogalmazott.',
    '- Formai egyezés: ha az egyik opcióban van zárójeles rész, idézőjel, szám, mozaikszó, felsorolás vagy példa, akkor a többi opcióban is legyen hasonló elem, hasonló arányban. Egyetlen opció se legyen az egyetlen, amelyik formailag kilóg (például az egyetlen zárójeles, az egyetlen számokat tartalmazó vagy az egyetlen vesszővel tagolt).',
    '- Egységes stílus: az összes opció azonos nyelvtani szerkezetű, azonos részletességű és azonos hangnemű legyen.',
    '- Hihető rossz válaszok: a rossz opciók valódi, a tananyagban szereplő fogalmak vagy gyakori félreértések legyenek, ne nyilvánvalóan kitalált vagy abszurd állítások. Ugyanolyan szakmai szinten legyenek, mint a helyes válasz.',
    '- Kérdés-válasz átfedés: a helyes válasz ne ismételje szó szerint a kérdés kifejezéseit úgy, hogy a rossz válaszok ne tennék ugyanezt. Szándékosan oszd el az átfedést az opciók között.',
    '- Szóválasztás: ne használj csak a rossz válaszokban abszolút szavakat (mindig, soha, kizárólag, minden esetben), és ne legyen a helyes válasz az egyetlen óvatosan megfogalmazott (általában, bizonyos esetekben).',
    '- Párosítós kérdésnél a jobb oldali elemek hossza és formája is legyen hasonló (zárójel, szám és hasonlók ugyanúgy oszoljanak el), és több bal oldali elemhez is legyen hihető jobb oldali jelölt, hogy ne lehessen kizárásos alapon végigpárosítani.',
    '- Legördülőknél (cloze_select, composite) ugyanezek a szabályok érvényesek az opciókra, és a mondat nyelvtana ne árulja el a helyes választ (például névelő, rag vagy egyes/többes szám csak egy opcióhoz illeszkedjen). Ha szükséges, fogalmazd át úgy a mondatot, hogy minden opció nyelvtanilag beilleszthető legyen.',
    '- Checkbox részeknél a helyes állítások száma változzon kérdésről kérdésre (ne mindig 2), és a helyes és hibás állítások hossza, részletessége legyen hasonló.',
    '- Drag & drop banknál a felesleges tokenek ugyanabból a fogalomkörből származzanak, mint a helyesek (például szolgáltatásnevek mellé más szolgáltatásnevek, számok mellé hihető számok).',
    '',
    '## Ellenőrzés a válasz előtt',
    'Mielőtt visszaadod a JSON-t, ellenőrizd magadban:',
    '1. Érvényes JSON (idézőjelek, vesszők, zárójelek rendben).',
    '2. A totalQuestions egyezik a questions elemszámával, az id-k 1-től folyamatosak.',
    '3. Minden mcq-ban pontosan 4 opció van, és a correctAnswer 0-3 közötti egész szám, ami a valóban helyes opcióra mutat.',
    '4. Minden matching-ben a leftItems és rightItems elemszáma egyezik, a correctMatches minden bal id-hoz pontosan egy, egyedi jobb id-t rendel.',
    '5. Minden kérdésnek van category és explanation mezője.',
    '6. Az opciók hossza hasonló, és a helyes válasz nem a leghosszabb. Ha bármelyik opcióban van zárójel, idézőjel vagy szám, a többiben is van hasonló elem, így egyik sem lóg ki formailag.',
    '7. Minden template-ben minden [[azonosító]] helyőrzőhöz pontosan egy megoldás tartozik (blanks, selects vagy correctDrops), és nincs fölösleges megoldáskulcs.',
    '8. Minden select correct értéke betűre egyezően szerepel a saját options tömbjében, és minden correctDrops érték szerepel a bankban.',
    '9. A composite minden részének van kind mezője ("checkbox" vagy "cloze_select"), és a checkbox opciók correct mezője logikai érték (true/false), nem szöveg.',
    '10. A template és contextHtml mezőkben csak a megengedett HTML címkék szerepelnek, a <, > és & jelek pedig &lt;, &gt;, &amp; alakban.',
    '',
    'Add vissza most a kész JSON-t (konkrét, letölthető file-t), semmi mást.',
  ].join('\n');
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Tartalék megoldás régebbi böngészőkre vagy nem biztonságos környezetre
  const ta = el('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('A másolás nem támogatott.');
}

let promptFeedbackTimer = null;
$('btn-copy-prompt').addEventListener('click', async () => {
  const msg = $('load-message');
  clearTimeout(promptFeedbackTimer);
  try {
    await copyTextToClipboard(buildBankPrompt());
    msg.textContent = 'A prompt a vágólapra került. Illeszd be egy AI-nak a jegyzeteid mellé, a kapott JSON-t pedig töltsd fel ide.';
  } catch (err) {
    console.warn('A prompt másolása sikertelen:', err);
    msg.textContent = 'A vágólapra másolás nem sikerült. Engedélyezd a vágólap-hozzáférést, vagy próbáld újra.';
  }
  promptFeedbackTimer = setTimeout(() => { msg.textContent = ''; }, 6000);
});

$('btn-change-bank').addEventListener('click', () => showUploadScreen());
$('btn-back-to-quiz').addEventListener('click', resumeRound);

function buildCategorySelect() {
  const sel = $('category-select');
  sel.textContent = '';
  const counts = new Map();
  state.bank.forEach((q) => counts.set(q.category, (counts.get(q.category) || 0) + 1));

  const all = el('option', null, `Minden kategória (${state.bank.length})`);
  all.value = ALL_CATEGORIES;
  sel.appendChild(all);
  counts.forEach((n, cat) => {
    const opt = el('option', null, `${cat} (${n})`);
    opt.value = cat;
    sel.appendChild(opt);
  });
}

/* ---------- Kör kezelése ---------- */

function startRound(questions) {
  let pool = questions;
  if (!pool) {
    const cat = $('category-select').value;
    state.activeCategory = cat;
    pool = cat === ALL_CATEGORIES ? state.bank : state.bank.filter((q) => q.category === cat);
  } else {
    // "Hibásak újra" kör: a kategóriaválasztó visszaáll az aktív kategóriára
    $('category-select').value = state.activeCategory;
  }
  state.returnTo = null;
  show('btn-back-to-quiz', false);
  state.deck = $('shuffle-toggle').checked ? shuffle(pool) : pool.slice();
  state.idx = 0;
  state.results = [];
  state.streak = 0;
  updateStreakVisuals();

  show('load-state', false);
  show('summary', false);
  show('quiz-card', true);
  updateStreakVisuals();
  renderQuestion();
}

function updateProgress() {
  const total = state.deck.length;
  const current = Math.min(state.idx + 1, total);
  $('progress-text').textContent = `${pad(current)} / ${pad(total)}`;
  const pct = total ? Math.max(1, Math.round((current / total) * 100)) : 0;
  $('progress-fill').style.width = `${pct}%`;
}

/* ---------- Kérdés megjelenítése ---------- */

function renderQuestion() {
  state.evaluated = false;
  const q = state.deck[state.idx];

  updateProgress();
  $('status-strip').classList.remove('is-correct', 'is-wrong', 'strip-tier-2', 'strip-tier-3', 'strip-tier-4');
  $('q-index-label').textContent = pad(state.idx + 1);
  $('q-category-label').textContent = q.category || '';
  $('q-type-label').textContent = TYPE_LABELS[q.type] || String(q.type).toUpperCase();
  $('q-title').textContent = q.question;

  const expEl = $('q-explanation');
  expEl.classList.add('hidden');
  expEl.textContent = '';

  const hint = $('q-status-hint');
  hint.textContent = '';
  hint.className = 'font-mono text-xs tracking-widest uppercase text-slate-500';
  show('btn-check', true);
  show('btn-next', false);
  $('btn-next').textContent = state.idx === state.deck.length - 1 ? 'EREDMÉNY →' : 'KÖVETKEZŐ KÉRDÉS →';

  const body = $('q-body');
  body.textContent = '';
  state.controls = [];
  state.dropValues = {};
  state.selectedToken = null;
  RENDERERS[q.type](body, q);
}

function renderMcq(body, q) {
  state.mcqOrder = $('shuffle-toggle').checked
    ? shuffle(q.options.map((_, i) => i))
    : q.options.map((_, i) => i);

  const list = el('div', 'space-y-3');
  list.setAttribute('role', 'radiogroup');
  state.mcqOrder.forEach((origIdx, pos) => {
    const row = el('label', 'mcq-row flex items-center gap-4 px-4 py-3.5 rounded-lg border border-[#262626] bg-[#0a0a0a] hover:border-slate-600 cursor-pointer transition');
    row.dataset.origIdx = String(origIdx);

    const input = el('input', 'sr-only');
    input.type = 'radio';
    input.name = 'current_mcq';
    input.value = String(origIdx);

    const box = el('span', 'mcq-box w-3.5 h-3.5 shrink-0 border border-slate-600');
    const key = el('span', 'font-mono text-xs text-slate-500 shrink-0', `${pos + 1}.`);
    const text = el('span', 'font-mono text-xs sm:text-sm text-slate-200', q.options[origIdx]);

    row.append(input, box, key, text);
    list.appendChild(row);
  });
  body.appendChild(list);
}

function renderMatching(body, q) {
  const wrap = el('div', 'space-y-2.5');
  q.leftItems.forEach((left) => {
    const row = el('div', 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-lg border border-[#262626] bg-[#0a0a0a]');

    const label = el('span', 'font-mono text-xs sm:text-sm text-slate-200');
    label.appendChild(el('span', 'text-slate-500 mr-2', `${left.id}.`));
    label.appendChild(document.createTextNode(left.text));

    const select = el('select', 'match-dd minimal-select w-full sm:w-72 px-3 py-1.5 pr-7 rounded font-mono text-xs text-slate-200');
    select.dataset.leftId = left.id;
    select.setAttribute('aria-label', `${left.id}. ${left.text} párja`);
    const placeholder = el('option', null, 'Válassz...');
    placeholder.value = '';
    select.appendChild(placeholder);
    q.rightItems.forEach((r) => {
      const opt = el('option', null, `${r.id}) ${r.text}`);
      opt.value = r.id;
      select.appendChild(opt);
    });
    select.addEventListener('change', refreshMatchOptions);

    row.append(label, select);
    wrap.appendChild(row);
  });
  body.appendChild(wrap);
}

// Minden jobb oldali válasz csak egyszer használható: a más sorban már kiválasztottakat elrejtjük
function refreshMatchOptions() {
  const selects = Array.from(document.querySelectorAll('.match-dd'));
  selects.forEach((sel) => {
    const takenElsewhere = new Set(
      selects.filter((other) => other !== sel && other.value).map((other) => other.value)
    );
    Array.from(sel.options).forEach((opt) => {
      if (!opt.value) return;
      const taken = takenElsewhere.has(opt.value);
      opt.disabled = taken;
      opt.hidden = taken;
    });
  });
}

/* ---------- Biztonságos sablonok (cloze, composite, drag & drop) ----------
   A sablonok HTML-t tartalmazhatnak (felső index, dőlt változó, mátrix), de a kérdésbank
   feltöltött fájl, ezért csak engedélyezett címkéket, a class attribútumot és két
   rácsstílust tartunk meg. Script, eseménykezelő, link és kép nem kerülhet az oldalba. */

const TEMPLATE_TAGS = new Set(['SPAN', 'DIV', 'P', 'SUP', 'SUB', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SMALL', 'CODE', 'BR', 'UL', 'OL', 'LI']);
const TEMPLATE_DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'SVG', 'MATH', 'TITLE', 'TEXTAREA', 'SELECT', 'BUTTON', 'INPUT', 'FORM']);
const TEMPLATE_STYLE_PROPS = ['grid-template-columns', 'gap'];

function sanitizeInto(src, dest) {
  src.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      dest.appendChild(document.createTextNode(child.nodeValue));
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const tag = child.tagName.toUpperCase();
    if (TEMPLATE_DROP_TAGS.has(tag)) return;
    // Ismeretlen, de ártalmatlan címkék (pl. <a>) helyett csak a szövegüket tartjuk meg
    if (!TEMPLATE_TAGS.has(tag)) {
      sanitizeInto(child, dest);
      return;
    }
    const clean = document.createElement(tag.toLowerCase());
    const cls = child.getAttribute('class');
    if (cls) clean.className = cls;
    TEMPLATE_STYLE_PROPS.forEach((prop) => {
      const value = child.style && child.style.getPropertyValue(prop);
      if (value) clean.style.setProperty(prop, value);
    });
    sanitizeInto(child, clean);
    dest.appendChild(clean);
  });
}

// A sablont szűrt DOM-má alakítja, és a [[azonosító]] helyőrzőket a makeControl által adott elemre cseréli
function buildTemplate(html, makeControl) {
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');
  const root = document.createElement('div');
  sanitizeInto(parsed.body, root);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  textNodes.forEach((node) => {
    const parts = node.nodeValue.split(/\[\[(\w+)\]\]/);
    if (parts.length === 1) return;
    const frag = document.createDocumentFragment();
    parts.forEach((part, i) => {
      if (i % 2 === 0) {
        if (part) frag.appendChild(document.createTextNode(part));
      } else {
        const control = makeControl(part);
        if (control) frag.appendChild(control);
      }
    });
    node.replaceWith(frag);
  });

  const out = document.createDocumentFragment();
  while (root.firstChild) out.appendChild(root.firstChild);
  return out;
}

/* ---------- Kitöltős típusok ---------- */

const TYPE_LABELS = {
  mcq: 'MCQ',
  matching: 'MATCH',
  cloze_input: 'FORMULA INPUT',
  cloze_select: 'INLINE SELECT',
  composite: 'COMPOSITE',
  drag_drop: 'DRAG & DROP',
};

const FILL_HINTS = {
  cloze_input: 'TÖLTSD KI MINDEN MEZŐT',
  cloze_select: 'VÁLASSZ MINDEN LISTÁBÓL',
  composite: 'TÖLTSD KI A LEGÖRDÜLŐKET',
  drag_drop: 'TÖLTSD KI MINDEN MEZŐT',
};

const NUMERIC_RE = /^[-+−]?\d+(?:[.,]\d+)?$/;

// Kis- és nagybetű, felesleges szóköz és tizedesvessző/-pont nem számít eltérésnek
function normalizeAnswer(value) {
  let s = String(value).trim().replace(/\s+/g, ' ').toLowerCase().replace(/^−/, '-');
  if (NUMERIC_RE.test(s)) s = s.replace(',', '.').replace(/^\+/, '');
  return s;
}

function answerList(spec) {
  return (Array.isArray(spec) ? spec : [spec]).map(String);
}

// A vezérlőt egy inline tárolóba tesszük, hogy hibás válasznál mellé írhassuk a helyeset
function registerControl(control) {
  const wrap = el('span', 'cloze-wrap');
  wrap.appendChild(control.node);
  control.wrap = wrap;
  state.controls.push(control);
  return wrap;
}

function renderClozeInput(body, q) {
  // Minden mező azonos szélességű, így a mező mérete nem árulja el az egyes válaszok hosszát
  const longest = Math.max(...Object.values(q.blanks).flatMap(answerList).map((a) => a.length));
  const width = `${Math.min(18, Math.max(3.1, longest * 0.62 + 1.4)).toFixed(2)}rem`;

  const box = el('div', 'math-expr p-5 border border-[#262626] bg-[#0a0a0a] text-slate-200 overflow-x-auto');
  box.appendChild(buildTemplate(q.template, (id) => {
    if (!Object.prototype.hasOwnProperty.call(q.blanks, id)) return null;
    const answers = answerList(q.blanks[id]);
    const input = el('input', 'cloze-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', `Kitöltendő mező (${id})`);
    if (answers.every((a) => NUMERIC_RE.test(a.trim()))) input.inputMode = 'decimal';
    input.style.width = width;
    return registerControl({ kind: 'input', node: input, accepted: answers.map(normalizeAnswer), display: answers[0] });
  }));
  body.appendChild(box);
}

function makeInlineSelect(id, spec) {
  if (!spec) return null;
  const select = el('select', 'cloze-select minimal-select');
  select.setAttribute('aria-label', `Legördülő (${id})`);
  const placeholder = el('option', null, 'Válassz...');
  placeholder.value = '';
  select.appendChild(placeholder);
  spec.options.forEach((o) => {
    const opt = el('option', null, String(o));
    opt.value = String(o);
    select.appendChild(opt);
  });
  return registerControl({ kind: 'select', node: select, expected: String(spec.correct), display: String(spec.correct) });
}

function renderClozeSelect(body, q) {
  const box = el('div', 'p-5 border border-[#262626] bg-[#0a0a0a] font-sans text-base leading-loose text-slate-200');
  box.appendChild(buildTemplate(q.template, (id) => makeInlineSelect(id, q.selects[id])));
  body.appendChild(box);
}

function renderComposite(body, q) {
  const wrap = el('div', 'space-y-5');
  q.parts.forEach((part) => {
    const box = el('div', 'p-4 border border-[#262626] bg-[#0a0a0a]');
    if (part.label) box.appendChild(el('div', 'font-mono text-xs tracking-wider text-cyan-400 mb-3', part.label));

    if (part.kind === 'checkbox') {
      const list = el('div', 'space-y-2');
      part.options.forEach((opt) => {
        const row = el('label', 'comp-chk-row flex items-center gap-3 px-3 py-2.5 border border-[#262626] bg-[#141414] hover:border-slate-600 cursor-pointer transition');
        const check = el('input', 'w-4 h-4 shrink-0 accent-cyan-400 cursor-pointer');
        check.type = 'checkbox';
        row.append(check, el('span', 'font-sans text-sm text-slate-200', opt.text));
        state.controls.push({ kind: 'check', node: check, row, expected: opt.correct });
        list.appendChild(row);
      });
      box.appendChild(list);
    } else {
      const line = el('div', 'font-sans text-sm sm:text-base leading-loose text-slate-200');
      line.appendChild(buildTemplate(part.template, (id) => makeInlineSelect(id, part.selects[id])));
      box.appendChild(line);
    }
    wrap.appendChild(box);
  });
  body.appendChild(wrap);
}

/* ---------- Drag & drop ---------- */

function selectToken(token) {
  if (state.evaluated) return;
  const same = state.selectedToken === token.dataset.value && token.classList.contains('is-selected');
  document.querySelectorAll('.dd-token').forEach((t) => {
    t.classList.remove('is-selected');
    t.setAttribute('aria-pressed', 'false');
  });
  state.selectedToken = same ? null : token.dataset.value;
  if (!same) {
    token.classList.add('is-selected');
    token.setAttribute('aria-pressed', 'true');
  }
}

function setSlotValue(slot, value) {
  state.dropValues[slot.dataset.dropId] = value;
  slot.textContent = value;
  slot.classList.add('has-value');
  slot.setAttribute('aria-label', `Célmező (${slot.dataset.dropId}): ${value}`);
}

function clearSlot(slot) {
  delete state.dropValues[slot.dataset.dropId];
  slot.textContent = '';
  slot.classList.remove('has-value');
  slot.setAttribute('aria-label', `Célmező (${slot.dataset.dropId}): üres`);
}

// Kattintás: ha van kiválasztott token, beillesztjük; ha nincs, a kitöltött mezőt kiürítjük
function onSlotClick(slot) {
  if (state.evaluated) return;
  if (state.selectedToken !== null) setSlotValue(slot, state.selectedToken);
  else if (Object.prototype.hasOwnProperty.call(state.dropValues, slot.dataset.dropId)) clearSlot(slot);
}

function makeSlot(id, expected) {
  const slot = el('button', 'dd-slot');
  slot.type = 'button';
  slot.dataset.dropId = id;
  slot.setAttribute('aria-label', `Célmező (${id}): üres`);
  slot.addEventListener('click', () => onSlotClick(slot));
  slot.addEventListener('dragover', (e) => {
    if (state.evaluated) return;
    e.preventDefault();
    slot.classList.add('is-over');
  });
  slot.addEventListener('dragleave', () => slot.classList.remove('is-over'));
  slot.addEventListener('drop', (e) => {
    if (state.evaluated) return;
    e.preventDefault();
    slot.classList.remove('is-over');
    const value = e.dataTransfer.getData('text/plain');
    if (value) setSlotValue(slot, value);
  });
  return registerControl({ kind: 'slot', node: slot, id, expected: String(expected), display: String(expected) });
}

function renderDragDrop(body, q) {
  const wrap = el('div', 'space-y-5');

  // Tokenbank: a tokenek többször is felhasználhatók
  const bankBox = el('div', 'p-3.5 border border-[#262626] bg-[#0a0a0a]');
  bankBox.appendChild(el('div', 'font-mono text-[10px] tracking-[0.18em] uppercase text-slate-500 mb-2.5',
    'Húzd a mezőbe, vagy kattints egy elemre, majd a célmezőre. Kitöltött mezőre kattintva törölheted.'));
  const tokens = el('div', 'flex flex-wrap gap-2');
  const values = q.bank.map(String);
  ($('shuffle-toggle').checked ? shuffle(values) : values).forEach((value) => {
    const token = el('button', 'dd-token', value);
    token.type = 'button';
    token.draggable = true;
    token.dataset.value = value;
    token.setAttribute('aria-pressed', 'false');
    token.addEventListener('click', () => selectToken(token));
    token.addEventListener('dragstart', (e) => {
      if (state.evaluated) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData('text/plain', value);
      e.dataTransfer.effectAllowed = 'copy';
    });
    tokens.appendChild(token);
  });
  bankBox.appendChild(tokens);
  wrap.appendChild(bankBox);

  if (q.contextHtml) {
    const context = el('div', 'px-2 text-slate-200');
    context.appendChild(buildTemplate(q.contextHtml, () => null));
    wrap.appendChild(context);
  }

  const itemsBox = el('div', 'p-4 sm:p-5 border border-[#262626] bg-[#0a0a0a] font-sans text-sm sm:text-base text-slate-200 space-y-2.5');
  q.items.forEach((item) => {
    const line = el('div', 'leading-loose');
    line.appendChild(buildTemplate(item.template, (id) =>
      (Object.prototype.hasOwnProperty.call(q.correctDrops, id) ? makeSlot(id, q.correctDrops[id]) : null)));
    itemsBox.appendChild(line);
  });
  wrap.appendChild(itemsBox);

  body.appendChild(wrap);
}

const RENDERERS = {
  mcq: renderMcq,
  matching: renderMatching,
  cloze_input: renderClozeInput,
  cloze_select: renderClozeSelect,
  composite: renderComposite,
  drag_drop: renderDragDrop,
};

/* ---------- Kitöltős típusok kiértékelése ---------- */

function isControlFilled(c) {
  if (c.kind === 'input') return c.node.value.trim() !== '';
  if (c.kind === 'select') return c.node.value !== '';
  if (c.kind === 'slot') return Object.prototype.hasOwnProperty.call(state.dropValues, c.id);
  return true; // jelölőnégyzetnél az üresen hagyás is válasz
}

function gradeControl(c) {
  if (c.kind === 'check') {
    const ok = c.node.checked === c.expected;
    c.node.disabled = true;
    c.row.classList.remove('hover:border-slate-600', 'cursor-pointer');
    if (c.expected) c.row.classList.add(c.node.checked ? 'ans-ok' : 'ans-missed');
    else if (c.node.checked) c.row.classList.add('ans-bad');
    return ok;
  }

  let ok;
  if (c.kind === 'input') ok = c.accepted.includes(normalizeAnswer(c.node.value));
  else if (c.kind === 'select') ok = c.node.value === c.expected;
  else ok = String(state.dropValues[c.id]) === c.expected;

  c.node.disabled = true;
  c.node.classList.add(ok ? 'ans-ok' : 'ans-bad');
  if (!ok) c.wrap.appendChild(el('span', 'answer-fix', `→ ${c.display}`));
  return ok;
}

/* ---------- Kiértékelés ---------- */

function setHint(text) {
  const hint = $('q-status-hint');
  hint.textContent = text;
  hint.className = 'font-mono text-xs tracking-widest uppercase text-slate-400';
}

function checkCurrentQuestion() {
  if (state.evaluated) return;
  const q = state.deck[state.idx];
  let isCorrect = false;

  if (q.type === 'mcq') {
    const selected = document.querySelector('input[name="current_mcq"]:checked');
    if (!selected) return setHint('VÁLASSZ EGY OPCIÓT');

    const chosen = Number(selected.value);
    isCorrect = chosen === q.correctAnswer;

    document.querySelectorAll('.mcq-row').forEach((row) => {
      const idx = Number(row.dataset.origIdx);
      row.classList.remove('hover:border-slate-600', 'cursor-pointer');
      row.querySelector('input').disabled = true;
      if (idx === q.correctAnswer) row.style.borderColor = '#10b981';
      else if (idx === chosen) row.style.borderColor = '#ef4444';
    });
  } else if (q.type !== 'matching') {
    // cloze_input, cloze_select, composite, drag_drop: közös, vezérlőnkénti kiértékelés
    if (state.controls.some((c) => !isControlFilled(c))) return setHint(FILL_HINTS[q.type] || 'TÖLTSD KI MINDEN MEZŐT');
    isCorrect = state.controls.map(gradeControl).every(Boolean);
    document.querySelectorAll('.dd-token').forEach((t) => {
      t.disabled = true;
      t.draggable = false;
      t.classList.remove('is-selected');
    });
    state.selectedToken = null;
  } else {
    const selects = Array.from(document.querySelectorAll('.match-dd'));
    if (selects.some((s) => !s.value)) return setHint('PÁROSÍTS MINDEN ELEMET');

    isCorrect = true;
    selects.forEach((sel) => {
      const expected = q.correctMatches[sel.dataset.leftId];
      const ok = sel.value === expected;
      sel.style.borderColor = ok ? '#10b981' : '#ef4444';
      sel.disabled = true;
      if (!ok) {
        isCorrect = false;
        // Hibás párosításnál megmutatjuk a helyes választ
        const right = q.rightItems.find((r) => r.id === expected);
        const row = sel.parentElement;
        row.classList.add('flex-wrap');
        row.appendChild(el('div', 'basis-full font-mono text-xs text-emerald-400 pt-1',
          `Helyes: ${expected}) ${right ? right.text : ''}`));
      }
    });
  }

  state.evaluated = true;
  state.results.push({ question: q, correct: isCorrect });

  const expEl = $('q-explanation');
  expEl.textContent = q.explanation || '';
  expEl.classList.toggle('hidden', !q.explanation);

  const hint = $('q-status-hint');
  hint.textContent = isCorrect ? 'HELYES' : 'HIBÁS';
  hint.className = `font-mono text-xs tracking-widest uppercase font-bold ${isCorrect ? 'text-emerald-400' : 'text-red-400'}`;

  show('btn-check', false);
  show('btn-next', true);
  $('btn-next').focus();

  triggerCardFeedback(isCorrect);
}

function nextQuestion() {
  if (state.idx >= state.deck.length - 1) return showSummary();
  state.idx += 1;
  renderQuestion();
}

function triggerCardFeedback(isCorrect) {
  const card = $('quiz-card');
  const strip = $('status-strip');
  const stage = $('stage');

  strip.classList.remove('is-correct', 'is-wrong');
  [card, stage].forEach((n) => n.classList.remove('shake-ok', 'shake-err'));
  void card.offsetWidth;

  strip.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
  [card, stage].forEach((n) => n.classList.add(isCorrect ? 'shake-ok' : 'shake-err'));

  state.streak = isCorrect ? state.streak + 1 : 0;
  updateStreakVisuals();

  // A bal oldali csík a streak szintjének színét veszi fel (csak helyes válasznál, a hibás marad piros)
  strip.classList.remove('strip-tier-2', 'strip-tier-3', 'strip-tier-4');
  if (isCorrect && state.streak >= 20) strip.classList.add('strip-tier-4');
  else if (isCorrect && state.streak >= 10) strip.classList.add('strip-tier-3');
  else if (isCorrect && state.streak >= 5) strip.classList.add('strip-tier-2');

  const rect = card.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const total = isCorrect ? 54 : 44;
  for (let i = 0; i < total; i++) {
    const ox = (Math.random() - 0.5) * rect.width * 0.55;
    const oy = (Math.random() - 0.5) * rect.height * 0.55;
    particles.push(new GeometricParticle(cx + ox, cy + oy, isCorrect ? 'success' : 'error'));
  }

  if (isCorrect) {
    showFloatingXp(cx, cy);
    addXp(XP_PER_CORRECT);
    if (isMilestoneStreak(state.streak)) triggerMilestoneAnimation(state.streak);
  }
}

/* ---------- Összegzés ---------- */

function showSummary() {
  const total = state.results.length;
  const correct = state.results.filter((r) => r.correct).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;

  $('summary-score').textContent = `${correct} / ${total} helyes válasz (${pct}%)`;
  $('summary-bar-fill').style.width = `${pct}%`;

  const wrong = state.results.filter((r) => !r.correct);
  const byCat = new Map();
  wrong.forEach((r) => byCat.set(r.question.category, (byCat.get(r.question.category) || 0) + 1));

  const list = $('summary-wrong-list');
  list.textContent = '';
  byCat.forEach((n, cat) => {
    const li = el('li', 'flex justify-between border-b border-[#262626] pb-1.5');
    li.append(el('span', null, cat), el('span', 'text-red-400', String(n)));
    list.appendChild(li);
  });

  show('summary-wrong-wrap', wrong.length > 0);
  show('btn-retry-wrong', wrong.length > 0);
  show('quiz-card', false);
  show('summary', true);
  updateStreakVisuals();
  $('progress-text').textContent = `${pad(total)} / ${pad(total)}`;
  $('progress-fill').style.width = '100%';
}

/* ---------- Események ---------- */

$('btn-check').addEventListener('click', checkCurrentQuestion);
$('btn-next').addEventListener('click', nextQuestion);
$('btn-restart').addEventListener('click', () => state.bank.length && startRound());
$('btn-summary-restart').addEventListener('click', () => startRound());
$('btn-retry-wrong').addEventListener('click', () => {
  const wrongQuestions = state.results.filter((r) => !r.correct).map((r) => r.question);
  startRound(wrongQuestions);
});
$('category-select').addEventListener('change', (e) => {
  e.target.blur(); // a fókusz ne ragadjon a legördülőn, különben a billentyűparancsok nem működnének
  // A bank képernyőről az aktuális kategóriát választva ott folytatjuk, ahol tartottunk
  if (state.returnTo && $('category-select').value === state.activeCategory) {
    resumeRound();
    return;
  }
  startRound();
});
$('shuffle-toggle').addEventListener('change', () => state.bank.length && startRound());

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // Legördülőkben és fájlmezőben a billentyűk a saját működésüket szolgálják
  if (e.target.matches('select, input[type="file"]')) return;
  if ($('quiz-card').classList.contains('hidden')) return;
  if ($('rank-dialog').open) return; // nyitott rangablaknál a billentyűk ne a kérdésre hassanak
  // Fókuszban lévő gombnál az Enter a gomb saját műveletét indítja
  if (e.key === 'Enter' && e.target.closest('button, a')) return;

  if (e.key === 'Enter') {
    e.preventDefault();
    if (state.evaluated) nextQuestion();
    else checkCurrentQuestion();
  } else if (!e.target.matches('input[type="text"], textarea') && !state.evaluated && /^[1-9]$/.test(e.key)) {
    // Szövegmezőbe gépelt számjegy ne válasszon MCQ opciót
    const input = document.querySelectorAll('input[name="current_mcq"]')[Number(e.key) - 1];
    if (input) input.checked = true;
  }
});

/* ---------- Téma ---------- */

const THEME_STORAGE_KEY = 'zh-practice-theme';

function applyTheme(theme) {
  const light = theme === 'light';
  const root = document.documentElement;
  root.classList.toggle('light', light);
  root.classList.toggle('dark', !light);

  const btn = $('theme-toggle');
  btn.textContent = light ? '☾' : '☀';
  btn.title = light ? 'Váltás sötét témára' : 'Váltás világos témára';
  btn.setAttribute('aria-pressed', String(light));
}

$('theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.classList.contains('light') ? 'dark' : 'light';
  applyTheme(next);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch (err) {
    console.warn('A téma nem menthető:', err);
  }
});

applyTheme(document.documentElement.classList.contains('light') ? 'light' : 'dark');

renderXp(state.xp);
state.rankIdx = rankIndexForXp(state.xp);
updateRankUI(false);
loadBank();
