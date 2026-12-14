/**
 * ╔═══════════════════════════════════════════════════════════╗
 * ║         ROYALE SUITE — UNIFIED CLIENT CONTROLLER          ║
 * ║   Ludo Royale • Snakes & Ladders • Royal Chess            ║
 * ╚═══════════════════════════════════════════════════════════╝
 */

// ─── HYDRATE SVG ICONS ────────────────────────────────────
function hydrateIcons(root = document) {
  if (!window.RoyaleIcons) return;
  root.querySelectorAll('[data-icon]').forEach(el => {
    const key = el.getAttribute('data-icon');
    if (window.RoyaleIcons[key]) el.innerHTML = window.RoyaleIcons[key];
  });
}
hydrateIcons();

// ─── LIGHT / DARK UI THEME ENGINE ─────────────────────────
function applyUiTheme(theme) {
  const mode = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', mode);
  try { localStorage.setItem('royale_ui_theme', mode); } catch (e) {}

  const nextIcon = mode === 'light' ? 'moon' : 'sun';
  const nextLabel = mode === 'light' ? 'Dark' : 'Light';
  const nextTitle = mode === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme';

  document.querySelectorAll('.btn-theme-toggle').forEach(btn => {
    btn.title = nextTitle;
    const slot = btn.querySelector('.theme-ico-slot') || btn;
    slot.setAttribute('data-icon', nextIcon);
    if (window.RoyaleIcons?.[nextIcon]) slot.innerHTML = window.RoyaleIcons[nextIcon];
    const lbl = btn.querySelector('.theme-label-text');
    if (lbl) lbl.textContent = nextLabel;
  });
}

function toggleUiTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyUiTheme(current === 'light' ? 'dark' : 'light');
}

document.querySelectorAll('.btn-theme-toggle').forEach(btn => {
  btn.addEventListener('click', toggleUiTheme);
});
try {
  applyUiTheme(localStorage.getItem('royale_ui_theme') || 'dark');
} catch (e) {
  applyUiTheme('dark');
}

// ═══════════════════════════════════════════════════════════
// 0. SOUND EFFECTS ENGINE (Web Audio API)
// ═══════════════════════════════════════════════════════════

const SFX = {
  ctx: null,
  enabled: true,

  init() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this.enabled = false;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  tone(freq, dur = 0.1, type = 'sine', vol = 0.14) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch (e) {}
  },

  diceRoll() {
    this.init();
    for (let i = 0; i < 8; i++) {
      setTimeout(() => this.tone(220 + Math.random() * 340, 0.04, 'triangle', 0.07), i * 58);
    }
  },
  diceResult(value) {
    this.init();
    this.tone(160, 0.11, 'triangle', 0.18);
    if (value === 6) {
      setTimeout(() => this.tone(523, 0.1, 'sine', 0.14), 90);
      setTimeout(() => this.tone(659, 0.1, 'sine', 0.14), 180);
      setTimeout(() => this.tone(784, 0.15, 'sine', 0.16), 270);
    }
  },
  pawnMove() {
    this.init();
    this.tone(440, 0.055, 'sine', 0.11);
    setTimeout(() => this.tone(520, 0.055, 'sine', 0.09), 55);
  },
  pawnEnter() {
    this.init();
    this.tone(330, 0.08, 'triangle', 0.11);
    setTimeout(() => this.tone(440, 0.08, 'triangle', 0.11), 80);
    setTimeout(() => this.tone(550, 0.1, 'triangle', 0.13), 160);
  },
  capture() {
    this.init();
    this.tone(180, 0.14, 'triangle', 0.15);
    setTimeout(() => this.tone(120, 0.18, 'triangle', 0.14), 100);
    setTimeout(() => this.tone(340, 0.1, 'sine', 0.14), 240);
  },
  finish() {
    this.init();
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.15, 'sine', 0.14), i * 110));
  },
  ladderClimb() {
    this.init();
    [392, 440, 494, 587, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.09, 'sine', 0.12), i * 65));
  },
  snakeSlide() {
    this.init();
    [660, 560, 460, 360, 260, 180].forEach((f, i) => setTimeout(() => this.tone(f, 0.1, 'triangle', 0.11), i * 65));
  },
  _noiseBuffer: null,
  playNoiseSnap(freq = 1200, q = 2.2, dur = 0.025, vol = 0.22) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      if (!this._noiseBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 0.06);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        this._noiseBuffer = buf;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
    } catch (e) {}
  },
  chessWoodTap(startFreq = 290, endFreq = 125, dur = 0.044, vol = 0.24, snapFreq = 2350) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      // Primary hardwood resonance
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);

      // Secondary upper wood knock overtone
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(startFreq * 1.9, now);
      osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.8, now + 0.022);
      gain2.gain.setValueAtTime(vol * 0.42, now);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
      osc2.connect(gain2);
      gain2.connect(this.ctx.destination);
      osc2.start(now);
      osc2.stop(now + 0.025);

      this.playNoiseSnap(snapFreq, 3.0, 0.016, vol * 0.85);
    } catch (e) {}
  },
  chessMove() {
    this.init();
    this.chessWoodTap(295, 128, 0.042, 0.23, 2400);
  },
  chessCapture() {
    this.init();
    this.chessWoodTap(360, 140, 0.048, 0.28, 3050);
    setTimeout(() => this.playNoiseSnap(1650, 2.2, 0.02, 0.2), 28);
  },
  chessCastle() {
    this.init();
    this.chessWoodTap(285, 124, 0.04, 0.22, 2300);
    setTimeout(() => this.chessWoodTap(325, 136, 0.04, 0.21, 2600), 88);
  },
  chessPromote() {
    this.init();
    this.chessWoodTap(320, 135, 0.044, 0.24, 2700);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.14, 'sine', 0.085), 40 + i * 60);
    });
  },
  chessCheck() {
    this.init();
    this.chessWoodTap(315, 130, 0.044, 0.24, 2600);
    setTimeout(() => this.tone(783.99, 0.15, 'sine', 0.08), 28);
    setTimeout(() => this.tone(1174.66, 0.2, 'sine', 0.07), 92);
  },
  coachHint() {
    this.init();
    this.tone(659.25, 0.12, 'sine', 0.075);
    setTimeout(() => this.tone(987.77, 0.17, 'sine', 0.075), 80);
  },
  coachPraise() {
    this.init();
    this.tone(587.33, 0.11, 'sine', 0.055);
    setTimeout(() => this.tone(880, 0.16, 'sine', 0.055), 85);
  },
  coachAlert() {
    this.init();
    this.tone(369.99, 0.12, 'sine', 0.055);
    setTimeout(() => this.tone(277.18, 0.16, 'sine', 0.055), 95);
  },
  turnChange() { this.init(); this.tone(350, 0.07, 'sine', 0.07); },
  yourTurn() {
    this.init();
    this.tone(440, 0.1, 'sine', 0.12);
    setTimeout(() => this.tone(554, 0.12, 'sine', 0.14), 110);
  },
  extraTurn() {
    this.init();
    this.tone(500, 0.08, 'sine', 0.1);
    setTimeout(() => this.tone(620, 0.08, 'sine', 0.1), 90);
  },
  noMoves() {
    this.init();
    this.tone(210, 0.14, 'triangle', 0.09);
    setTimeout(() => this.tone(155, 0.18, 'triangle', 0.08), 140);
  },
  victory() {
    this.init();
    const notes = [523, 587, 659, 784, 880, 1047];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'sine', 0.12), i * 140));
  },
};
window.SFX = SFX;

// ═══════════════════════════════════════════════════════════
// 1. STATE & CONSTANTS
// ═══════════════════════════════════════════════════════════

const GAME_META = {
  ludo:   { title: 'Ludo Royale',      short: 'Ludo',   icon: 'gameLudo' },
  snakes: { title: 'Snakes & Ladders', short: 'Snakes', icon: 'gameSnakes' },
  chess:  { title: 'Royal Chess',      short: 'Chess',  icon: 'gameChess' },
};

const COLORS = window.LudoBoard.COLORS;
const PLAYER_COLORS = ['red', 'yellow', 'green', 'blue'];
const NS = 'http://www.w3.org/2000/svg';

const socket = io();

let playerId = localStorage.getItem('ludo_playerId');
if (!playerId) {
  playerId = 'user_' + Math.random().toString(36).slice(2, 11);
  localStorage.setItem('ludo_playerId', playerId);
}

let selectedGameType = 'ludo';
let selectedDifficulty = 'medium';
let selectedBotCount = 1;
let animating = false;

const GS = {
  gameType: 'ludo',
  myIndex: -1,
  myColor: null,
  mySide: null,
  myName: '',
  roomCode: '',
  isHost: false,
  players: [],
  tokens: null,
  positions: null,
  ladders: null,
  snakes: null,
  chess: null,
  currentTurn: -1,
  diceValue: null,
  validMoveTokens: [],
  rolling: false,
  isLocalGame: false,
  hasBots: false,
  animatingToken: null,
};

// ═══════════════════════════════════════════════════════════
// 2. TURN TIMER
// ═══════════════════════════════════════════════════════════

const turnTimer = { id: null, seconds: 0, max: 30 };

function startTurnTimer(seconds = 30) {
  clearTurnTimer();
  if (GS.gameType === 'chess') { hideTurnTimer(); return; }
  const isMyTurn = GS.currentTurn === GS.myIndex || GS.isLocalGame;
  if (!isMyTurn) { hideTurnTimer(); return; }

  turnTimer.seconds = seconds;
  turnTimer.max = seconds;

  const fill = document.getElementById('timerFill');
  const label = document.getElementById('timerLabel');
  if (fill) {
    fill.classList.remove('urgent');
    fill.style.transition = 'none';
    fill.style.width = '100%';
    void fill.offsetWidth;
    fill.style.transition = 'width 1s linear';
  }
  if (label) { label.textContent = `${seconds}s`; label.classList.remove('urgent'); }

  turnTimer.id = setInterval(() => {
    turnTimer.seconds--;
    const pct = Math.max(0, (turnTimer.seconds / turnTimer.max) * 100);
    if (fill) {
      fill.style.width = pct + '%';
      if (pct <= 20) fill.classList.add('urgent');
    }
    if (label) {
      label.textContent = `${turnTimer.seconds}s`;
      if (pct <= 20) label.classList.add('urgent');
    }
    if (turnTimer.seconds <= 0) {
      clearTurnTimer();
      if (!GS.diceValue && !GS.rolling && !animating) {
        triggerRoll();
      } else if (GS.gameType === 'ludo' && GS.validMoveTokens.length > 0 && !animating) {
        handleTokenClick(GS.validMoveTokens[0]);
      }
    }
  }, 1000);
}

function clearTurnTimer() {
  if (turnTimer.id) { clearInterval(turnTimer.id); turnTimer.id = null; }
  hideTurnTimer();
}

function hideTurnTimer() {
  const fill = document.getElementById('timerFill');
  const label = document.getElementById('timerLabel');
  if (fill) { fill.style.transition = 'none'; fill.style.width = '0%'; fill.classList.remove('urgent'); }
  if (label) { label.textContent = ''; label.classList.remove('urgent'); }
}

// ═══════════════════════════════════════════════════════════
// 3. UI HELPERS & STATS
// ═══════════════════════════════════════════════════════════

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const t = document.getElementById(`screen-${name}`);
  if (t) { t.classList.add('active'); requestAnimationFrame(() => t.style.opacity = 1); }
}

