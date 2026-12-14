/**
 * LUDO ROYALE SUITE — CHESS.COM-STYLE TOURNAMENT BOARD RENDERER
 * - Crisp Chess.com Neo vector pieces (bright ivory White, matte charcoal Black)
 * - Chess.com Tournament Green default board + Walnut & Slate theme switcher
 * - Direct Pointer Drag-and-Drop + Click-to-Move + 165ms smooth piece sliding
 * - Vertical Evaluation Bar + Top/Bottom Player Bars + Coach Speech Bubble
 */

window.ChessBoard = (function () {
  const FILES = 'abcdefgh';
  const RANKS = '87654321';
  const PIECE_VALUES = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

  let selectedSquare = null;
  let boardFlipped = false;
  let hintArrow = null; // { from: [r,c], to: [r,c], color?: string }
  let autoSuggestArrow = null; // Automatic Coach turn suggestion arrow
  let autoSuggestEnabled = localStorage.getItem('royale_coach_autotips') !== 'false';
  let coachVoiceEnabled = localStorage.getItem('royale_coach_voice') === 'true';
  let lastSpokenKey = '';
  let speechTimer = null;
  let cachedBestVoice = null;
  let lastOnMove = null;
  let showThreats = false;
  let svgUid = 0;
  let lastAnimatedKey = '';
  let skipNextSlide = false;

  function getTheme() {
    return localStorage.getItem('royale_chess_theme') || 'green';
  }
  function setTheme(theme) {
    const valid = ['green', 'walnut', 'slate'].includes(theme) ? theme : 'green';
    localStorage.setItem('royale_chess_theme', valid);
    const grid = document.getElementById('chessBoardEl');
    if (grid) {
      grid.classList.remove('theme-green', 'theme-walnut', 'theme-slate');
      grid.classList.add('theme-' + valid);
    }
    const revGrid = document.getElementById('reviewBoardEl');
    if (revGrid) {
      revGrid.classList.remove('theme-green', 'theme-walnut', 'theme-slate');
      revGrid.classList.add('theme-' + valid);
    }
    const puzGrid = document.getElementById('puzzleBoardEl');
    if (puzGrid) {
      puzGrid.classList.remove('theme-green', 'theme-walnut', 'theme-slate');
      puzGrid.classList.add('theme-' + valid);
    }
    return valid;
  }

  /**
   * Crisp Chess.com Neo-inspired vector SVG pieces.
   */
  function pieceSVG(code) {
    if (!code) return '';
    const isW = code[0] === 'w';
    const type = code[1];

    const gradId = (isW ? 'neoW_' : 'neoB_') + (++svgUid);
    const grad = isW
      ? `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#FFFFFF"/>
           <stop offset="72%" stop-color="#F3F3EE"/>
           <stop offset="100%" stop-color="#DADAD2"/>
         </linearGradient>`
      : `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#575452"/>
           <stop offset="55%" stop-color="#3F3D3B"/>
           <stop offset="100%" stop-color="#272523"/>
         </linearGradient>`;

    const fill = `url(#${gradId})`;
    const stroke = isW ? '#383634' : '#191817';
    const detail = isW ? '#4A4744' : '#C8C5C0';

    const shapes = {
      P: `<circle cx="22.5" cy="13.5" r="5" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <path d="M16.5 19.8h12c-.4 1.4-1.8 2.2-2.4 2.5 1.3 3.2 3.1 6.7 4.1 10.7H14.8c1-4 2.8-7.5 4.1-10.7-.6-.3-2-1.1-2.4-2.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <rect x="12" y="33.2" width="21" height="4.8" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`,

      R: `<path d="M12.5 9h4.2v3.2h3.4V9h4.8v3.2h3.4V9h4.2v6.6l-2.8 2.7v12.2l2 2.7H13.3l2-2.7V18.3l-2.8-2.7V9z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <line x1="15.4" y1="18.3" x2="29.6" y2="18.3" stroke="${detail}" stroke-width="1.4"/>
          <line x1="15.4" y1="30.5" x2="29.6" y2="30.5" stroke="${detail}" stroke-width="1.4"/>
          <rect x="11" y="33.2" width="23" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`,

      N: `<path d="M11.5 33.2h22v4.8h-22z" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M14.5 33.2c0-4.9 1.7-8.4 4.8-11.5-2.3-.2-4.6.8-6.4 2.4l-2.4-2.8c1.4-4 4.2-7.5 7.6-9.8l-.6-3.8 4.2 2c5.4-.5 10.6 3.5 11.2 10.5.5 4.8-1 9.5-3.4 13H14.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M25.5 12c2.8 2.2 4.2 6.5 3.8 12" fill="none" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>
          <circle cx="18.2" cy="16.2" r="1.35" fill="${detail}"/>
          <path d="M12.8 21.8l1.4-1.3" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>`,

      B: `<circle cx="22.5" cy="7.8" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <path d="M22.5 10.5c-5.4 3.4-7.4 8.2-5 13.8 1.1 2.4 2 4.2 2 6.2h6c0-2 .9-3.8 2-6.2 2.4-5.6.4-10.4-5-13.8z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M19.5 17.5l6 4.5M25.5 17.5l-6 4.5" stroke="${detail}" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M16.5 29.8h12" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M11.5 33.8c3.4-1.8 7.2-2.6 11-2.6s7.6.8 11 2.6v4.2h-22v-4.2z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>`,

      Q: `<circle cx="8.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <circle cx="14.8" cy="9.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <circle cx="22.5" cy="7.8" r="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <circle cx="30.2" cy="9.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <circle cx="36.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <path d="M9.6 15.8l4.8 9.2 1.2-13.2 6.9 12.2 6.9-12.2 1.2 13.2 4.8-9.2-3.4 16.5H13l-3.4-16.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <line x1="14" y1="30" x2="31" y2="30" stroke="${detail}" stroke-width="1.4"/>
          <rect x="11.5" y="33.2" width="22" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`,

      K: `<path d="M22.5 5.5v6.2M19.3 8.4h6.4" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M22.5 11.8c-2 0-3.5 1.2-4 2.8-2.6-1.4-6.8-.3-7.5 3.6-.8 4.4 2.2 9.2 3.8 14h15.4c1.6-4.8 4.6-9.6 3.8-14-.7-3.9-4.9-5-7.5-3.6-.5-1.6-2-2.8-4-2.8z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M18.2 16.5c1.8-1 3.4-.5 4.3 1.4.9-1.9 2.5-2.4 4.3-1.4M15.5 28.8h14" fill="none" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>
          <rect x="11.5" y="33.2" width="22" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`,
    };

    return `<svg class="chess-piece-svg" viewBox="0 0 45 45"><defs>${grad}</defs>${shapes[type] || ''}</svg>`;
  }

  function resetSelection(autoFlipSide = null) {
    selectedSquare = null;
    hintArrow = null;
    autoSuggestArrow = null;
    lastAnimatedKey = '';
    closePromotionPicker();
    if (autoFlipSide !== null) {
      boardFlipped = autoFlipSide === 'b';
    }
  }

  function setHintArrow(from, to, color = 'rgba(245, 158, 11, 0.88)') {
    hintArrow = from && to ? { from, to, color } : null;
    renderArrowOverlay();
  }

  function clearHintArrow() {
    hintArrow = null;
    autoSuggestArrow = null;
    renderArrowOverlay();
  }

  function getAutoSuggest() {
    return autoSuggestEnabled;
  }

  function toggleAutoSuggest(GS, onMove) {
    autoSuggestEnabled = !autoSuggestEnabled;
    try { localStorage.setItem('royale_coach_autotips', String(autoSuggestEnabled)); } catch (e) {}
    if (!autoSuggestEnabled) autoSuggestArrow = null;
    renderSidePanel(GS);
    renderArrowOverlay();
    return autoSuggestEnabled;
  }

  function pickBestEnglishVoice() {
    if (!window.speechSynthesis?.getVoices) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return cachedBestVoice;

    const scoreVoice = (v) => {
      if (!/^en/i.test(v.lang)) return -999;
      const n = String(v.name || '');
      let s = 0;
      if (/natural|online/i.test(n)) s += 120;
      if (/google/i.test(n)) s += 90;
      if (/aria|guy|andrew|brian|jenny|samantha|daniel|serena|ryan|arthur|libby/i.test(n)) s += 55;
      if (/en-US|en-GB/i.test(v.lang)) s += 15;
      if (/microsoft\s+(david|zira|mark)|espeak/i.test(n)) s -= 70;
      return s;
    };

    const sorted = voices
      .map(v => ({ v, score: scoreVoice(v) }))
      .filter(x => x.score > -200)
      .sort((a, b) => b.score - a.score);

    if (sorted.length > 0) cachedBestVoice = sorted[0].v;
    return cachedBestVoice;
  }

  try {
    window.speechSynthesis?.addEventListener?.('voiceschanged', pickBestEnglishVoice);
  } catch (e) {}

  function humanizeChessSpeech(rawText) {
    const PIECE_WORDS = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' };
    let txt = String(rawText || '');
    txt = txt.replace(/\b[O0]-[O0]-[O0]\b/g, 'castling queenside');
    txt = txt.replace(/\b[O0]-[O0]\b/g, 'castling kingside');
    // Piece SAN: e.g. Qxd5+, Be7, Nxf7#, Rae1
    txt = txt.replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([QRBN]))?([+#])?/g, (_, p, orig, cap, sq, promo, chk) => {
      const piece = PIECE_WORDS[p] || p;
      const action = cap ? 'takes on' : 'to';
      const promTxt = promo ? `, promoting to ${PIECE_WORDS[promo]}` : '';
      const chkTxt = chk === '#' ? ', checkmate' : (chk === '+' ? ', check' : '');
      return `${piece} ${action} ${sq}${promTxt}${chkTxt}`;
    });
    // Pawn capture: e.g. exd5+
    txt = txt.replace(/\b([a-h])x([a-h][1-8])(?:=([QRBN]))?([+#])?/g, (_, file, sq, promo, chk) => {
      const promTxt = promo ? `, promoting to ${PIECE_WORDS[promo]}` : '';
      const chkTxt = chk === '#' ? ', checkmate' : (chk === '+' ? ', check' : '');
      return `${file} takes on ${sq}${promTxt}${chkTxt}`;
    });
    // Bare pawn move following prompt words (e.g. "Recommended: d6" -> "pawn to d6")
    txt = txt.replace(/\b(Recommended|Try|Consider|like|Play):\s*([a-h][1-8])\b/gi, '$1: pawn to $2');
    txt = txt.replace(/—/g, ', ').replace(/\s+/g, ' ').trim();
    return txt;
  }

  function speakCoachText(key, text, delayMs = 240) {
    if (!coachVoiceEnabled || !text || !window.speechSynthesis) return;
    if (key && key === lastSpokenKey) return;
    lastSpokenKey = key || text;
    if (speechTimer) clearTimeout(speechTimer);

    const spoken = humanizeChessSpeech(text);
    speechTimer = setTimeout(() => {
      if (!coachVoiceEnabled) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(spoken);
        const bestVoice = pickBestEnglishVoice();
        if (bestVoice) u.voice = bestVoice;
        u.rate = 0.96;
        u.pitch = 1.02;
        u.volume = 0.86;
        u.lang = bestVoice?.lang || 'en-US';
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }, delayMs);
  }

  function toggleCoachVoice(GS) {
    coachVoiceEnabled = !coachVoiceEnabled;
    try { localStorage.setItem('royale_coach_voice', String(coachVoiceEnabled)); } catch (e) {}
    if (!coachVoiceEnabled) {
      if (speechTimer) clearTimeout(speechTimer);
      try { window.speechSynthesis?.cancel(); } catch (e) {}
    } else {
      lastSpokenKey = '';
      pickBestEnglishVoice();
    }
    renderSidePanel(GS);
    return coachVoiceEnabled;
  }

  function toggleThreats(GS, onMove) {
    showThreats = !showThreats;
    render(GS, onMove);
    return showThreats;
  }

  function flipBoard(GS, onMove) {
    boardFlipped = !boardFlipped;
    render(GS, onMove);
  }

  function canInteract(GS) {
    if (!GS.chess || GS.chess.winner !== null) return false;
    if (GS.isLocalGame) return true;
    const mySide = GS.players[GS.myIndex]?.side;
    return mySide && mySide === GS.chess.turn;
  }

  function getLegalTargetsFrom(GS, r, c) {
    const moves = GS.chess?.legalMoves || [];
    return moves.filter(m => m.from[0] === r && m.from[1] === c);
  }

  function buildBoardArrowSvg(from, to, flipped, color = 'rgba(115, 165, 58, 0.86)') {
    if (!from || !to) return '';
    const toCoord = ([r, c]) => {
      const vr = flipped ? 7 - r : r;
      const vc = flipped ? 7 - c : c;
      return [vc * 100 + 50, vr * 100 + 50];
    };

    const [x1, y1] = toCoord(from);
    const [x2, y2] = toCoord(to);
    const dr = to[0] - from[0];
    const dc = to[1] - from[1];
    const isKnight = (Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2);

    const shaftW = 14;
    const halfShaft = shaftW / 2;
    const headHalfW = 17;
    const headLen = 26;

    // Knight moves render a crisp Chess.com L-shaped arrow
    if (isKnight) {
      const fvr = flipped ? 7 - from[0] : from[0];
      const fvc = flipped ? 7 - from[1] : from[1];
      const tvr = flipped ? 7 - to[0] : to[0];
      const tvc = flipped ? 7 - to[1] : to[1];
      const corner = Math.abs(tvr - fvr) === 2
        ? [fvc * 100 + 50, tvr * 100 + 50]
        : [tvc * 100 + 50, fvr * 100 + 50];

      const d1x = corner[0] - x1, d1y = corner[1] - y1;
      const l1 = Math.hypot(d1x, d1y) || 1;
      const sx = x1 + (d1x / l1) * 20;
      const sy = y1 + (d1y / l1) * 20;

      const d2x = x2 - corner[0], d2y = y2 - corner[1];
      const l2 = Math.hypot(d2x, d2y) || 1;
      const ux = d2x / l2, uy = d2y / l2;
      const nx = -uy, ny = ux;
      const tipX = x2 - ux * 10, tipY = y2 - uy * 10;
      const baseX = tipX - ux * headLen, baseY = tipY - uy * headLen;
      const headPts = [
        `${tipX},${tipY}`,
        `${baseX + nx * headHalfW},${baseY + ny * headHalfW}`,
        `${baseX - nx * headHalfW},${baseY - ny * headHalfW}`,
      ].join(' ');

      return `
        <g opacity="0.88" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,0.28))">
          <path d="M ${sx} ${sy} L ${corner[0]} ${corner[1]} L ${baseX} ${baseY}"
                fill="none" stroke="${color}" stroke-width="${shaftW}"
                stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="${headPts}" fill="${color}"/>
        </g>
      `;
    }

    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;

    const startOff = Math.min(22, len * 0.22);
    const tipOff = Math.min(10, len * 0.12);
    const actualHeadLen = Math.min(headLen, len * 0.36);

    const sx = x1 + ux * startOff, sy = y1 + uy * startOff;
    const tx = x2 - ux * tipOff, ty = y2 - uy * tipOff;
    const bx = tx - ux * actualHeadLen, by = ty - uy * actualHeadLen;

    const pts = [
      `${sx + nx * halfShaft},${sy + ny * halfShaft}`,
      `${bx + nx * halfShaft},${by + ny * halfShaft}`,
      `${bx + nx * headHalfW},${by + ny * headHalfW}`,
      `${tx},${ty}`,
      `${bx - nx * headHalfW},${by - ny * headHalfW}`,
      `${bx - nx * halfShaft},${by - ny * halfShaft}`,
      `${sx - nx * halfShaft},${sy - ny * halfShaft}`,
    ].join(' ');

    return `<polygon points="${pts}" fill="${color}" opacity="0.88" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,0.28))"/>`;
  }

  function renderArrowOverlay() {
    const overlay = document.getElementById('chessArrowOverlay');
    if (!overlay) return;
    const activeArrow = hintArrow || autoSuggestArrow;
    if (!activeArrow) {
      overlay.innerHTML = '';
      return;
    }
    overlay.innerHTML = buildBoardArrowSvg(
      activeArrow.from,
      activeArrow.to,
      boardFlipped,
      activeArrow.color || 'rgba(115, 165, 58, 0.86)'
    );
  }

  /**
   * Hardware-accelerated (translate3d) Chess.com-style drag-and-drop shared between
   * Live Chess, Puzzles, and Analyzer. Caches board geometry & DOM squares at pointerdown
   * so pointermove runs zero layout queries and snaps smoothly into board corners.
   */
  function startPieceDrag({ container, sq, piece, flipped, myMoves, startEvent, onComplete }) {
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const pointerId = startEvent.pointerId;
    const srcWrap = sq.querySelector('.chess-piece-wrap');
    const boardRect = container.getBoundingClientRect();
    const sqSize = boardRect.width / 8 || 56;
    const edgeSlop = Math.min(22, sqSize * 0.38);

    const legalLookup = new Map();
    for (const m of myMoves) {
      const tvr = flipped ? 7 - m.to[0] : m.to[0];
      const tvc = flipped ? 7 - m.to[1] : m.to[1];
      const cellEl = container.children[tvr * 8 + tvc] || null;
      legalLookup.set(`${tvr},${tvc}`, { move: m, el: cellEl });
    }

    const resolveFromRect = (clientX, clientY) => {
      if (
        boardRect.width <= 0 ||
        clientX < boardRect.left - edgeSlop ||
        clientX > boardRect.right + edgeSlop ||
        clientY < boardRect.top - edgeSlop ||
        clientY > boardRect.bottom + edgeSlop
      ) {
        return null;
      }
      const vc = Math.min(7, Math.max(0, Math.floor(((clientX - boardRect.left) / boardRect.width) * 8)));
      const vr = Math.min(7, Math.max(0, Math.floor(((clientY - boardRect.top) / boardRect.height) * 8)));
      return {
        vr,
        vc,
        r: flipped ? 7 - vr : vr,
        c: flipped ? 7 - vc : vc,
      };
    };

    let dragging = false;
    let ghost = null;
    let hoverRaf = null;
    let latestX = startX;
    let latestY = startY;
    let lastHoverEl = null;

    const updateHoverHighlight = () => {
      hoverRaf = null;
      if (!dragging) return;
      const hit = resolveFromRect(latestX, latestY);
      const nextEl = hit ? (legalLookup.get(`${hit.vr},${hit.vc}`)?.el || null) : null;
      if (nextEl !== lastHoverEl) {
        if (lastHoverEl) lastHoverEl.classList.remove('drag-over');
        if (nextEl) nextEl.classList.add('drag-over');
        lastHoverEl = nextEl;
      }
    };

    const cleanup = () => {
      if (hoverRaf !== null) {
        cancelAnimationFrame(hoverRaf);
        hoverRaf = null;
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      try {
        if (pointerId != null && sq.hasPointerCapture?.(pointerId)) {
          sq.releasePointerCapture(pointerId);
        }
      } catch (e) {}
      if (lastHoverEl) {
        lastHoverEl.classList.remove('drag-over');
        lastHoverEl = null;
      }
      if (ghost) {
        ghost.remove();
        ghost = null;
      }
      if (srcWrap) srcWrap.style.opacity = '1';
    };

    const onPointerMove = (mv) => {
      latestX = mv.clientX;
      latestY = mv.clientY;
      if (!dragging) {
        if (Math.hypot(latestX - startX, latestY - startY) < 5) return;
        dragging = true;
        try {
          if (pointerId != null) sq.setPointerCapture?.(pointerId);
        } catch (e) {}
        if (srcWrap) srcWrap.style.opacity = '0.2';
        ghost = document.createElement('div');
        ghost.className = 'chess-drag-ghost';
        ghost.style.width = `${sqSize * 1.08}px`;
        ghost.style.height = `${sqSize * 1.08}px`;
        ghost.innerHTML = pieceSVG(piece);
        ghost.style.transform = `translate3d(${latestX}px, ${latestY}px, 0) translate(-50%, -52%) scale(1.12)`;
        document.body.appendChild(ghost);
      } else if (ghost) {
        ghost.style.transform = `translate3d(${latestX}px, ${latestY}px, 0) translate(-50%, -52%) scale(1.12)`;
      }
      if (hoverRaf === null) {
        hoverRaf = requestAnimationFrame(updateHoverHighlight);
      }
    };

    const onPointerCancel = () => {
      const wasDragging = dragging;
      cleanup();
      onComplete({ dragging: wasDragging, cancelled: true, hit: null, legalMatch: null });
    };

    const onPointerUp = (up) => {
      const wasDragging = dragging;
      const dropX = up.clientX;
      const dropY = up.clientY;
      cleanup();
      if (!wasDragging) {
        onComplete({ dragging: false, cancelled: false, hit: null, legalMatch: null });
        return;
      }
      const hit = resolveFromRect(dropX, dropY);
      const legalMatch = hit ? (legalLookup.get(`${hit.vr},${hit.vc}`)?.move || null) : null;
      onComplete({ dragging: true, cancelled: false, hit, legalMatch });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
  }

  function submitVerifiedMove(GS, from, to, legalMovesFromFrom, onMove) {
    hintArrow = null;
    autoSuggestArrow = null;
    renderArrowOverlay();
    const promoMoves = legalMovesFromFrom.filter(m => m.to[0] === to[0] && m.to[1] === to[1] && m.promotion);
    if (promoMoves.length > 0) {
      openInlinePromotionPicker(
        GS.chess.turn,
        to,
        (promo) => {
          selectedSquare = null;
          onMove(from, to, promo);
        },
        () => {
          render(GS, lastOnMove);
        }
      );
      return;
    }
    selectedSquare = null;
    onMove(from, to, 'Q');
  }

  function render(GS, onMove) {
    lastOnMove = onMove;
    closePromotionPicker();
    const container = document.getElementById('chessBoardEl');
    if (!container || !GS.chess) return;

    const theme = getTheme();
    container.classList.remove('theme-green', 'theme-walnut', 'theme-slate');
    container.classList.add('theme-' + theme);

    const { board, turn, lastMove, inCheck, threats = [], moveHistory = [] } = GS.chess;
    const interactive = canInteract(GS);
    const legalFromSelected = selectedSquare ? getLegalTargetsFrom(GS, selectedSquare[0], selectedSquare[1]) : [];
    const threatSet = new Set(showThreats ? threats.map(t => `${t.r},${t.c}`) : []);

    // Detect if a fresh move just landed so we can smoothly slide it
    const moveKey = lastMove ? `${moveHistory.length}:${lastMove.from.join(',')}-${lastMove.to.join(',')}` : '';
    const shouldSlide = !skipNextSlide && lastMove && moveKey && moveKey !== lastAnimatedKey;
    if (moveKey) lastAnimatedKey = moveKey;
    skipNextSlide = false;

    container.innerHTML = '';

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = boardFlipped ? 7 - vr : vr;
        const c = boardFlipped ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;
        const piece = board[r][c];

        const sq = document.createElement('div');
        sq.className = `chess-sq ${isLight ? 'light' : 'dark'}`;
        sq.dataset.r = r;
        sq.dataset.c = c;

        if (lastMove && ((lastMove.from[0] === r && lastMove.from[1] === c) || (lastMove.to[0] === r && lastMove.to[1] === c))) {
          sq.classList.add('last-move');
        }
        if (selectedSquare && selectedSquare[0] === r && selectedSquare[1] === c) {
          sq.classList.add('selected');
        }
        if (piece && piece === inCheck + 'K') {
          sq.classList.add('in-check');
        }
        if (threatSet.has(`${r},${c}`)) {
          sq.classList.add('threat-alert');
        }

        const targetMove = legalFromSelected.find(m => m.to[0] === r && m.to[1] === c);
        if (targetMove) {
          sq.classList.add(piece || targetMove.enPassant ? 'legal-capture' : 'legal-dot');
        }

        if (vc === 0) {
          const rk = document.createElement('span');
          rk.className = 'chess-coord rank';
          rk.textContent = RANKS[r];
          sq.appendChild(rk);
        }
        if (vr === 7) {
          const fl = document.createElement('span');
          fl.className = 'chess-coord file';
          fl.textContent = FILES[c];
          sq.appendChild(fl);
        }

        if (piece) {
          const pWrap = document.createElement('span');
          pWrap.className = 'chess-piece-wrap';
          pWrap.innerHTML = pieceSVG(piece);

          // Smooth slide transition from origin square to destination square
          if (shouldSlide && lastMove.to[0] === r && lastMove.to[1] === c) {
            const fvr = boardFlipped ? 7 - lastMove.from[0] : lastMove.from[0];
            const fvc = boardFlipped ? 7 - lastMove.from[1] : lastMove.from[1];
            const dxPct = (fvc - vc) * 100;
            const dyPct = (fvr - vr) * 100;
            pWrap.style.transition = 'none';
            pWrap.style.transform = `translate(${dxPct}%, ${dyPct}%)`;
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                pWrap.style.transition = 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1)';
                pWrap.style.transform = 'translate(0, 0)';
              });
            });
          }

          sq.appendChild(pWrap);
        }

        // Direct Pointer Drag-and-Drop + Click-to-Move
        sq.addEventListener('pointerdown', (e) => {
          if (!interactive || e.button > 0) return;

          // Live check (never rely on render-time closures that go stale on tap-select!)
          if (selectedSquare) {
            const activeLegal = getLegalTargetsFrom(GS, selectedSquare[0], selectedSquare[1]);
            const liveTarget = activeLegal.find(m => m.to[0] === r && m.to[1] === c);
            if (liveTarget) {
              hintArrow = null;
              skipNextSlide = false;
              submitVerifiedMove(GS, selectedSquare, [r, c], activeLegal, onMove);
              return;
            }
          }

          // Clicking/grabbing own piece -> start drag + select
          if (piece && piece[0] === turn) {
            e.preventDefault();
            const wasAlreadySelected = selectedSquare && selectedSquare[0] === r && selectedSquare[1] === c;
            selectedSquare = [r, c];

            // Highlight legal dots directly in DOM without resetting drag listener mid-gesture
            const myMoves = getLegalTargetsFrom(GS, r, c);
            container.querySelectorAll('.chess-sq').forEach(cell => {
              cell.classList.remove('selected', 'legal-dot', 'legal-capture', 'drag-over');
              const cr = Number(cell.dataset.r), cc = Number(cell.dataset.c);
              if (cr === r && cc === c) cell.classList.add('selected');
              const lm = myMoves.find(m => m.to[0] === cr && m.to[1] === cc);
              if (lm) cell.classList.add(board[cr][cc] || lm.enPassant ? 'legal-capture' : 'legal-dot');
            });

            startPieceDrag({
              container,
              sq,
              piece,
              flipped: boardFlipped,
              myMoves,
              startEvent: e,
              onComplete: ({ dragging, hit, legalMatch }) => {
                if (dragging) {
                  if (hit && legalMatch) {
                    hintArrow = null;
                    skipNextSlide = true; // Direct drop doesn't need slide-in from origin
                    submitVerifiedMove(GS, [r, c], [hit.r, hit.c], myMoves, onMove);
                  }
                  // If dropped on an invalid square, leave piece cleanly selected without full DOM rebuild
                } else if (wasAlreadySelected) {
                  // Plain tap on already-selected piece -> deselect
                  selectedSquare = null;
                  render(GS, onMove);
                }
              },
            });
            return;
          }

          if (selectedSquare) {
            selectedSquare = null;
            render(GS, onMove);
          }
        });

        container.appendChild(sq);
      }
    }

    renderPlayerBanners(GS);
    renderSidePanel(GS);
    renderArrowOverlay();
  }

  function renderPlayerBanners(GS) {
    const cs = GS.chess;
    if (!cs) return;

    const topSide = boardFlipped ? 'w' : 'b';
    const botSide = boardFlipped ? 'b' : 'w';

    const topPlayer = GS.players.find(p => p.side === topSide) || { name: topSide === 'w' ? 'White' : 'Black', side: topSide };
    const botPlayer = GS.players.find(p => p.side === botSide) || { name: botSide === 'w' ? 'White' : 'Black', side: botSide };

    const wScore = (cs.capturedByWhite || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);
    const bScore = (cs.capturedByBlack || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);

    const fillSlot = (prefix, player, side) => {
      const nameEl = document.getElementById(`${prefix}Name`);
      const eloEl = document.getElementById(`${prefix}Elo`);
      const capEl = document.getElementById(`${prefix}Caps`);
      const avEl = document.getElementById(`${prefix}Avatar`);
      const cardEl = document.getElementById(`${prefix}Card`);

      if (nameEl) nameEl.textContent = player.name || (side === 'w' ? 'White' : 'Black');
      if (eloEl) eloEl.textContent = player.elo ? `(${player.elo})` : (player.isBot ? '(AI)' : '');
      if (avEl) {
        avEl.className = `player-banner-avatar ${player.isCoach ? 'coach' : side}`;
        avEl.innerHTML = player.isCoach
          ? (window.RoyaleIcons?.graduation || '')
          : (player.isBot ? (window.RoyaleIcons?.cpu || '') : pieceSVG(side + 'K'));
      }
      if (cardEl) {
        cardEl.classList.toggle('turn-active', cs.turn === side && cs.winner === null);
      }
      if (capEl) {
        const caps = side === 'w' ? (cs.capturedByWhite || []) : (cs.capturedByBlack || []);
        const diff = side === 'w' ? (wScore - bScore) : (bScore - wScore);
        capEl.innerHTML = caps.map(p => `<span class="cap-mini">${pieceSVG(p)}</span>`).join('') +
          (diff > 0 ? `<span class="mat-diff">+${diff}</span>` : '');
      }
    };

    fillSlot('chessTop', topPlayer, topSide);
    fillSlot('chessBot', botPlayer, botSide);
  }

  let promoEscHandler = null;

  function closePromotionPicker() {
    document.getElementById('chessPromoScrim')?.remove();
    if (promoEscHandler) {
      window.removeEventListener('keydown', promoEscHandler);
      promoEscHandler = null;
    }
  }

  function openInlinePromotionPicker(side, to, onChoose, onCancel) {
    closePromotionPicker();
    const stage = document.getElementById('chessBoardEl')?.closest('.chess-board-stage');
    if (!stage) {
      onChoose('Q');
      return;
    }

    const vr = boardFlipped ? 7 - to[0] : to[0];
    const vc = boardFlipped ? 7 - to[1] : to[1];
    const atBottom = vr >= 4;

    const scrim = document.createElement('div');
    scrim.id = 'chessPromoScrim';
    scrim.className = 'chess-promo-scrim';
    scrim.addEventListener('pointerdown', (e) => {
      if (e.target === scrim) {
        e.stopPropagation();
        closePromotionPicker();
        onCancel?.();
      }
    });

    const col = document.createElement('div');
    col.className = `chess-promo-col ${atBottom ? 'from-bottom' : 'from-top'}`;
    col.style.left = `${vc * 12.5}%`;
    col.setAttribute('role', 'dialog');
    col.setAttribute('aria-label', 'Choose promotion piece');

    const names = { Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' };
    for (const type of ['Q', 'R', 'B', 'N']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chess-promo-btn';
      btn.setAttribute('aria-label', `Promote to ${names[type]}`);
      btn.innerHTML = pieceSVG(side + type);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closePromotionPicker();
        onChoose(type);
      });
      col.appendChild(btn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'chess-promo-cancel';
    closeBtn.setAttribute('aria-label', 'Cancel promotion');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closePromotionPicker();
      onCancel?.();
    });
    col.appendChild(closeBtn);

    scrim.appendChild(col);
    stage.appendChild(scrim);

    promoEscHandler = (ev) => {
      if (ev.key === 'Escape') {
        closePromotionPicker();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', promoEscHandler);
  }

  function renderSidePanel(GS) {
    const cs = GS.chess;
    if (!cs) return;

    const openEl = document.getElementById('chessOpeningName');
    if (openEl) openEl.textContent = cs.opening || 'Starting Position';

    // Vertical Eval Bar (Chess.com style: White fills from bottom when !boardFlipped)
    const cp = Number(cs.evalCp || 0);
    const clamped = Math.max(-900, Math.min(900, cp));
    const whitePct = Math.round(50 + (clamped / 900) * 46);
    const evalFill = document.getElementById('chessEvalFill');
    const evalLabel = document.getElementById('chessEvalLabel');
    const evalVertLabel = document.getElementById('chessEvalVertLabel');

    if (evalFill) evalFill.style.height = `${boardFlipped ? 100 - whitePct : whitePct}%`;
    const evalStr = Math.abs(cp) >= 9000
      ? (cp > 0 ? '+M' : '-M')
      : (cp > 0 ? `+${(cp / 100).toFixed(1)}` : (cp / 100).toFixed(1));
    if (evalLabel) evalLabel.textContent = evalStr;
    if (evalVertLabel) evalVertLabel.textContent = evalStr;

    // Chess.com Coach Speech Bubble
    const isPractice = GS.hasBots || GS.isLocalGame;
    const coachEl = document.getElementById('chessCoachFeedback');
    if (coachEl) {
      if (cs.coachNote) {
        const qClass = String(cs.coachNote.quality || 'Good').toLowerCase();
        const showBetter = cs.coachNote.bestSan && ['inaccuracy', 'mistake', 'blunder'].includes(qClass);
        coachEl.innerHTML = `
          <div class="coach-badge-row">
            <span class="coach-quality ${qClass}">${cs.coachNote.quality}</span>
            <span class="coach-san">${cs.coachNote.san}</span>
            ${showBetter ? `
              <div class="coach-mistake-actions">
                <button type="button" class="coach-better-pill" id="btnCoachShowBetter" title="Preview better move arrow">See ${cs.coachNote.bestSan}</button>
                ${isPractice ? `<button type="button" class="coach-fix-pill" id="btnCoachUndoFix" title="Reverse move and try ${cs.coachNote.bestSan}">Undo &amp; Fix</button>` : ''}
              </div>
            ` : ''}
          </div>
          <p class="coach-speech-text">${cs.coachNote.tip}</p>
        `;
        if (showBetter && cs.coachNote.bestFrom && cs.coachNote.bestTo) {
          document.getElementById('btnCoachShowBetter')?.addEventListener('click', () => {
            setHintArrow(cs.coachNote.bestFrom, cs.coachNote.bestTo, 'rgba(115, 165, 58, 0.92)');
            speakCoachText(`preview-${cs.coachNote.bestSan}-${Date.now()}`, `${cs.coachNote.bestSan} was strongest here.`, 40);
          });
          document.getElementById('btnCoachUndoFix')?.addEventListener('click', () => {
            window._pendingCoachFix = {
              from: cs.coachNote.bestFrom,
              to: cs.coachNote.bestTo,
              san: cs.coachNote.bestSan,
            };
            document.getElementById('btnChessUndo')?.click();
          });
        }
      } else {
        coachEl.innerHTML = `<p class="coach-speech-text">Welcome! Let's play a game and I'll teach you strategy along the way. Make your move to begin!</p>`;
      }
    }

    // Automatic Proactive Coach Suggestions (when it's human's turn & Auto Tips ON)
    const planBox = document.getElementById('chessCoachPlanBox');
    const interactiveNow = canInteract(GS);
    const plan = cs.coachPlan;

    if (autoSuggestEnabled && isPractice && interactiveNow && plan && plan.suggestions?.length > 0) {
      const primary = plan.suggestions[0];
      autoSuggestArrow = { from: primary.from, to: primary.to, color: 'rgba(115, 165, 58, 0.82)' };

      if (planBox) {
        planBox.classList.remove('hidden');
        const fmtEval = (cpVal) => {
          if (Math.abs(cpVal) >= 9000) return cpVal > 0 ? '+M' : '-M';
          const v = (cpVal / 100).toFixed(1);
          return cpVal > 0 ? `+${v}` : v;
        };
        planBox.innerHTML = `
          <div class="coach-plan-head">
            <span class="coach-plan-label">Coach Suggestions</span>
            <div class="coach-plan-mini-btns">
              <button type="button" class="coach-mini-btn" id="btnCoachWhy" title="Explain current plan">Why?</button>
              <button type="button" class="coach-mini-btn" id="btnCoachQuickThreats" title="Highlight undefended pieces">Threats</button>
            </div>
          </div>
          <p class="coach-plan-tip">${plan.headline || primary.reason}</p>
          <div class="coach-suggest-chips">
            ${plan.suggestions.map((s, idx) => `
              <div class="coach-suggest-chip ${idx === 0 ? 'primary' : ''}" data-sidx="${idx}" title="${s.reason}">
                <span class="cs-rank">${idx === 0 ? 'Best' : 'Alt'}</span>
                <strong>${s.san}</strong>
                <span class="cs-eval">${fmtEval(s.evalCp || 0)}</span>
                <button type="button" class="cs-play-btn" data-pidx="${idx}" title="Play ${s.san}">&#9654;</button>
              </div>
            `).join('')}
          </div>
        `;
        document.getElementById('btnCoachWhy')?.addEventListener('click', () => {
          const threatNote = (cs.threats || []).length > 0
            ? `You currently have ${cs.threats.length} undefended piece${cs.threats.length > 1 ? 's' : ''} — watch out!`
            : 'Your pieces are well protected.';
          const fullWhy = `${primary.san}: ${primary.reason} ${threatNote}`;
          const tipEl = planBox.querySelector('.coach-plan-tip');
          if (tipEl) tipEl.textContent = fullWhy;
          setHintArrow(primary.from, primary.to, 'rgba(115, 165, 58, 0.92)');
          speakCoachText(`why-${(cs.moveHistory || []).length}-${Date.now()}`, fullWhy, 40);
        });
        document.getElementById('btnCoachQuickThreats')?.addEventListener('click', () => {
          const active = toggleThreats(GS, lastOnMove);
          document.getElementById('btnChessThreats')?.classList.toggle('active', active);
          const msg = (cs.threats || []).length > 0
            ? `Watch out: ${(cs.threats || []).length} undefended piece${cs.threats.length > 1 ? 's' : ''} highlighted on the board!`
            : 'Great defense — all of your pieces are guarded right now.';
          const tipEl = planBox.querySelector('.coach-plan-tip');
          if (tipEl) tipEl.textContent = msg;
          speakCoachText(`threats-${Date.now()}`, msg, 40);
        });
        planBox.querySelectorAll('.coach-suggest-chip').forEach(chip => {
          const idx = Number(chip.dataset.sidx);
          const s = plan.suggestions[idx];
          if (!s) return;
          const color = idx === 0 ? 'rgba(115, 165, 58, 0.92)' : 'rgba(245, 158, 11, 0.88)';
          chip.addEventListener('mouseenter', () => {
            autoSuggestArrow = { from: s.from, to: s.to, color };
            renderArrowOverlay();
          });
          chip.addEventListener('mouseleave', () => {
            autoSuggestArrow = { from: primary.from, to: primary.to, color: 'rgba(115, 165, 58, 0.82)' };
            renderArrowOverlay();
          });
          chip.addEventListener('click', (e) => {
            if (e.target.closest?.('.cs-play-btn')) return;
            setHintArrow(s.from, s.to, color);
            const tipEl = planBox.querySelector('.coach-plan-tip');
            if (tipEl) tipEl.textContent = `${s.san}: ${s.reason}`;
            speakCoachText(`chip-${s.san}-${Date.now()}`, `${s.san}, ${s.reason}`, 40);
          });
          chip.querySelector('.cs-play-btn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!lastOnMove) return;
            selectedSquare = null;
            hintArrow = null;
            autoSuggestArrow = null;
            renderArrowOverlay();
            lastOnMove(s.from, s.to, s.promotion || 'Q');
          });
        });
      }
    } else {
      autoSuggestArrow = null;
      if (planBox) planBox.classList.add('hidden');
    }

    const tipsBtn = document.getElementById('btnCoachAutoTips');
    if (tipsBtn) {
      tipsBtn.classList.toggle('hidden', !isPractice);
      tipsBtn.classList.toggle('active', autoSuggestEnabled);
      tipsBtn.textContent = autoSuggestEnabled ? 'Tips ON' : 'Tips OFF';
    }

    const voiceBtn = document.getElementById('btnCoachVoice');
    if (voiceBtn) {
      voiceBtn.classList.toggle('hidden', !isPractice);
      voiceBtn.classList.toggle('active', coachVoiceEnabled);
      voiceBtn.textContent = coachVoiceEnabled ? 'Speak ON' : 'Speak OFF';
    }

    if (coachVoiceEnabled && isPractice && interactiveNow) {
      const plyKey = `${(cs.moveHistory || []).length}:${cs.turn}`;
      const importantReaction = cs.coachNote?.tip && ['Blunder', 'Mistake', 'Brilliant', 'Book'].includes(cs.coachNote.quality);
      const hasDanger = Boolean(cs.inCheck) || (cs.threats || []).length > 0;
      const spoken = importantReaction
        ? `${cs.coachNote.tip} ${hasDanger ? (plan?.headline || '') : ''}`
        : (plan?.headline || cs.coachNote?.tip || '');
      speakCoachText(plyKey, spoken, 260);
    }

    const practiceBar = document.getElementById('chessPracticeBar');
    if (practiceBar) {
      practiceBar.classList.toggle('hidden', !isPractice);
    }
    const swapBtn = document.getElementById('btnCoachSwapSide');
    if (swapBtn) {
      swapBtn.classList.toggle('hidden', !GS.hasBots || GS.isLocalGame);
    }

    const movesEl = document.getElementById('chessMoveLog');
    if (movesEl) {
      const hist = cs.moveHistory || [];
      let html = '';
      for (let i = 0; i < hist.length; i += 2) {
        const moveNum = Math.floor(i / 2) + 1;
        const wSan = hist[i]?.san || '';
        const bSan = hist[i + 1]?.san || '';
        html += `<div class="chess-move-row"><span class="cm-num">${moveNum}.</span><span class="cm-san">${wSan}</span><span class="cm-san">${bSan}</span></div>`;
      }
      movesEl.innerHTML = html || '<div class="chess-move-empty">Opening move awaits...</div>';
      movesEl.scrollTop = movesEl.scrollHeight;
    }
  }

  return {
    getTheme,
    setTheme,
    pieceSVG,
    buildBoardArrowSvg,
    startPieceDrag,
    resetSelection,
    setHintArrow,
    clearHintArrow,
    getAutoSuggest,
    toggleAutoSuggest,
    toggleCoachVoice,
    humanizeChessSpeech,
    speakCoachText,
    toggleThreats,
    flipBoard,
    render,
  };
})();
