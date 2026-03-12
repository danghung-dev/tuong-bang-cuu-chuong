const STORAGE_KEY = 'mario-math-boss-v1';
const DEFAULT_TIME = 150;
const SLOW_THRESHOLD_MS = 10000;
const MARIO_MAX_HP = 3;

// ── Adventure Level Definitions ───────────────────────────────────────────────
// pos: [left%, top%] trên map.jpg
const ADVENTURE_LEVELS = [
  { id: 'level2',     label: 'Bang 2',       type: 'level',     table: 2,    next: 'level3',      pos: [13, 46] },
  { id: 'level3',     label: 'Bang 3',       type: 'level',     table: 3,    next: 'level4',      pos: [22, 62] },
  { id: 'level4',     label: 'Bang 4',       type: 'level',     table: 4,    next: 'level5',      pos: [36, 28] },
  { id: 'level5',     label: 'Bang 5',       type: 'level',     table: 5,    next: 'challenge1',  pos: [51, 20] },
  { id: 'challenge1', label: 'Thu Thach 1',  type: 'challenge', tables: [2,3,4,5], focus: [3,4],  next: 'level6',      pos: [47, 44] },
  { id: 'level6',     label: 'Bang 6',       type: 'level',     table: 6,    next: 'level7',      pos: [41, 72] },
  { id: 'level7',     label: 'Bang 7',       type: 'level',     table: 7,    next: 'challenge2',  pos: [55, 80] },
  { id: 'challenge2', label: 'Thu Thach 2',  type: 'challenge', tables: [6,7], focus: [],          next: 'level8',      pos: [63, 62] },
  { id: 'level8',     label: 'Bang 8',       type: 'level',     table: 8,    next: 'level9',      pos: [72, 45] },
  { id: 'level9',     label: 'Bang 9',       type: 'level',     table: 9,    next: 'challenge3',  pos: [87, 62] },
  { id: 'challenge3', label: 'Thu Thach 3',  type: 'challenge', tables: [8,9], focus: [],          next: 'boss_final',  pos: [80, 76] },
  { id: 'boss_final', label: 'BOSS CUOI',    type: 'boss',      tables: [2,3,4,5,6,7,8,9],        next: null,          pos: [90, 15] },
];
const ADV_START_POS = [5, 84];

// ── Labels hiển thị tiếng Việt (không dùng emoji để tránh lỗi font) ───────────
const LEVEL_LABELS = {
  'level2': 'Bang 2',
  'level3': 'Bang 3',
  'level4': 'Bang 4',
  'level5': 'Bang 5',
  'challenge1': 'Thu Thach 1',
  'level6': 'Bang 6',
  'level7': 'Bang 7',
  'challenge2': 'Thu Thach 2',
  'level8': 'Bang 8',
  'level9': 'Bang 9',
  'challenge3': 'Thu Thach 3',
  'boss_final': 'BOSS CUOI',
};

const state = {
  soundEnabled: true,
  currentScreen: 'menu',
  selectedTables: [2,3,4,5,6,7,8,9],
  currentQuestion: null,
  game: null,
  db: loadDb(),
  audioCtx: null,
  audioReady: false,
};

const els = {
  menuScreen: document.getElementById('menuScreen'),
  adventureScreen: document.getElementById('adventureScreen'),
  gameScreen: document.getElementById('gameScreen'),
  reportScreen: document.getElementById('reportScreen'),
  weakListScreen: document.getElementById('weakListScreen'),
  resultOverlay: document.getElementById('resultOverlay'),
  tableChips: document.getElementById('tableChips'),
  gameTime: document.getElementById('gameTime'),
  musicToggle: document.getElementById('musicToggle'),
  livesMode: document.getElementById('livesMode'),
  questionText: document.getElementById('questionText'),
  questionLabel: document.getElementById('questionLabel'),
  answerInput: document.getElementById('answerInput'),
  speedBar: document.getElementById('speedBar'),
  speedLabel: document.getElementById('speedLabel'),
  feedback: document.getElementById('feedback'),
  bossHpBar: document.getElementById('bossHpBar'),
  bossHpText: document.getElementById('bossHpText'),
  bossNameText: document.getElementById('bossNameText'),
  timerText: document.getElementById('timerText'),
  correctCount: document.getElementById('correctCount'),
  wrongCount: document.getElementById('wrongCount'),
  fastestTime: document.getElementById('fastestTime'),
  selectedTablesText: document.getElementById('selectedTablesText'),
  bossPhaseTag: document.getElementById('bossPhaseTag'),
  projectile: document.getElementById('projectile'),
  explosion: document.getElementById('explosion'),
  mario: document.getElementById('mario'),
  boss: document.getElementById('boss'),
  cannonWrap: document.getElementById('cannonWrap'),
  floatingText: document.getElementById('floatingText'),
  battlefield: document.getElementById('battlefield'),
  reportTableBody: document.getElementById('reportTableBody'),
  reportEmpty: document.getElementById('reportEmpty'),
  summaryBoxes: document.getElementById('summaryBoxes'),
  storageStatus: document.getElementById('storageStatus'),
  storageCountTag: document.getElementById('storageCountTag'),
  marioHpEl: document.getElementById('marioHpEl'),
  weakListTableBody: document.getElementById('weakListTableBody'),
  weakListEmpty: document.getElementById('weakListEmpty'),
  weakListCountText: document.getElementById('weakListCountText'),
  resultBossImg: document.getElementById('resultBossImg'),
  resultTitle: document.getElementById('resultTitle'),
  resultMessage: document.getElementById('resultMessage'),
  resultCorrect: document.getElementById('resultCorrect'),
  resultWrong: document.getElementById('resultWrong'),
  resultAccuracy: document.getElementById('resultAccuracy'),
  resultRemain: document.getElementById('resultRemain'),
  numberPad: document.getElementById('numberPad'),
  importFileInput: document.getElementById('importFileInput'),
  adventureMapWrap: document.getElementById('adventureMapWrap'),
  tuongChar: document.getElementById('tuongChar'),
  adventureLevelList: document.getElementById('adventureLevelList'),
  levelProgressWrap: document.getElementById('levelProgressWrap'),
  levelProgressGrid: document.getElementById('levelProgressGrid'),
  levelProgressTitle: document.getElementById('levelProgressTitle'),
  levelProgressCount: document.getElementById('levelProgressCount'),
  backToAdventureBtn: document.getElementById('backToAdventureBtn'),
};

// ── DB helpers ─────────────────────────────────────────────────────────────────

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDb();
    const parsed = JSON.parse(raw);
    return normalizeDb(parsed);
  } catch (err) {
    console.warn('Khong doc duoc du lieu cu:', err);
    return createEmptyDb();
  }
}

function createEmptyDb() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    totalSessions: 0,
    totalCorrect: 0,
    totalWrong: 0,
    questions: {},
    sessions: [],
    weakList: {},
    adventureState: null,
  };
}

function normalizeDb(db) {
  const safe = createEmptyDb();
  if (!db || typeof db !== 'object') return safe;
  safe.version = 1;
  safe.updatedAt = db.updatedAt || safe.updatedAt;
  safe.totalSessions = Number(db.totalSessions || 0);
  safe.totalCorrect = Number(db.totalCorrect || 0);
  safe.totalWrong = Number(db.totalWrong || 0);
  safe.questions = db.questions && typeof db.questions === 'object' ? db.questions : {};
  safe.sessions = Array.isArray(db.sessions) ? db.sessions.slice(-50) : [];
  safe.weakList = db.weakList && typeof db.weakList === 'object' ? db.weakList : {};
  safe.adventureState = db.adventureState && typeof db.adventureState === 'object' ? db.adventureState : null;
  return safe;
}

// ── Adventure state ────────────────────────────────────────────────────────────