function showError(msg) {
  const e = document.getElementById('welcomeError');
  e.textContent = msg;
  e.classList.remove('hidden');
  setTimeout(() => e.classList.add('hidden'), 4000);
}

function showToast(msg) {
  const e = document.getElementById('toast');
  e.textContent = msg;
  e.classList.remove('hidden');
  clearTimeout(e._t);
  e._t = setTimeout(() => e.classList.add('hidden'), 3000);
}

function setMsg(msg, isHtml) {
  const e = document.getElementById('gameMessage');
  if (!e) return;
  e.classList.remove('my-turn-msg');
  if (isHtml) e.innerHTML = msg;
  else e.textContent = msg;
}

function setMyTurnMsg(msg) {
  const e = document.getElementById('gameMessage');
  if (!e) return;
  e.textContent = msg;
  e.classList.add('my-turn-msg');
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function flashCapture() {
  const flash = document.getElementById('captureFlash');
  if (!flash) return;
  flash.classList.remove('active');
  void flash.offsetWidth;
  flash.classList.add('active');
  setTimeout(() => flash.classList.remove('active'), 550);
}

function showExtraTurnBanner(reason) {
  const existing = document.getElementById('extraTurnBanner');
  if (existing) existing.remove();
  const banner = document.createElement('div');
  banner.id = 'extraTurnBanner';
  banner.className = 'extra-turn-banner';
  banner.textContent = reason || 'Bonus Turn!';
  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 1650);
}

function getStats() {
  try { return JSON.parse(localStorage.getItem('royale_stats') || '{"wins":0,"games":0}'); }
  catch (e) { return { wins: 0, games: 0 }; }
}
function saveStats(stats) {
  try { localStorage.setItem('royale_stats', JSON.stringify(stats)); } catch (e) {}
}
function recordGameResult(iWon, isDraw = false) {
  const s = getStats();
  s.games++;
  if (iWon && !isDraw) s.wins++;
  saveStats(s);
  return s;
}

function formatChessOutcomeReason(resultReason) {
  const reasons = {
    checkmate: 'Victory by Checkmate',
    stalemate: 'Draw by Stalemate',
    insufficient: 'Draw — Insufficient Material',
    threefold: 'Draw by Threefold Repetition',
    fiftyMove: 'Draw by 50-Move Rule',
    resign: 'Victory by Resignation',
    agreement: 'Draw by Mutual Agreement',
  };
  return reasons[resultReason] || 'Chess match complete';
}

function showChessResultOverlay(winnerName, winnerColor, winnerIndex, resultReason, gameState) {
  const overlay = document.getElementById('chessResultOverlay');
  if (!overlay) return;

  const isDraw = winnerIndex === 'draw';
  const iWon = !isDraw && (winnerIndex === GS.myIndex || GS.isLocalGame);
  const stats = recordGameResult(iWon, isDraw);

  const badge = document.getElementById('chessResultBadge');
  if (badge) {
    badge.className = `chess-result-badge ${isDraw ? 'draw' : (iWon ? 'win' : 'loss')}`;
    badge.innerHTML = window.RoyaleIcons?.[isDraw ? 'handshake' : 'trophy'] || '';
  }

  const titleEl = document.getElementById('chessResultTitle');
  if (titleEl) {
    titleEl.textContent = isDraw ? 'Match Drawn' : `${winnerName} Wins!`;
  }

  const subEl = document.getElementById('chessResultSub');
  if (subEl) subEl.textContent = formatChessOutcomeReason(resultReason);

  const metaEl = document.getElementById('chessResultMeta');
  if (metaEl) {
    const movesCount = Math.ceil((gameState?.moveHistory?.length || 0) / 2);
    const opening = gameState?.opening || 'Standard';
    const winRate = stats.games > 0 ? Math.round((stats.wins / stats.games) * 100) : 0;
    metaEl.innerHTML = `
      <span class="cr-chip"><strong>${movesCount}</strong> Moves</span>
      <span class="cr-chip">${esc(opening)}</span>
      <span class="cr-chip">Win Rate <strong>${winRate}%</strong></span>
    `;
  }

  const revBtn = document.getElementById('btnChessResultReview');
  if (revBtn) revBtn.classList.toggle('hidden', !lastFinishedChessMatch);

  document.getElementById('chessControlsArea')?.classList.add('hidden');
  const postBar = document.getElementById('chessPostGameBar');
  if (postBar) {
    postBar.classList.remove('hidden');
    document.getElementById('btnChessPostReview')?.classList.toggle('hidden', !lastFinishedChessMatch);
  }

  overlay.classList.remove('hidden');
}

function hideChessResultOverlay() {
  document.getElementById('chessResultOverlay')?.classList.add('hidden');
}

function showWinnerScreen(winnerName, winnerColor, winnerIndex, resultReason, gameState) {
  const isDraw = winnerIndex === 'draw';
  const iWon = !isDraw && (winnerIndex === GS.myIndex || GS.isLocalGame);
  const stats = recordGameResult(iWon, isDraw);

  const titleEl = document.getElementById('winnerTitle');
  titleEl.textContent = isDraw ? 'Match Drawn' : `${winnerName} Wins!`;
  titleEl.style.color = isDraw ? '#FDE68A' : (COLORS[winnerColor]?.lt || '#FDE68A');

  const sub = document.getElementById('winnerSubtitle');
  if (sub) {
    if (GS.gameType === 'chess') {
      sub.textContent = formatChessOutcomeReason(resultReason);
    } else if (GS.gameType === 'snakes') {
      sub.textContent = 'Reached Square 100!';
    } else {
      sub.textContent = 'All 4 tokens reached home!';
    }
  }

  const statsEl = document.getElementById('winnerStats');
  if (statsEl) {
    const winRate = stats.games > 0 ? Math.round((stats.wins / stats.games) * 100) : 0;
    const rateClass = winRate >= 60 ? 'win' : winRate >= 40 ? '' : 'loss';
    let extraRow = '';
    if (GS.gameType === 'snakes' && gameState?.stats) {
      const lCount = gameState.stats.ladders?.[winnerIndex] || 0;
      const sCount = gameState.stats.snakes?.[winnerIndex] || 0;
      extraRow = `<div class="stat-row"><span class="stat-label">Winner Climbs / Slides</span><span class="stat-value">${lCount} Ladders &bull; ${sCount} Snakes</span></div>`;
    } else if (GS.gameType === 'chess' && gameState?.moveHistory) {
      extraRow = `<div class="stat-row"><span class="stat-label">Total Plies Played</span><span class="stat-value">${gameState.moveHistory.length}</span></div>`;
    } else if (GS.gameType === 'ludo' && gameState?.stats?.captures && typeof winnerIndex === 'number') {
      extraRow = `<div class="stat-row"><span class="stat-label">Winner Captures</span><span class="stat-value">${gameState.stats.captures[winnerIndex] || 0}</span></div>`;
    }

    statsEl.innerHTML = `
      ${extraRow}
      <div class="stat-row"><span class="stat-label">Career Record</span><span class="stat-value">${stats.wins}W &mdash; ${stats.games - stats.wins}L</span></div>
      <div class="stat-row"><span class="stat-label">Win Rate</span><span class="stat-value ${rateClass}">${winRate}%</span></div>
    `;
  }
}

// ═══════════════════════════════════════════════════════════
// 4. ACTION QUEUE & LUDO ANIMATION
// ═══════════════════════════════════════════════════════════

const actionQueue = [];
let queueTimer = null;

function queueAction(action) {
  actionQueue.push(action);
  if (!queueTimer) {
    queueTimer = setInterval(() => {
      if (!animating && !GS.rolling && actionQueue.length > 0) {
        const nextAction = actionQueue.shift();
        nextAction();
      } else if (actionQueue.length === 0) {
        clearInterval(queueTimer);
        queueTimer = null;
      }
    }, 50);
  }
}

function animateLudoPawnSteps(color, playerIndex, tokenId, path, callback) {
  if (path.length === 0) { callback?.(); return; }
  animating = true;
  const group = document.getElementById('tokenGroup');
  if (!group) { animating = false; callback?.(); return; }

  const safetyTimeout = setTimeout(() => {
    animating = false;
    GS.animatingToken = null;
    document.getElementById('animPawn')?.remove();
    callback?.();
  }, 10000);

  const animGroup = document.createElementNS(NS, 'g');
  animGroup.setAttribute('id', 'animPawn');
  group.appendChild(animGroup);

  let step = 0;
  function nextStep() {
    if (step >= path.length) {
      clearTimeout(safetyTimeout);
      animGroup.remove();
      animating = false;
      GS.animatingToken = null;
      callback?.();
      return;
    }
    const [cx, cy] = path[step];
    animGroup.innerHTML = '';
    window.LudoBoard.drawToken(animGroup, cx, cy, color, false, tokenId, 1.08);
    SFX.tone(360 + step * 24, 0.03, 'triangle', 0.04);
    step++;
    setTimeout(nextStep, 210);
  }
  nextStep();
}

function handleTokenClick(tokenId) {
  if (GS.gameType !== 'ludo' || !GS.validMoveTokens.includes(tokenId) || animating) return;
  SFX.init();
  GS.validMoveTokens = [];
  renderBoardTokens();

  socket.emit('moveToken', { tokenId }, (res) => {
    if (!res?.success) showToast(res?.error || 'Invalid move');
  });
}

function handleChessMove(from, to, promotion) {
  if (GS.gameType !== 'chess') return;
  SFX.init();
  socket.emit('chessMove', { from, to, promotion }, (res) => {
    if (!res?.success) showToast(res?.error || 'Illegal move');
  });
}

function renderBoardTokens() {
  if (GS.gameType === 'ludo') {
    window.LudoBoard.renderTokens(GS, handleTokenClick);
  } else if (GS.gameType === 'snakes') {
    window.SnakesBoard.renderTokens(GS);
  }
}

// ═══════════════════════════════════════════════════════════
// 5. SOCKET EVENTS
// ═══════════════════════════════════════════════════════════

socket.on('connect', () => {
  if (GS.roomCode && GS.myName) {
    showToast('Reconnecting...');
    socket.emit('rejoinRoom', { roomCode: GS.roomCode, playerName: GS.myName, playerId }, (res) => {
      if (res && res.success) {
        hydrateFromRejoin(res);
        showToast('Reconnected!');
      }
    });
  }
});

socket.on('disconnect', () => {
  if (GS.roomCode) showToast('Connection lost... reconnecting...');
});

socket.on('playerJoined', ({ players, newPlayer, gameType }) => {
  GS.players = players;
  if (gameType) GS.gameType = gameType;
  updateLobbyPlayers(players);
  showToast(`${newPlayer} joined`);
});

socket.on('playerDisconnected', ({ playerIndex, name }) => {
  if (GS.players[playerIndex]) GS.players[playerIndex].connected = false;
  updateGamePlayers();
  showToast(`${name} disconnected`);
});

socket.on('gameStarted', ({ gameType, gameState: gs, players, currentTurn }) => {
  GS.gameType = gameType || gs.gameType || 'ludo';
  GS.players = players;
  GS.currentTurn = currentTurn;
  GS.diceValue = null;
  GS.validMoveTokens = [];
  GS.rolling = false;
  animating = false;

  if (GS.gameType === 'ludo') {
    GS.tokens = gs.tokens;
  } else if (GS.gameType === 'snakes') {
    GS.positions = gs.positions;
    GS.ladders = gs.ladders;
    GS.snakes = gs.snakes;
  } else if (GS.gameType === 'chess') {
    GS.chess = gs;
    const mySide = GS.isLocalGame ? 'w' : (GS.players[GS.myIndex]?.side || 'w');
    GS.mySide = mySide;
    GS.myColor = GS.players[GS.myIndex]?.color || GS.myColor;
    window.ChessBoard.resetSelection(mySide);
  }

  showScreen('game');
  initGameScreen();
});

