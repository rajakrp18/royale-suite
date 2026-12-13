/**
 * ROYALE SUITE — CHESS PUZZLES & FULL-GAME ANALYZER
 * - Tactical Chess Puzzles (Rating, Streak, Category Filter, Multi-move Auto-Reply, Hint Arrows)
 * - Post-Game Analyzer & Match History (Accuracy %, Eval Graph, Best-Move Arrows, PGN Import)
 */

window.ChessStudio = (function () {
  const FILES = 'abcdefgh';
  const RANKS = '87654321';
  const PIECE_VALUES = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

  let puzzlesCache = null;
  let activeCategory = 'all';
  let puzzleIdx = 0;
  let currentPuzzle = null;
  let puzzleStep = 0;
  let puzzleSelected = null;
  let puzzleSolved = false;
  let puzzleUsedHint = false;
  let puzzleFailedOnce = false;
  let puzzleStreak = 0;

  let reviewData = null;
  let reviewPly = 0;
  let reviewFlipped = false;
  let reviewTitle = 'Game Review';

  function getPuzzleRating() {
    const r = Number(localStorage.getItem('royale_puzzle_rating'));
    return Number.isFinite(r) && r > 0 ? r : 800;
  }
  function setPuzzleRating(val) {
    const clamped = Math.max(400, Math.min(2800, Math.round(val)));
    localStorage.setItem('royale_puzzle_rating', String(clamped));
    const el = document.getElementById('puzzleUserRating');
    if (el) el.textContent = String(clamped);
  }

  function updateStreakUI() {
    const el = document.getElementById('puzzleStreak');
    if (el) el.textContent = String(puzzleStreak);
  }

  function drawOverlayArrow(svgId, from, to, flipped, color = 'rgba(115, 165, 58, 0.88)') {
    const svg = document.getElementById(svgId);
    if (!svg) return;
    if (!from || !to) {
      svg.innerHTML = '';
      return;
    }
    if (window.ChessBoard?.buildBoardArrowSvg) {
      svg.innerHTML = window.ChessBoard.buildBoardArrowSvg(from, to, flipped, color);
      return;
    }
    svg.innerHTML = '';
  }

  function renderGenericBoard(containerId, state, opts = {}) {
    const container = document.getElementById(containerId);
    if (!container || !state) return;

    const theme = window.ChessBoard?.getTheme?.() || 'green';
    container.classList.remove('theme-green', 'theme-walnut', 'theme-slate');
    container.classList.add('theme-' + theme);

    const { board, lastMove, inCheck, legalMoves = [], turn } = state;
    const { flipped = false, selected = null, onSquareClick = null, onDragDrop = null, slideMove = false } = opts;

    const legalFromSel = selected
      ? legalMoves.filter(m => m.from[0] === selected[0] && m.from[1] === selected[1])
      : [];

    container.innerHTML = '';
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;
        const piece = board[r][c];

        const sq = document.createElement('div');
        sq.className = `chess-sq ${isLight ? 'light' : 'dark'}`;
        sq.dataset.r = r;
        sq.dataset.c = c;

        if (lastMove && ((lastMove.from[0] === r && lastMove.from[1] === c) || (lastMove.to[0] === r && lastMove.to[1] === c))) {
          sq.classList.add('last-move');
        }
        if (selected && selected[0] === r && selected[1] === c) {
          sq.classList.add('selected');
        }
        if (piece && inCheck && piece === inCheck + 'K') {
          sq.classList.add('in-check');
        }

        const targetMove = legalFromSel.find(m => m.to[0] === r && m.to[1] === c);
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
          const pw = document.createElement('span');
          pw.className = 'chess-piece-wrap';
          pw.innerHTML = window.ChessBoard.pieceSVG(piece);

          if (slideMove && lastMove && lastMove.to[0] === r && lastMove.to[1] === c) {
            const fvr = flipped ? 7 - lastMove.from[0] : lastMove.from[0];
            const fvc = flipped ? 7 - lastMove.from[1] : lastMove.from[1];
            pw.style.transition = 'none';
            pw.style.transform = `translate(${(fvc - vc) * 100}%, ${(fvr - vr) * 100}%)`;
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                pw.style.transition = 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1)';
                pw.style.transform = 'translate(0, 0)';
              });
            });
          }
          sq.appendChild(pw);
        }

        if (onDragDrop && piece && piece[0] === turn && legalMoves.length > 0) {
          sq.addEventListener('pointerdown', (e) => {
            if (e.button > 0) return;
            if (selected && targetMove) {
              onSquareClick?.(r, c, piece, targetMove);
              return;
            }
            e.preventDefault();
            const myMoves = legalMoves.filter(m => m.from[0] === r && m.from[1] === c);
            container.querySelectorAll('.chess-sq').forEach(cell => {
              cell.classList.remove('selected', 'legal-dot', 'legal-capture', 'drag-over');
              const cr = Number(cell.dataset.r), cc = Number(cell.dataset.c);
              if (cr === r && cc === c) cell.classList.add('selected');
              const lm = myMoves.find(m => m.to[0] === cr && m.to[1] === cc);
              if (lm) cell.classList.add(board[cr][cc] || lm.enPassant ? 'legal-capture' : 'legal-dot');
            });

            const sx = e.clientX, sy = e.clientY;
            let dragging = false, ghost = null;
            const srcWrap = sq.querySelector('.chess-piece-wrap');
            const rect = sq.getBoundingClientRect();

            const resolveDropCoords = (clientX, clientY) => {
              const under = document.elementFromPoint(clientX, clientY)?.closest?.('.chess-sq');
              if (under && container.contains(under)) {
                return [Number(under.dataset.r), Number(under.dataset.c)];
              }
              const cRect = container.getBoundingClientRect();
              if (cRect.width > 0 && clientX >= cRect.left && clientX <= cRect.right && clientY >= cRect.top && clientY <= cRect.bottom) {
                const vc = Math.min(7, Math.max(0, Math.floor(((clientX - cRect.left) / cRect.width) * 8)));
                const vr = Math.min(7, Math.max(0, Math.floor(((clientY - cRect.top) / cRect.height) * 8)));
                return [flipped ? 7 - vr : vr, flipped ? 7 - vc : vc];
              }
              return null;
            };

            const onMove = (mv) => {
              if (!dragging && Math.hypot(mv.clientX - sx, mv.clientY - sy) > 6) {
                dragging = true;
                if (srcWrap) srcWrap.style.opacity = '0.18';
                ghost = document.createElement('div');
                ghost.className = 'chess-drag-ghost';
                ghost.style.width = `${rect.width * 1.08}px`;
                ghost.style.height = `${rect.height * 1.08}px`;
                ghost.innerHTML = window.ChessBoard.pieceSVG(piece);
                document.body.appendChild(ghost);
              }
              if (dragging && ghost) {
                ghost.style.left = `${mv.clientX}px`;
                ghost.style.top = `${mv.clientY}px`;
                container.querySelectorAll('.chess-sq.drag-over').forEach(el => el.classList.remove('drag-over'));
                const coords = resolveDropCoords(mv.clientX, mv.clientY);
                if (coords) {
                  const [tr, tc] = coords;
                  if (myMoves.some(m => m.to[0] === tr && m.to[1] === tc)) {
                    const targetEl = container.querySelector(`.chess-sq[data-r="${tr}"][data-c="${tc}"]`);
                    if (targetEl) targetEl.classList.add('drag-over');
                  }
                }
              }
            };

            const onUp = (up) => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              window.removeEventListener('pointercancel', onUp);
              container.querySelectorAll('.chess-sq.drag-over').forEach(el => el.classList.remove('drag-over'));
              if (ghost) ghost.remove();
              if (srcWrap) srcWrap.style.opacity = '1';

              if (dragging) {
                const coords = resolveDropCoords(up.clientX, up.clientY);
                if (coords) {
                  const [tr, tc] = coords;
                  const dropMove = myMoves.find(m => m.to[0] === tr && m.to[1] === tc);
                  if (dropMove) {
                    onDragDrop([r, c], [tr, tc], dropMove);
                    return;
                  }
                }
                onSquareClick?.(r, c, piece, null, true);
              } else {
                onSquareClick?.(r, c, piece, targetMove, false);
              }
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
          });
        } else if (onSquareClick) {
          sq.addEventListener('click', () => onSquareClick(r, c, piece, targetMove));
        }

        container.appendChild(sq);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // 1. TACTICAL CHESS PUZZLES
  // ═══════════════════════════════════════════════════════════

  function getFilteredPuzzles() {
    if (!puzzlesCache) return [];
    if (activeCategory === 'all') return puzzlesCache;
    return puzzlesCache.filter(p => p.category === activeCategory);
  }

  function loadPuzzle(idx = 0) {
    const list = getFilteredPuzzles();
    if (list.length === 0) return;
    puzzleIdx = ((idx % list.length) + list.length) % list.length;
    currentPuzzle = list[puzzleIdx];
    puzzleStep = 0;
    puzzleSelected = null;
    puzzleSolved = false;
    puzzleUsedHint = false;
    puzzleFailedOnce = false;

    document.getElementById('puzzleThemeBadge').textContent = currentPuzzle.theme;
    document.getElementById('puzzleEloBadge').textContent = String(currentPuzzle.rating);
    document.getElementById('puzzleTitle').textContent = currentPuzzle.title;
    const sideText = currentPuzzle.side === 'w' ? 'White to move' : 'Black to move';
    document.getElementById('puzzleTurnBanner').textContent = `${sideText} — Find the winning move`;
    document.getElementById('puzzleFeedbackBox').innerHTML = `<p class="coach-tip muted">Inspect checks, captures, and threats first.</p>`;
    drawOverlayArrow('puzzleArrowOverlay', null, null, false);
    renderPuzzleBoard();
  }

  function attemptPuzzleMove(fromR, fromC, toR, toC, flipped) {
    if (puzzleSolved || !currentPuzzle) return;
    const expected = currentPuzzle.solutionMoves[puzzleStep];
    if (!expected) return;

    drawOverlayArrow('puzzleArrowOverlay', null, null, flipped);
    const isMatch =
      expected.from[0] === fromR &&
      expected.from[1] === fromC &&
      expected.to[0] === toR &&
      expected.to[1] === toC;

    if (!isMatch) {
      puzzleSelected = null;
      puzzleStreak = 0;
      updateStreakUI();
      if (!puzzleFailedOnce) {
        puzzleFailedOnce = true;
        setPuzzleRating(getPuzzleRating() - 10);
      }
      window.SFX?.noMoves();
      document.getElementById('puzzleFeedbackBox').innerHTML = `
        <div class="coach-badge-row"><span class="coach-quality blunder">Try Again</span></div>
        <p class="coach-tip">Not the strongest move — check forcing checks or undefended pieces.</p>
      `;
      renderPuzzleBoard();
      return;
    }

    puzzleSelected = null;
    if (expected.checkmate) window.SFX?.chessCheck();
    else if (expected.promotion) window.SFX?.chessPromote();
    else if (expected.captured) window.SFX?.chessCapture();
    else if (expected.check) window.SFX?.chessCheck();
    else window.SFX?.chessMove();

    puzzleStep++;
    renderPuzzleBoard();

    if (puzzleStep >= currentPuzzle.solutionMoves.length) {
      finishPuzzleSolved();
    } else {
      setTimeout(() => {
        if (!currentPuzzle || puzzleStep >= currentPuzzle.solutionMoves.length) return;
        const oppMove = currentPuzzle.solutionMoves[puzzleStep];
        if (oppMove.captured) window.SFX?.chessCapture();
        else window.SFX?.chessMove();
        puzzleStep++;
        document.getElementById('puzzleFeedbackBox').innerHTML = `
          <div class="coach-badge-row"><span class="coach-quality good">Keep Going</span><span class="coach-san">${expected.san}</span></div>
          <p class="coach-tip">Good! Now finish the combination.</p>
        `;
        renderPuzzleBoard();
      }, 420);
    }
  }

  function renderPuzzleBoard() {
    if (!currentPuzzle) return;
    const state = currentPuzzle.states[puzzleStep] || currentPuzzle.states[0];
    const flipped = currentPuzzle.side === 'b';

    renderGenericBoard('puzzleBoardEl', state, {
      flipped,
      selected: puzzleSelected,
      slideMove: puzzleStep > 0,
      onDragDrop(from, to) {
        attemptPuzzleMove(from[0], from[1], to[0], to[1], flipped);
      },
      onSquareClick(r, c, piece, targetMove, forceSelectOnly = false) {
        if (puzzleSolved) return;
        if (!forceSelectOnly && puzzleSelected && targetMove) {
          attemptPuzzleMove(puzzleSelected[0], puzzleSelected[1], r, c, flipped);
          return;
        }
        if (piece && piece[0] === state.turn) {
          puzzleSelected = (!forceSelectOnly && puzzleSelected && puzzleSelected[0] === r && puzzleSelected[1] === c) ? null : [r, c];
          renderPuzzleBoard();
        } else if (puzzleSelected) {
          puzzleSelected = null;
          renderPuzzleBoard();
        }
      },
    });
  }

  function finishPuzzleSolved() {
    puzzleSolved = true;
    puzzleStreak++;
    updateStreakUI();
    if (!puzzleFailedOnce) {
      const gain = puzzleUsedHint ? 8 : 18;
      setPuzzleRating(getPuzzleRating() + gain);
    }
    window.SFX?.victory();
    document.getElementById('puzzleTurnBanner').textContent = 'Puzzle Solved!';
    document.getElementById('puzzleFeedbackBox').innerHTML = `
      <div class="coach-badge-row">
        <span class="coach-quality best">Solved</span>
        <span class="coach-san">${currentPuzzle.solution.join(' ')}</span>
      </div>
      <p class="coach-tip">${currentPuzzle.explanation}</p>
    `;
  }

  function openPuzzles(socket, showScreenFn) {
    showScreenFn('puzzles');
    setPuzzleRating(getPuzzleRating());
    updateStreakUI();

    if (puzzlesCache) {
      loadPuzzle(puzzleIdx);
      return;
    }

    socket.emit('getChessPuzzles', null, (r) => {
      if (r?.success && Array.isArray(r.puzzles)) {
        puzzlesCache = r.puzzles;
        loadPuzzle(0);
      } else {
        window.showToast?.('Failed to load puzzles');
      }
    });
  }

  // ═══════════════════════════════════════════════════════════
  // 2. GAME REVIEW, MATCH HISTORY & PGN ANALYZER
  // ═══════════════════════════════════════════════════════════

  function getMatchHistory() {
    try {
      return JSON.parse(localStorage.getItem('royale_chess_history') || '[]');
    } catch (e) {
      return [];
    }
  }

  function recordMatchToHistory(entry) {
    if (!entry || !Array.isArray(entry.moves) || entry.moves.length === 0) return;
    try {
      const list = getMatchHistory();
      list.unshift({
        id: 'g_' + Date.now(),
        date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        ...entry,
      });
      localStorage.setItem('royale_chess_history', JSON.stringify(list.slice(0, 25)));
    } catch (e) {}
  }

  function switchAnalyzerTab(tabName) {
    document.querySelectorAll('#analyzerTabs .academy-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });
    document.getElementById('analyzerPaneReview')?.classList.toggle('hidden', tabName !== 'review');
    document.getElementById('analyzerPaneHistory')?.classList.toggle('hidden', tabName !== 'history');
    document.getElementById('analyzerPaneImport')?.classList.toggle('hidden', tabName !== 'import');
    if (tabName === 'history') renderHistoryList();
  }

  function renderHistoryList(socket) {
    const listEl = document.getElementById('chessHistoryList');
    if (!listEl) return;
    const history = getMatchHistory();
    if (history.length === 0) {
      listEl.innerHTML = `<div class="chess-move-empty">No Chess matches recorded yet. Finish a game vs AI or Local, or paste a PGN in the PGN tab!</div>`;
      return;
    }

    listEl.innerHTML = history.map((g, idx) => `
      <div class="history-card">
        <div class="history-top">
          <span>${g.whiteName} vs ${g.blackName}</span>
          <span class="coach-quality ${g.resultTag || 'good'}">${g.resultLabel}</span>
        </div>
        <div class="history-meta">
          <span>${g.date} &bull; ${Math.ceil((g.moves?.length || 0) / 2)} moves</span>
          <button type="button" class="btn-review-row" data-hist-idx="${idx}">Review</button>
        </div>
      </div>
    `).join('');

    listEl.querySelectorAll('.btn-review-row').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = history[Number(btn.dataset.histIdx)];
        if (item && window._royaleSocket) {
          runGameAnalysis(window._royaleSocket, {
            moves: item.moves,
            title: `${item.whiteName} vs ${item.blackName}`,
          });
        }
      });
    });
  }

  function renderEvalGraph() {
    const svg = document.getElementById('reviewEvalGraph');
    if (!svg || !reviewData || !reviewData.frames.length) return;
    const frames = reviewData.frames;
    const w = 240, h = 48, mid = 24;
    const n = Math.max(1, frames.length - 1);

    const pts = frames.map((f, idx) => {
      const x = (idx / n) * w;
      const cp = Math.max(-700, Math.min(700, f.evalCp || 0));
      const y = mid - (cp / 700) * (mid - 4);
      return [x, y];
    });

    const linePts = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaPts = `0,${mid} ${linePts} ${w},${mid}`;
    const [curX, curY] = pts[reviewPly] || [0, mid];

    svg.innerHTML = `
      <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <polygon points="${areaPts}" fill="rgba(248, 250, 252, 0.2)"/>
      <polyline points="${linePts}" fill="none" stroke="#FBBF24" stroke-width="1.8"/>
      <line x1="${curX.toFixed(1)}" y1="0" x2="${curX.toFixed(1)}" y2="${h}" stroke="#F59E0B" stroke-width="1.4" stroke-dasharray="2 2"/>
      <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="3.4" fill="#FDE68A" stroke="#0F172A" stroke-width="1"/>
    `;

    svg.onclick = (e) => {
      const rect = svg.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ply = Math.round(ratio * n);
      jumpToReviewPly(ply);
    };
  }

  function renderReviewFrame() {
    if (!reviewData || !reviewData.frames.length) return;
    const frame = reviewData.frames[reviewPly] || reviewData.frames[0];

    renderGenericBoard('reviewBoardEl', frame, { flipped: reviewFlipped, slideMove: reviewPly > 0 });

    // Best move arrow if inaccuracy / mistake / blunder
    const note = frame.coachNote;
    if (note && note.bestFrom && note.bestTo && (note.quality === 'Inaccuracy' || note.quality === 'Mistake' || note.quality === 'Blunder')) {
      drawOverlayArrow('reviewArrowOverlay', note.bestFrom, note.bestTo, reviewFlipped, 'rgba(129, 182, 76, 0.92)');
    } else {
      drawOverlayArrow('reviewArrowOverlay', null, null, reviewFlipped);
    }

    // Captured bars
    const wScore = (frame.capturedByWhite || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);
    const bScore = (frame.capturedByBlack || []).reduce((s, p) => s + (PIECE_VALUES[p[1]] || 0), 0);
    const capW = document.getElementById('reviewCapByWhite');
    const capB = document.getElementById('reviewCapByBlack');
    if (capW) {
      const d = wScore - bScore;
      capW.innerHTML = (frame.capturedByWhite || []).map(p => `<span class="cap-mini">${window.ChessBoard.pieceSVG(p)}</span>`).join('') + (d > 0 ? `<span class="mat-diff">+${d}</span>` : '');
    }
    if (capB) {
      const d = bScore - wScore;
      capB.innerHTML = (frame.capturedByBlack || []).map(p => `<span class="cap-mini">${window.ChessBoard.pieceSVG(p)}</span>`).join('') + (d > 0 ? `<span class="mat-diff">+${d}</span>` : '');
    }

    document.getElementById('reviewOpeningName').textContent = frame.opening || 'Starting Position';
    const cp = Number(frame.evalCp || 0);
    const evalStr = Math.abs(cp) >= 9000 ? (cp > 0 ? '+M' : '-M') : (cp > 0 ? `+${(cp / 100).toFixed(1)}` : (cp / 100).toFixed(1));
    document.getElementById('reviewEvalLabel').textContent = evalStr;

    const clamped = Math.max(-900, Math.min(900, cp));
    const whitePct = Math.round(50 + (clamped / 900) * 46);
    const vFill = document.getElementById('reviewVertEvalFill');
    const vLab = document.getElementById('reviewVertEvalLabel');
    if (vFill) vFill.style.height = `${reviewFlipped ? 100 - whitePct : whitePct}%`;
    if (vLab) vLab.textContent = evalStr;

    const fb = document.getElementById('reviewMoveFeedback');
    if (fb) {
      if (note) {
        fb.innerHTML = `
          <div class="coach-badge-row">
            <span class="coach-quality ${note.quality.toLowerCase()}">${note.quality}</span>
            <span class="coach-san">${frame.san}</span>
          </div>
          <p class="coach-speech-text">${note.tip}</p>
        `;
      } else {
        fb.innerHTML = `<p class="coach-speech-text">Starting position — step forward to inspect every move!</p>`;
      }
    }

    // Highlight active ply in move log
    document.querySelectorAll('#reviewMoveLog .cm-san').forEach(el => {
      el.classList.toggle('active-ply', Number(el.dataset.ply) === reviewPly);
    });

    renderEvalGraph();
  }

  function jumpToReviewPly(ply) {
    if (!reviewData) return;
    reviewPly = Math.max(0, Math.min(reviewData.frames.length - 1, ply));
    const f = reviewData.frames[reviewPly];
    if (f?.inCheck) window.SFX?.chessCheck();
    else if (f?.san?.includes('x')) window.SFX?.chessCapture();
    else if (reviewPly > 0) window.SFX?.chessMove();
    renderReviewFrame();
  }

  function renderReviewSummary() {
    if (!reviewData) return;
    document.getElementById('reviewWhiteAcc').textContent = `${reviewData.whiteAccuracy}%`;
    document.getElementById('reviewBlackAcc').textContent = `${reviewData.blackAccuracy}%`;

    const wc = reviewData.whiteCounts || {};
    const bc = reviewData.blackCounts || {};
    const countsEl = document.getElementById('reviewCountsRow');
    if (countsEl) {
      const bestTot = (wc.Best || 0) + (bc.Best || 0) + (wc.Excellent || 0) + (bc.Excellent || 0);
      const bookTot = (wc.Book || 0) + (bc.Book || 0);
      const brilTot = (wc.Brilliant || 0) + (bc.Brilliant || 0);
      countsEl.innerHTML = `
        ${brilTot ? `<span class="rev-count-chip">Brilliant: ${brilTot}</span>` : ''}
        ${bookTot ? `<span class="rev-count-chip">Book: ${bookTot}</span>` : ''}
        <span class="rev-count-chip">Best: ${bestTot}</span>
        <span class="rev-count-chip">Inacc: ${(wc.Inaccuracy || 0) + (bc.Inaccuracy || 0)}</span>
        <span class="rev-count-chip">Mistake: ${(wc.Mistake || 0) + (bc.Mistake || 0)}</span>
        <span class="rev-count-chip">Blunder: ${(wc.Blunder || 0) + (bc.Blunder || 0)}</span>
      `;
    }

    const logEl = document.getElementById('reviewMoveLog');
    if (logEl) {
      const frames = reviewData.frames;
      let html = '';
      for (let i = 1; i < frames.length; i += 2) {
        const moveNum = Math.floor((i - 1) / 2) + 1;
        const wF = frames[i];
        const bF = frames[i + 1];
        html += `
          <div class="chess-move-row">
            <span class="cm-num">${moveNum}.</span>
            <span class="cm-san clickable" data-ply="${i}">${wF?.san || ''}</span>
            <span class="cm-san clickable" data-ply="${bF ? i + 1 : -1}">${bF?.san || ''}</span>
          </div>
        `;
      }
      logEl.innerHTML = html || '<div class="chess-move-empty">No moves.</div>';
      logEl.querySelectorAll('.cm-san[data-ply]').forEach(el => {
        const p = Number(el.dataset.ply);
        if (p > 0) el.addEventListener('click', () => jumpToReviewPly(p));
      });
    }
  }

  function runGameAnalysis(socket, payload) {
    window._royaleSocket = socket;
    window.showToast?.('Analyzing match...');
    socket.emit('analyzeChessGame', payload, (res) => {
      if (!res?.success || !res.analysis) {
        window.showToast?.(res?.error || 'Could not analyze game');
        return;
      }
      reviewData = res.analysis;
      reviewPly = reviewData.frames.length - 1;
      reviewFlipped = false;
      reviewTitle = payload.title || 'Game Review';
      document.getElementById('analyzerMatchTitle').textContent = reviewTitle;
      switchAnalyzerTab('review');
      renderReviewSummary();
      renderReviewFrame();
    });
  }

  function openAnalyzer(socket, showScreenFn, payload = null) {
    window._royaleSocket = socket;
    showScreenFn('analyzer');
    if (payload && (payload.moves?.length || payload.pgn)) {
      runGameAnalysis(socket, payload);
    } else {
      const hist = getMatchHistory();
      renderHistoryList(socket);
      switchAnalyzerTab(hist.length > 0 ? 'history' : 'import');
      if (!reviewData) {
        renderGenericBoard('reviewBoardEl', {
          board: [
            ['bR','bN','bB','bQ','bK','bB','bN','bR'],
            ['bP','bP','bP','bP','bP','bP','bP','bP'],
            [null,null,null,null,null,null,null,null],
            [null,null,null,null,null,null,null,null],
            [null,null,null,null,null,null,null,null],
            [null,null,null,null,null,null,null,null],
            ['wP','wP','wP','wP','wP','wP','wP','wP'],
            ['wR','wN','wB','wQ','wK','wB','wN','wR'],
          ],
          legalMoves: [],
        });
      }
    }
  }

  function bindEvents(socket, showScreenFn) {
    window._royaleSocket = socket;

    document.getElementById('btnPuzzleBack')?.addEventListener('click', () => showScreenFn('welcome'));
    document.getElementById('btnAnalyzerBack')?.addEventListener('click', () => showScreenFn('welcome'));
    document.getElementById('btnAnalyzerFlip')?.addEventListener('click', () => {
      reviewFlipped = !reviewFlipped;
      if (reviewData) renderReviewFrame();
    });

    // Puzzle controls
    document.querySelectorAll('#puzzleFilterRow .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#puzzleFilterRow .pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeCategory = btn.dataset.cat || 'all';
        loadPuzzle(0);
      });
    });

    document.getElementById('btnPuzzleHint')?.addEventListener('click', () => {
      if (!currentPuzzle || puzzleSolved) return;
      puzzleUsedHint = true;
      const expected = currentPuzzle.solutionMoves[puzzleStep];
      const flipped = currentPuzzle.side === 'b';
      if (expected) drawOverlayArrow('puzzleArrowOverlay', expected.from, expected.to, flipped);
      window.SFX?.coachHint();
      document.getElementById('puzzleFeedbackBox').innerHTML = `
        <div class="coach-badge-row"><span class="coach-quality hint">Hint</span></div>
        <p class="coach-tip">${currentPuzzle.hint}</p>
      `;
    });

    document.getElementById('btnPuzzleRetry')?.addEventListener('click', () => {
      if (currentPuzzle) loadPuzzle(puzzleIdx);
    });

    document.getElementById('btnPuzzleSolve')?.addEventListener('click', () => {
      if (!currentPuzzle) return;
      puzzleUsedHint = true;
      puzzleFailedOnce = true;
      puzzleStep = currentPuzzle.states.length - 1;
      puzzleSolved = true;
      drawOverlayArrow('puzzleArrowOverlay', null, null, currentPuzzle.side === 'b');
      renderPuzzleBoard();
      document.getElementById('puzzleFeedbackBox').innerHTML = `
        <div class="coach-badge-row">
          <span class="coach-quality practice">Solution</span>
          <span class="coach-san">${currentPuzzle.solution.join(' ')}</span>
        </div>
        <p class="coach-tip">${currentPuzzle.explanation}</p>
      `;
    });

    document.getElementById('btnPuzzleNext')?.addEventListener('click', () => {
      loadPuzzle(puzzleIdx + 1);
    });

    // Analyzer tabs & transport
    document.querySelectorAll('#analyzerTabs .academy-tab').forEach(tab => {
      tab.addEventListener('click', () => switchAnalyzerTab(tab.dataset.tab));
    });

    document.getElementById('btnRevFirst')?.addEventListener('click', () => jumpToReviewPly(0));
    document.getElementById('btnRevPrev')?.addEventListener('click', () => jumpToReviewPly(reviewPly - 1));
    document.getElementById('btnRevNext')?.addEventListener('click', () => jumpToReviewPly(reviewPly + 1));
    document.getElementById('btnRevLast')?.addEventListener('click', () => reviewData && jumpToReviewPly(reviewData.frames.length - 1));

    document.getElementById('btnAnalyzePgn')?.addEventListener('click', () => {
      const pgn = document.getElementById('pgnInputArea')?.value.trim();
      if (!pgn) return window.showToast?.('Paste PGN moves first');
      runGameAnalysis(socket, { pgn, title: 'Imported PGN Analysis' });
    });

    window.addEventListener('keydown', (e) => {
      if (!document.getElementById('screen-analyzer')?.classList.contains('active')) return;
      if (document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') jumpToReviewPly(reviewPly - 1);
      else if (e.key === 'ArrowRight') jumpToReviewPly(reviewPly + 1);
      else if (e.key === 'Home') jumpToReviewPly(0);
      else if (e.key === 'End' && reviewData) jumpToReviewPly(reviewData.frames.length - 1);
    });
  }

  return {
    bindEvents,
    openPuzzles,
    openAnalyzer,
    recordMatchToHistory,
  };
})();