function initAdventureState() {
  if (!state.db.adventureState) {
    state.db.adventureState = {
      unlockedLevels: ['level2'],
      completedLevels: [],
      characterPos: 'start',
    };
  } else {
    const adv = state.db.adventureState;
    if (!Array.isArray(adv.unlockedLevels)) adv.unlockedLevels = ['level2'];
    if (!Array.isArray(adv.completedLevels)) adv.completedLevels = [];
    if (!adv.characterPos) adv.characterPos = 'start';
    if (!adv.unlockedLevels.includes('level2')) adv.unlockedLevels.push('level2');
  }
}

function resetAdventureState() {
  state.db.adventureState = {
    unlockedLevels: ['level2'],
    completedLevels: [],
    characterPos: 'start',
  };
}

function completeAdventureLevel(levelId) {
  initAdventureState();
  const adv = state.db.adventureState;
  if (!adv.completedLevels.includes(levelId)) {
    adv.completedLevels.push(levelId);
  }
  adv.characterPos = levelId;
  const levelDef = ADVENTURE_LEVELS.find(l => l.id === levelId);
  if (levelDef && levelDef.next && !adv.unlockedLevels.includes(levelDef.next)) {
    adv.unlockedLevels.push(levelDef.next);
  }
  saveDb();
}

// ── Weak list helpers ──────────────────────────────────────────────────────────

function initWeakListIfNeeded() {
  if (!state.db.weakList) state.db.weakList = {};
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      const key = `${a}x${b}`;
      if (!(key in state.db.weakList)) {
        state.db.weakList[key] = { streak: 0 };
      }
    }
  }
}

function resetWeakList() {
  state.db.weakList = {};
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      state.db.weakList[`${a}x${b}`] = { streak: 0 };
    }
  }
}

function weakListCount() {
  return Object.keys(state.db.weakList || {}).length;
}

function updateWeakList(key, isCorrect, ms) {
  if (!state.db.weakList) state.db.weakList = {};
  if (!isCorrect) {
    state.db.weakList[key] = { streak: 0 };
  } else {
    const entry = state.db.weakList[key];
    if (entry !== undefined) {
      entry.streak = (entry.streak || 0) + 1;
      if (entry.streak >= 3) {
        delete state.db.weakList[key];
      }
    }
  }
}

function makeWeakPool() {
  if (!state.db.weakList) return [];
  const pool = [];
  Object.entries(state.db.weakList).forEach(([key, entry]) => {
    const parts = key.split('x');
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    const streak = (entry && entry.streak) || 0;
    const weight = streak === 0 ? 4 : streak === 1 ? 2 : 1;
    const w = (state.game && state.game.recentKeys.includes(key)) ? weight * 0.35 : weight;
    pool.push({ key, a, b, answer: a * b, weight: w });
  });
  return pool;
}

function makeTestPool() {
  const pool = [];
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      const key = `${a}x${b}`;
      const w = (state.game && state.game.recentKeys.includes(key)) ? 0.35 : 1;
      pool.push({ key, a, b, answer: a * b, weight: w });
    }
  }
  return pool;
}

// Pool cho challenge mode: chỉ lấy từ weak list của các bảng đó
// Nếu weak list trống thì fallback về tất cả các phép
function makeAdventureChallengePool(tables, focusTables) {
  const pool = [];
  const weakList = state.db.weakList || {};

  tables.forEach(a => {
    for (let b = 2; b <= 9; b++) {
      const key = `${a}x${b}`;
      const isWeak = key in weakList;
      const isFocus = focusTables && focusTables.includes(a);
      if (!isWeak && !isFocus) return;
      const entry = weakList[key];
      const streak = entry ? (entry.streak || 0) : 0;
      let weight = isWeak ? (streak === 0 ? 5 : streak === 1 ? 3 : 1.5) : 1;
      if (isFocus) weight *= 2.5;
      if (state.game && state.game.recentKeys && state.game.recentKeys.includes(key)) weight *= 0.35;
      pool.push({ key, a, b, answer: a * b, weight });
    }
  });

  // Fallback: nếu không có dữ liệu yếu, dùng tất cả phép của các bảng đó
  if (!pool.length) {
    tables.forEach(a => {
      for (let b = 2; b <= 9; b++) {
        const key = `${a}x${b}`;
        const isFocus = focusTables && focusTables.includes(a);
        let weight = isFocus ? 3 : 1;
        pool.push({ key, a, b, answer: a * b, weight });
      }
    });
  }
  return pool;
}

function refreshWeakListInfo() {
  const el = document.getElementById('weakListInfo');
  const modeEl = document.getElementById('gameMode');
  if (!el || !modeEl) return;
  const mode = modeEl.value;
  if (mode === 'auto') {
    initWeakListIfNeeded();
    const count = weakListCount();
    const total = 64;
    const mastered = total - count;
    el.innerHTML = count === 0
      ? '<strong>Xuat sac!</strong> Be da thanh thao toan bo bang cuu chuong 2-9. Danh sach se duoc khoi dong lai.'
      : `Danh sach luyen tap: <strong>${count} / ${total}</strong> phep tinh can on. Da thanh thao: <strong>${mastered}</strong>.`;
    el.classList.add('show');
  } else {
    el.classList.remove('show');
  }
}

function saveDb() {
  state.db.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
  refreshStorageStatus();
}

// ── Audio ──────────────────────────────────────────────────────────────────────

function ensureAudio() {
  if (state.audioReady || !state.soundEnabled) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  state.audioCtx = new AC();
  state.audioReady = true;
}

function tone(freq, duration, type = 'sine', gain = 0.04, when = 0) {
  if (!state.soundEnabled) return;
  ensureAudio();
  if (!state.audioCtx) return;
  const ctx = state.audioCtx;
  const now = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const SFX = {
  shoot(power = 0.5) {
    const base = 220 + power * 280;
    tone(base, 0.08, 'square', 0.05);
    tone(base * 1.4, 0.12, 'triangle', 0.03, 0.03);
  },
  hit(power = 0.5) {
    tone(180 + power * 60, 0.08, 'sawtooth', 0.06);
    tone(95, 0.18, 'triangle', 0.04, 0.03);
  },
  wrong() {
    tone(200, 0.08, 'square', 0.03);
    tone(150, 0.16, 'triangle', 0.03, 0.05);
  },
  click() {
    tone(540, 0.04, 'triangle', 0.02);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'triangle', 0.04, i * 0.09));
  },
  levelClear() {
    [523, 659, 784, 880, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, i * 0.1));
  },
  lose() {
    [392, 330, 247, 196].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.04, i * 0.1));
  },
  hurry() {
    tone(780, 0.05, 'square', 0.02);
  },
  ready() {
    tone(660, 0.07, 'triangle', 0.03);
    tone(880, 0.09, 'triangle', 0.03, 0.08);
  },
  fire() {
    tone(140, 0.15, 'sawtooth', 0.06);
    tone(220, 0.22, 'sawtooth', 0.04, 0.06);
    tone(80, 0.20, 'triangle', 0.07, 0.10);
  }
};

// ── Utils ──────────────────────────────────────────────────────────────────────

function formatMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '-';
  return (ms / 1000).toFixed(1) + 's';
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

// ── Screen navigation ──────────────────────────────────────────────────────────

function screen(name) {
  state.currentScreen = name;
  els.menuScreen.classList.toggle('active', name === 'menu');
  els.adventureScreen.classList.toggle('active', name === 'adventure');
  els.gameScreen.classList.toggle('active', name === 'game');
  els.reportScreen.classList.toggle('active', name === 'report');
  els.weakListScreen.classList.toggle('active', name === 'weakList');
  if (name === 'report') renderReport();
  if (name === 'weakList') renderWeakList();
  if (name === 'adventure') renderAdventureMap();
  if (name === 'game') {
    els.answerInput.textContent = '';
    const isLevelMode = state.game && state.game.mode === 'adventure_level';
    if (els.levelProgressWrap) els.levelProgressWrap.classList.toggle('hidden', !isLevelMode);
  }
}