socket.on('diceRolled', ({ value, playerIndex, validMoves, threeSixes }) => {
  GS.diceValue = value;
  animateDice(value, () => {
    SFX.diceResult(value);
    if (threeSixes) {
      SFX.noMoves();
      clearTurnTimer();
      setMsg('Three 6s in a row — turn forfeited.');
      return;
    }

    if (GS.gameType === 'ludo') {
      if (playerIndex === GS.myIndex || GS.isLocalGame) {
        GS.validMoveTokens = validMoves || [];
        if (validMoves.length === 0) {
          SFX.noMoves();
          clearTurnTimer();
          setMsg(`Rolled ${value} — no legal moves.`);
        } else {
          // Check if all valid moves are identical 'enter' from home or only 1 token
          const myTokens = GS.tokens[playerIndex];
          const allHomeEnter = validMoves.length > 0 && validMoves.every(id => myTokens[id]?.state === 'home');
          if (validMoves.length === 1 || allHomeEnter) {
            clearTurnTimer();
            setMyTurnMsg(`Rolled ${value}! Advancing...`);
            setTimeout(() => handleTokenClick(validMoves[0]), 360);
          } else {
            startTurnTimer(18);
            setMyTurnMsg(value === 6 ? 'Rolled 6! Select a highlighted piece.' : `Rolled ${value}! Select a highlighted piece.`);
          }
        }
      } else {
        const name = GS.players[playerIndex]?.name || 'Player';
        setMsg(`${name} rolled ${value}`);
      }
      renderBoardTokens();
    }
  });
});

socket.on('snakesMoved', ({ value, playerIndex, transition, gameState: gs }) => {
  clearTurnTimer();
  const pName = GS.players[playerIndex]?.name || 'Player';
  GS.diceValue = value;

  animateDice(value, () => {
    SFX.diceResult(value);
    if (transition.overshoot) {
      SFX.noMoves();
      setMsg(`${pName} rolled ${value} — needs exact ${100 - transition.from} to finish.`);
      GS.positions = gs.positions;
      renderBoardTokens();
      return;
    }

    const jumpNote = transition.jump
      ? (transition.jump.type === 'ladder' ? ` (Ladder to ${transition.to})` : ` (Snake to ${transition.to})`)
      : '';
    setMsg(`${pName} rolled ${value} → Square ${transition.walkedTo}${jumpNote}`);

    animating = true;
    window.SnakesBoard.renderTokens(GS, playerIndex);
    window.SnakesBoard.animateTransition(GS, playerIndex, transition, () => {
      animating = false;
      GS.positions = gs.positions;
      window.SnakesBoard.renderTokens(GS);
      updateGamePlayers();
    });
  });
});

socket.on('tokenMoved', ({ playerIndex, tokenId, move, captured, gameState: gs }) => {
  queueAction(() => {
    clearTurnTimer();
    const oldTokens = GS.tokens ? JSON.parse(JSON.stringify(GS.tokens)) : null;
    const playerColor = GS.players[playerIndex]?.color;

    let path = [];
    if (oldTokens && playerColor && move) {
      try {
        path = window.LudoBoard.computeMovePath(playerColor, playerIndex, tokenId, oldTokens, gs.tokens, move);
      } catch (e) {
        path = [];
      }
    }

    if (captured) {
      SFX.capture();
      flashCapture();
      const capName = GS.players[captured.playerIndex]?.name || 'Opponent';
      const toast = document.getElementById('toast');
      if (toast) toast.className = 'toast toast-capture';
      showToast(`Captured ${capName}'s piece!`);
      setTimeout(() => { if (toast) toast.className = 'toast'; }, 3000);
    } else if (move?.type === 'finish') {
      SFX.finish();
    } else if (move?.type === 'enter') {
      SFX.pawnEnter();
    }

    if (path.length > 1) {
      GS.animatingToken = { pi: playerIndex, ti: tokenId };
      GS.tokens = gs.tokens;
      GS.validMoveTokens = [];
      renderBoardTokens();

      animateLudoPawnSteps(playerColor, playerIndex, tokenId, path, () => {
        GS.animatingToken = null;
        if (!captured && move?.type !== 'finish' && move?.type !== 'enter') SFX.pawnMove();
        renderBoardTokens();
        updateGamePlayers();
      });
    } else {
      if (!captured && move?.type !== 'finish' && move?.type !== 'enter') SFX.pawnMove();
      GS.tokens = gs.tokens;
      GS.validMoveTokens = [];
      renderBoardTokens();
      updateGamePlayers();
    }
  });
});

socket.on('chessMoved', ({ playerIndex, move, san, isUndo, gameState: gs }) => {
  GS.chess = gs;
  GS.currentTurn = gs.currentTurn;
  window.ChessBoard.clearHintArrow();

  if (isUndo) {
    window.ChessBoard.resetSelection(null);
    SFX.turnChange();
  } else if (gs.inCheck) {
    SFX.chessCheck();
  } else if (move?.promotion) {
    SFX.chessPromote();
  } else if (move?.castle) {
    SFX.chessCastle();
  } else if (move?.captured) {
    SFX.chessCapture();
  } else {
    SFX.chessMove();
  }

  updateGamePlayers();
  window.ChessBoard.render(GS, handleChessMove);
  updateChessTurnMessage();

  if (isUndo && window._pendingCoachFix) {
    const fix = window._pendingCoachFix;
    window._pendingCoachFix = null;
    if (fix.from && fix.to) {
      window.ChessBoard.setHintArrow(fix.from, fix.to, 'rgba(115, 165, 58, 0.92)');
      window.ChessBoard.speakCoachText?.(`fix-${Date.now()}`, `Let's try ${fix.san} instead.`);
    }
  } else if (!isUndo && (GS.hasBots || GS.isLocalGame) && playerIndex === GS.myIndex && gs.coachNote) {
    const q = gs.coachNote.quality;
    if (q === 'Best' || q === 'Brilliant') setTimeout(() => SFX.coachPraise(), 140);
    else if (q === 'Mistake' || q === 'Blunder') setTimeout(() => SFX.coachAlert(), 140);
  }
});

socket.on('chessDrawOffered', ({ fromIndex, fromName }) => {
  if (fromIndex === GS.myIndex) {
    showToast('Draw offer sent');
    return;
  }
  const banner = document.getElementById('drawOfferBanner');
  const txt = document.getElementById('drawOfferText');
  if (banner && txt) {
    txt.textContent = `${fromName} offers a draw.`;
    banner.classList.remove('hidden');
  }
});

socket.on('chessDrawDeclined', ({ byName }) => {
  showToast(`${byName} declined the draw`);
});

socket.on('extraTurn', ({ playerIndex, reason }) => {
  queueAction(() => {
    GS.diceValue = null;
    GS.validMoveTokens = [];
    GS.rolling = false;
    updateDice(null);
    SFX.extraTurn();
    showExtraTurnBanner(reason || 'Bonus Turn!');

    if (playerIndex === GS.myIndex || GS.isLocalGame) {
      setMyTurnMsg('Bonus roll! Roll again.');
      enableDice();
      startTurnTimer(20);
    } else {
      const name = GS.players[playerIndex]?.name || 'Player';
      setMsg(`${name} earned a bonus roll`);
    }
    renderBoardTokens();
  });
});

socket.on('autoReroll', ({ playerIndex, attempt, previousValue }) => {
  queueAction(() => {
    const p = GS.players[playerIndex];
    const name = p?.name || 'Player';
    const isMe = playerIndex === GS.myIndex || GS.isLocalGame;

    GS.rolling = false;
    GS.diceValue = null;
    updateDice(null);

    if (isMe) {
      setMyTurnMsg(`Rolled ${previousValue} — Attempt ${attempt}/3`);
      setTimeout(() => {
        enableDice();
        triggerRoll();
      }, 550);
    } else {
      setMsg(`${name} rolled ${previousValue} — Attempt ${attempt}/3`);
    }
  });
});

socket.on('turnChanged', ({ currentTurn, gameState: gs }) => {
  queueAction(() => {
    GS.currentTurn = currentTurn;
    if (GS.gameType === 'ludo') GS.tokens = gs.tokens;
    if (GS.gameType === 'snakes') GS.positions = gs.positions;
    GS.diceValue = null;
    GS.validMoveTokens = [];
    GS.rolling = false;

    updateGamePlayers();
    updateDice(null);
    renderBoardTokens();

    const p = GS.players[currentTurn];
    updateBoardFrameColor(p?.color || null);

    if (currentTurn === GS.myIndex || GS.isLocalGame) {
      SFX.yourTurn();
      const colorName = (p?.color || 'Your').replace(/^\w/, c => c.toUpperCase());
      setMyTurnMsg(GS.isLocalGame ? `${colorName}'s turn — Roll dice` : 'Your turn — Roll dice');
      enableDice();
      if (navigator.vibrate) navigator.vibrate([70, 35, 70]);
      startTurnTimer(30);
    } else {
      SFX.turnChange();
      clearTurnTimer();
      if (p?.isBot) {
        setMsg(`${esc(p.name)} calculating<span class="bot-dots"><span class="bot-dot"></span><span class="bot-dot"></span><span class="bot-dot"></span></span>`, true);
      } else {
        setMsg(`${p?.name || 'Opponent'}'s turn...`);
      }
      disableDice();
    }

    if (GS.gameType === 'ludo') {
      document.querySelectorAll('.home-base-group').forEach(g => g.classList.remove('base-active'));
      if (p?.color) document.getElementById(`base-${p.color}`)?.classList.add('base-active');
    }
  });
});

let lastFinishedChessMatch = null;

socket.on('gameOver', ({ winner, winnerName, winnerColor, resultReason, gameState }) => {
  queueAction(() => {
    SFX.victory();
    clearTurnTimer();
    clearSession();
    document.getElementById('drawOfferBanner')?.classList.add('hidden');

    if (GS.gameType === 'chess' && gameState?.moveHistory?.length > 0) {
      const whiteP = GS.players.find(p => p.side === 'w') || GS.players[0];
      const blackP = GS.players.find(p => p.side === 'b') || GS.players[1];
      const resultLabel = winner === 'draw' ? '1/2-1/2' : (GS.players[winner]?.side === 'w' ? '1 - 0' : '0 - 1');
      const resultTag = winner === 'draw' ? 'good' : (winner === GS.myIndex ? 'best' : 'blunder');
      lastFinishedChessMatch = {
        moves: gameState.moveHistory,
        players: GS.players,
        title: `${whiteP?.name || 'White'} vs ${blackP?.name || 'Black'}`,
      };
      window.ChessStudio?.recordMatchToHistory({
        whiteName: whiteP?.name || 'White',
        blackName: blackP?.name || 'Black',
        resultLabel,
        resultTag,
        reason: resultReason || '',
        moves: gameState.moveHistory,
      });
    } else {
      lastFinishedChessMatch = null;
    }

    const revBtn = document.getElementById('btnReviewWinnerGame');
    if (revBtn) revBtn.classList.toggle('hidden', !lastFinishedChessMatch);

    if (GS.gameType === 'chess') {
      if (gameState) GS.chess = gameState;
      updateGamePlayers();
      window.ChessBoard.render(GS, handleChessMove);
      updateChessTurnMessage();
      showChessResultOverlay(winnerName, winnerColor, winner, resultReason, gameState);
      return;
    }

    showScreen('winner');
    showWinnerScreen(winnerName, winnerColor, winner, resultReason, gameState);
    startConfetti();
  });
});

