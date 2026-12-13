/**
 * LUDO ROYALE SUITE — ENTERPRISE ROYAL CHESS RENDERER
 * - Luxury sculpted Staunton vector SVG pieces (ivory-gold White, obsidian-silver Black)
 * - Coach hint arrow overlay, threat vision indicators, and live eval bar
 * - Legal move dots, capture rings, last-move highlight, check aura
 * - Auto-orientation for Black + manual flip toggle + Promotion modal
 */

window.ChessBoard = (function () {
  const FILES = 'abcdefgh';
  const RANKS = '87654321';
  const PIECE_VALUES = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

  let selectedSquare = null;
  let boardFlipped = false;
  let hintArrow = null; // { from: [r,c], to: [r,c] }
  let showThreats = false;
  let svgUid = 0;

  function pieceSVG(code) {
    if (!code) return '';
    const isW = code[0] === 'w';
    const type = code[1];

    const gradId = (isW ? 'stauntonW_' : 'stauntonB_') + (++svgUid);
    const grad = isW
      ? `<linearGradient id="${gradId}" x1="15%" y1="10%" x2="85%" y2="95%">
           <stop offset="0%" stop-color="#FFFDF8"/>
           <stop offset="55%" stop-color="#EDE3CC"/>
           <stop offset="100%" stop-color="#C8B692"/>
         </linearGradient>`
      : `<linearGradient id="${gradId}" x1="15%" y1="10%" x2="85%" y2="95%">
           <stop offset="0%" stop-color="#475569"/>
           <stop offset="48%" stop-color="#1E293B"/>
           <stop offset="100%" stop-color="#090D16"/>
         </linearGradient>`;

    const fill = `url(#${gradId})`;
    const stroke = isW ? '#3B2C1E' : '#090D16';
    const detail = isW ? '#5C442E' : '#94A3B8';
    const hi = isW ? 'rgba(255,255,255,0.85)' : 'rgba(226,232,240,0.38)';

    const shapes = {
      P: `<circle cx="22.5" cy="13.5" r="5" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <path d="M20.5 11.5a2.2 2.2 0 0 1 3 0" stroke="${hi}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
          <path d="M16.5 19.5h12c-.5 1.5-2 2.2-2.5 2.5 1.4 3.2 3.2 6.8 4.2 10.5H14.8c1-3.7 2.8-7.3 4.2-10.5-.5-.3-2-1-2.5-2.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <rect x="12" y="33" width="21" height="4.8" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <line x1="14.5" y1="34.5" x2="30.5" y2="34.5" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,

      R: `<path d="M12.5 9h4v3.2h3.6V9h4.8v3.2h3.6V9h4v6.5l-2.8 2.7v12.3l2 2.5H13.3l2-2.5V18.2l-2.8-2.7V9z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <line x1="15.3" y1="18.2" x2="29.7" y2="18.2" stroke="${detail}" stroke-width="1.3"/>
          <line x1="15.3" y1="30.5" x2="29.7" y2="30.5" stroke="${detail}" stroke-width="1.3"/>
          <rect x="11" y="33.2" width="23" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <line x1="13.5" y1="34.7" x2="31.5" y2="34.7" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,

      N: `<path d="M11.5 33.2h22v4.8h-22z" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M14.5 33.2c0-4.8 1.6-8.4 4.8-11.5-2.4-.2-4.6.8-6.4 2.4l-2.4-2.8c1.4-4 4.2-7.5 7.6-9.8l-.6-3.8 4.2 2c5.4-.5 10.6 3.5 11.2 10.5.5 4.8-1 9.5-3.4 13H14.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M25.5 12c2.8 2.2 4.2 6.5 3.8 12" fill="none" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>
          <circle cx="18.2" cy="16.2" r="1.25" fill="${detail}"/>
          <path d="M13 21.8l1.2-1.2" stroke="${detail}" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="14" y1="34.8" x2="31" y2="34.8" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,

      B: `<circle cx="22.5" cy="7.8" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
          <path d="M22.5 10.5c-5.4 3.4-7.4 8.2-5 13.8 1.1 2.4 2 4.2 2 6.2h6c0-2 .9-3.8 2-6.2 2.4-5.6.4-10.4-5-13.8z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M19.5 17.5l6 4.5M25.5 17.5l-6 4.5" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M16.5 29.8h12" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>
          <path d="M11.5 33.8c3.4-1.8 7.2-2.6 11-2.6s7.6.8 11 2.6v4.2h-22v-4.2z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <line x1="14" y1="35.3" x2="31" y2="35.3" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,

      Q: `<circle cx="8.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <circle cx="14.8" cy="9.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <circle cx="22.5" cy="7.8" r="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <circle cx="30.2" cy="9.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <circle cx="36.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <path d="M9.6 15.8l4.8 9.2 1.2-13.2 6.9 12.2 6.9-12.2 1.2 13.2 4.8-9.2-3.4 16.5H13l-3.4-16.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <line x1="14" y1="30" x2="31" y2="30" stroke="${detail}" stroke-width="1.3"/>
          <rect x="11.5" y="33.2" width="22" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <line x1="14" y1="34.8" x2="31" y2="34.8" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,

      K: `<path d="M22.5 5.5v6.2M19.3 8.4h6.4" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M22.5 11.8c-2 0-3.5 1.2-4 2.8-2.6-1.4-6.8-.3-7.5 3.6-.8 4.4 2.2 9.2 3.8 14h15.4c1.6-4.8 4.6-9.6 3.8-14-.7-3.9-4.9-5-7.5-3.6-.5-1.6-2-2.8-4-2.8z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M18.2 16.5c1.8-1 3.4-.5 4.3 1.4.9-1.9 2.5-2.4 4.3-1.4M15.5 28.8h14" fill="none" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>
          <rect x="11.5" y="33.2" width="22" height="4.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <line x1="14" y1="34.8" x2="31" y2="34.8" stroke="${hi}" stroke-width="1" stroke-linecap="round"/>`,
    };

    return `<svg class="chess-piece-svg" viewBox="0 0 45 45"><defs>${grad}</defs>${shapes[type] || ''}</svg>`;
  }

  function resetSelection(autoFlipSide = null) {
    selectedSquare = null;
    hintArrow = null;
    if (autoFlipSide !== null) {
      boardFlipped = autoFlipSide === 'b';
    }
  }

  function setHintArrow(from, to) {
    hintArrow = from && to ? { from, to } : null;
    renderArrowOverlay();
  }

  function clearHintArrow() {
    hintArrow = null;
    renderArrowOverlay();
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

  function renderArrowOverlay() {
    const overlay = document.getElementById('chessArrowOverlay');
    if (!overlay) return;
    if (!hintArrow) {
      overlay.innerHTML = '';
      return;
    }

    const toCoord = ([r, c]) => {
      const vr = boardFlipped ? 7 - r : r;
      const vc = boardFlipped ? 7 - c : c;
      return [vc * 100 + 50, vr * 100 + 50];
    };

    const [x1, y1] = toCoord(hintArrow.from);
    const [x2, y2] = toCoord(hintArrow.to);
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const endX = x2 - ux * 18, endY = y2 - uy * 18;

    overlay.innerHTML = `
      <defs>
        <marker id="coachArrowHead" markerWidth="6" markerHeight="6" refX="3.5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="rgba(245, 158, 11, 0.92)"/>
        </marker>
      </defs>
      <circle cx="${x1}" cy="${y1}" r="18" fill="rgba(245, 158, 11, 0.25)"/>
      <line x1="${x1}" y1="${y1}" x2="${endX}" y2="${endY}"
            stroke="rgba(245, 158, 11, 0.88)" stroke-width="14" stroke-linecap="round"
            marker-end="url(#coachArrowHead)"/>
    `;
  }

  function render(GS, onMove) {
    const container = document.getElementById('chessBoardEl');
    if (!container || !GS.chess) return;

    const { board, turn, lastMove, inCheck, threats = [] } = GS.chess;
    const interactive = canInteract(GS);
    const legalFromSelected = selectedSquare ? getLegalTargetsFrom(GS, selectedSquare[0], selectedSquare[1]) : [];
    const threatSet = new Set(showThreats ? threats.map(t => `${t.r},${t.c}`) : []);

    container.innerHTML = '';

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = boardFlipped ? 7 - vr : vr;
        const c = boardFlipped ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;
        const piece = board[r][c];

        const sq = document.createElement('button');
        sq.type = 'button';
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
          sq.appendChild(pWrap);
        }

        sq.addEventListener('click', () => {
          if (!interactive) return;

          if (selectedSquare && targetMove) {
            hintArrow = null;
            const promoMoves = legalFromSelected.filter(m => m.to[0] === r && m.to[1] === c && m.promotion);
            if (promoMoves.length > 0) {
              openPromotionModal(turn, selectedSquare, [r, c], (promo) => {
                selectedSquare = null;
                onMove([promoMoves[0].from[0], promoMoves[0].from[1]], [r, c], promo);
              });
              return;
            }
            const from = selectedSquare;
            selectedSquare = null;
            onMove(from, [r, c], 'Q');
            return;
          }

          if (piece && piece[0] === turn) {
            if (selectedSquare && selectedSquare[0] === r && selectedSquare[1] === c) {
              selectedSquare = null;
            } else {
              selectedSquare = [r, c];
            }
            render(GS, onMove);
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

    renderArrowOverlay();
    renderSidePanel(GS);
  }

  function openPromotionModal(side, from, to, onChoose) {
    const modal = document.getElementById('promoModal');
    const grid = document.getElementById('promoOptions');
    if (!modal || !grid) {
      onChoose('Q');
      return;
    }
    grid.innerHTML = '';
    for (const type of ['Q', 'R', 'B', 'N']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-choice';
      btn.innerHTML = pieceSVG(side + type);
      btn.addEventListener('click', () => {
        modal.classList.add('hidden');
        onChoose(type);
      });
      grid.appendChild(btn);
    }
    modal.classList.remove('hidden');
  }

  function renderSidePanel(GS) {
    const cs = GS.chess;
    if (!cs) return;

    const wScore = (cs.capturedByWhite || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);
    const bScore = (cs.capturedByBlack || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);

    const capWhiteEl = document.getElementById('chessCapByWhite');
    const capBlackEl = document.getElementById('chessCapByBlack');
    if (capWhiteEl) {
      const diff = wScore - bScore;
      capWhiteEl.innerHTML = (cs.capturedByWhite || []).map(p => `<span class="cap-mini">${pieceSVG(p)}</span>`).join('') +
        (diff > 0 ? `<span class="mat-diff">+${diff}</span>` : '');
    }
    if (capBlackEl) {
      const diff = bScore - wScore;
      capBlackEl.innerHTML = (cs.capturedByBlack || []).map(p => `<span class="cap-mini">${pieceSVG(p)}</span>`).join('') +
        (diff > 0 ? `<span class="mat-diff">+${diff}</span>` : '');
    }

    // Opening Name
    const openEl = document.getElementById('chessOpeningName');
    if (openEl) openEl.textContent = cs.opening || 'Starting Position';

    // Eval Bar
    const cp = Number(cs.evalCp || 0);
    const clamped = Math.max(-900, Math.min(900, cp));
    const whitePct = Math.round(50 + (clamped / 900) * 46);
    const evalFill = document.getElementById('chessEvalFill');
    const evalLabel = document.getElementById('chessEvalLabel');
    if (evalFill) evalFill.style.width = `${whitePct}%`;
    if (evalLabel) {
      if (Math.abs(cp) >= 9000) evalLabel.textContent = cp > 0 ? '+M' : '-M';
      else {
        const pawns = (cp / 100).toFixed(1);
        evalLabel.textContent = cp > 0 ? `+${pawns}` : `${pawns}`;
      }
    }

    // Coach Card
    const coachEl = document.getElementById('chessCoachFeedback');
    if (coachEl) {
      if (cs.coachNote) {
        const qClass = String(cs.coachNote.quality || 'Good').toLowerCase();
        coachEl.innerHTML = `
          <div class="coach-badge-row">
            <span class="coach-quality ${qClass}">${cs.coachNote.quality}</span>
            <span class="coach-san">${cs.coachNote.san}</span>
          </div>
          <p class="coach-tip">${cs.coachNote.tip}</p>
        `;
      } else {
        coachEl.innerHTML = `<p class="coach-tip muted">Control the center (e4, d4, e5, d5), develop Knights &amp; Bishops early, and castle your King to safety.</p>`;
      }
    }

    // Practice toolbar visibility (Hint, Undo, Vision only in AI / Local Practice)
    const practiceBar = document.getElementById('chessPracticeBar');
    if (practiceBar) {
      practiceBar.classList.toggle('hidden', !GS.hasBots && !GS.isLocalGame);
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
    pieceSVG,
    resetSelection,
    setHintArrow,
    clearHintArrow,
    toggleThreats,
    flipBoard,
    render,
  };
})();