// ── Menu chips ─────────────────────────────────────────────────────────────────

function buildTableChips() {
  els.tableChips.innerHTML = '';
  for (let n = 2; n <= 9; n++) {
    const wrap = document.createElement('div');
    wrap.className = 'table-chip';
    wrap.innerHTML = `
      <input id="table-${n}" type="checkbox" value="${n}" ${state.selectedTables.includes(n) ? 'checked' : ''}>
      <label for="table-${n}">Bang ${n}</label>
    `;
    const input = wrap.querySelector('input');
    input.addEventListener('change', () => {
      const selected = [...els.tableChips.querySelectorAll('input:checked')].map(el => Number(el.value));
      state.selectedTables = selected;
      SFX.click();
    });
    els.tableChips.appendChild(wrap);
  }
}

function selectedTablesOrDefault() {
  const selected = [...els.tableChips.querySelectorAll('input:checked')].map(el => Number(el.value));
  if (!selected.length) return [2];
  return selected.sort((a, b) => a - b);
}

// ── Question stats ─────────────────────────────────────────────────────────────

function getQuestionStats(key) {
  return state.db.questions[key] || {
    key, a: 0, b: 0, answer: 0, seen: 0, correct: 0, wrong: 0, slow: 0, totalTimeMs: 0, bestMs: null, recent: [],
  };
}

function setQuestionStats(key, stats) {
  state.db.questions[key] = stats;
}

function makePool(tables) {
  const pool = [];
  tables.forEach(a => {
    for (let b = 2; b <= 9; b++) {
      const key = `${a}x${b}`;
      const stats = getQuestionStats(key);
      const seen = stats.seen || 0;
      const wrong = stats.wrong || 0;
      const slow = stats.slow || 0;
      const correct = stats.correct || 0;
      const accuracy = seen ? correct / seen : 0;
      let weight = 1;
      weight += wrong * 4;
      weight += slow * 2.5;
      if (seen === 0) weight += 2;
      if (seen > 0) weight += (1 - accuracy) * 6;
      const avgMs = seen ? stats.totalTimeMs / seen : 0;
      if (avgMs > SLOW_THRESHOLD_MS) weight += 3;
      if (state.game && state.game.recentKeys.includes(key)) weight *= 0.35;
      pool.push({ key, a, b, answer: a * b, weight: clamp(weight, 0.3, 60) });
    }
  });
  return pool;
}