socket.on('chatMessage', ({ name, color, message }) => {
  addChatMsg(name, color, message);
});

// ═══════════════════════════════════════════════════════════
// 6. GAME HUB / WELCOME SCREEN LOGIC
// ═══════════════════════════════════════════════════════════

// Particles
(function () {
  const c = document.getElementById('particles');
  if (!c) return;
  const cols = ['#F59E0B', '#D4AF37', '#3B82F6', '#10B981'];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.background = cols[Math.floor(Math.random() * cols.length)];
    p.style.animationDelay = Math.random() * 9 + 's';
    p.style.animationDuration = (7 + Math.random() * 6) + 's';
    c.appendChild(p);
  }
})();

let selectedCoachElo = '1200';
let selectedHubMode = 'bot';

const HUB_MODE_SECTIONS = {
  bot: 'botSection',
  coach: 'coachSection',
  online: 'onlineSection',
  local: 'localSection',
};

function setHubModeTab(mode) {
  const targetMode = HUB_MODE_SECTIONS[mode] ? mode : 'bot';
  if (targetMode === 'coach' && selectedGameType !== 'chess') return;
  selectedHubMode = targetMode;

  document.querySelectorAll('#hubModeTabs .hub-mode-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.mode === targetMode);
  });
  Object.entries(HUB_MODE_SECTIONS).forEach(([key, secId]) => {
    document.getElementById(secId)?.classList.toggle('hidden', key !== targetMode);
  });
}

function syncHubForGameType() {
  const isChess = selectedGameType === 'chess';
  document.getElementById('hostColorGroup').classList.toggle('hidden', isChess);
  document.getElementById('hostSideGroup').classList.toggle('hidden', !isChess);
  document.getElementById('botCountRow').classList.toggle('hidden', isChess);
  document.getElementById('localColorsWrap').classList.toggle('hidden', isChess);
  document.getElementById('localChessHint').classList.toggle('hidden', !isChess);
  document.getElementById('chessTrainingRow')?.classList.toggle('hidden', !isChess);
  document.getElementById('tabModeCoach')?.classList.toggle('hidden', !isChess);

  const summary = document.getElementById('botModeSummary');
  if (summary) {
    summary.textContent = isChess
      ? 'Challenge the server Chess AI engine (1v1).'
      : 'Instant single-player match against server bots.';
  }
  if (!isChess && selectedHubMode === 'coach') setHubModeTab('bot');
}

document.querySelectorAll('#hubModeTabs .hub-mode-tab').forEach(tab => {
  tab.addEventListener('click', () => setHubModeTab(tab.dataset.mode));
});
syncHubForGameType();
setHubModeTab('bot');

window.showToast = showToast;
window.ChessStudio?.bindEvents(socket, showScreen);

document.getElementById('btnOpenPuzzles')?.addEventListener('click', () => {
  SFX.init();
  window.ChessStudio?.openPuzzles(socket, showScreen);
});

document.getElementById('btnOpenHubLessons')?.addEventListener('click', () => {
  SFX.init();
  renderAcademyTopic('openings');
  document.getElementById('academyModal')?.classList.remove('hidden');
});

document.getElementById('btnOpenAnalyzer')?.addEventListener('click', () => {
  SFX.init();
  window.ChessStudio?.openAnalyzer(socket, showScreen, null);
});

document.getElementById('btnReviewWinnerGame')?.addEventListener('click', () => {
  SFX.init();
  if (lastFinishedChessMatch) {
    window.ChessStudio?.openAnalyzer(socket, showScreen, lastFinishedChessMatch, 'welcome');
  }
});

function openFinishedChessReview() {
  SFX.init();
  if (!lastFinishedChessMatch) {
    showToast('No finished moves recorded yet.');
    return;
  }
  hideChessResultOverlay();
  window.ChessStudio?.openAnalyzer(socket, showScreen, lastFinishedChessMatch, 'game');
}

document.getElementById('btnCloseChessResult')?.addEventListener('click', hideChessResultOverlay);
document.getElementById('chessResultOverlay')?.addEventListener('click', (e) => {
  if (e.target?.id === 'chessResultOverlay') hideChessResultOverlay();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('chessResultOverlay')?.classList.contains('hidden')) {
    hideChessResultOverlay();
  }
});
document.getElementById('btnChessResultReview')?.addEventListener('click', openFinishedChessReview);
document.getElementById('btnChessPostReview')?.addEventListener('click', openFinishedChessReview);
document.getElementById('btnChessPostResult')?.addEventListener('click', () => {
  document.getElementById('chessResultOverlay')?.classList.remove('hidden');
});
document.getElementById('btnChessPostFlip')?.addEventListener('click', () => {
  if (GS.gameType === 'chess') window.ChessBoard.flipBoard(GS, handleChessMove);
});
document.getElementById('btnChessResultRematch')?.addEventListener('click', () => {
  hideChessResultOverlay();
  socket.emit('rematch', null, (r) => { if (!r?.success) showToast('Failed to start rematch.'); });
});
document.getElementById('btnChessPostRematch')?.addEventListener('click', () => {
  hideChessResultOverlay();
  socket.emit('rematch', null, (r) => { if (!r?.success) showToast('Failed to start rematch.'); });
});
document.getElementById('btnChessResultHub')?.addEventListener('click', () => { clearSession(); window.location.href = '/'; });

document.querySelectorAll('#gameSelector .game-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#gameSelector .game-tab').forEach(t => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    selectedGameType = tab.dataset.game;
    syncHubForGameType();
  });
});

document.querySelectorAll('#hostColorPicker .color-opt').forEach(opt => {
  const selectColor = () => {
    document.querySelectorAll('#hostColorPicker .color-opt').forEach(o => {
      o.classList.remove('selected');
      o.setAttribute('aria-pressed', 'false');
    });
    opt.classList.add('selected');
    opt.setAttribute('aria-pressed', 'true');
  };
  opt.addEventListener('click', selectColor);
  opt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectColor();
    }
  });
});

document.querySelectorAll('#hostSidePicker .side-opt').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('#hostSidePicker .side-opt').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
  });
});

document.querySelectorAll('#localColorPicker .color-opt').forEach(opt => {
  const toggleLocalColor = () => {
    opt.classList.toggle('selected');
    const selected = document.querySelectorAll('#localColorPicker .color-opt.selected');
    if (selected.length < 2) opt.classList.add('selected');
    document.querySelectorAll('#localColorPicker .color-opt').forEach(o => {
      o.setAttribute('aria-pressed', o.classList.contains('selected') ? 'true' : 'false');
    });
  };
  opt.addEventListener('click', toggleLocalColor);
  opt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleLocalColor();
    }
  });
});

document.querySelectorAll('#botCountPicker .pill-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#botCountPicker .pill-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedBotCount = Number(btn.dataset.bots) || 1;
  });
});

document.querySelectorAll('.btn-bot-diff').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn-bot-diff').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedDifficulty = btn.dataset.diff;
  });
});

document.querySelectorAll('#coachTierPicker .coach-tier-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#coachTierPicker .coach-tier-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedCoachElo = btn.dataset.elo || '1200';
  });
});

document.getElementById('btnStartCoach')?.addEventListener('click', () => {
  SFX.init();
  const name = document.getElementById('playerName').value.trim() || 'Player';
  const { hostColor, hostSide } = getHostSelections();

  GS.myName = name;
  GS.isHost = true;
  GS.isLocalGame = false;
  GS.hasBots = true;

  socket.emit('createBotGame', {
    playerName: name,
    botCount: 1,
    difficulty: selectedCoachElo,
    hostColor,
    hostSide,
    gameType: 'chess',
    isCoachMode: true,
    playerId,
  }, (r) => {
    if (r.success) {
      GS.gameType = r.gameType;
      GS.myIndex = r.playerIndex;
      GS.myColor = r.color;
      GS.mySide = r.side;
      GS.roomCode = r.roomCode;
      GS.players = r.players;
      saveSession();
    } else showError(r.error || 'Failed to start Coach match.');
  });
});

function getHostSelections() {
  const hostColorEl = document.querySelector('#hostColorPicker .color-opt.selected');
  const hostSideEl = document.querySelector('#hostSidePicker .side-opt.selected');
  return {
    hostColor: hostColorEl ? hostColorEl.dataset.color : 'red',
    hostSide: hostSideEl ? hostSideEl.dataset.side : 'w',
  };
}

document.getElementById('btnCreateRoom').addEventListener('click', () => {
  SFX.init();
  const name = document.getElementById('playerName').value.trim() || 'Player';
  const { hostColor, hostSide } = getHostSelections();

  GS.myName = name;
  GS.isHost = true;
  GS.isLocalGame = false;
  GS.hasBots = false;

  socket.emit('createRoom', {
    playerName: name, hostColor, hostSide, gameType: selectedGameType, playerId,
  }, (r) => {
    if (r.success) {
      GS.gameType = r.gameType;
      GS.myIndex = r.playerIndex;
      GS.myColor = r.color;
      GS.mySide = r.side;
      GS.roomCode = r.roomCode;
      GS.players = r.players;
      document.getElementById('lobbyRoomCode').textContent = r.roomCode;
      updateLobbyBadge();
      updateLobbyPlayers(r.players);
      showScreen('lobby');
      document.getElementById('btnStartGame').classList.remove('hidden');
      saveSession();
    } else showError(r.error || 'Failed to create room.');
  });
});

document.getElementById('btnJoinRoom').addEventListener('click', () => {
  SFX.init();
  const name = document.getElementById('playerName').value.trim() || 'Guest';
  const code = document.getElementById('roomCodeInput').value.trim();
  if (!code || code.length < 4) return showError('Enter a valid 4+ character room code.');

  GS.myName = name;
  GS.isHost = false;
  GS.isLocalGame = false;
  GS.hasBots = false;

  socket.emit('joinRoom', { roomCode: code, playerName: name, playerId }, (r) => {
    if (r.success) {
      GS.gameType = r.gameType || 'ludo';
      GS.myIndex = r.playerIndex;
      GS.myColor = r.color;
      GS.mySide = r.side;
      GS.roomCode = r.roomCode;
      GS.players = r.players;
      document.getElementById('lobbyRoomCode').textContent = r.roomCode;
      updateLobbyBadge();
      updateLobbyPlayers(r.players);
      showScreen('lobby');
      document.getElementById('btnStartGame').classList.add('hidden');
      document.getElementById('lobbyStatus').textContent = 'Waiting for host to launch match...';
      saveSession();
    } else showError(r.error || 'Failed to join room.');
  });
});

document.getElementById('btnStartBot').addEventListener('click', () => {
  SFX.init();
  const name = document.getElementById('playerName').value.trim() || 'Player';
  const { hostColor, hostSide } = getHostSelections();

  GS.myName = name;
  GS.isHost = true;
  GS.isLocalGame = false;
  GS.hasBots = true;

  socket.emit('createBotGame', {
    playerName: name,
    botCount: selectedGameType === 'chess' ? 1 : selectedBotCount,
    difficulty: selectedDifficulty,
    hostColor,
    hostSide,
    gameType: selectedGameType,
    playerId,
  }, (r) => {
    if (r.success) {
      GS.gameType = r.gameType;
      GS.myIndex = r.playerIndex;
      GS.myColor = r.color;
      GS.mySide = r.side;
      GS.roomCode = r.roomCode;
      GS.players = r.players;
      saveSession();
    } else showError(r.error || 'Failed to launch AI match.');
  });
});

