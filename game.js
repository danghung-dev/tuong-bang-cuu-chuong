const STORAGE_KEY = 'mario-math-boss-v1';
const DEFAULT_TIME = 150;
const SLOW_THRESHOLD_MS = 10000;
const MARIO_MAX_HP = 3;  // số lần bị khè lửa trước khi thua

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
  gameScreen: document.getElementById('gameScreen'),
  reportScreen: document.getElementById('reportScreen'),
  weakListScreen: document.getElementById('weakListScreen'),
  resultOverlay: document.getElementById('resultOverlay'),
  tableChips: document.getElementById('tableChips'),
  gameTime: document.getElementById('gameTime'),
  musicToggle: document.getElementById('musicToggle'),
  livesMode: document.getElementById('livesMode'),
  questionText: document.getElementById('questionText'),
  answerInput: document.getElementById('answerInput'),
  speedBar: document.getElementById('speedBar'),
  speedLabel: document.getElementById('speedLabel'),
  feedback: document.getElementById('feedback'),
  bossHpBar: document.getElementById('bossHpBar'),
  bossHpText: document.getElementById('bossHpText'),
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
};

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDb();
    const parsed = JSON.parse(raw);
    return normalizeDb(parsed);
  } catch (err) {
    console.warn('Không đọc được dữ liệu cũ:', err);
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
  return safe;
}

// ── Weak list helpers ──────────────────────────────────────────────────────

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
  if (!isCorrect ) {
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
      ? '<strong>Xuất sắc!</strong> Bé đã thành thạo toàn bộ bảng cửu chương 2–9. Danh sách sẽ được khởi động lại.'
      : `Danh sách luyện tập: <strong>${count} / ${total}</strong> phép tính cần ôn. Đã thành thạo: <strong>${mastered}</strong>.`;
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
    tone(80,  0.20, 'triangle', 0.07, 0.10);
  }
};

function formatMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '-';
  return (ms / 1000).toFixed(1) + 's';
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function toPercent(x) {
  return Math.round(x * 100);
}

function screen(name) {
  state.currentScreen = name;
  els.menuScreen.classList.toggle('active', name === 'menu');
  els.gameScreen.classList.toggle('active', name === 'game');
  els.reportScreen.classList.toggle('active', name === 'report');
  els.weakListScreen.classList.toggle('active', name === 'weakList');
  if (name === 'report') renderReport();
  if (name === 'weakList') renderWeakList();
  if (name === 'game') els.answerInput.textContent = '';
}