function weightedPick(items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

// ── Next question ──────────────────────────────────────────────────────────────

function nextQuestion() {
  if (!state.game) return;
  const mode = state.game.mode;

  // Adventure level mode: pick from pending multipliers
  if (mode === 'adventure_level') {
    const a = state.game.levelTable;
    const pending = [...state.game.levelNeeded];
    if (!pending.length) { endGame(true); return; }
    // Avoid recently seen if possible
    const available = pending.filter(b => !state.game.recentKeys.includes(`${a}x${b}`));
    const pickArr = available.length ? available : pending;
    const b = pickArr[Math.floor(Math.random() * pickArr.length)];
    const key = `${a}x${b}`;
    state.game.currentQuestion = { key, a, b, answer: a * b, startedAt: performance.now() };
    state.game.recentKeys.push(key);
    state.game.recentKeys = state.game.recentKeys.slice(-3);
    els.questionText.textContent = `${a} x ${b} = ?`;
    els.answerInput.textContent = '';
    els.feedback.textContent = '';
    els.feedback.className = 'feedback';
    updateLevelProgress();
    return;
  }

  let pool;
  if (mode === 'auto') {
    pool = makeWeakPool();
    if (!pool.length) { endGame(true); return; }
  } else if (mode === 'test') {
    pool = makeTestPool();
  } else if (mode === 'adventure_challenge') {
    pool = makeAdventureChallengePool(state.game.challengeTables, state.game.challengeFocus);
    if (!pool.length) { endGame(true); return; }
  } else if (mode === 'adventure_boss') {
    pool = makeWeakPool();
    if (!pool.length) {
      // Fallback: nếu weak list hết, dùng tất cả
      pool = makePool([2,3,4,5,6,7,8,9]);
    }
  } else {
    pool = makePool(state.game.tables);
  }

  const pick = weightedPick(pool);
  state.game.currentQuestion = { ...pick, startedAt: performance.now() };
  state.game.recentKeys.push(pick.key);
  state.game.recentKeys = state.game.recentKeys.slice(-4);
  els.questionText.textContent = `${pick.a} x ${pick.b} = ?`;
  els.answerInput.textContent = '';
  els.feedback.textContent = '';
  els.feedback.className = 'feedback';
}

// ── Start Adventure Level ──────────────────────────────────────────────────────

function startAdventureLevel(levelId) {
  const levelDef = ADVENTURE_LEVELS.find(l => l.id === levelId);
  if (!levelDef) return;

  initAdventureState();
  const adv = state.db.adventureState;
  if (!adv.unlockedLevels.includes(levelId) && !adv.completedLevels.includes(levelId)) return;

  state.soundEnabled = document.getElementById('musicToggle').value === 'on';
  ensureAudio();

  let gameState;

  if (levelDef.type === 'level') {
    const table = levelDef.table;
    gameState = {
      mode: 'adventure_level',
      levelId,
      levelDef,
      levelTable: table,
      levelNeeded: new Set([2, 3, 4, 5, 6, 7, 8, 9]),
      levelDone: new Set(),
      tables: [table],
      totalTime: Infinity,
      timeLeft: Infinity,
      bossHp: 8,
      bossMaxHp: 8,
      correct: 0,
      wrong: 0,
      fastestMs: null,
      ended: false,
      recentKeys: [],
      timerId: null,
      phase: 1,
      strictMode: false,
      wrongStreak: 0,
      marioHp: null,  // no HP loss in level mode
      currentQuestion: null,
    };
  } else if (levelDef.type === 'challenge') {
    initWeakListIfNeeded();
    const pool = makeAdventureChallengePool(levelDef.tables, levelDef.focus || []);
    const bossHp = Math.max(40, pool.length * 3);
    gameState = {
      mode: 'adventure_challenge',
      levelId,
      levelDef,
      challengeTables: levelDef.tables,
      challengeFocus: levelDef.focus || [],
      tables: levelDef.tables,
      totalTime: 120,
      timeLeft: 120,
      bossHp,
      bossMaxHp: bossHp,
      correct: 0,
      wrong: 0,
      fastestMs: null,
      ended: false,
      recentKeys: [],
      timerId: null,
      phase: 1,
      strictMode: false,
      wrongStreak: 0,
      marioHp: MARIO_MAX_HP,
      currentQuestion: null,
    };
  } else if (levelDef.type === 'boss') {
    initWeakListIfNeeded();
    if (weakListCount() === 0) resetWeakList();
    const wc = weakListCount();
    const bossHp = Math.max(80, wc * 5);
    gameState = {
      mode: 'adventure_boss',
      levelId,
      levelDef,
      tables: [2,3,4,5,6,7,8,9],
      totalTime: 180,
      timeLeft: 180,
      bossHp,
      bossMaxHp: bossHp,
      correct: 0,
      wrong: 0,
      fastestMs: null,
      ended: false,
      recentKeys: [],
      timerId: null,
      phase: 1,
      strictMode: false,
      wrongStreak: 0,
      marioHp: MARIO_MAX_HP,
      currentQuestion: null,
    };
  }

  if (!gameState) return;
  state.game = gameState;

  const bossImg = els.boss.querySelector('img');
  if (bossImg) { bossImg.src = 'assets/fake-browser-boss.png'; bossImg.classList.remove('boss-dead'); }
  updateMarioHp();

  const timerLabel = document.getElementById('timerLabel');
  if (timerLabel) timerLabel.textContent = levelDef.type === 'level' ? 'Hoan thanh' : 'Thoi gian';

  // Update question label
  if (els.questionLabel) {
    if (levelDef.type === 'level') {
      els.questionLabel.textContent = `Tra loi dung het 8 phep de qua man - Bang ${levelDef.table}`;
    } else if (levelDef.type === 'challenge') {
      els.questionLabel.textContent = 'Thu thach! Chi ra cac phep tinh con yeu';
    } else {
      els.questionLabel.textContent = 'BOSS CUOI! Tat ca bang 2-9 - phai danh bai!';
    }
  }

  // Update game tips
  const gameTips = document.getElementById('gameTips');
  if (gameTips) {
    if (levelDef.type === 'level') {
      gameTips.innerHTML = '<strong>Man hoc:</strong> Tra loi dung tat ca 8 phep tinh trong bang. Sai thi cau do se xuat hien lai. Khong co gioi han thoi gian!';
    } else if (levelDef.type === 'challenge') {
      gameTips.innerHTML = '<strong>Thu thach:</strong> Chi xuat hien cac phep tinh be con yeu. Danh bai boss trong thoi gian quy dinh!';
    } else {
      gameTips.innerHTML = '<strong>Boss cuoi:</strong> Tong hop tat ca bang 2-9. Game se random cac phep tinh be con yeu nhat. Chien thang de chien thang hanh trinh!';
    }
  }

  updateHud();
  updateLevelProgress();
  screen('game');
  closeOverlay();
  nextQuestion();
  SFX.ready();

  if (levelDef.type !== 'level') startTimerLoop();
}

// ── Free play game start ───────────────────────────────────────────────────────

function startGame() {
  const modeEl = document.getElementById('gameMode');
  const mode = modeEl ? modeEl.value : 'normal';

  let tables, totalTime, bossHp;
  if (mode === 'auto') {
    tables = [2,3,4,5,6,7,8,9];
    initWeakListIfNeeded();
    if (weakListCount() === 0) resetWeakList();
    const wc = weakListCount();
    bossHp = Math.max(60, wc * 4);
    totalTime = clamp(Number(els.gameTime.value) || DEFAULT_TIME, 20, 180);
  } else if (mode === 'test') {
    tables = [2,3,4,5,6,7,8,9];
    bossHp = 15;
    totalTime = Infinity;
  } else {
    tables = selectedTablesOrDefault();
    totalTime = clamp(Number(els.gameTime.value) || DEFAULT_TIME, 20, 180);
    bossHp = 90 + (tables.length - 1) * 22;
  }

  state.selectedTables = tables;
  state.soundEnabled = els.musicToggle.value === 'on';
  ensureAudio();

  state.game = {
    mode,
    tables,
    totalTime,
    timeLeft: totalTime,
    bossHp,
    bossMaxHp: bossHp,
    correct: 0,
    wrong: 0,
    fastestMs: null,
    questionStartAt: performance.now(),
    ended: false,
    recentKeys: [],
    timerId: null,
    phase: 1,
    strictMode: els.livesMode.value === 'strict',
    wrongStreak: 0,
    marioHp: mode === 'test' ? null : MARIO_MAX_HP,
  };

  const bossImg = els.boss.querySelector('img');
  if (bossImg) { bossImg.src = 'assets/fake-browser-boss.png'; bossImg.classList.remove('boss-dead'); }
  updateMarioHp();

  const timerLabel = document.getElementById('timerLabel');
  if (timerLabel) timerLabel.textContent = mode === 'test' ? 'Cau dung' : 'Thoi gian';

  if (els.questionLabel) els.questionLabel.textContent = 'Tinh that nhanh de ban manh hon';
  if (els.levelProgressWrap) els.levelProgressWrap.classList.add('hidden');

  const gameTips = document.getElementById('gameTips');
  if (gameTips) gameTips.innerHTML = '<strong>Luat choi:</strong> tra loi dung cang nhanh thi dan cang manh. Neu het gio ma boss con mau thi be thua, nhung game se nho cac cau yeu de luyen them sau.';

  updateHud();
  screen('game');
  closeOverlay();
  nextQuestion();
  SFX.ready();
  if (mode !== 'test') startTimerLoop();
}

// ── Timer ──────────────────────────────────────────────────────────────────────

function startTimerLoop() {
  stopTimerLoop();
  state.game.timerId = setInterval(() => {
    if (!state.game || state.game.ended) return;
    state.game.timeLeft = Math.max(0, +(state.game.timeLeft - 0.1).toFixed(1));
    if (state.game.timeLeft <= 5 && Math.abs((state.game.timeLeft * 10) % 10) < 0.001) {
      SFX.hurry();
    }
    updateHud();
    if (state.game.timeLeft <= 0) endGame(false);
  }, 100);
}

function stopTimerLoop() {
  if (state.game && state.game.timerId) {
    clearInterval(state.game.timerId);
    state.game.timerId = null;
  }
}

// ── Speed & damage ─────────────────────────────────────────────────────────────

function speedFromTime(ms) {
  return clamp(1 - (ms - 700) / 5300, 0.12, 1);
}

function damageFromSpeed(speed) {
  if (!state.game) return 0;
  const base = 8 + (state.game.tables ? state.game.tables.length : 1);
  return Math.round(base + speed * 22);
}

// ── Record answer ──────────────────────────────────────────────────────────────

function recordAnswer(question, isCorrect, responseMs, userAnswer, skipped = false) {
  const key = question.key;
  const stats = getQuestionStats(key);
  stats.key = key;
  stats.a = question.a;
  stats.b = question.b;
  stats.answer = question.answer;
  stats.seen = Number(stats.seen || 0) + 1;
  stats.totalTimeMs = Number(stats.totalTimeMs || 0) + Math.max(responseMs, 0);
  if (!stats.bestMs || responseMs < stats.bestMs) stats.bestMs = responseMs;
  if (isCorrect) {
    stats.correct = Number(stats.correct || 0) + 1;
  } else {
    stats.wrong = Number(stats.wrong || 0) + 1;
  }
  if (!isCorrect || responseMs >= SLOW_THRESHOLD_MS || skipped) {
    stats.slow = Number(stats.slow || 0) + 1;
  }
  if (!Array.isArray(stats.recent)) stats.recent = [];
  stats.recent.push({ at: new Date().toISOString(), ok: isCorrect, ms: responseMs, input: userAnswer, skipped });
  stats.recent = stats.recent.slice(-10);
  setQuestionStats(key, stats);
  updateWeakList(key, isCorrect, responseMs);
  if (isCorrect) state.db.totalCorrect += 1;
  else state.db.totalWrong += 1;
  saveDb();
}

// ── HUD ────────────────────────────────────────────────────────────────────────

function updateHud() {
  if (!state.game) return;
  const g = state.game;

  els.correctCount.textContent = g.correct;
  els.wrongCount.textContent = g.wrong;
  els.fastestTime.textContent = g.fastestMs ? formatMs(g.fastestMs) : '-';

  if (g.mode === 'adventure_level') {
    const done = g.levelDone ? g.levelDone.size : 0;
    const remaining = g.levelNeeded ? g.levelNeeded.size : 8;
    els.timerText.textContent = `${done}/8`;
    const hpPercent = clamp((remaining / 8) * 100, 0, 100);
    els.bossHpBar.style.width = hpPercent + '%';
    els.bossHpText.textContent = `Da hoc: ${done} / 8 phep`;
    if (els.bossNameText) els.bossNameText.textContent = `Bang ${g.levelTable} - Can hoc`;
    els.selectedTablesText.textContent = `Bang ${g.levelTable}`;
    els.bossPhaseTag.textContent = done === 0 ? 'Bat dau' : done < 4 ? 'Dang hoc' : done < 8 ? 'Gan xong!' : 'Hoan thanh!';
    updateMarioHp();
    return;
  }

  if (g.mode === 'test') {
    els.timerText.textContent = `${g.correct}/15`;
  } else {
    els.timerText.textContent = Math.ceil(g.timeLeft);
  }

  const hpPercent = clamp((g.bossHp / g.bossMaxHp) * 100, 0, 100);
  els.bossHpBar.style.width = hpPercent + '%';

  if (g.mode === 'test') {
    els.bossHpText.textContent = `Cau: ${g.correct} / 15`;
  } else if (g.mode === 'adventure_challenge') {
    els.bossHpText.textContent = `HP: ${Math.max(0, Math.ceil(g.bossHp))} / ${g.bossMaxHp}`;
    if (els.bossNameText) els.bossNameText.textContent = `Thu thach - Bang ${g.challengeTables.join(', ')}`;
  } else if (g.mode === 'adventure_boss') {
    els.bossHpText.textContent = `HP: ${Math.max(0, Math.ceil(g.bossHp))} / ${g.bossMaxHp}`;
    if (els.bossNameText) els.bossNameText.textContent = 'BOSS CUOI - Lan dai Bowser';
  } else {
    els.bossHpText.textContent = `HP: ${Math.max(0, Math.ceil(g.bossHp))} / ${g.bossMaxHp}`;
    if (els.bossNameText) els.bossNameText.textContent = 'Boss Browser gia mao';
  }

  if (g.mode === 'auto') {
    els.selectedTablesText.textContent = 'Tu dong';
  } else if (g.mode === 'test') {
    els.selectedTablesText.textContent = 'Kiem tra';
  } else if (g.mode === 'adventure_challenge') {
    els.selectedTablesText.textContent = `Bang ${g.challengeTables.join(',')}`;
  } else if (g.mode === 'adventure_boss') {
    els.selectedTablesText.textContent = 'Bang 2-9';
  } else {
    els.selectedTablesText.textContent = `Bang: ${g.tables.join(', ')}`;
  }

  g.phase = hpPercent <= 35 ? 3 : hpPercent <= 70 ? 2 : 1;
  els.bossPhaseTag.textContent = `Vong ${g.phase}`;
  updateMarioHp();
}

// ── Level progress display ─────────────────────────────────────────────────────

function updateLevelProgress() {
  if (!els.levelProgressWrap || !els.levelProgressGrid) return;

  if (!state.game || state.game.mode !== 'adventure_level') {
    els.levelProgressWrap.classList.add('hidden');
    return;
  }

  els.levelProgressWrap.classList.remove('hidden');
  const g = state.game;
  const done = g.levelDone ? g.levelDone.size : 0;

  if (els.levelProgressTitle) els.levelProgressTitle.textContent = `Bang ${g.levelTable}`;
  if (els.levelProgressCount) els.levelProgressCount.textContent = `${done}/8 hoan thanh`;

  els.levelProgressGrid.innerHTML = '';
  for (let b = 2; b <= 9; b++) {
    const isDone = g.levelDone && g.levelDone.has(b);
    const isCurrent = g.currentQuestion && g.currentQuestion.b === b;

    const cell = document.createElement('div');
    cell.className = `lp-cell ${isDone ? 'lp-done' : isCurrent ? 'lp-current' : 'lp-pending'}`;
    cell.innerHTML = `
      <div class="lp-eq">${g.levelTable}x${b}</div>
      <div class="lp-ans">${g.levelTable * b}</div>
      <div class="lp-status">${isDone ? 'OK' : isCurrent ? '?' : ''}</div>
    `;
    els.levelProgressGrid.appendChild(cell);
  }
}

// ── Animations ─────────────────────────────────────────────────────────────────

function animateShot(damage, power) {
  const projectile = els.projectile;
  const explosion = els.explosion;
  const floatEl = els.floatingText;
  const cannon = els.cannonWrap;
  const boss = els.boss;
  const mario = els.mario;

  projectile.style.transition = 'none';
  projectile.style.opacity = '1';
  projectile.style.transform = 'translate(0,0) scale(1)';
  cannon.style.transform = `rotate(${-8 - power * 5}deg) scale(${1 + power * 0.05})`;
  mario.style.transform = 'translateX(-3px)';

  requestAnimationFrame(() => {
    projectile.style.transition = `transform ${0.28 - power * 0.08}s cubic-bezier(.2,.8,.2,1), opacity .15s linear`;
    projectile.style.transform = `translate(${430 + power * 90}px, ${-30 - power * 18}px) scale(${1 + power * .7})`;
  });

  setTimeout(() => {
    projectile.style.opacity = '0';
    explosion.style.transition = 'none';
    explosion.style.opacity = '1';
    explosion.style.transform = 'scale(1)';
    boss.style.transform = `translateX(${10 + power * 8}px) scale(${1 + power * 0.03})`;
    floatEl.textContent = '-' + damage;
    floatEl.style.right = '120px';
    floatEl.style.bottom = '240px';
    floatEl.style.opacity = '1';
    floatEl.style.transform = 'translateY(0)';
    requestAnimationFrame(() => {
      explosion.style.transition = 'transform .28s ease, opacity .28s ease';
      explosion.style.transform = `scale(${2.8 + power * 1.4})`;
      explosion.style.opacity = '0';
      floatEl.style.transition = 'transform .5s ease, opacity .5s ease';
      floatEl.style.transform = 'translateY(-34px)';
      floatEl.style.opacity = '0';
    });
  }, 220);

  setTimeout(() => {
    boss.style.transform = 'translateX(0)';
    cannon.style.transform = 'rotate(0deg)';
    mario.style.transform = 'translateX(0)';
  }, 430);
}

function updateMarioHp() {
  if (!els.marioHpEl) return;
  const g = state.game;
  if (!g || g.marioHp === null) { els.marioHpEl.textContent = ''; return; }
  let html = '';
  for (let i = 0; i < MARIO_MAX_HP; i++) {
    html += i < g.marioHp ? 'HP' : '--';
    if (i < MARIO_MAX_HP - 1) html += ' ';
  }
  // Use hearts via innerHTML with safe chars
  els.marioHpEl.innerHTML = Array.from({ length: MARIO_MAX_HP }, (_, i) =>
    `<span class="${i < g.marioHp ? 'hp-full' : 'hp-empty'}">${i < g.marioHp ? '&#10084;' : '&#9825;'}</span>`
  ).join('');
}

function animateBossFireAttack(onHit) {
  const bossEl = els.boss;
  const bossImg = bossEl.querySelector('img');
  const mario = els.mario;

  if (bossImg) bossImg.src = 'assets/bowser-fire.png';
  bossEl.style.transition = 'transform .18s cubic-bezier(.2,1.4,.4,1)';
  bossEl.style.transform = 'scale(2.55) translateX(-12px)';
  SFX.fire();

  setTimeout(() => {
    mario.classList.add('mario-hurt');
    setTimeout(() => mario.classList.remove('mario-hurt'), 560);
    if (onHit) onHit();
  }, 350);

  setTimeout(() => {
    bossEl.style.transform = 'scale(1) translateX(0)';
    if (bossImg && state.game && !state.game.ended) {
      bossImg.src = 'assets/fake-browser-boss.png';
    }
  }, 900);
}

// ── Submit answer ──────────────────────────────────────────────────────────────

function handleSubmit() {
  if (!state.game || state.game.ended || !state.game.currentQuestion) return;
  const q = state.game.currentQuestion;
  const raw = els.answerInput.textContent.trim();
  if (raw === '') {
    els.feedback.textContent = 'Nhap dap an truoc nhe!';
    els.feedback.className = 'feedback bad';
    return;
  }
  const answer = Number(raw);
  const ms = performance.now() - q.startedAt;
  const isCorrect = answer === q.answer;
  recordAnswer(q, isCorrect, ms, answer, false);

  if (isCorrect) {
    state.game.correct += 1;
    state.game.wrongStreak = 0;
    if (!state.game.fastestMs || ms < state.game.fastestMs) state.game.fastestMs = ms;
    const speed = speedFromTime(ms);
    const damage = (state.game.mode === 'test') ? 1 : damageFromSpeed(speed);

    // Adventure level: mark multiplier as done
    if (state.game.mode === 'adventure_level') {
      const b = q.b;
      state.game.levelNeeded.delete(b);
      state.game.levelDone.add(b);
      state.game.bossHp = state.game.levelNeeded.size;
      updateLevelProgress();
      if (!state.game.levelNeeded.size) {
        // All 8 done!
        state.game.bossHp = 0;
        els.feedback.textContent = `Chuan roi! +1 phep hoan thanh`;
        els.feedback.className = 'feedback ok';
        SFX.shoot(speed);
        setTimeout(() => SFX.hit(speed), 120);
        animateShot(1, speed);
        updateHud();
        setTimeout(() => endGame(true), 500);
        return;
      }
    } else {
      state.game.bossHp = Math.max(0, state.game.bossHp - damage);
    }

    els.speedBar.style.width = `${Math.round(speed * 100)}%`;
    els.speedLabel.textContent = speed > 0.8 ? 'Sieu nhanh!' : speed > 0.55 ? 'Rat tot!' : speed > 0.35 ? 'Tot!' : 'Trung roi!';

    if (state.game.mode === 'adventure_level') {
      els.feedback.textContent = `Chuan! +1 phep hoan thanh (${formatMs(ms)})`;
    } else {
      els.feedback.textContent = `Chuan roi! ${formatMs(ms)} - Sat thuong ${damage}`;
    }
    els.feedback.className = 'feedback ok';
    SFX.shoot(speed);
    setTimeout(() => SFX.hit(speed), 120);
    if (state.game.mode !== 'adventure_level') animateShot(damage, speed);
    updateHud();

    if (state.game.bossHp <= 0 && state.game.mode !== 'adventure_level') {
      endGame(true);
      return;
    }
  } else {
    state.game.wrong += 1;
    state.game.wrongStreak += 1;
    els.speedBar.style.width = '0%';
    els.speedLabel.textContent = 'Thu lai nhe';
    els.feedback.textContent = `Chua dung. Dap an la ${q.answer}.`;
    els.feedback.className = 'feedback bad';
    SFX.wrong();

    if (state.game.strictMode && state.game.wrongStreak >= 3) {
      state.game.timeLeft = Math.max(0, state.game.timeLeft - 3);
      state.game.wrongStreak = 0;
      els.feedback.textContent += ' Bi choang mat 3 giay!';
    }

    // Boss breathes fire (not in level mode)
    if (state.game.marioHp !== null) {
      animateBossFireAttack(() => {
        if (!state.game || state.game.ended) return;
        state.game.marioHp = Math.max(0, state.game.marioHp - 1);
        updateMarioHp();
        if (state.game.marioHp <= 0) endGame(false, 'fire');
      });
    }
    updateHud();
  }

  nextQuestion();
}

function skipQuestion() {
  if (!state.game || state.game.ended || !state.game.currentQuestion) return;
  const q = state.game.currentQuestion;
  const ms = performance.now() - q.startedAt;
  recordAnswer(q, false, ms, null, true);
  state.game.wrong += 1;
  state.game.wrongStreak += 1;
  els.feedback.textContent = `Bo qua. Dap an dung la ${q.answer}.`;
  els.feedback.className = 'feedback bad';
  els.speedBar.style.width = '0%';
  els.speedLabel.textContent = 'Da bo qua';
  SFX.wrong();
  if (state.game.strictMode) state.game.timeLeft = Math.max(0, state.game.timeLeft - 1.5);
  updateHud();
  nextQuestion();
}

// ── End game ───────────────────────────────────────────────────────────────────

function endGame(win, reason = '') {
  if (!state.game || state.game.ended) return;
  state.game.ended = true;
  stopTimerLoop();
  state.db.totalSessions += 1;
  state.db.sessions.push({
    at: new Date().toISOString(),
    tables: state.game.tables,
    totalTime: state.game.totalTime,
    win,
    bossMaxHp: state.game.bossMaxHp,
    bossRemainHp: state.game.bossHp,
    correct: state.game.correct,
    wrong: state.game.wrong,
    accuracy: state.game.correct + state.game.wrong ? state.game.correct / (state.game.correct + state.game.wrong) : 0,
  });
  state.db.sessions = state.db.sessions.slice(-50);
  saveDb();

  const isAdventure = ['adventure_level', 'adventure_challenge', 'adventure_boss'].includes(state.game.mode);

  if (win) {
    const isClear = state.game.mode === 'adventure_level';
    if (isClear) SFX.levelClear(); else SFX.win();

    const bossImg = els.boss.querySelector('img');
    if (bossImg) { bossImg.src = 'assets/fake-browser-boss-dead.png'; bossImg.classList.add('boss-dead'); }
    els.resultBossImg.classList.remove('hidden');

    if (isAdventure && win) completeAdventureLevel(state.game.levelId);

    if (state.game.mode === 'adventure_level') {
      els.resultTitle.textContent = 'Qua man!';
      els.resultMessage.textContent = `Be da hoc thuoc Bang ${state.game.levelTable}! Tat ca 8 phep tinh deu dung!`;
    } else if (state.game.mode === 'adventure_challenge') {
      els.resultTitle.textContent = 'Vuot thu thach!';
      els.resultMessage.textContent = `Xuat sac! Be da vu qua thu thach Bang ${state.game.challengeTables.join(',')}!`;
    } else if (state.game.mode === 'adventure_boss') {
      els.resultTitle.textContent = 'CHIEN THANG BOSS CUOI!';
      els.resultMessage.textContent = 'Tuyet voi! Be da chinh phuc Lan dai Bowser va toan bo bang cuu chuong 2-9!';
    } else if (state.game.mode === 'test') {
      els.resultTitle.textContent = 'Kiem tra hoan thanh!';
      els.resultMessage.textContent = 'Be da tra loi dung 15 cau. Xuat sac!';
    } else {
      els.resultTitle.textContent = 'Chien thang!';
      els.resultMessage.textContent = 'Be da ha boss Browser gia mao roi!';
    }
  } else {
    SFX.lose();
    els.resultBossImg.classList.add('hidden');
    if (state.game.mode === 'adventure_level') {
      els.resultTitle.textContent = 'Thu lai nao!';
      els.resultMessage.textContent = 'Man hoc khong co gioi han - co gang tra loi dung het nhe!';
    } else {
      els.resultTitle.textContent = 'Thu lai nao!';
      els.resultMessage.textContent = reason === 'fire'
        ? `Mario bi boss thieu mat ${MARIO_MAX_HP} lan! Hoc thuoc hon de tranh lua nhe.`
        : 'Het gio roi ma boss van con mau. Minh choi lai de manh hon nhe.';
    }
  }

  const total = state.game.correct + state.game.wrong;
  const accuracy = total ? Math.round((state.game.correct / total) * 100) : 0;
  els.resultCorrect.textContent = state.game.correct;
  els.resultWrong.textContent = state.game.wrong;
  els.resultAccuracy.textContent = accuracy + '%';
  els.resultRemain.textContent = state.game.mode === 'adventure_level'
    ? (state.game.levelNeeded ? state.game.levelNeeded.size : 0) + ' phep'
    : Math.max(0, Math.ceil(state.game.bossHp));

  // Show/hide adventure back button
  if (els.backToAdventureBtn) {
    els.backToAdventureBtn.style.display = isAdventure ? '' : 'none';
  }

  openOverlay();
}

function openOverlay() {
  els.resultOverlay.classList.add('show');
}

function closeOverlay() {
  els.resultOverlay.classList.remove('show');
}

// ── Adventure Map Rendering ────────────────────────────────────────────────────

function getCharacterPos(levelId) {
  if (!levelId || levelId === 'start') return ADV_START_POS;
  const level = ADVENTURE_LEVELS.find(l => l.id === levelId);
  return level ? level.pos : ADV_START_POS;
}

function renderAdventureMap() {
  initAdventureState();
  const adv = state.db.adventureState;
  const wrap = els.adventureMapWrap;
  if (!wrap) return;

  // Remove existing markers
  wrap.querySelectorAll('.level-marker').forEach(el => el.remove());

  // Position character (tuong.png)
  const tuong = els.tuongChar;
  if (tuong) {
    const pos = getCharacterPos(adv.characterPos);
    tuong.style.left = pos[0] + '%';
    tuong.style.top = pos[1] + '%';
  }

  // Add level markers
  ADVENTURE_LEVELS.forEach(level => {
    const isCompleted = adv.completedLevels.includes(level.id);
    const isUnlocked = adv.unlockedLevels.includes(level.id);

    const marker = document.createElement('button');
    marker.className = `level-marker ${isCompleted ? 'lm-done' : isUnlocked ? 'lm-open' : 'lm-locked'}`;
    marker.style.left = level.pos[0] + '%';
    marker.style.top = level.pos[1] + '%';
    marker.dataset.levelId = level.id;

    let statusIcon = isCompleted ? '&#10003;' : isUnlocked ? (level.type === 'challenge' ? '!' : level.type === 'boss' ? 'B' : '*') : 'X';
    let bgClass = level.type === 'boss' ? 'lm-boss' : level.type === 'challenge' ? 'lm-challenge' : '';
    marker.innerHTML = `<span class="marker-icon ${bgClass}">${statusIcon}</span><span class="marker-label">${level.label}</span>`;

    if (isUnlocked || isCompleted) {
      marker.addEventListener('click', () => startAdventureLevel(level.id));
    }
    wrap.appendChild(marker);
  });

  renderAdventureLevelList();
}

function getLevelDescription(level) {
  if (level.type === 'level') return `8 phep tinh bang ${level.table} - Dung het moi qua man`;
  if (level.type === 'challenge') {
    const focusTxt = level.focus && level.focus.length ? ` (trong tam: bang ${level.focus.join(',')})` : '';
    return `On tap bang ${level.tables.join(', ')}${focusTxt} - Chi ra cac phep con yeu`;
  }
  if (level.type === 'boss') return 'Tong ket tat ca bang 2-9 - Tu danh sach phep yeu nhat';
  return '';
}

function renderAdventureLevelList() {
  const el = els.adventureLevelList;
  if (!el) return;
  initAdventureState();
  const adv = state.db.adventureState;
  el.innerHTML = '';

  const completedCount = adv.completedLevels.length;
  const totalCount = ADVENTURE_LEVELS.length;
  const pct = Math.round((completedCount / totalCount) * 100);

  const progressEl = document.createElement('div');
  progressEl.className = 'adv-progress-summary';
  progressEl.innerHTML = `
    <div class="adv-progress-bar-wrap">
      <div class="adv-progress-bar-fill" style="width:${pct}%"></div>
    </div>
    <small>Hoan thanh: <strong>${completedCount} / ${totalCount}</strong> man</small>
  `;
  el.appendChild(progressEl);

  ADVENTURE_LEVELS.forEach(level => {
    const isCompleted = adv.completedLevels.includes(level.id);
    const isUnlocked = adv.unlockedLevels.includes(level.id);

    const item = document.createElement('div');
    item.className = `adv-level-item ${isCompleted ? 'adl-done' : isUnlocked ? 'adl-open' : 'adl-locked'}`;

    let typeChar = level.type === 'challenge' ? '[!]' : level.type === 'boss' ? '[B]' : '[+]';
    let statusText = isCompleted ? 'Xong' : isUnlocked ? 'Choi' : 'Khoa';

    item.innerHTML = `
      <span class="adv-type-icon">${typeChar}</span>
      <div class="adv-item-info">
        <strong>${level.label}</strong>
        <div class="helper">${getLevelDescription(level)}</div>
      </div>
      <span class="adv-status adv-status-${isCompleted ? 'done' : isUnlocked ? 'open' : 'locked'}">${statusText}</span>
    `;

    if (isUnlocked || isCompleted) {
      item.style.cursor = 'pointer';
      item.addEventListener('click', () => startAdventureLevel(level.id));
    }
    el.appendChild(item);
  });
}

// ── Weak list render ───────────────────────────────────────────────────────────

function deleteWeakEntry(key) {
  if (state.db.weakList && key in state.db.weakList) {
    delete state.db.weakList[key];
    saveDb();
    renderWeakList();
    refreshWeakListInfo();
  }
}

function renderWeakList() {
  if (!els.weakListTableBody) return;
  const wl = state.db.weakList || {};
  const entries = Object.entries(wl).sort(([ka], [kb]) => {
    const [aa, ab] = ka.split('x').map(Number);
    const [ba, bb] = kb.split('x').map(Number);
    return aa - ba || ab - bb;
  });

  const count = entries.length;
  const total = 64;
  if (els.weakListCountText) {
    els.weakListCountText.textContent = count === 0
      ? 'Be da thanh thao tat ca!'
      : `${count} / ${total} phep tinh con can luyen`;
  }

  els.weakListTableBody.innerHTML = '';
  if (!count) {
    els.weakListEmpty.classList.remove('hidden');
    return;
  }
  els.weakListEmpty.classList.add('hidden');

  entries.forEach(([key, entry]) => {
    const [a, b] = key.split('x').map(Number);
    const streak = (entry && entry.streak) || 0;
    const tr = document.createElement('tr');
    let streakHtml = '';
    for (let i = 0; i < MARIO_MAX_HP; i++) {
      streakHtml += i < streak ? '<span class="wl-ok">OK</span>' : '<span class="wl-empty">--</span>';
    }
    tr.innerHTML = `
      <td><strong>${a} x ${b}</strong> = ${a * b}</td>
      <td><span class="wl-streak">${streakHtml}</span></td>
      <td><button class="wl-delete-btn" title="Xoa khoi danh sach">X</button></td>
    `;
    tr.querySelector('.wl-delete-btn').addEventListener('click', () => deleteWeakEntry(key));
    els.weakListTableBody.appendChild(tr);
  });
}

// ── Report render ──────────────────────────────────────────────────────────────

function renderReport() {
  const rows = Object.values(state.db.questions).map(q => {
    const seen = Number(q.seen || 0);
    const correct = Number(q.correct || 0);
    const wrong = Number(q.wrong || 0);
    const avgMs = seen ? q.totalTimeMs / seen : 0;
    const accuracy = seen ? correct / seen : 0;
    const weakness = (wrong * 4) + (q.slow || 0) * 2 + (1 - accuracy) * 5 + (avgMs > SLOW_THRESHOLD_MS ? 3 : 0);
    return { ...q, seen, correct, wrong, avgMs, accuracy, weakness: +weakness.toFixed(1) };
  }).sort((a, b) => b.weakness - a.weakness || a.a - b.a || a.b - b.b);

  const totalQuestions = rows.length;
  const totals = rows.reduce((acc, row) => {
    acc.correct += row.correct;
    acc.wrong += row.wrong;
    acc.slow += Number(row.slow || 0);
    acc.seen += row.seen;
    acc.time += row.avgMs * row.seen;
    return acc;
  }, { correct: 0, wrong: 0, slow: 0, seen: 0, time: 0 });
  const overallAccuracy = totals.seen ? Math.round((totals.correct / totals.seen) * 100) : 0;
  const avgTime = totals.seen ? totals.time / totals.seen : 0;

  els.summaryBoxes.innerHTML = `
    <div class="summary-box">Tong tran<strong>${state.db.totalSessions}</strong></div>
    <div class="summary-box">Phep tinh da hoc<strong>${totalQuestions}</strong></div>
    <div class="summary-box">Do chinh xac<strong>${overallAccuracy}%</strong></div>
    <div class="summary-box">TB thoi gian<strong>${formatMs(avgTime)}</strong></div>
  `;

  els.reportTableBody.innerHTML = '';
  if (!rows.length) {
    els.reportEmpty.classList.remove('hidden');
  } else {
    els.reportEmpty.classList.add('hidden');
  }

  rows.forEach(row => {
    const tr = document.createElement('tr');
    if (row.weakness >= 8) tr.classList.add('weak');
    tr.innerHTML = `
      <td><strong>${row.a} x ${row.b}</strong> = ${row.answer}</td>
      <td>${row.correct}</td>
      <td>${row.wrong}</td>
      <td>${Math.round(row.accuracy * 100)}%</td>
      <td>${formatMs(row.avgMs)}</td>
      <td>${weaknessLabel(row)}</td>
    `;
    els.reportTableBody.appendChild(tr);
  });

  refreshStorageStatus();
}

function weaknessLabel(row) {
  if (row.wrong >= 4 || row.accuracy < 0.55) return 'Can luyen gap';
  if (row.avgMs >= SLOW_THRESHOLD_MS || row.slow >= 3) return 'Con cham';
  if (row.wrong >= 1) return 'Can on them';
  return 'On';
}

function refreshStorageStatus() {
  const count = Object.keys(state.db.questions).length;
  els.storageCountTag.textContent = `${count} phep tinh`;
  const latest = state.db.updatedAt ? new Date(state.db.updatedAt).toLocaleString('vi-VN') : '-';
  els.storageStatus.textContent = `Cap nhat: ${latest}`;
}

// ── Export / Import ────────────────────────────────────────────────────────────

function exportData() {
  const blob = new Blob([JSON.stringify(state.db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `bang-cuu-chuong-report-${date}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 300);
}

function importData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      state.db = normalizeDb(parsed);
      saveDb();
      renderReport();
      renderWeakList();
      alert('Import du lieu thanh cong!');
    } catch (err) {
      console.error(err);
      alert('File JSON khong hop le.');
    }
  };
  reader.readAsText(file, 'utf-8');
}

function clearHistory() {
  const ok = confirm('Ban co chac muon xoa toan bo lich su hoc tap khong?');
  if (!ok) return;
  state.db = createEmptyDb();
  saveDb();
  renderReport();
  renderWeakList();
}

// ── Number pad ─────────────────────────────────────────────────────────────────

function buildPad() {
  const nums = ['1','2','3','4','5','6','7','8','9','0'];
  els.numberPad.innerHTML = '';
  nums.forEach(n => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = n;
    btn.addEventListener('click', () => {
      SFX.click();
      els.answerInput.textContent += n;
    });
    els.numberPad.appendChild(btn);
  });
  const enterBtn = document.createElement('button');
  enterBtn.type = 'button';
  enterBtn.textContent = 'Ban!';
  enterBtn.className = 'shoot';
  enterBtn.addEventListener('click', handleSubmit);
  els.numberPad.appendChild(enterBtn);
}

// ── Wire events ────────────────────────────────────────────────────────────────

function wireEvents() {
  document.getElementById('goMenuBtn').addEventListener('click', () => { screen('menu'); closeOverlay(); });
  document.getElementById('goAdventureBtn').addEventListener('click', () => { screen('adventure'); closeOverlay(); });
  document.getElementById('goAdventureFromMenuBtn').addEventListener('click', () => { screen('adventure'); closeOverlay(); });
  document.getElementById('goGameBtn').addEventListener('click', () => { screen('game'); closeOverlay(); });
  document.getElementById('goReportBtn').addEventListener('click', () => { screen('report'); closeOverlay(); });
  document.getElementById('goWeakListBtn').addEventListener('click', () => { screen('weakList'); closeOverlay(); });
  document.getElementById('goReportFromMenuBtn').addEventListener('click', () => screen('report'));
  document.getElementById('startGameBtn').addEventListener('click', startGame);

  document.getElementById('advBackBtn').addEventListener('click', () => screen('menu'));
  document.getElementById('advResetBtn').addEventListener('click', () => {
    if (!confirm('Reset toan bo tien do phieu luu? Be se phai bat dau lai tu dau.')) return;
    resetAdventureState();
    saveDb();
    renderAdventureMap();
  });

  document.getElementById('gameMode').addEventListener('change', () => {
    const mode = document.getElementById('gameMode').value;
    const timeCard = document.getElementById('gameTimeCard');
    const chips = document.getElementById('tableChips');
    const quickBtn = document.getElementById('quickSelectBtn');
    const clearBtn = document.getElementById('clearSelectBtn');
    const isNormal = mode === 'normal';
    if (timeCard) timeCard.style.display = (mode === 'test') ? 'none' : '';
    if (chips) chips.style.opacity = isNormal ? '' : '0.4';
    if (quickBtn) quickBtn.style.display = isNormal ? '' : 'none';
    if (clearBtn) clearBtn.style.display = isNormal ? '' : 'none';
    refreshWeakListInfo();
  });

  document.getElementById('quickSelectBtn').addEventListener('click', () => {
    [...els.tableChips.querySelectorAll('input')].forEach(i => i.checked = true);
    state.selectedTables = [2,3,4,5,6,7,8,9];
    SFX.click();
  });

  document.getElementById('clearSelectBtn').addEventListener('click', () => {
    [...els.tableChips.querySelectorAll('input')].forEach(i => i.checked = false);
    state.selectedTables = [];
    SFX.click();
  });

  document.getElementById('refreshReportBtn').addEventListener('click', renderReport);
  document.getElementById('resetWeakListBtn').addEventListener('click', () => {
    if (!confirm('Reset danh sach can on? Tat ca phep tinh 2x2 den 9x9 se duoc them lai.')) return;
    resetWeakList();
    saveDb();
    renderWeakList();
    refreshWeakListInfo();
  });
  document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);
  document.getElementById('exportBtn').addEventListener('click', exportData);
  els.importFileInput.addEventListener('change', (e) => importData(e.target.files[0]));

  document.getElementById('playAgainBtn').addEventListener('click', () => {
    const isAdventure = state.game && ['adventure_level', 'adventure_challenge', 'adventure_boss'].includes(state.game.mode);
    if (isAdventure) {
      const levelId = state.game.levelId;
      closeOverlay();
      startAdventureLevel(levelId);
    } else {
      startGame();
    }
  });
  document.getElementById('viewReportAfterGameBtn').addEventListener('click', () => { closeOverlay(); screen('report'); });
  document.getElementById('backToMenuAfterGameBtn').addEventListener('click', () => { closeOverlay(); screen('menu'); });
  document.getElementById('backToAdventureBtn').addEventListener('click', () => { closeOverlay(); screen('adventure'); });

  document.getElementById('padBackBtn').addEventListener('click', () => {
    els.answerInput.textContent = els.answerInput.textContent.slice(0, -1);
    SFX.click();
  });
  document.getElementById('padClearBtn').addEventListener('click', () => {
    els.answerInput.textContent = '';
    SFX.click();
  });
  document.getElementById('toggleSoundInGameBtn').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    els.musicToggle.value = state.soundEnabled ? 'on' : 'off';
    if (state.soundEnabled) SFX.ready();
  });
  els.musicToggle.addEventListener('change', () => {
    state.soundEnabled = els.musicToggle.value === 'on';
    if (state.soundEnabled) ensureAudio();
  });

  // Keyboard support
  document.addEventListener('keydown', (e) => {
    if (state.currentScreen !== 'game' || !state.game || state.game.ended) return;
    if (e.key >= '0' && e.key <= '9') {
      SFX.click();
      els.answerInput.textContent += e.key;
    } else if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Backspace') {
      els.answerInput.textContent = els.answerInput.textContent.slice(0, -1);
    }
  });

  ['click', 'touchstart', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => ensureAudio(), { once: true, passive: true });
  });
}

// ── Init ───────────────────────────────────────────────────────────────────────

function init() {
  initAdventureState();
  buildTableChips();
  buildPad();
  wireEvents();
  renderReport();
  refreshStorageStatus();
  refreshWeakListInfo();
  els.speedBar.style.width = '0%';
  if (state.soundEnabled) ensureAudio();
}

init();