document.getElementById('btnStartLocal').addEventListener('click', () => {
  SFX.init();
  const name = document.getElementById('playerName').value.trim() || 'Player 1';
  const selectedColors = Array.from(document.querySelectorAll('#localColorPicker .color-opt.selected')).map(el => el.dataset.color);
  if (selectedGameType !== 'chess' && selectedColors.length < 2) {
    return showError('Select at least 2 colors.');
  }

  GS.myName = name;
  GS.isHost = true;
  GS.isLocalGame = true;
  GS.hasBots = false;

  socket.emit('createLocalGame', {
    playerName: name,
    colors: selectedColors,
    gameType: selectedGameType,
    playerId,
  }, (r) => {
    if (r.success) {
      GS.gameType = r.gameType;
      GS.myIndex = 0;
      GS.myColor = r.color;
      GS.mySide = r.side;
      GS.roomCode = r.roomCode;
      GS.players = r.players;
      saveSession();
    } else showError(r.error || 'Failed to start local match.');
  });
});

document.getElementById('playerName').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const startId = selectedHubMode === 'coach'
    ? 'btnStartCoach'
    : selectedHubMode === 'online'
      ? 'btnCreateRoom'
      : selectedHubMode === 'local'
        ? 'btnStartLocal'
        : 'btnStartBot';
  document.getElementById(startId)?.click();
});
document.getElementById('roomCodeInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btnJoinRoom').click();
});

// ═══════════════════════════════════════════════════════════
// 7. LOBBY SCREEN
// ═══════════════════════════════════════════════════════════

function updateLobbyBadge() {
  const meta = GAME_META[GS.gameType] || GAME_META.ludo;
  const badge = document.getElementById('lobbyGameBadge');
  if (badge) {
    badge.innerHTML = `${window.RoyaleIcons[meta.icon]}<span>${meta.title}</span>`;
  }
}

function updateLobbyPlayers(players) {
  const isChess = GS.gameType === 'chess';
  const slots = document.querySelectorAll('#playerSlots .player-slot');
  slots.forEach((slot, i) => {
    if (isChess && i >= 2) {
      slot.classList.add('hidden');
      return;
    }
    slot.classList.remove('hidden');
    const avatar = slot.querySelector('.slot-avatar');
    const p = players[i];
    if (p) {
      slot.classList.add('joined');
      slot.querySelector('.slot-name').textContent = p.name;
      avatar.className = 'slot-avatar ' + (isChess ? (p.side === 'w' ? 'white' : 'black') : (p.color || 'red'));
    } else {
      slot.classList.remove('joined');
      slot.querySelector('.slot-name').textContent = 'Waiting...';
      avatar.className = 'slot-avatar ' + (isChess ? (i === 0 ? 'white' : 'black') : PLAYER_COLORS[i]);
    }
  });

  const btn = document.getElementById('btnStartGame');
  if (GS.isHost) {
    btn.disabled = players.length < 2;
    document.getElementById('lobbyStatus').textContent =
      players.length >= 2 ? `${players.length} players ready to begin.` : 'Waiting for at least 2 players...';
  }
}

document.getElementById('btnCopyCode').addEventListener('click', () => {
  const shareUrl = `${window.location.origin}?room=${GS.roomCode}`;
  if (navigator.clipboard) navigator.clipboard.writeText(shareUrl).then(() => showToast('Invite link copied!'));
});

document.getElementById('btnShareLink').addEventListener('click', () => {
  const shareUrl = `${window.location.origin}?room=${GS.roomCode}`;
  if (navigator.share) {
    navigator.share({ title: 'Royale Suite — Match Invite', text: 'Join my match:', url: shareUrl }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(shareUrl).then(() => showToast('Invite link copied!'));
  }
});

document.getElementById('btnStartGame').addEventListener('click', () => {
  socket.emit('startGame', null, (r) => { if (!r?.success) showToast(r?.error || 'Cannot start.'); });
});

// ═══════════════════════════════════════════════════════════
// 8. GAME ARENA INIT & RENDERING
// ═══════════════════════════════════════════════════════════

function syncGameResponsiveLayout() {
  const gameScreen = document.getElementById('screen-game');
  if (!gameScreen) return;

  const isMobile = window.innerWidth <= 780;
  const isChess = GS.gameType === 'chess';

  const layout = gameScreen.querySelector('.game-layout');
  const topbar = gameScreen.querySelector('.game-topbar');
  const controlsBar = document.getElementById('gameControlsBar');
  const utilBtns = document.getElementById('gameUtilityBtns');
  const playersEl = document.getElementById('gamePlayers');
  const mobileStrip = document.getElementById('mobilePlayersStrip');

  layout?.classList.toggle('mode-chess', isChess);

  // Place utility icons neatly inside topbar on Chess OR any mobile game so bottom dock stays clean
  if (utilBtns) {
    if ((isChess || isMobile) && topbar && utilBtns.parentElement !== topbar) {
      topbar.appendChild(utilBtns);
    } else if (!isChess && !isMobile && controlsBar && utilBtns.parentElement !== controlsBar) {
      controlsBar.appendChild(utilBtns);
    }
  }

  // On mobile Ludo & Snakes, show players in a dedicated horizontal strip right above the board
  if (playersEl && mobileStrip && topbar) {
    if (!isChess && isMobile) {
      if (playersEl.parentElement !== mobileStrip) mobileStrip.appendChild(playersEl);
      mobileStrip.classList.remove('hidden');
    } else {
      if (playersEl.parentElement !== topbar) topbar.appendChild(playersEl);
      mobileStrip.classList.add('hidden');
    }
  }
}

function initGameScreen() {
  clearTurnTimer();
  const isChess = GS.gameType === 'chess';

  syncGameResponsiveLayout();
  hideChessResultOverlay();

  document.getElementById('svgBoardWrapper').classList.toggle('hidden', isChess);
  document.getElementById('chessArena').classList.toggle('hidden', !isChess);
  document.getElementById('diceControlsArea').classList.toggle('hidden', isChess);
  document.getElementById('chessControlsArea').classList.toggle('hidden', !isChess);
  document.getElementById('chessPostGameBar')?.classList.add('hidden');
  document.getElementById('chessTopStatus')?.classList.toggle('hidden', !isChess);
  document.getElementById('btnChessDraw')?.classList.toggle('hidden', GS.hasBots || GS.isLocalGame);

  const meta = GAME_META[GS.gameType] || GAME_META.ludo;
  document.getElementById('gameModePillIcon').innerHTML = window.RoyaleIcons[meta.icon] || '';
  document.getElementById('gameModePillLabel').textContent = meta.short;

  const svg = document.getElementById('ludoBoard');

  if (GS.gameType === 'ludo') {
    window.LudoBoard.renderBoard(svg);
    updateGamePlayers();
    renderBoardTokens();
    const p = GS.players[GS.currentTurn];
    updateBoardFrameColor(p?.color || null);
    document.querySelectorAll('.home-base-group').forEach(g => g.classList.remove('base-active'));
    if (p?.color) document.getElementById(`base-${p.color}`)?.classList.add('base-active');
  } else if (GS.gameType === 'snakes') {
    window.SnakesBoard.renderBoard(svg, GS.ladders || {}, GS.snakes || {});
    updateGamePlayers();
    renderBoardTokens();
    updateBoardFrameColor(GS.players[GS.currentTurn]?.color || null);
  } else if (GS.gameType === 'chess') {
    updateBoardFrameColor(null);
    updateGamePlayers();
    const activeTheme = window.ChessBoard.getTheme();
    document.querySelectorAll('#chessThemePicker .theme-dot-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === activeTheme);
    });
    window.ChessBoard.render(GS, handleChessMove);
    updateChessTurnMessage();
    return;
  }

  const p = GS.players[GS.currentTurn];
  if (GS.currentTurn === GS.myIndex || GS.isLocalGame) {
    setMyTurnMsg('Your turn — Roll dice');
    enableDice();
    startTurnTimer(30);
  } else {
    if (p?.isBot) {
      setMsg(`${esc(p.name)} calculating<span class="bot-dots"><span class="bot-dot"></span><span class="bot-dot"></span><span class="bot-dot"></span></span>`, true);
    } else {
      setMsg(`${p?.name || 'Opponent'}'s turn...`);
    }
    disableDice();
  }
}

function updateChessTurnMessage() {
  if (!GS.chess) return;

  let htmlMsg;
  let isHtml = false;
  let highlight = false;

  if (GS.chess.winner !== null) {
    if (GS.chess.winner === 'draw') {
      htmlMsg = `Draw (${GS.chess.resultReason || 'Game Over'})`;
    } else {
      const winnerName = GS.players[GS.chess.winner]?.name || (GS.chess.winner === 0 ? 'White' : 'Black');
      const reasonWord = GS.chess.resultReason === 'resign' ? 'Resignation' : 'Checkmate';
      htmlMsg = `${reasonWord} • ${winnerName} Won`;
    }
  } else {
    const sideLabel = GS.chess.turn === 'w' ? 'White' : 'Black';
    const activeP = GS.players[GS.currentTurn];
    const isMyTurn = GS.isLocalGame || GS.currentTurn === GS.myIndex;
    const checkNote = GS.chess.inCheck ? ' • CHECK!' : '';

    if (activeP?.isBot && !isMyTurn) {
      htmlMsg = `${esc(activeP.name)} thinking<span class="bot-dots"><span class="bot-dot"></span><span class="bot-dot"></span><span class="bot-dot"></span></span>`;
      isHtml = true;
    } else if (isMyTurn) {
      htmlMsg = `${sideLabel} to move${checkNote}`;
      highlight = true;
    } else {
      htmlMsg = `${activeP?.name || sideLabel} to move${checkNote}`;
    }
  }

  if (isHtml) setMsg(htmlMsg, true);
  else if (highlight) setMyTurnMsg(htmlMsg);
  else setMsg(htmlMsg);

  [document.getElementById('chessTopStatus'), document.getElementById('chessFooterStatus')].forEach(el => {
    if (!el) return;
    if (isHtml) el.innerHTML = htmlMsg;
    else el.textContent = htmlMsg;
    el.classList.toggle('my-turn', highlight);
  });
}