function buildTableChips() {
  els.tableChips.innerHTML = '';
  for (let n = 2; n <= 9; n++) {
    const wrap = document.createElement('div');
    wrap.className = 'table-chip';
    wrap.innerHTML = `
      <input id="table-${n}" type="checkbox" value="${n}" ${state.selectedTables.includes(n) ? 'checked' : ''}>
      <label for="table-${n}">Bảng ${n}</label>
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

function getQuestionStats(key) {
  return state.db.questions[key] || {
    key,
    a: 0,
    b: 0,
    answer: 0,
    seen: 0,
    correct: 0,
    wrong: 0,
    slow: 0,
    totalTimeMs: 0,
    bestMs: null,
    recent: [],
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
      pool.push({
        key,
        a,
        b,
        answer: a * b,
        weight: clamp(weight, 0.3, 60)
      });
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

function nextQuestion() {
  if (!state.game) return;
  let pool;
  if (state.game.mode === 'auto') {
    pool = makeWeakPool();
    if (!pool.length) { endGame(true); return; }
  } else if (state.game.mode === 'test') {
    pool = makeTestPool();
  } else {
    pool = makePool(state.game.tables);
  }
  const pick = weightedPick(pool);
  state.game.currentQuestion = {
    ...pick,
    startedAt: performance.now(),
  };
  state.game.recentKeys.push(pick.key);
  state.game.recentKeys = state.game.recentKeys.slice(-4);
  els.questionText.textContent = `${pick.a} × ${pick.b} = ?`;
  els.answerInput.textContent = '';
  els.feedback.textContent = '';
  els.feedback.className = 'feedback';
}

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

  // Reset boss to alive image
  const bossImg = els.boss.querySelector('img');
  if (bossImg) { bossImg.src = 'assets/fake-browser-boss.png'; bossImg.classList.remove('boss-dead'); }
  updateMarioHp();

  // Update timer label
  const timerLabel = document.getElementById('timerLabel');
  if (timerLabel) timerLabel.textContent = mode === 'test' ? 'Câu đúng' : 'Thời gian';

  updateHud();
  screen('game');
  closeOverlay();
  nextQuestion();
  SFX.ready();
  if (mode !== 'test') startTimerLoop();
}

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

function speedFromTime(ms) {
  const fast = clamp(1 - (ms - 700) / 5300, 0.12, 1);
  return fast;
}

function damageFromSpeed(speed) {
  if (!state.game) return 0;
  const base = 8 + state.game.tables.length;
  return Math.round(base + speed * 22);
}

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
  stats.recent.push({
    at: new Date().toISOString(),
    ok: isCorrect,
    ms: responseMs,
    input: userAnswer,
    skipped,
  });
  stats.recent = stats.recent.slice(-10);
  setQuestionStats(key, stats);
  updateWeakList(key, isCorrect, responseMs);

  if (isCorrect) state.db.totalCorrect += 1;
  else state.db.totalWrong += 1;
  saveDb();
}

function updateHud() {
  if (!state.game) return;
  const g = state.game;
  if (g.mode === 'test') {
    els.timerText.textContent = `${g.correct}/15`;
  } else {
    els.timerText.textContent = Math.ceil(g.timeLeft);
  }
  els.correctCount.textContent = g.correct;
  els.wrongCount.textContent = g.wrong;
  els.fastestTime.textContent = g.fastestMs ? formatMs(g.fastestMs) : '-';
  const hpPercent = clamp((g.bossHp / g.bossMaxHp) * 100, 0, 100);
  els.bossHpBar.style.width = hpPercent + '%';
  els.bossHpText.textContent = g.mode === 'test'
    ? `Câu: ${g.correct} / 15`
    : `HP: ${Math.max(0, Math.ceil(g.bossHp))} / ${g.bossMaxHp}`;
  const modeLabel = g.mode === 'auto' ? 'Tự động' : g.mode === 'test' ? 'Kiểm tra' : `Bảng: ${g.tables.join(', ')}`;
  els.selectedTablesText.textContent = modeLabel;
  g.phase = hpPercent <= 35 ? 3 : hpPercent <= 70 ? 2 : 1;
  els.bossPhaseTag.textContent = `Vòng ${g.phase}`;
  updateMarioHp();
}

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
    html += i < g.marioHp ? '❤️' : '🖤';
  }
  els.marioHpEl.textContent = html;
}

function animateBossFireAttack(onHit) {
  const bossEl = els.boss;
  const bossImg = bossEl.querySelector('img');
  const mario = els.mario;

  // Swap boss to fire-breathing image + scale up
  if (bossImg) bossImg.src = 'assets/bowser-fire.png';
  bossEl.style.transition = 'transform .18s cubic-bezier(.2,1.4,.4,1)';
  bossEl.style.transform = 'scale(2.55) translateX(-12px)';
  SFX.fire();

  // Mario gets hit after fire travels
  setTimeout(() => {
    mario.classList.add('mario-hurt');
    setTimeout(() => mario.classList.remove('mario-hurt'), 560);
    if (onHit) onHit();
  }, 350);

  // Restore boss image + scale back
  setTimeout(() => {
    bossEl.style.transform = 'scale(1) translateX(0)';
    if (bossImg && state.game && !state.game.ended) {
      bossImg.src = 'assets/fake-browser-boss.png';
    }
  }, 900);
}

function handleSubmit() {
  if (!state.game || state.game.ended || !state.game.currentQuestion) return;
  const q = state.game.currentQuestion;
  const raw = els.answerInput.textContent.trim();
  if (raw === '') {
    els.feedback.textContent = 'Nhập đáp án trước nhé!';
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
    const damage = state.game.mode === 'test' ? 1 : damageFromSpeed(speed);
    state.game.bossHp = Math.max(0, state.game.bossHp - damage);
    els.speedBar.style.width = `${Math.round(speed * 100)}%`;
    els.speedLabel.textContent = speed > 0.8 ? 'Siêu nhanh!' : speed > 0.55 ? 'Rất tốt!' : speed > 0.35 ? 'Tốt!' : 'Trúng rồi!';
    els.feedback.textContent = `Chuẩn rồi! ${formatMs(ms)} • Sát thương ${damage}`;
    els.feedback.className = 'feedback ok';
    SFX.shoot(speed);
    setTimeout(() => SFX.hit(speed), 120);
    animateShot(damage, speed);
    updateHud();
    if (state.game.bossHp <= 0) {
      endGame(true);
      return;
    }
  } else {
    state.game.wrong += 1;
    state.game.wrongStreak += 1;
    els.speedBar.style.width = '0%';
    els.speedLabel.textContent = 'Thử lại nhé';
    els.feedback.textContent = `Chưa đúng rồi. Đáp án là ${q.answer}.`;
    els.feedback.className = 'feedback bad';
    SFX.wrong();
    if (state.game.strictMode && state.game.wrongStreak >= 3) {
      state.game.timeLeft = Math.max(0, state.game.timeLeft - 3);
      state.game.wrongStreak = 0;
      els.feedback.textContent += ' Bị choáng mất 3 giây!';
    }
    // Boss breathes fire in normal/auto mode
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
  els.feedback.textContent = `Bỏ qua. Đáp án đúng là ${q.answer}.`;
  els.feedback.className = 'feedback bad';
  els.speedBar.style.width = '0%';
  els.speedLabel.textContent = 'Đã bỏ qua';
  SFX.wrong();
  if (state.game.strictMode) state.game.timeLeft = Math.max(0, state.game.timeLeft - 1.5);
  updateHud();
  nextQuestion();
}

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

  if (win) {
    SFX.win();
    const bossImg = els.boss.querySelector('img');
    if (bossImg) { bossImg.src = 'assets/fake-browser-boss-dead.png'; bossImg.classList.add('boss-dead'); }
    // Show boss dead image in popup
    els.resultBossImg.classList.remove('hidden');
    const isAuto = state.game.mode === 'auto';
    const isTest = state.game.mode === 'test';
    els.resultTitle.textContent = isTest ? 'Kiểm tra hoàn thành!' : 'Chiến thắng!';
    els.resultMessage.textContent = isAuto
      ? `Bé đã luyện xong ${state.game.correct} phép tính trong danh sách yếu!`
      : isTest ? 'Bé đã trả lời đúng 15 câu. Xuất sắc!'
      : 'Bé đã hạ boss Browser giả mạo rồi!';
  } else {
    SFX.lose();
    els.resultBossImg.classList.add('hidden');
    els.resultTitle.textContent = 'Thử lại nào!';
    els.resultMessage.textContent = reason === 'fire'
      ? `Mario bị boss thiêu mất ${MARIO_MAX_HP} lần! Học thuộc hơn để tránh lửa nhé.`
      : 'Hết giờ rồi mà boss vẫn còn máu. Mình chơi lại để mạnh hơn nhé.';
  }

  const total = state.game.correct + state.game.wrong;
  const accuracy = total ? Math.round((state.game.correct / total) * 100) : 0;
  els.resultCorrect.textContent = state.game.correct;
  els.resultWrong.textContent = state.game.wrong;
  els.resultAccuracy.textContent = accuracy + '%';
  els.resultRemain.textContent = Math.max(0, Math.ceil(state.game.bossHp));
  openOverlay();
}

function openOverlay() {
  els.resultOverlay.classList.add('show');
}

function closeOverlay() {
  els.resultOverlay.classList.remove('show');
}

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
  const total = 64; // 8 tables × 8 multipliers (2-9)
  if (els.weakListCountText) {
    els.weakListCountText.textContent = count === 0
      ? 'Bé đã thành thạo tất cả!'
      : `${count} / ${total} phép tính còn cần luyện`;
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
      streakHtml += i < streak ? '✅' : '⬜';
    }
    tr.innerHTML = `
      <td><strong>${a} × ${b}</strong> = ${a * b}</td>
      <td><span class="wl-streak">${streakHtml}</span></td>
      <td><button class="wl-delete-btn" title="Xóa khỏi danh sách">✕</button></td>
    `;
    tr.querySelector('.wl-delete-btn').addEventListener('click', () => deleteWeakEntry(key));
    els.weakListTableBody.appendChild(tr);
  });
}

function renderReport() {
  const rows = Object.values(state.db.questions).map(q => {
    const seen = Number(q.seen || 0);
    const correct = Number(q.correct || 0);
    const wrong = Number(q.wrong || 0);
    const avgMs = seen ? q.totalTimeMs / seen : 0;
    const accuracy = seen ? correct / seen : 0;
    const weakness = (wrong * 4) + (q.slow || 0) * 2 + (1 - accuracy) * 5 + (avgMs > SLOW_THRESHOLD_MS ? 3 : 0);
    return {
      ...q,
      seen,
      correct,
      wrong,
      avgMs,
      accuracy,
      weakness: +weakness.toFixed(1),
    };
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
    <div class="summary-box">Tổng trận<strong>${state.db.totalSessions}</strong></div>
    <div class="summary-box">Phép tính đã học<strong>${totalQuestions}</strong></div>
    <div class="summary-box">Độ chính xác<strong>${overallAccuracy}%</strong></div>
    <div class="summary-box">TB thời gian<strong>${formatMs(avgTime)}</strong></div>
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
      <td><strong>${row.a} × ${row.b}</strong> = ${row.answer}</td>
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
  if (row.wrong >= 4 || row.accuracy < 0.55) return 'Cần luyện gấp';
  if (row.avgMs >= SLOW_THRESHOLD_MS || row.slow >= 3) return 'Còn chậm';
  if (row.wrong >= 1) return 'Cần ôn thêm';
  return 'Ổn';
}

function refreshStorageStatus() {
  const count = Object.keys(state.db.questions).length;
  els.storageCountTag.textContent = `${count} phép tính`;
  const latest = state.db.updatedAt ? new Date(state.db.updatedAt).toLocaleString('vi-VN') : '-';
  els.storageStatus.textContent = `Cập nhật: ${latest}`;
}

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
      alert('Import dữ liệu thành công!');
    } catch (err) {
      console.error(err);
      alert('File JSON không hợp lệ.');
    }
  };
  reader.readAsText(file, 'utf-8');
}

function clearHistory() {
  const ok = confirm('Bạn có chắc muốn xóa toàn bộ lịch sử học tập không?');
  if (!ok) return;
  state.db = createEmptyDb();
  saveDb();
  renderReport();
  renderWeakList();
}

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
  enterBtn.textContent = 'Bắn!';
  enterBtn.className = 'shoot';
  enterBtn.addEventListener('click', handleSubmit);
  els.numberPad.appendChild(enterBtn);
}

function wireEvents() {
  document.getElementById('goMenuBtn').addEventListener('click', () => { screen('menu'); closeOverlay(); });
  document.getElementById('goGameBtn').addEventListener('click', () => { screen('game'); closeOverlay(); });
  document.getElementById('goReportBtn').addEventListener('click', () => { screen('report'); closeOverlay(); });
  document.getElementById('goWeakListBtn').addEventListener('click', () => { screen('weakList'); closeOverlay(); });
  document.getElementById('goReportFromMenuBtn').addEventListener('click', () => screen('report'));
  document.getElementById('startGameBtn').addEventListener('click', startGame);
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
    if (!confirm('Reset danh sách cần ôn? Tất cả phép tính 2×2 đến 9×9 sẽ được thêm lại.')) return;
    resetWeakList();
    saveDb();
    renderWeakList();
    refreshWeakListInfo();
  });
  document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);
  document.getElementById('exportBtn').addEventListener('click', exportData);
  els.importFileInput.addEventListener('change', (e) => importData(e.target.files[0]));
  document.getElementById('playAgainBtn').addEventListener('click', startGame);
  document.getElementById('viewReportAfterGameBtn').addEventListener('click', () => { closeOverlay(); screen('report'); });
  document.getElementById('backToMenuAfterGameBtn').addEventListener('click', () => { closeOverlay(); screen('menu'); });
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
  ['click', 'touchstart', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => ensureAudio(), { once: true, passive: true });
  });
}

function init() {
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