function updateGamePlayers() {
  const c = document.getElementById('gamePlayers');
  if (!c) return;
  c.innerHTML = '';

  if (GS.gameType === 'ludo') {
    PLAYER_COLORS.forEach(color => {
      const txt = document.getElementById(`playerName-${color}`);
      const pill = document.getElementById(`playerNameBg-${color}`);
      if (txt) txt.textContent = '';
      if (pill) pill.style.opacity = '0';
    });
  }

  GS.players.forEach((p, i) => {
    if (GS.gameType === 'ludo' && p.color) {
      const boardText = document.getElementById(`playerName-${p.color}`);
      const pill = document.getElementById(`playerNameBg-${p.color}`);
      if (boardText) {
        boardText.textContent = p.name;
        boardText.style.opacity = p.connected === false ? '0.45' : '1';
      }
      if (pill) pill.style.opacity = p.connected === false ? '0.3' : '0.88';
    }

    const d = document.createElement('div');
    d.className = `gp-item ${i === GS.currentTurn ? 'active' : ''} ${p.connected === false ? 'disconnected' : ''}`;

    const dot = document.createElement('span');
    dot.className = 'gp-dot';
    if (GS.gameType === 'chess') {
      dot.style.background = p.side === 'w' ? '#F8FAFC' : '#1E293B';
    } else {
      dot.style.background = COLORS[p.color]?.bg || '#64748B';
    }

    const nm = document.createElement('span');
    nm.className = 'gp-name';
    nm.textContent = p.name + (i === GS.myIndex ? ' (You)' : '');

    d.appendChild(dot);
    d.appendChild(nm);

    if (GS.gameType === 'snakes' && Array.isArray(GS.positions)) {
      const sq = Number(GS.positions[i] || 0);
      const badge = document.createElement('span');
      badge.className = 'gp-progress';
      badge.textContent = sq > 0 ? `Sq ${sq}` : 'Start';
      d.appendChild(badge);
    } else if (GS.gameType === 'ludo' && Array.isArray(GS.tokens?.[i])) {
      const finCount = GS.tokens[i].filter(tk => tk.state === 'finished').length;
      if (finCount > 0) {
        const badge = document.createElement('span');
        badge.className = 'gp-progress';
        badge.textContent = `${finCount}/4`;
        d.appendChild(badge);
      }
    }

    if (p.isBot) {
      const botIco = document.createElement('span');
      botIco.className = 'gp-badge-ico';
      botIco.title = 'AI Engine';
      botIco.innerHTML = window.RoyaleIcons.cpu;
      d.appendChild(botIco);
    }

    if (i === GS.currentTurn) {
      const turnIco = document.createElement('span');
      turnIco.className = 'gp-turn-ico';
      turnIco.innerHTML = GS.gameType === 'chess' ? window.RoyaleIcons.crown : window.RoyaleIcons.die;
      d.appendChild(turnIco);
    }

    c.appendChild(d);
  });

  const boardSvg = document.getElementById('ludoBoard');
  if (boardSvg && GS.gameType !== 'chess') {
    const activeName = GS.players[GS.currentTurn]?.name || 'Player';
    const meta = GAME_META[GS.gameType]?.title || 'Board';
    boardSvg.setAttribute('aria-label', `${meta} game board. Current turn: ${activeName}`);
  }
}

// ─── DICE ─────────────────────────────────────────────────
function enableDice() {
  const btn = document.getElementById('btnRollDice');
  btn.disabled = false;
  if (GS.currentTurn === GS.myIndex || GS.isLocalGame) btn.classList.add('my-turn');
}
function disableDice() {
  const btn = document.getElementById('btnRollDice');
  btn.disabled = true;
  btn.classList.remove('my-turn');
}

function updateBoardFrameColor(color) {
  const frame = document.querySelector('.board-frame');
  if (!frame) return;
  frame.className = frame.className.replace(/\bturn-\w+/g, '').trim();
  if (color) frame.classList.add(`turn-${color}`);
}

function updateDice(value) {
  const svg = document.getElementById('diceSvg');
  if (!svg) return;
  svg.innerHTML = '';

  const currentPlayer = GS.players && GS.currentTurn >= 0 ? GS.players[GS.currentTurn] : null;
  const accentCol = currentPlayer ? (COLORS[currentPlayer.color]?.bg || '#D4AF37') : '#D4AF37';

  const rect = document.createElementNS(NS, 'rect');
  rect.setAttribute('x', 2); rect.setAttribute('y', 2);
  rect.setAttribute('width', 56); rect.setAttribute('height', 56);
  rect.setAttribute('rx', 12);
  rect.setAttribute('fill', value ? '#F8FAFC' : '#1E293B');
  rect.setAttribute('stroke', accentCol);
  rect.setAttribute('stroke-width', 2.4);
  svg.appendChild(rect);

  if (!value) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', 30); c.setAttribute('cy', 30); c.setAttribute('r', 5.5);
    c.setAttribute('fill', accentCol);
    svg.appendChild(c);
    return;
  }

  const dots = {
    1: [[30, 30]],
    2: [[18, 18], [42, 42]],
    3: [[18, 18], [30, 30], [42, 42]],
    4: [[18, 18], [42, 18], [18, 42], [42, 42]],
    5: [[18, 18], [42, 18], [30, 30], [18, 42], [42, 42]],
    6: [[18, 18], [42, 18], [18, 30], [42, 30], [18, 42], [42, 42]],
  };

  for (const [cx, cy] of (dots[value] || [])) {
    const pip = document.createElementNS(NS, 'circle');
    pip.setAttribute('cx', cx); pip.setAttribute('cy', cy); pip.setAttribute('r', 5.2);
    pip.setAttribute('fill', value === 6 ? accentCol : '#0F172A');
    svg.appendChild(pip);
  }
}

let rollSafetyTimer = null;

function animateDice(finalValue, callback) {
  if (rollSafetyTimer) { clearTimeout(rollSafetyTimer); rollSafetyTimer = null; }
  const box = document.getElementById('diceBox');
  box.classList.add('rolling');
  disableDice();
  GS.rolling = true;

  let c = 0;
  const iv = setInterval(() => {
    updateDice(Math.floor(Math.random() * 6) + 1);
    if (++c >= 9) {
      clearInterval(iv);
      box.classList.remove('rolling');
      GS.rolling = false;
      updateDice(finalValue);
      GS.diceValue = finalValue;
      callback?.();
    }
  }, 60);
}

function triggerRoll() {
  if (GS.gameType === 'chess') return;
  if (GS.rolling || animating) return;
  if (!GS.isLocalGame && GS.currentTurn !== GS.myIndex) return;
  if (document.getElementById('btnRollDice').disabled) return;

  clearTurnTimer();
  GS.rolling = true;
  SFX.init();
  SFX.diceRoll();
  disableDice();

  if (rollSafetyTimer) clearTimeout(rollSafetyTimer);
  rollSafetyTimer = setTimeout(() => {
    if (GS.rolling) {
      GS.rolling = false;
      enableDice();
    }
  }, 6000);

  socket.emit('rollDice', null, (r) => {
    if (!r?.success) {
      if (rollSafetyTimer) { clearTimeout(rollSafetyTimer); rollSafetyTimer = null; }
      GS.rolling = false;
      enableDice();
      if (r?.error) showToast(r.error);
    }
  });
}

document.getElementById('btnRollDice').addEventListener('click', triggerRoll);
document.getElementById('diceBox').addEventListener('click', triggerRoll);
document.getElementById('diceBox').addEventListener('touchstart', (e) => {
  e.preventDefault();
  triggerRoll();
}, { passive: false });
document.getElementById('diceBox').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    triggerRoll();
  }
});

// ─── CHESS CONTROL BUTTONS ────────────────────────────────
document.getElementById('btnChessFlip').addEventListener('click', () => {
  window.ChessBoard.flipBoard(GS, handleChessMove);
});
document.getElementById('btnChessResign').addEventListener('click', () => {
  if (GS.gameType !== 'chess' || GS.chess?.winner !== null) return;
  socket.emit('chessResign', null, () => {});
});
document.getElementById('btnChessDraw').addEventListener('click', () => {
  if (GS.gameType !== 'chess' || GS.chess?.winner !== null) return;
  socket.emit('chessOfferDraw', null, (r) => {
    if (r && !r.success && r.error) showToast(r.error);
  });
});
document.getElementById('btnAcceptDraw').addEventListener('click', () => {
  document.getElementById('drawOfferBanner').classList.add('hidden');
  socket.emit('chessRespondDraw', { accept: true });
});
document.getElementById('btnDeclineDraw').addEventListener('click', () => {
  document.getElementById('drawOfferBanner').classList.add('hidden');
  socket.emit('chessRespondDraw', { accept: false });
});

// ─── CHESS PRO COACH & ACADEMY CONTROLS ───────────────────
document.getElementById('btnChessHint')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess' || GS.chess?.winner !== null) return;
  SFX.init();
  socket.emit('chessHint', null, (r) => {
    if (!r?.success || !r.hint) {
      showToast(r?.error || 'No hint available');
      return;
    }
    const { from, to, san, reason } = r.hint;
    SFX.coachHint();
    window.ChessBoard.setHintArrow(from, to);
    window.ChessBoard.speakCoachText?.(`hint-${san}-${GS.chess?.moveHistory?.length || 0}`, reason);
    const coachEl = document.getElementById('chessCoachFeedback');
    if (coachEl) {
      coachEl.innerHTML = `
        <div class="coach-badge-row">
          <span class="coach-quality hint">Hint</span>
          <span class="coach-san">${san}</span>
        </div>
        <p class="coach-speech-text">${reason}</p>
      `;
    }
  });
});

document.querySelectorAll('#chessThemePicker .theme-dot-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const theme = window.ChessBoard.setTheme(btn.dataset.theme);
    document.querySelectorAll('#chessThemePicker .theme-dot-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === theme);
    });
  });
});

document.getElementById('btnChessUndo')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess') return;
  SFX.init();
  socket.emit('chessUndo', null, (r) => {
    if (!r?.success) showToast(r?.error || 'Cannot reverse move');
  });
});

document.getElementById('btnChessRedo')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess') return;
  SFX.init();
  socket.emit('chessRedo', null, (r) => {
    if (!r?.success) showToast(r?.error || 'Nothing to redo');
  });
});

document.getElementById('btnCoachSwapSide')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess' || !GS.hasBots || GS.isLocalGame) return;
  SFX.init();
  socket.emit('chessSwapSide', null, (r) => {
    if (r?.success) {
      GS.mySide = r.side;
      saveSession();
      showToast(`Switched to ${r.side === 'w' ? 'White' : 'Black'}`);
    } else if (r?.error) {
      showToast(r.error);
    }
  });
});

document.getElementById('btnChessThreats')?.addEventListener('click', (e) => {
  if (GS.gameType !== 'chess') return;
  const active = window.ChessBoard.toggleThreats(GS, handleChessMove);
  e.currentTarget.classList.toggle('active', active);
  showToast(active ? 'Threat Vision ON (dashed rings = undefended pieces)' : 'Threat Vision OFF');
});

document.getElementById('btnCoachAutoTips')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess') return;
  const on = window.ChessBoard.toggleAutoSuggest(GS, handleChessMove);
  showToast(on ? 'Automatic Coach Suggestions ON' : 'Automatic Coach Suggestions OFF');
});

document.getElementById('btnCoachVoice')?.addEventListener('click', () => {
  if (GS.gameType !== 'chess') return;
  const on = window.ChessBoard.toggleCoachVoice(GS);
  showToast(on ? 'Coach David Voice ON' : 'Coach David Voice OFF');
});

const ACADEMY_LESSONS = {
  openings: [
    { icon: 'target', title: '1. Control the Center (e4, d4, e5, d5)', text: 'Pawns and minor pieces in the center control the most squares and open lines for your Bishops and Queen.' },
    { icon: 'gameChess', title: '2. Develop Knights Before Bishops', text: 'Knights belong on f3/c3 (or f6/c6) early because they only reach their best squares from there; Bishops have long range from home.' },
    { icon: 'shield', title: '3. Castle Within 10 Moves', text: 'Castling tucks your King behind a pawn shield and connects your Rooks toward central open files.' },
    { icon: 'slash', title: '4. Avoid Moving the Same Piece Twice', text: 'In the opening, get all your pieces into the game before launching premature Queen raids.' },
  ],
  tactics: [
    { icon: 'zap', title: 'The Double Attack (Fork)', text: 'Knights are deadly fork pieces! Look for squares where one Knight attacks both the enemy King and Queen or Rook.' },
    { icon: 'eye', title: 'Pins & Skewers', text: 'A Pin freezes a piece shielding the King or Queen behind it. Attack the pinned piece again with a pawn or minor piece!' },
    { icon: 'lightbulb', title: 'Checks, Captures, Threats (CCT)', text: 'Before EVERY move, scan all forcing moves in order: 1) Checks, 2) Captures, 3) Attacking undefended pieces.' },
    { icon: 'star', title: 'Discovered Attacks', text: 'Move a piece out of the way of your Bishop, Rook, or Queen to unleash two threats at once.' },
  ],
  endgame: [
    { icon: 'crown', title: 'Activate Your King!', text: 'Once Queens come off the board, the King becomes a powerful attacking piece — march it toward the center.' },
    { icon: 'trophy', title: 'Passed Pawns Must Be Pushed', text: 'A pawn with no opposing pawns in front or on adjacent files is a future Queen. Put your Rook BEHIND passed pawns.' },
    { icon: 'target', title: 'King Opposition', text: 'In King & Pawn endgames, facing the enemy King with 1 square between you forces them to step aside.' },
  ],
  habits: [
    { icon: 'shield', title: 'Blunder Check Every Turn', text: 'Before confirming your move, ask: "What can my opponent capture or check next?" Toggle Vision to build instant board awareness.' },
    { icon: 'graduation', title: 'Learn From Every Mistake', text: 'Watch the Coach quality badge after each move. When you see an Inaccuracy or Blunder, hit Undo and try the suggested move!' },
    { icon: 'flip', title: 'Study Both Sides', text: 'Play both White and Black against Balanced/Master AI and observe how the Opening Pill shifts as lines develop.' },
  ],
};

function renderAcademyTopic(topic = 'openings') {
  const list = document.getElementById('academyContent');
  if (!list) return;
  const items = ACADEMY_LESSONS[topic] || ACADEMY_LESSONS.openings;
  list.innerHTML = items.map(item => `
    <div class="rule-item">
      <span class="rule-icon">${window.RoyaleIcons[item.icon] || ''}</span>
      <div class="rule-text"><strong>${item.title}</strong>${item.text}</div>
    </div>
  `).join('');
}

document.getElementById('btnChessAcademy')?.addEventListener('click', () => {
  SFX.init();
  renderAcademyTopic('openings');
  document.getElementById('academyModal')?.classList.remove('hidden');
});
document.getElementById('btnCloseAcademy')?.addEventListener('click', () => {
  document.getElementById('academyModal')?.classList.add('hidden');
});
document.getElementById('academyModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'academyModal') e.target.classList.add('hidden');
});
document.querySelectorAll('#academyTabs .academy-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#academyTabs .academy-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderAcademyTopic(tab.dataset.topic);
  });
});

// ═══════════════════════════════════════════════════════════
// 9. CHAT, RULES MODAL & NAVIGATION
// ═══════════════════════════════════════════════════════════

document.getElementById('btnChatToggle').addEventListener('click', () => {
  document.getElementById('chatPanel').classList.toggle('hidden');
});
document.getElementById('btnCloseChat').addEventListener('click', () => {
  document.getElementById('chatPanel').classList.add('hidden');
});

function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  socket.emit('chatMessage', { message: msg });
  input.value = '';
}
document.getElementById('btnSendChat').addEventListener('click', sendChat);
document.getElementById('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });

document.querySelectorAll('.chat-quick-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const msg = btn.dataset.msg;
    if (!msg) return;
    SFX.init();
    socket.emit('chatMessage', { message: msg });
  });
});

function addChatMsg(name, color, message) {
  const c = document.getElementById('chatMessages');
  const d = document.createElement('div');
  d.className = 'chat-msg';
  const n = document.createElement('span');
  n.className = 'chat-msg-name';
  n.style.color = COLORS[color]?.lt || '#FDE68A';
  n.textContent = name;
  const m = document.createElement('span');
  m.textContent = message;
  d.appendChild(n);
  d.appendChild(m);
  c.appendChild(d);
  c.scrollTop = c.scrollHeight;
}

const RULES_BY_GAME = {
  ludo: {
    title: 'Ludo Royale — Official Rules',
    items: [
      { icon: 'die',    title: 'Roll a 6 to Enter', text: 'Roll a 6 to deploy any piece from your home dock onto the starting square.' },
      { icon: 'star',   title: 'Safe Sanctuaries',  text: 'Starred squares protect all pieces from capture. Multiple pieces stack neatly.' },
      { icon: 'zap',    title: 'Captures & Bonus Turns', text: 'Landing on an opponent outside a star sends them home and grants a bonus roll. Rolling 6 or finishing a piece also awards a bonus roll.' },
      { icon: 'slash',  title: 'Three Sixes Rule',  text: 'Rolling three consecutive 6s forfeits your current turn.' },
      { icon: 'clock',  title: '30-Second Turn Clock', text: 'Act within 30 seconds or the system automatically advances your turn.' },
      { icon: 'trophy', title: 'Victory Condition', text: 'Guide all 4 pieces through your colored home lane into the center palace.' },
    ],
  },
  snakes: {
    title: 'Snakes & Ladders — Rules',
    items: [
      { icon: 'die',        title: 'Climb to Square 100', text: 'Roll the die to advance along the 1–100 numbered path.' },
      { icon: 'gameSnakes', title: 'Ladders & Snakes', text: 'Land at the base of a ladder to climb straight up; land on a snake head and slide down to its tail.' },
      { icon: 'zap',        title: 'Bonus Roll on 6', text: 'Rolling a 6 grants an extra roll (three 6s in a row forfeits the turn).' },
      { icon: 'target',     title: 'Exact Finish', text: 'You must roll the exact number to land on Square 100. Overshoots hold position.' },
    ],
  },
  chess: {
    title: 'Royal Chess — Tournament Rules',
    items: [
      { icon: 'gameChess', title: 'Full FIDE Legal Moves', text: 'Includes Castling (kingside & queenside), En Passant, and Pawn Promotion (Q, R, B, N).' },
      { icon: 'shield',    title: 'Check & Pin Protection', text: 'Only moves that leave your King safe are highlighted and permitted.' },
      { icon: 'handshake', title: 'Draw Conditions', text: 'Supports Stalemate, Threefold Repetition, 50-Move Rule, Insufficient Material, and Draw Offers.' },
      { icon: 'trophy',    title: 'Checkmate Wins', text: 'Trap the opponent King with no legal escape to claim victory.' },
    ],
  },
};

function populateRulesModal() {
  const gt = GS.gameType || selectedGameType || 'ludo';
  const cfg = RULES_BY_GAME[gt] || RULES_BY_GAME.ludo;
  document.getElementById('rulesModalTitle').textContent = cfg.title;
  const list = document.getElementById('rulesList');
  list.innerHTML = cfg.items.map(item => `
    <div class="rule-item">
      <span class="rule-icon">${window.RoyaleIcons[item.icon] || ''}</span>
      <div class="rule-text"><strong>${item.title}</strong>${item.text}</div>
    </div>
  `).join('');
}

document.getElementById('btnHelp').addEventListener('click', () => {
  SFX.init();
  populateRulesModal();
  document.getElementById('rulesModal').classList.toggle('hidden');
});
document.getElementById('btnCloseRules').addEventListener('click', () => {
  document.getElementById('rulesModal').classList.add('hidden');
});
document.getElementById('rulesModal').addEventListener('click', (e) => {
  if (e.target.id === 'rulesModal') e.target.classList.add('hidden');
});

const btnSoundToggle = document.getElementById('btnSoundToggle');
btnSoundToggle.addEventListener('click', () => {
  SFX.enabled = !SFX.enabled;
  btnSoundToggle.innerHTML = SFX.enabled ? window.RoyaleIcons.volumeOn : window.RoyaleIcons.volumeOff;
  btnSoundToggle.classList.toggle('muted', !SFX.enabled);
  showToast(SFX.enabled ? 'Audio enabled' : 'Audio muted');
});

document.getElementById('btnRematch').addEventListener('click', () => {
  socket.emit('rematch', null, (r) => { if (!r?.success) showToast('Failed to start rematch.'); });
});
document.getElementById('btnNewGame').addEventListener('click', () => { clearSession(); window.location.href = '/'; });
document.getElementById('btnRefresh').addEventListener('click', () => window.location.reload());
document.getElementById('btnBack').addEventListener('click', () => { clearTurnTimer(); showScreen('lobby'); });
document.getElementById('btnLogout').addEventListener('click', () => { clearTurnTimer(); clearSession(); window.location.href = '/'; });
document.getElementById('btnLobbyLogout').addEventListener('click', () => { clearSession(); window.location.href = '/'; });

// ═══════════════════════════════════════════════════════════
// 10. CONFETTI
// ═══════════════════════════════════════════════════════════

function startConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const pieces = [];
  const cols = ['#F59E0B', '#DC2626', '#16A34A', '#2563EB', '#FDE68A'];
  for (let i = 0; i < 110; i++) {
    pieces.push({
      x: Math.random() * canvas.width, y: Math.random() * -canvas.height,
      w: Math.random() * 9 + 4, h: Math.random() * 5 + 3,
      c: cols[Math.floor(Math.random() * cols.length)],
      vy: Math.random() * 3 + 2, vx: (Math.random() - 0.5) * 2,
      rot: Math.random() * 360, rv: (Math.random() - 0.5) * 9,
    });
  }

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
      p.y += p.vy; p.x += p.vx; p.rot += p.rv;
      if (p.y > canvas.height + 20) { p.y = -20; p.x = Math.random() * canvas.width; }
    }
    if (++frame < 240) requestAnimationFrame(draw);
  }
  draw();
}

// ═══════════════════════════════════════════════════════════
// 11. WEBRTC VOICE & VIDEO CHAT
// ═══════════════════════════════════════════════════════════

const videoState = { active: false, stream: null };
const voiceState = { active: false, muted: false, localStream: null, peers: {}, remoteStreams: {} };

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  ],
};

document.getElementById('btnVideoToggle').addEventListener('click', async () => {
  SFX.init();
  const btn = document.getElementById('btnVideoToggle');
  const strip = document.getElementById('videoStrip');

  if (videoState.active) {
    if (videoState.stream) {
      videoState.stream.getTracks().forEach(t => t.stop());
      videoState.stream = null;
    }
    document.getElementById('localVideo').srcObject = null;
    strip.classList.add('hidden');
    document.querySelector('.game-layout')?.classList.remove('video-on');
    videoState.active = false;
    btn.classList.remove('video-on');
    btn.innerHTML = window.RoyaleIcons.video;
    showToast('Camera off');
    return;
  }

  try {
    videoState.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
      audio: false,
    });
    document.getElementById('localVideo').srcObject = videoState.stream;
    document.getElementById('videoSelfName').textContent = GS.myName || 'You';
    const opponent = GS.players.find((_, i) => i !== GS.myIndex);
    if (opponent) document.getElementById('videoRemoteName1').textContent = opponent.name || 'Opponent';

    strip.classList.remove('hidden');
    document.querySelector('.game-layout')?.classList.add('video-on');
    videoState.active = true;
    btn.classList.add('video-on');
    btn.innerHTML = window.RoyaleIcons.videoOff;
    showToast('Camera enabled');

    if (voiceState.active) {
      for (const pc of Object.values(voiceState.peers)) {
        videoState.stream.getVideoTracks().forEach(track => pc.addTrack(track, videoState.stream));
      }
    } else {
      voiceState.active = true;
      socket.emit('voiceReady');
    }
  } catch (err) {
    showToast('Camera access denied');
  }
});

function createPeerConnection(peerId, peerName) {
  if (voiceState.peers[peerId]) return voiceState.peers[peerId];
  const pc = new RTCPeerConnection(RTC_CONFIG);
  voiceState.peers[peerId] = pc;

  if (voiceState.localStream) {
    voiceState.localStream.getTracks().forEach(track => pc.addTrack(track, voiceState.localStream));
  }
  if (videoState.stream) {
    videoState.stream.getTracks().forEach(track => pc.addTrack(track, videoState.stream));
  }

  let isNegotiating = false;
  pc.onsignalingstatechange = () => { isNegotiating = pc.signalingState !== 'stable'; };
  pc.onnegotiationneeded = async () => {
    if (isNegotiating) return;
    isNegotiating = true;
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      socket.emit('voiceOffer', { targetId: peerId, offer: pc.localDescription });
    } catch (e) {} finally { isNegotiating = false; }
  };

  pc.ontrack = (event) => {
    const stream = event.streams[0];
    voiceState.remoteStreams[peerId] = stream;
    if (event.track.kind === 'audio') {
      let audioEl = document.getElementById(`audio-${peerId}`);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.id = `audio-${peerId}`;
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        document.getElementById('remoteAudioContainer').appendChild(audioEl);
      }
      audioEl.srcObject = stream;
      showToast(`${peerName} joined voice`);
    }
    if (event.track.kind === 'video') {
      const rv = document.getElementById('remoteVideo1');
      if (rv) {
        rv.srcObject = stream;
        document.getElementById('videoRemoteName1').textContent = peerName;
        document.getElementById('videoStrip').classList.remove('hidden');
        document.querySelector('.game-layout')?.classList.add('video-on');
      }
    }
  };

  pc.onicecandidate = (event) => {
    if (event.candidate) socket.emit('iceCandidate', { targetId: peerId, candidate: event.candidate });
  };

  return pc;
}

async function initiateVoiceConnection(peerId, peerName) {
  const pc = createPeerConnection(peerId, peerName);
  try {
    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    await pc.setLocalDescription(offer);
    socket.emit('voiceOffer', { targetId: peerId, offer: pc.localDescription });
  } catch (e) {}
}

async function startVoice() {
  try {
    voiceState.localStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false,
    });
    for (const pc of Object.values(voiceState.peers)) {
      voiceState.localStream.getAudioTracks().forEach(track => pc.addTrack(track, voiceState.localStream));
    }
    if (!voiceState.active) {
      voiceState.active = true;
      socket.emit('voiceReady');
    }
    updateVoiceButton();
    showToast('Voice chat active');
  } catch (err) {
    showToast('Microphone access denied');
  }
}

function stopVoice() {
  for (const [peerId, pc] of Object.entries(voiceState.peers)) {
    pc.close();
    document.getElementById(`audio-${peerId}`)?.remove();
  }
  voiceState.peers = {};
  voiceState.remoteStreams = {};
  if (voiceState.localStream) {
    voiceState.localStream.getTracks().forEach(t => t.stop());
    voiceState.localStream = null;
  }
  if (videoState.active) {
    videoState.stream?.getTracks().forEach(t => t.stop());
    videoState.stream = null;
    document.getElementById('localVideo').srcObject = null;
    document.getElementById('videoStrip').classList.add('hidden');
    document.querySelector('.game-layout')?.classList.remove('video-on');
    videoState.active = false;
    const vBtn = document.getElementById('btnVideoToggle');
    vBtn.classList.remove('video-on');
    vBtn.innerHTML = window.RoyaleIcons.video;
  }
  voiceState.active = false;
  voiceState.muted = false;
  updateVoiceButton();
  showToast('Voice chat ended');
}

function toggleMute() {
  if (!voiceState.localStream) return;
  voiceState.muted = !voiceState.muted;
  voiceState.localStream.getAudioTracks().forEach(t => { t.enabled = !voiceState.muted; });
  updateVoiceButton();
  showToast(voiceState.muted ? 'Mic muted' : 'Mic active');
}

function updateVoiceButton() {
  const btn = document.getElementById('btnVoiceToggle');
  btn.classList.remove('voice-on', 'voice-muted');
  if (voiceState.localStream && voiceState.muted) {
    btn.classList.add('voice-muted');
    btn.innerHTML = window.RoyaleIcons.micOff;
    btn.title = 'Unmute (hold to leave)';
  } else if (voiceState.localStream) {
    btn.classList.add('voice-on');
    btn.innerHTML = window.RoyaleIcons.mic;
    btn.title = 'Mute (hold to leave)';
  } else {
    btn.innerHTML = window.RoyaleIcons.mic;
    btn.title = 'Join Voice Chat';
  }
}

let voicePressTimer = null;
const voiceBtn = document.getElementById('btnVoiceToggle');
voiceBtn.addEventListener('mousedown', () => {
  voicePressTimer = setTimeout(() => { voicePressTimer = null; if (voiceState.active) stopVoice(); }, 800);
});
voiceBtn.addEventListener('mouseup', () => {
  if (voicePressTimer !== null) {
    clearTimeout(voicePressTimer); voicePressTimer = null;
    if (!voiceState.localStream) startVoice(); else toggleMute();
  }
});
voiceBtn.addEventListener('mouseleave', () => { if (voicePressTimer !== null) { clearTimeout(voicePressTimer); voicePressTimer = null; } });
voiceBtn.addEventListener('touchstart', (e) => {
  e.preventDefault();
  voicePressTimer = setTimeout(() => { voicePressTimer = null; if (voiceState.active) stopVoice(); }, 800);
}, { passive: false });
voiceBtn.addEventListener('touchend', (e) => {
  e.preventDefault();
  if (voicePressTimer !== null) {
    clearTimeout(voicePressTimer); voicePressTimer = null;
    if (!voiceState.localStream) startVoice(); else toggleMute();
  }
});

socket.on('voicePeers', ({ peers }) => {
  for (const peer of peers) initiateVoiceConnection(peer.id, peer.name);
});
socket.on('voiceOffer', async ({ fromId, fromIndex, offer }) => {
  if (!voiceState.active) return;
  const pc = createPeerConnection(fromId, GS.players[fromIndex]?.name || 'Player');
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('voiceAnswer', { targetId: fromId, answer: pc.localDescription });
  } catch (e) {}
});
socket.on('voiceAnswer', async ({ fromId, answer }) => {
  const pc = voiceState.peers[fromId];
  if (pc) try { await pc.setRemoteDescription(new RTCSessionDescription(answer)); } catch (e) {}
});
socket.on('iceCandidate', async ({ fromId, candidate }) => {
  const pc = voiceState.peers[fromId];
  if (pc) try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) {}
});

// ═══════════════════════════════════════════════════════════
// 12. SESSION PERSISTENCE & AUTO-JOIN
// ═══════════════════════════════════════════════════════════

function saveSession() {
  try {
    localStorage.setItem('ludoSession', JSON.stringify({
      roomCode: GS.roomCode,
      playerName: GS.myName,
      playerIndex: GS.myIndex,
      playerId,
      timestamp: Date.now(),
    }));
  } catch (e) {}
}
function clearSession() {
  try { localStorage.removeItem('ludoSession'); } catch (e) {}
}
function loadSession() {
  try {
    const data = localStorage.getItem('ludoSession');
    if (!data) return null;
    const s = JSON.parse(data);
    if (Date.now() - s.timestamp > 5 * 60 * 1000) { clearSession(); return null; }
    return s;
  } catch (e) { return null; }
}

function hydrateFromRejoin(r) {
  GS.gameType = r.gameType || 'ludo';
  GS.myIndex = r.playerIndex;
  GS.myColor = r.color;
  GS.mySide = r.side;
  GS.roomCode = r.roomCode;
  GS.players = r.players || [];
  GS.isLocalGame = Boolean(r.isLocalGame);
  GS.hasBots = Boolean(r.hasBots);
  GS.rolling = false;

  if (r.status === 'playing' && r.gameState) {
    const gs = r.gameState;
    GS.currentTurn = gs.currentTurn;
    if (GS.gameType === 'ludo') {
      GS.tokens = gs.tokens;
      GS.diceValue = gs.diceValue;
      GS.validMoveTokens = (gs.validMoves || []).map(m => typeof m === 'object' ? m.tokenId : m);
    } else if (GS.gameType === 'snakes') {
      GS.positions = gs.positions;
      GS.ladders = gs.ladders;
      GS.snakes = gs.snakes;
      GS.diceValue = gs.diceValue;
    } else if (GS.gameType === 'chess') {
      GS.chess = gs;
      const mySide = GS.isLocalGame ? 'w' : (GS.players[GS.myIndex]?.side || 'w');
      window.ChessBoard.resetSelection(mySide);
    }

    showScreen('game');
    initGameScreen();
    if (GS.gameType !== 'chess') {
      updateDice(GS.diceValue);
      if ((GS.currentTurn === GS.myIndex || GS.isLocalGame) && !gs.rolled) enableDice();
      else disableDice();
    }
  } else {
    document.getElementById('lobbyRoomCode').textContent = r.roomCode;
    updateLobbyBadge();
    updateLobbyPlayers(GS.players);
    showScreen('lobby');
  }
}

function tryRejoin(session) {
  socket.emit('rejoinRoom', {
    roomCode: session.roomCode,
    playerName: session.playerName,
    playerId: session.playerId || playerId,
  }, (r) => {
    if (r?.success) {
      GS.myName = session.playerName;
      hydrateFromRejoin(r);
      saveSession();
      showToast('Session restored');
    } else {
      clearSession();
    }
  });
}

function checkAutoJoin() {
  const params = new URLSearchParams(window.location.search);
  const roomCode = params.get('room');
  if (roomCode && roomCode.length >= 4) {
    const code = roomCode.toUpperCase();
    SFX.init();
    socket.emit('joinRoom', { roomCode: code, playerName: '', playerId }, (r) => {
      if (r.success) {
        GS.gameType = r.gameType || 'ludo';
        GS.myIndex = r.playerIndex; GS.myColor = r.color; GS.mySide = r.side;
        GS.roomCode = r.roomCode; GS.players = r.players;
        GS.myName = r.players[r.playerIndex].name;
        document.getElementById('lobbyRoomCode').textContent = r.roomCode;
        updateLobbyBadge();
        updateLobbyPlayers(r.players);
        showScreen('lobby');
        document.getElementById('lobbyStatus').textContent = 'Waiting for host to launch match...';
        saveSession();
      } else {
        showError(r.error || 'Could not auto-join room.');
      }
    });
    window.history.replaceState({}, '', window.location.pathname);
  }
}

window.addEventListener('load', () => {
  document.getElementById('playerName')?.focus();
  const session = loadSession();
  if (session) {
    if (socket.connected) tryRejoin(session);
    else socket.once('connect', () => tryRejoin(session));
  } else {
    checkAutoJoin();
  }
});

window.addEventListener('resize', () => {
  const c = document.getElementById('confettiCanvas');
  if (c) { c.width = window.innerWidth; c.height = window.innerHeight; }
  syncGameResponsiveLayout();
});
