/**
 * LUDO ROYALE SUITE — FULL LEGAL CHESS ENGINE + ALPHA-BETA AI
 * - Complete FIDE rules: Castling, En Passant, Promotion (Q/R/B/N)
 * - Check, Checkmate, Stalemate, Threefold Repetition, 50-Move, Insufficient Material
 * - Standard Algebraic Notation (SAN) move history & captured material tracking
 * - 3-tier AI: Easy, Medium (Depth 2), Hard (Depth 3 Alpha-Beta + PST + MVV-LVA)
 */

const FILES = 'abcdefgh';
const RANKS = '87654321';

const PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PST = {
  P: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0],
  ],
  N: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  B: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  R: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0],
  ],
  Q: [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [-5,   0,  5,  5,  5,  5,  0, -5],
    [0,    0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20],
  ],
  K: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,  20,  0,  0,  0,  0, 20, 20],
    [20,  30, 10,  0,  0, 10, 30, 20],
  ],
};

function createInitialBoard() {
  return [
    ['bR','bN','bB','bQ','bK','bB','bN','bR'],
    ['bP','bP','bP','bP','bP','bP','bP','bP'],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    ['wP','wP','wP','wP','wP','wP','wP','wP'],
    ['wR','wN','wB','wQ','wK','wB','wN','wR'],
  ];
}

function getPositionKey(board, turn, castling, enPassant) {
  const bStr = board.map(row => row.map(p => p || '.').join('')).join('/');
  const cStr = (castling.wK ? 'K' : '') + (castling.wQ ? 'Q' : '') + (castling.bK ? 'k' : '') + (castling.bQ ? 'q' : '') || '-';
  const epStr = enPassant ? `${FILES[enPassant.c]}${RANKS[enPassant.r]}` : '-';
  return `${bStr} ${turn} ${cStr} ${epStr}`;
}

function createInitialState() {
  const board = createInitialBoard();
  const castling = { wK: true, wQ: true, bK: true, bQ: true };
  const key = getPositionKey(board, 'w', castling, null);
  return {
    gameType: 'chess',
    board,
    turn: 'w',
    currentTurn: 0, // playerIndex whose side matches turn
    castling,
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    positionCounts: { [key]: 1 },
    moveHistory: [],
    capturedByWhite: [],
    capturedByBlack: [],
    lastMove: null,
    inCheck: null,
    winner: null,
    resultReason: null,
    drawOffer: null,
    opening: 'Starting Position',
    evalCp: 0,
    threats: [],
    coachNote: null,
    legalMoves: [], // populated below
  };
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(board, targetR, targetC, byColor) {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // A white pawn at targetR+1 attacks targetR
  const pawnPiece = byColor + 'P';
  if (inBounds(targetR + pawnDir, targetC - 1) && board[targetR + pawnDir][targetC - 1] === pawnPiece) return true;
  if (inBounds(targetR + pawnDir, targetC + 1) && board[targetR + pawnDir][targetC + 1] === pawnPiece) return true;

  // Knight attacks
  const knightPiece = byColor + 'N';
  const kOff = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of kOff) {
    const nr = targetR + dr, nc = targetC + dc;
    if (inBounds(nr, nc) && board[nr][nc] === knightPiece) return true;
  }

  // King attacks
  const kingPiece = byColor + 'K';
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr, nc = targetC + dc;
      if (inBounds(nr, nc) && board[nr][nc] === kingPiece) return true;
    }
  }

  // Orthogonal rays (Rook / Queen)
  const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dr, dc] of ortho) {
    let nr = targetR + dr, nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p[0] === byColor && (p[1] === 'R' || p[1] === 'Q')) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (const [dr, dc] of diag) {
    let nr = targetR + dr, nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p[0] === byColor && (p[1] === 'B' || p[1] === 'Q')) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }

  return false;
}

function findKing(board, color) {
  const k = color + 'K';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === k) return [r, c];
    }
  }
  return null;
}

function isInCheck(board, color) {
  const kp = findKing(board, color);
  if (!kp) return false;
  return isSquareAttacked(board, kp[0], kp[1], color === 'w' ? 'b' : 'w');
}

function cloneBoard(board) {
  return board.map(row => row.slice());
}

function generatePseudoMoves(state, color) {
  const { board, castling, enPassant } = state;
  const opp = color === 'w' ? 'b' : 'w';
  const moves = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece[0] !== color) continue;
      const type = piece[1];

      if (type === 'P') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        // Forward 1
        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            for (const pr of ['Q','R','B','N']) {
              moves.push({ from: [r, c], to: [r1, c], piece, promotion: pr });
            }
          } else {
            moves.push({ from: [r, c], to: [r1, c], piece });
            // Forward 2
            const r2 = r + dir * 2;
            if (r === startRow && !board[r2][c]) {
              moves.push({ from: [r, c], to: [r2, c], piece, doublePush: true });
            }
          }
        }

        // Captures + En Passant
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target[0] === opp) {
            if (r1 === promoRow) {
              for (const pr of ['Q','R','B','N']) {
                moves.push({ from: [r, c], to: [r1, nc], piece, captured: target, promotion: pr });
              }
            } else {
              moves.push({ from: [r, c], to: [r1, nc], piece, captured: target });
            }
          } else if (enPassant && enPassant.r === r1 && enPassant.c === nc) {
            moves.push({
              from: [r, c], to: [r1, nc], piece,
              captured: opp + 'P', enPassant: true,
            });
          }
        }
      } else if (type === 'N') {
        const offs = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of offs) {
          const nr = r + dr, nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || t[0] === opp) {
            moves.push({ from: [r, c], to: [nr, nc], piece, captured: t || undefined });
          }
        }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        const dirs = [];
        if (type === 'B' || type === 'Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (type === 'R' || type === 'Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (inBounds(nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              moves.push({ from: [r, c], to: [nr, nc], piece });
            } else {
              if (t[0] === opp) moves.push({ from: [r, c], to: [nr, nc], piece, captured: t });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      } else if (type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || t[0] === opp) {
              moves.push({ from: [r, c], to: [nr, nc], piece, captured: t || undefined });
            }
          }
        }

        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
          // Kingside
          if (castling[color + 'K'] &&
              !board[homeRow][5] && !board[homeRow][6] &&
              board[homeRow][7] === color + 'R' &&
              !isSquareAttacked(board, homeRow, 5, opp) &&
              !isSquareAttacked(board, homeRow, 6, opp)) {
            moves.push({ from: [homeRow, 4], to: [homeRow, 6], piece, castle: 'K' });
          }
          // Queenside
          if (castling[color + 'Q'] &&
              !board[homeRow][3] && !board[homeRow][2] && !board[homeRow][1] &&
              board[homeRow][0] === color + 'R' &&
              !isSquareAttacked(board, homeRow, 3, opp) &&
              !isSquareAttacked(board, homeRow, 2, opp)) {
            moves.push({ from: [homeRow, 4], to: [homeRow, 2], piece, castle: 'Q' });
          }
        }
      }
    }
  }
  return moves;
}

function applyMoveToBoard(board, move) {
  const b = cloneBoard(board);
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  const color = move.piece[0];

  b[tr][tc] = move.promotion ? color + move.promotion : move.piece;
  b[fr][fc] = null;

  if (move.enPassant) {
    b[fr][tc] = null; // Remove captured pawn beside
  }
  if (move.castle === 'K') {
    b[tr][5] = b[tr][7];
    b[tr][7] = null;
  } else if (move.castle === 'Q') {
    b[tr][3] = b[tr][0];
    b[tr][0] = null;
  }
  return b;
}

function getLegalMoves(state, color = state.turn) {
  const pseudo = generatePseudoMoves(state, color);
  return pseudo.filter(m => {
    const nextB = applyMoveToBoard(state.board, m);
    return !isInCheck(nextB, color);
  });
}

function isInsufficientMaterial(board) {
  const pieces = { w: [], b: [] };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p[1] === 'K') continue;
      pieces[p[0]].push({ type: p[1], sqColor: (r + c) % 2 });
    }
  }
  const w = pieces.w, b = pieces.b;
  if (w.length === 0 && b.length === 0) return true;
  if (w.length === 0 && b.length === 1 && (b[0].type === 'B' || b[0].type === 'N')) return true;
  if (b.length === 0 && w.length === 1 && (w[0].type === 'B' || w[0].type === 'N')) return true;
  if (w.length === 1 && b.length === 1 && w[0].type === 'B' && b[0].type === 'B' && w[0].sqColor === b[0].sqColor) {
    return true;
  }
  return false;
}

function formatSAN(state, move, allLegalMoves, givesCheck, isCheckmate) {
  if (move.castle === 'K') return 'O-O' + (isCheckmate ? '#' : givesCheck ? '+' : '');
  if (move.castle === 'Q') return 'O-O-O' + (isCheckmate ? '#' : givesCheck ? '+' : '');

  const type = move.piece[1];
  const dest = FILES[move.to[1]] + RANKS[move.to[0]];
  let san = '';

  if (type === 'P') {
    if (move.captured) {
      san += FILES[move.from[1]] + 'x';
    }
    san += dest;
    if (move.promotion) san += '=' + move.promotion;
  } else {
    san += type;
    // Disambiguation
    const sameType = allLegalMoves.filter(m =>
      m.piece === move.piece &&
      m.to[0] === move.to[0] &&
      m.to[1] === move.to[1] &&
      (m.from[0] !== move.from[0] || m.from[1] !== move.from[1])
    );
    if (sameType.length > 0) {
      const sameFile = sameType.some(m => m.from[1] === move.from[1]);
      const sameRank = sameType.some(m => m.from[0] === move.from[0]);
      if (!sameFile) san += FILES[move.from[1]];
      else if (!sameRank) san += RANKS[move.from[0]];
      else san += FILES[move.from[1]] + RANKS[move.from[0]];
    }
    if (move.captured) san += 'x';
    san += dest;
  }

  if (isCheckmate) san += '#';
  else if (givesCheck) san += '+';
  return san;
}

function computeNextCastling(castling, move) {
  const next = { ...castling };
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  if (move.piece === 'wK') { next.wK = false; next.wQ = false; }
  if (move.piece === 'bK') { next.bK = false; next.bQ = false; }
  if (fr === 7 && fc === 0) next.wQ = false;
  if (fr === 7 && fc === 7) next.wK = false;
  if (fr === 0 && fc === 0) next.bQ = false;
  if (fr === 0 && fc === 7) next.bK = false;
  if (tr === 7 && tc === 0) next.wQ = false;
  if (tr === 7 && tc === 7) next.wK = false;
  if (tr === 0 && tc === 0) next.bQ = false;
  if (tr === 0 && tc === 7) next.bK = false;
  return next;
}

/**
 * Execute a validated chess move on gameState, updating turn, clocks, SAN, and end conditions.
 */
function executeMove(gameState, players, from, to, promotion = 'Q') {
  const legal = getLegalMoves(gameState, gameState.turn);
  const move = legal.find(m =>
    m.from[0] === from[0] && m.from[1] === from[1] &&
    m.to[0] === to[0] && m.to[1] === to[1] &&
    (!m.promotion || m.promotion === promotion)
  );
  if (!move) return null;

  const color = gameState.turn;
  const opp = color === 'w' ? 'b' : 'w';

  const nextBoard = applyMoveToBoard(gameState.board, move);
  const nextCastling = computeNextCastling(gameState.castling, move);
  const nextEP = move.doublePush ? { r: (move.from[0] + move.to[0]) / 2, c: move.from[1] } : null;

  const nextHalfMove = (move.piece[1] === 'P' || move.captured) ? 0 : gameState.halfMoveClock + 1;
  const nextFullMove = color === 'b' ? gameState.fullMoveNumber + 1 : gameState.fullMoveNumber;

  const oppInCheck = isInCheck(nextBoard, opp);
  const tempState = { board: nextBoard, turn: opp, castling: nextCastling, enPassant: nextEP };
  const oppLegal = getLegalMoves(tempState, opp);
  const isCheckmate = oppInCheck && oppLegal.length === 0;
  const isStalemate = !oppInCheck && oppLegal.length === 0;

  const san = formatSAN(gameState, move, legal, oppInCheck, isCheckmate);

  if (move.captured) {
    if (color === 'w') gameState.capturedByWhite.push(move.captured);
    else gameState.capturedByBlack.push(move.captured);
  }

  gameState.board = nextBoard;
  gameState.castling = nextCastling;
  gameState.enPassant = nextEP;
  gameState.halfMoveClock = nextHalfMove;
  gameState.fullMoveNumber = nextFullMove;
  gameState.turn = opp;
  gameState.currentTurn = players.findIndex(p => p.side === opp);
  if (gameState.currentTurn === -1) gameState.currentTurn = color === 'w' ? 1 : 0;
  gameState.lastMove = { from: move.from, to: move.to };
  gameState.inCheck = oppInCheck ? opp : null;
  gameState.drawOffer = null;

  const key = getPositionKey(nextBoard, opp, nextCastling, nextEP);
  gameState.positionCounts[key] = (gameState.positionCounts[key] || 0) + 1;

  gameState.moveHistory.push({
    from: move.from,
    to: move.to,
    san,
    piece: move.piece,
    captured: move.captured || null,
    promotion: move.promotion || null,
    check: oppInCheck,
    checkmate: isCheckmate,
  });

  gameState.opening = detectOpening(gameState.moveHistory);
  gameState.threats = getThreatenedSquares(nextBoard, opp);

  if (isCheckmate) {
    gameState.winner = players.findIndex(p => p.side === color);
    gameState.resultReason = 'checkmate';
    gameState.legalMoves = [];
    gameState.evalCp = color === 'w' ? 9900 : -9900;
  } else if (isStalemate) {
    gameState.winner = 'draw';
    gameState.resultReason = 'stalemate';
    gameState.legalMoves = [];
    gameState.evalCp = 0;
  } else if (isInsufficientMaterial(nextBoard)) {
    gameState.winner = 'draw';
    gameState.resultReason = 'insufficient';
    gameState.legalMoves = [];
    gameState.evalCp = 0;
  } else if (gameState.positionCounts[key] >= 3) {
    gameState.winner = 'draw';
    gameState.resultReason = 'threefold';
    gameState.legalMoves = [];
    gameState.evalCp = 0;
  } else if (nextHalfMove >= 100) {
    gameState.winner = 'draw';
    gameState.resultReason = 'fiftyMove';
    gameState.legalMoves = [];
    gameState.evalCp = 0;
  } else {
    gameState.legalMoves = oppLegal.map(m => ({
      from: m.from, to: m.to, promotion: m.promotion || null,
      captured: Boolean(m.captured), castle: m.castle || null, enPassant: Boolean(m.enPassant),
    }));
  }

  return { move, san, oppInCheck, isCheckmate, isStalemate };
}

function hydrateLegalMoves(gameState) {
  const legal = getLegalMoves(gameState, gameState.turn);
  gameState.legalMoves = legal.map(m => ({
    from: m.from, to: m.to, promotion: m.promotion || null,
    captured: Boolean(m.captured), castle: m.castle || null, enPassant: Boolean(m.enPassant),
  }));
}

// ═══════════════════════════════════════════════════════════════
// OPENING BOOK, THREAT VISION, SNAPSHOTS & CHESS COACH
// ═══════════════════════════════════════════════════════════════

const PIECE_NAMES = { P: 'Pawn', N: 'Knight', B: 'Bishop', R: 'Rook', Q: 'Queen', K: 'King' };

const OPENINGS = [
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ruy Lopez: Morphy Defense'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Ruy Lopez'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Italian Game: Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Italian Game: Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
  ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'],
  ['e4 e5 Nf3 Nf6', "Petrov's Defense"],
  ['e4 e5 Nf3 d6', 'Philidor Defense'],
  ['e4 e5 Nc3', 'Vienna Game'],
  ['e4 e5 f4', "King's Gambit"],
  ['e4 e5', "King's Pawn Opening"],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian Defense: Najdorf'],
  ['e4 c5 Nf3 Nc6 d4', 'Sicilian Defense: Open'],
  ['e4 c5', 'Sicilian Defense'],
  ['e4 e6 d4 d5', 'French Defense'],
  ['e4 e6', 'French Defense'],
  ['e4 c6 d4 d5', 'Caro-Kann Defense'],
  ['e4 c6', 'Caro-Kann Defense'],
  ['e4 d5', 'Scandinavian Defense'],
  ['e4 d6 d4 Nf6', 'Pirc Defense'],
  ['e4', "King's Pawn Game"],
  ['d4 d5 c4 e6', "Queen's Gambit Declined"],
  ['d4 d5 c4 c6', 'Slav Defense'],
  ['d4 d5 c4 dxc4', "Queen's Gambit Accepted"],
  ['d4 d5 c4', "Queen's Gambit"],
  ['d4 d5 Bf4', 'London System'],
  ['d4 Nf6 c4 g6 Nc3 Bg7', "King's Indian Defense"],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'],
  ['d4 Nf6 Bf4', 'London System'],
  ['d4 Nf6 c4', 'Indian Defense'],
  ['d4 d5', "Queen's Pawn Game"],
  ['d4', "Queen's Pawn Opening"],
  ['c4 e5', 'English Opening: Reversed Sicilian'],
  ['c4', 'English Opening'],
  ['Nf3 d5', 'Reti Opening'],
  ['Nf3', 'Zukertort Opening'],
];

function detectOpening(moveHistory) {
  if (!moveHistory || moveHistory.length === 0) return 'Starting Position';
  const line = moveHistory.slice(0, 14).map(m => m.san.replace(/[+#]/g, '')).join(' ');
  for (const [prefix, name] of OPENINGS) {
    if (line.startsWith(prefix)) return name;
  }
  return moveHistory.length > 10 ? 'Middlegame Battle' : 'Irregular Opening';
}

function getThreatenedSquares(board, side) {
  const opp = side === 'w' ? 'b' : 'w';
  const threats = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p[0] !== side || p[1] === 'K') continue;
      if (!isSquareAttacked(board, r, c, opp)) continue;
      const defended = isSquareAttacked(board, r, c, side);
      if (!defended) {
        threats.push({ r, c, piece: p, undefended: true });
      }
    }
  }
  return threats;
}

function describeMoveReason(move, san, givesCheck, isCheckmate, beforeBoard = null, afterBoard = null) {
  if (isCheckmate) return 'Delivers checkmate — game over!';
  if (move.castle === 'K' || move.castle === 'Q') return 'Gets your King castled to safety and activates the Rook.';
  if (move.promotion) return `Promotes that pawn into a powerful ${PIECE_NAMES[move.promotion] || 'Queen'}!`;

  const side = move.piece[0];
  const opp = side === 'w' ? 'b' : 'w';
  const pName = PIECE_NAMES[move.piece[1]] || 'Piece';
  const destSq = FILES[move.to[1]] + RANKS[move.to[0]];
  const isCenter = move.to[0] >= 2 && move.to[0] <= 5 && move.to[1] >= 2 && move.to[1] <= 5;
  const wasAttacked = beforeBoard && move.piece[1] !== 'K' && isSquareAttacked(beforeBoard, move.from[0], move.from[1], opp);
  const destSafe = afterBoard ? !isSquareAttacked(afterBoard, move.to[0], move.to[1], opp) : true;

  if (move.captured) {
    const capName = PIECE_NAMES[move.captured[1]] || 'Piece';
    const gain = (PIECE_VALUES[move.captured[1]] || 0) - (PIECE_VALUES[move.piece[1]] || 0);
    if (givesCheck) return `Takes the ${capName} on ${destSq} with check!`;
    if (destSafe) return `Grabs the undefended ${capName} on ${destSq}.`;
    if (gain > 0) return `Wins the exchange capturing the ${capName} on ${destSq}.`;
    if (gain === 0) return `Trades ${capName}s cleanly on ${destSq}.`;
    return `Captures on ${destSq} to open lines.`;
  }

  if (givesCheck) return `Checks the King on ${destSq}, forcing a response.`;
  if (wasAttacked && destSafe) return `Rescues your attacked ${pName} onto a safe square (${destSq}).`;
  if (move.piece[1] === 'K') return `Steps the King to a safer spot on ${destSq}.`;
  if ((move.piece[1] === 'N' || move.piece[1] === 'B') && isCenter) return `Develops your ${pName} actively toward the center (${destSq}).`;
  if (isCenter) return `Stakes a claim in the center on ${destSq}.`;
  return `Moves your ${pName} to a stronger square on ${destSq}.`;
}

function createSnapshot(gameState) {
  return {
    board: cloneBoard(gameState.board),
    turn: gameState.turn,
    currentTurn: gameState.currentTurn,
    castling: { ...gameState.castling },
    enPassant: gameState.enPassant ? { ...gameState.enPassant } : null,
    halfMoveClock: gameState.halfMoveClock,
    fullMoveNumber: gameState.fullMoveNumber,
    positionCounts: { ...gameState.positionCounts },
    moveHistory: gameState.moveHistory.map(m => ({ ...m, from: [...m.from], to: [...m.to] })),
    capturedByWhite: gameState.capturedByWhite.slice(),
    capturedByBlack: gameState.capturedByBlack.slice(),
    lastMove: gameState.lastMove ? { from: [...gameState.lastMove.from], to: [...gameState.lastMove.to] } : null,
    inCheck: gameState.inCheck,
    winner: gameState.winner,
    resultReason: gameState.resultReason,
    opening: gameState.opening,
    evalCp: gameState.evalCp,
    threats: (gameState.threats || []).map(t => ({ ...t })),
    coachNote: gameState.coachNote ? { ...gameState.coachNote } : null,
    coachPlan: gameState.coachPlan ? JSON.parse(JSON.stringify(gameState.coachPlan)) : null,
  };
}

function restoreSnapshot(gameState, snap) {
  gameState.board = cloneBoard(snap.board);
  gameState.turn = snap.turn;
  gameState.currentTurn = snap.currentTurn;
  gameState.castling = { ...snap.castling };
  gameState.enPassant = snap.enPassant ? { ...snap.enPassant } : null;
  gameState.halfMoveClock = snap.halfMoveClock;
  gameState.fullMoveNumber = snap.fullMoveNumber;
  gameState.positionCounts = { ...snap.positionCounts };
  gameState.moveHistory = snap.moveHistory.map(m => ({ ...m, from: [...m.from], to: [...m.to] }));
  gameState.capturedByWhite = snap.capturedByWhite.slice();
  gameState.capturedByBlack = snap.capturedByBlack.slice();
  gameState.lastMove = snap.lastMove ? { from: [...snap.lastMove.from], to: [...snap.lastMove.to] } : null;
  gameState.inCheck = snap.inCheck;
  gameState.winner = snap.winner;
  gameState.resultReason = snap.resultReason;
  gameState.drawOffer = null;
  gameState.opening = snap.opening;
  gameState.evalCp = snap.evalCp;
  gameState.threats = (snap.threats || []).map(t => ({ ...t }));
  gameState.coachNote = snap.coachNote ? { ...snap.coachNote } : null;
  gameState.coachPlan = snap.coachPlan ? JSON.parse(JSON.stringify(snap.coachPlan)) : null;
  hydrateLegalMoves(gameState);
}

function isBookLine(moveHistory, sanCandidate) {
  const hist = (moveHistory || []).map(m => m.san.replace(/[+#]/g, ''));
  const line = [...hist, sanCandidate.replace(/[+#]/g, '')].join(' ');
  return OPENINGS.some(([prefix]) => prefix === line || prefix.startsWith(line + ' '));
}

function getBestScoredMove(state, depth = 2, qDepth = 1) {
  const color = state.turn;
  const opp = color === 'w' ? 'b' : 'w';
  const legal = getLegalMoves(state, color);
  if (legal.length === 0) return null;
  orderMoves(legal);

  let bestMove = legal[0];
  let bestVal = -Infinity;
  const evals = [];

  for (const m of legal) {
    if (m.promotion && m.promotion !== 'Q') continue;
    const nextState = {
      board: applyMoveToBoard(state.board, m),
      turn: opp,
      castling: computeNextCastling(state.castling, m),
      enPassant: m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null,
    };
    const val = alphaBeta(nextState, depth - 1, -Infinity, Infinity, false, color, qDepth, 0);
    evals.push({ move: m, val });
    if (val > bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return { bestMove, bestVal, evals, legal };
}

function getTopScoredMoves(state, maxDepth = 3, qDepth = 2, maxMs = 240, limit = 2) {
  const color = state.turn;
  const opp = color === 'w' ? 'b' : 'w';
  const legal = getLegalMoves(state, color);
  if (legal.length === 0) return [];
  orderMoves(legal);

  const histLen = (state.moveHistory || []).length;
  const candidates = [];

  // Pass 1: full depth-2 + quiescence scan so zero tactical blunders slip through
  for (const m of legal) {
    if (m.promotion && m.promotion !== 'Q') continue;
    const nextBoard = applyMoveToBoard(state.board, m);
    const nextCast = computeNextCastling(state.castling, m);
    const nextEp = m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null;
    const oppCheck = isInCheck(nextBoard, opp);
    const nextState = { board: nextBoard, turn: opp, castling: nextCast, enPassant: nextEp };
    const oppLegal = getLegalMoves(nextState, opp);
    const isMate = oppCheck && oppLegal.length === 0;
    const san = formatSAN(state, m, legal, oppCheck, isMate);

    let val;
    if (isMate) {
      val = 99999;
    } else if (oppLegal.length === 0) {
      val = 0; // Stalemate
    } else {
      val = alphaBeta(nextState, 1, -Infinity, Infinity, false, color, qDepth, 0);
      if (histLen < 10 && isBookLine(state.moveHistory, san)) {
        val += 18;
      }
    }
    candidates.push({ move: m, nextState, nextBoard, oppCheck, isMate, san, val });
  }

  candidates.sort((a, b) => b.val - a.val);

  // Pass 2: refine top candidates to maxDepth with quiescence search bounded by maxMs
  if (maxDepth >= 3 && candidates.length > 0 && candidates[0].val < 90000) {
    const deadline = Date.now() + maxMs;
    const topSlice = candidates.slice(0, Math.min(8, candidates.length));
    for (const c of topSlice) {
      if (Date.now() > deadline) break;
      if (c.isMate) continue;
      let deepVal = alphaBeta(c.nextState, maxDepth - 1, -Infinity, Infinity, false, color, qDepth, deadline);
      if (histLen < 10 && isBookLine(state.moveHistory, c.san)) deepVal += 18;
      c.val = deepVal;
    }
    candidates.sort((a, b) => b.val - a.val);
  }

  return candidates.slice(0, limit).map(c => ({
    from: c.move.from,
    to: c.move.to,
    promotion: c.move.promotion || null,
    san: c.san,
    reason: describeMoveReason(c.move, c.san, c.oppCheck, c.isMate, state.board, c.nextBoard),
    val: c.val,
    evalCp: color === 'w' ? Math.round(c.val) : -Math.round(c.val),
  }));
}

function getHintMove(gameState) {
  if (gameState.winner !== null) return null;
  const top = getTopScoredMoves(gameState, 3, 2, 260, 1);
  return top[0] || null;
}

function getCoachSuggestions(gameState, maxSuggestions = 2) {
  if (!gameState || gameState.winner !== null) return null;
  const side = gameState.turn;
  const top = getTopScoredMoves(gameState, 3, 2, 160, maxSuggestions);
  if (!top || top.length === 0) return null;

  const primary = top[0];
  const filtered = [primary];
  if (top[1] && primary.val < 90000 && (primary.val - top[1].val) <= 130) {
    filtered.push(top[1]);
  }

  let pieceCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (gameState.board[r][c]) pieceCount++;
    }
  }
  const sideEvalCp = side === 'w' ? primary.evalCp : -primary.evalCp;
  const threats = getThreatenedSquares(gameState.board, side);

  let headline = `Recommended: ${primary.san} — ${primary.reason}`;
  if (gameState.inCheck) {
    headline = 'Watch out — your King is in check! Block, capture my attacker, or step to safety.';
  } else if (threats.length > 0) {
    const h = threats[0];
    headline = `Heads up! Your ${PIECE_NAMES[h.piece[1]]} on ${FILES[h.c]}${RANKS[h.r]} is hanging right now. Protect or move it!`;
  } else if ((gameState.moveHistory || []).length < 10 && pieceCount >= 24) {
    headline = 'Opening goal: bring out your Knights and Bishops toward the center and castle early.';
  } else if (pieceCount <= 10) {
    headline = 'Endgame time! Bring your King toward the center and look to push passed pawns.';
  } else if (sideEvalCp > 250) {
    headline = "You're ahead! Keep your pieces coordinated, trade carefully, and protect your King.";
  } else if (sideEvalCp < -260) {
    headline = "Stay sharp — don't give up! Look for active counterplay and target loose pieces.";
  } else if (primary.val - (filtered[1]?.val ?? primary.val) > 85) {
    headline = `Key moment: ${primary.san} stands out — ${primary.reason}`;
  }

  return {
    turn: side,
    headline,
    suggestions: filtered.map(s => ({
      from: s.from,
      to: s.to,
      promotion: s.promotion,
      san: s.san,
      reason: s.reason,
      evalCp: s.evalCp,
    })),
  };
}

function analyzePositionAndMove(beforeSnap, playedMove, san, afterState) {
  const moverColor = beforeSnap.turn;
  const res = getBestScoredMove(beforeSnap, 2, 1);
  if (!res) return null;

  const { bestMove, bestVal, evals, legal } = res;
  const playedEntry = evals.find(e =>
    e.move.from[0] === playedMove.from[0] && e.move.from[1] === playedMove.from[1] &&
    e.move.to[0] === playedMove.to[0] && e.move.to[1] === playedMove.to[1]
  );
  const playedVal = playedEntry ? playedEntry.val : bestVal;
  const curLine = (afterState.moveHistory || []).map(m => m.san.replace(/[+#]/g, '')).join(' ');
  const isBookMove = curLine.length > 0 && OPENINGS.some(([prefix]) => prefix === curLine || prefix.startsWith(curLine + ' '));

  const cpLoss = isBookMove ? 0 : Math.max(0, bestVal - playedVal);
  const evalCp = moverColor === 'w' ? playedVal : -playedVal;
  afterState.evalCp = afterState.winner === 'draw' ? 0 : (afterState.resultReason === 'checkmate' ? (moverColor === 'w' ? 9900 : -9900) : evalCp);

  const opp = moverColor === 'w' ? 'b' : 'w';
  const bestNextBoard = applyMoveToBoard(beforeSnap.board, bestMove);
  const bestCheck = isInCheck(bestNextBoard, opp);
  const bestSan = formatSAN(beforeSnap, bestMove, legal, bestCheck, false);

  let quality = 'Best';
  if (isBookMove) {
    quality = 'Book';
  } else {
    if (cpLoss > 280) quality = 'Blunder';
    else if (cpLoss > 125) quality = 'Mistake';
    else if (cpLoss > 50) quality = 'Inaccuracy';
    else if (cpLoss > 20) quality = 'Good';
    else if (cpLoss > 8) quality = 'Excellent';
    else if (playedMove.captured && !bestMove.captured && playedVal >= bestVal - 5 && PIECE_VALUES[playedMove.piece[1]] >= 320 && isSquareAttacked(afterState.board, playedMove.to[0], playedMove.to[1], opp)) {
      quality = 'Brilliant';
    }
  }

  const hanging = getThreatenedSquares(afterState.board, moverColor);
  const moveDesc = describeMoveReason(playedMove, san, Boolean(afterState.inCheck), afterState.resultReason === 'checkmate', beforeSnap.board, afterState.board);
  const bestDesc = describeMoveReason(bestMove, bestSan, bestCheck, false, beforeSnap.board, bestNextBoard);

  let tip;
  if (quality === 'Book') {
    tip = `Classical theory! You're following ${afterState.opening}.`;
  } else if (quality === 'Brilliant') {
    tip = `Brilliant sacrifice! ${san} tears the position open and puts real pressure on the King.`;
  } else if (quality === 'Best' || quality === 'Excellent') {
    tip = quality === 'Best' ? `Nice find! ${moveDesc}` : `Strong move! ${moveDesc}`;
  } else if (quality === 'Good') {
    tip = `Solid choice — ${moveDesc}`;
  } else if (hanging.length > 0 && (quality === 'Mistake' || quality === 'Blunder')) {
    const h = hanging[0];
    const warn = quality === 'Blunder' ? 'Ouch — that drops material!' : 'Careful!';
    tip = `${warn} Your ${PIECE_NAMES[h.piece[1]]} on ${FILES[h.c]}${RANKS[h.r]} is left undefended. Hit Reverse and look at ${bestSan}!`;
  } else if (quality === 'Blunder') {
    tip = `Whoa, hold up! That slipped a big edge — ${bestSan} was crucial here. Hit Reverse to try another move!`;
  } else if (quality === 'Mistake') {
    tip = `Hold on — let's rethink that! Playing ${bestSan} was much better here: ${bestDesc}`;
  } else {
    tip = `Not bad, though ${bestSan} was a touch sharper — ${bestDesc}`;
  }

  return {
    san,
    quality,
    cpLoss: Math.round(cpLoss),
    bestSan,
    bestFrom: bestMove.from,
    bestTo: bestMove.to,
    tip,
    evalCp: afterState.evalCp,
  };
}

// ═══════════════════════════════════════════════════════════════
// CHESS AI (ITERATIVE ALPHA-BETA + QUIESCENCE + PST + MVV-LVA)
// ═══════════════════════════════════════════════════════════════

function evaluateBoard(board, perspectiveColor) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const color = p[0];
      const type = p[1];
      const pstRow = color === 'w' ? r : 7 - r;
      const val = PIECE_VALUES[type] + (PST[type]?.[pstRow]?.[c] || 0);
      score += color === perspectiveColor ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const scoreA = (a.captured ? PIECE_VALUES[a.captured[1]] * 10 - PIECE_VALUES[a.piece[1]] : 0) + (a.promotion ? 800 : 0) + (a.castle ? 60 : 0);
    const scoreB = (b.captured ? PIECE_VALUES[b.captured[1]] * 10 - PIECE_VALUES[b.piece[1]] : 0) + (b.promotion ? 800 : 0) + (b.castle ? 60 : 0);
    return scoreB - scoreA;
  });
}

function quiesce(simState, alpha, beta, maximizing, aiColor, qDepth, deadline) {
  if (deadline && Date.now() > deadline) return evaluateBoard(simState.board, aiColor);
  const standPat = evaluateBoard(simState.board, aiColor);
  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;
  }

  const captures = getLegalMoves(simState, simState.turn).filter(m => m.captured || m.promotion);
  if (captures.length === 0) return standPat;
  orderMoves(captures);
  const nextTurn = simState.turn === 'w' ? 'b' : 'w';

  if (maximizing) {
    for (const m of captures) {
      if (m.promotion && m.promotion !== 'Q') continue;
      const nextState = {
        board: applyMoveToBoard(simState.board, m),
        turn: nextTurn,
        castling: computeNextCastling(simState.castling, m),
        enPassant: null,
      };
      const score = quiesce(nextState, alpha, beta, false, aiColor, qDepth - 1, deadline);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    for (const m of captures) {
      if (m.promotion && m.promotion !== 'Q') continue;
      const nextState = {
        board: applyMoveToBoard(simState.board, m),
        turn: nextTurn,
        castling: computeNextCastling(simState.castling, m),
        enPassant: null,
      };
      const score = quiesce(nextState, alpha, beta, true, aiColor, qDepth - 1, deadline);
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphaBeta(simState, depth, alpha, beta, maximizing, aiColor, qDepth = 0, deadline = 0) {
  if (deadline && Date.now() > deadline) return evaluateBoard(simState.board, aiColor);

  const legal = getLegalMoves(simState, simState.turn);
  if (legal.length === 0) {
    if (isInCheck(simState.board, simState.turn)) {
      return simState.turn === aiColor ? -99999 - depth : 99999 + depth;
    }
    return 0;
  }
  if (depth === 0) {
    return qDepth > 0
      ? quiesce(simState, alpha, beta, maximizing, aiColor, qDepth, deadline)
      : evaluateBoard(simState.board, aiColor);
  }

  orderMoves(legal);
  const nextTurn = simState.turn === 'w' ? 'b' : 'w';

  if (maximizing) {
    let maxEval = -Infinity;
    for (const m of legal) {
      if (m.promotion && m.promotion !== 'Q') continue;
      const nextState = {
        board: applyMoveToBoard(simState.board, m),
        turn: nextTurn,
        castling: computeNextCastling(simState.castling, m),
        enPassant: m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null,
      };
      const ev = alphaBeta(nextState, depth - 1, alpha, beta, false, aiColor, qDepth, deadline);
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of legal) {
      if (m.promotion && m.promotion !== 'Q') continue;
      const nextState = {
        board: applyMoveToBoard(simState.board, m),
        turn: nextTurn,
        castling: computeNextCastling(simState.castling, m),
        enPassant: m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null,
      };
      const ev = alphaBeta(nextState, depth - 1, alpha, beta, true, aiColor, qDepth, deadline);
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function getTierConfig(difficulty) {
  const map = {
    easy:   { depth: 1, qDepth: 0, noise: 110, maxMs: 120 },
    medium: { depth: 2, qDepth: 0, noise: 18,  maxMs: 250 },
    hard:   { depth: 3, qDepth: 2, noise: 4,   maxMs: 550 },
    '600':  { depth: 1, qDepth: 0, noise: 125, maxMs: 100 },
    '900':  { depth: 2, qDepth: 0, noise: 55,  maxMs: 160 },
    '1200': { depth: 2, qDepth: 1, noise: 22,  maxMs: 240 },
    '1600': { depth: 2, qDepth: 2, noise: 10,  maxMs: 320 },
    '2000': { depth: 3, qDepth: 2, noise: 5,   maxMs: 450 },
    '2400': { depth: 3, qDepth: 2, noise: 2,   maxMs: 550 },
    '2800': { depth: 4, qDepth: 2, noise: 0,   maxMs: 700 },
    '3200': { depth: 4, qDepth: 3, noise: 0,   maxMs: 850 },
  };
  return map[String(difficulty)] || map.medium;
}

function chooseBestMove(gameState, difficulty = 'medium') {
  const aiColor = gameState.turn;
  const legal = getLegalMoves(gameState, aiColor);
  if (legal.length === 0) return null;

  const cfg = getTierConfig(difficulty);

  if (cfg.depth === 1) {
    const scored = legal.map(m => {
      let s = (Math.random() - 0.5) * cfg.noise;
      if (m.captured) s += PIECE_VALUES[m.captured[1]] * 0.7;
      if (m.promotion === 'Q') s += 400;
      const nb = applyMoveToBoard(gameState.board, m);
      s += evaluateBoard(nb, aiColor) * 0.35;
      return { m, s };
    }).sort((a, b) => b.s - a.s);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].m;
  }

  const opp = aiColor === 'w' ? 'b' : 'w';
  orderMoves(legal);
  const deadline = Date.now() + cfg.maxMs;

  let bestMove = legal[0];

  // Iterative deepening up to cfg.depth bounded by deadline
  for (let d = 2; d <= cfg.depth; d++) {
    let iterBest = legal[0];
    let iterBestVal = -Infinity;
    let aborted = false;

    for (const m of legal) {
      if (m.promotion && m.promotion !== 'Q') continue;
      if (d > 2 && Date.now() > deadline) { aborted = true; break; }

      const nextState = {
        board: applyMoveToBoard(gameState.board, m),
        turn: opp,
        castling: computeNextCastling(gameState.castling, m),
        enPassant: m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null,
      };
      let val = alphaBeta(nextState, d - 1, -Infinity, Infinity, false, aiColor, cfg.qDepth, d > 2 ? deadline : 0);
      if (cfg.noise > 0) val += (Math.random() - 0.5) * cfg.noise;

      if (val > iterBestVal) {
        iterBestVal = val;
        iterBest = m;
      }
    }
    if (!aborted) bestMove = iterBest;
    if (Date.now() > deadline) break;
  }

  return bestMove;
}

function parseFEN(fen) {
  const parts = String(fen || '').trim().split(/\s+/);
  const rows = (parts[0] || '').split('/');
  if (rows.length !== 8) throw new Error('Invalid FEN board.');

  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += Number(ch);
      } else {
        const isW = ch === ch.toUpperCase();
        const type = ch.toUpperCase();
        if (!'PNBRQK'.includes(type)) throw new Error('Invalid FEN piece: ' + ch);
        board[r][c] = (isW ? 'w' : 'b') + type;
        c++;
      }
    }
    if (c !== 8) throw new Error('Invalid FEN row width.');
  }

  const turn = parts[1] === 'b' ? 'b' : 'w';
  const cStr = parts[2] || '-';
  const castling = {
    wK: cStr.includes('K'),
    wQ: cStr.includes('Q'),
    bK: cStr.includes('k'),
    bQ: cStr.includes('q'),
  };
  let enPassant = null;
  if (parts[3] && parts[3] !== '-' && parts[3].length === 2) {
    const c = FILES.indexOf(parts[3][0]);
    const r = RANKS.indexOf(parts[3][1]);
    if (r >= 0 && c >= 0) enPassant = { r, c };
  }

  const gs = createInitialState();
  gs.board = board;
  gs.turn = turn;
  gs.castling = castling;
  gs.enPassant = enPassant;
  gs.halfMoveClock = Number(parts[4] || 0);
  gs.fullMoveNumber = Number(parts[5] || 1);
  gs.positionCounts = { [getPositionKey(board, turn, castling, enPassant)]: 1 };
  gs.inCheck = isInCheck(board, turn) ? turn : null;
  gs.threats = getThreatenedSquares(board, turn);
  hydrateLegalMoves(gs);
  return gs;
}

function findMoveBySAN(state, sanToken) {
  const cleanTarget = sanToken.replace(/[+#!?]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
  const legal = getLegalMoves(state, state.turn);
  for (const m of legal) {
    const san = formatSAN(state, m, legal, false, false).replace(/[+#!?]+$/g, '');
    if (san === cleanTarget) return m;
  }
  return null;
}

function extractPGNTokens(pgnText) {
  const cleaned = String(pgnText || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n]*/g, ' ')
    .replace(/\$\d+/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g, ' ');
  return cleaned.trim().split(/\s+/).filter(Boolean);
}

function analyzeFullGame({ moves, pgn, players }) {
  const simPlayers = players && players.length === 2
    ? players
    : [{ name: 'White', side: 'w' }, { name: 'Black', side: 'b' }];

  const gs = createInitialState();
  hydrateLegalMoves(gs);

  const moveList = [];
  if (Array.isArray(moves) && moves.length > 0) {
    for (const m of moves) {
      if (typeof m === 'string') moveList.push({ san: m });
      else if (m && m.from && m.to) moveList.push({ from: m.from, to: m.to, promotion: m.promotion || 'Q', san: m.san });
      else if (m && m.san) moveList.push({ san: m.san });
    }
  } else if (pgn) {
    for (const tok of extractPGNTokens(pgn)) {
      moveList.push({ san: tok });
    }
  }

  if (moveList.length === 0) {
    return { error: 'No moves to analyze.' };
  }

  const frames = [{
    ply: 0,
    san: null,
    side: null,
    board: cloneBoard(gs.board),
    lastMove: null,
    inCheck: null,
    opening: 'Starting Position',
    evalCp: 0,
    capturedByWhite: [],
    capturedByBlack: [],
    coachNote: null,
  }];

  const counts = {
    w: { Book: 0, Brilliant: 0, Best: 0, Excellent: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
    b: { Book: 0, Brilliant: 0, Best: 0, Excellent: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
  };
  const losses = { w: [], b: [] };

  for (let i = 0; i < moveList.length; i++) {
    const item = moveList[i];
    const moverSide = gs.turn;
    const beforeSnap = createSnapshot(gs);

    let from = item.from;
    let to = item.to;
    let promo = item.promotion || 'Q';

    if ((!from || !to) && item.san) {
      const matched = findMoveBySAN(gs, item.san);
      if (!matched) {
        return { error: `Could not parse move #${i + 1}: "${item.san}"` };
      }
      from = matched.from;
      to = matched.to;
      promo = matched.promotion || 'Q';
    }

    const res = executeMove(gs, simPlayers, from, to, promo);
    if (!res) {
      return { error: `Illegal move at ply ${i + 1}` };
    }

    const note = analyzePositionAndMove(beforeSnap, res.move, res.san, gs);
    if (note) {
      counts[moverSide][note.quality] = (counts[moverSide][note.quality] || 0) + 1;
      losses[moverSide].push(note.cpLoss || 0);
    }

    frames.push({
      ply: i + 1,
      san: res.san,
      side: moverSide,
      move: { from: res.move.from, to: res.move.to },
      board: cloneBoard(gs.board),
      lastMove: { from: res.move.from, to: res.move.to },
      inCheck: gs.inCheck,
      opening: gs.opening,
      evalCp: gs.evalCp,
      capturedByWhite: gs.capturedByWhite.slice(),
      capturedByBlack: gs.capturedByBlack.slice(),
      coachNote: note,
    });
  }

  const calcAccuracy = (arr) => {
    if (arr.length === 0) return 100;
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    const acc = 103.1668 * Math.exp(-0.004354 * avg) - 3.1669;
    return Math.max(0, Math.min(100, Number(acc.toFixed(1))));
  };

  return {
    frames,
    whiteAccuracy: calcAccuracy(losses.w),
    blackAccuracy: calcAccuracy(losses.b),
    whiteCounts: counts.w,
    blackCounts: counts.b,
    opening: gs.opening,
    totalPlies: frames.length - 1,
    winner: gs.winner,
    resultReason: gs.resultReason,
  };
}

function stateToFEN(gameState) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = gameState.board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) { row += String(empty); empty = 0; }
        row += p[0] === 'w' ? p[1].toUpperCase() : p[1].toLowerCase();
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  const cStr = (gameState.castling?.wK ? 'K' : '') +
    (gameState.castling?.wQ ? 'Q' : '') +
    (gameState.castling?.bK ? 'k' : '') +
    (gameState.castling?.bQ ? 'q' : '') || '-';
  const ep = gameState.enPassant
    ? (FILES[gameState.enPassant.c] + RANKS[gameState.enPassant.r])
    : '-';
  return `${rows.join('/')} ${gameState.turn || 'w'} ${cStr} ${ep} ${gameState.halfMoveClock || 0} ${gameState.fullMoveNumber || 1}`;
}

function uciToMove(gameState, uci) {
  if (!uci || uci.length < 4) return null;
  const fc = FILES.indexOf(uci[0]);
  const fr = RANKS.indexOf(uci[1]);
  const tc = FILES.indexOf(uci[2]);
  const tr = RANKS.indexOf(uci[3]);
  const promo = uci[4] ? uci[4].toUpperCase() : null;
  const legal = gameState.legalMoves || getLegalMoves(gameState, gameState.turn);
  return legal.find(m =>
    m.from[0] === fr && m.from[1] === fc &&
    m.to[0] === tr && m.to[1] === tc &&
    (!promo || !m.promotion || m.promotion === promo)
  ) || null;
}

function buildCoachPlanFromTopLines(gameState, scoredLines) {
  if (!gameState || gameState.winner !== null || !scoredLines || scoredLines.length === 0) return null;
  const side = gameState.turn;
  const opp = side === 'w' ? 'b' : 'w';
  const legal = gameState.legalMoves || getLegalMoves(gameState, side);

  const mapped = [];
  for (const item of scoredLines) {
    const m = item.move;
    if (!m) continue;
    const nextBoard = applyMoveToBoard(gameState.board, m);
    const nextCast = computeNextCastling(gameState.castling, m);
    const nextEp = m.doublePush ? { r: (m.from[0] + m.to[0]) / 2, c: m.from[1] } : null;
    const oppCheck = isInCheck(nextBoard, opp);
    const oppLegal = getLegalMoves({ board: nextBoard, turn: opp, castling: nextCast, enPassant: nextEp }, opp);
    const isMate = oppCheck && oppLegal.length === 0;
    const san = formatSAN(gameState, m, legal, oppCheck, isMate);
    const reason = describeMoveReason(m, san, oppCheck, isMate, gameState.board, nextBoard);
    mapped.push({
      from: m.from,
      to: m.to,
      promotion: m.promotion || null,
      san,
      reason,
      val: item.moverScore,
      evalCp: side === 'w' ? Math.round(item.moverScore) : -Math.round(item.moverScore),
      mateIn: item.mateIn || null,
    });
  }
  if (mapped.length === 0) return null;

  const primary = mapped[0];
  const filtered = [primary];
  if (mapped[1] && primary.val < 9000 && (primary.val - mapped[1].val) <= 135) {
    filtered.push(mapped[1]);
  }

  let pieceCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (gameState.board[r][c]) pieceCount++;
    }
  }
  const threats = getThreatenedSquares(gameState.board, side);
  const sideEvalCp = primary.val;

  let headline = `Recommended: ${primary.san} — ${primary.reason}`;
  if (primary.mateIn && primary.mateIn > 0) {
    headline = `Checkmate in ${primary.mateIn} is on the board! Play ${primary.san} to force the win.`;
  } else if (gameState.inCheck) {
    headline = 'Watch out — your King is in check! Block, capture my attacker, or step to safety.';
  } else if (threats.length > 0) {
    const h = threats[0];
    headline = `Heads up! Your ${PIECE_NAMES[h.piece[1]]} on ${FILES[h.c]}${RANKS[h.r]} is hanging right now. Protect or move it!`;
  } else if ((gameState.moveHistory || []).length < 10 && pieceCount >= 24) {
    headline = 'Opening goal: bring out your Knights and Bishops toward the center and castle early.';
  } else if (pieceCount <= 10) {
    headline = 'Endgame time! Bring your King toward the center and look to push passed pawns.';
  } else if (sideEvalCp > 250) {
    headline = "You're ahead! Keep your pieces coordinated, trade carefully, and protect your King.";
  } else if (sideEvalCp < -260) {
    headline = "Stay sharp — don't give up! Look for active counterplay and target loose pieces.";
  } else if (primary.val - (filtered[1]?.val ?? primary.val) > 85) {
    headline = `Key moment: ${primary.san} stands out — ${primary.reason}`;
  }

  return {
    turn: side,
    headline,
    suggestions: filtered.map(s => ({
      from: s.from,
      to: s.to,
      promotion: s.promotion,
      san: s.san,
      reason: s.reason,
      evalCp: s.evalCp,
    })),
  };
}

function gradeMoveFromEngine(beforeSnap, playedMove, san, afterState, bestMove, bestVal, playedVal) {
  const moverColor = beforeSnap.turn;
  const opp = moverColor === 'w' ? 'b' : 'w';
  const legal = getLegalMoves(beforeSnap, moverColor);

  const curLine = (afterState.moveHistory || []).map(m => m.san.replace(/[+#]/g, '')).join(' ');
  const isBookMove = curLine.length > 0 && OPENINGS.some(([prefix]) => prefix === curLine || prefix.startsWith(curLine + ' '));

  const cpLoss = isBookMove ? 0 : Math.max(0, bestVal - playedVal);
  const evalCp = moverColor === 'w' ? playedVal : -playedVal;
  afterState.evalCp = afterState.winner === 'draw' ? 0 : (afterState.resultReason === 'checkmate' ? (moverColor === 'w' ? 9900 : -9900) : Math.round(evalCp));

  const bestNextBoard = applyMoveToBoard(beforeSnap.board, bestMove);
  const bestCheck = isInCheck(bestNextBoard, opp);
  const bestSan = formatSAN(beforeSnap, bestMove, legal, bestCheck, false);

  let quality = 'Best';
  if (isBookMove) {
    quality = 'Book';
  } else {
    if (cpLoss > 260) quality = 'Blunder';
    else if (cpLoss > 115) quality = 'Mistake';
    else if (cpLoss > 45) quality = 'Inaccuracy';
    else if (cpLoss > 18) quality = 'Good';
    else if (cpLoss > 7) quality = 'Excellent';
    else if (playedMove.captured && !bestMove.captured && playedVal >= bestVal - 8 && PIECE_VALUES[playedMove.piece[1]] >= 320 && isSquareAttacked(afterState.board, playedMove.to[0], playedMove.to[1], opp)) {
      quality = 'Brilliant';
    }
  }

  const hanging = getThreatenedSquares(afterState.board, moverColor);
  const moveDesc = describeMoveReason(playedMove, san, Boolean(afterState.inCheck), afterState.resultReason === 'checkmate', beforeSnap.board, afterState.board);
  const bestDesc = describeMoveReason(bestMove, bestSan, bestCheck, false, beforeSnap.board, bestNextBoard);

  let tip;
  if (quality === 'Book') {
    tip = `Classical theory! You're following ${afterState.opening}.`;
  } else if (quality === 'Brilliant') {
    tip = `Brilliant sacrifice! ${san} tears the position open and puts real pressure on the King.`;
  } else if (quality === 'Best' || quality === 'Excellent') {
    tip = quality === 'Best' ? `Nice find! ${moveDesc}` : `Strong move! ${moveDesc}`;
  } else if (quality === 'Good') {
    tip = `Solid choice — ${moveDesc}`;
  } else if (hanging.length > 0 && (quality === 'Mistake' || quality === 'Blunder')) {
    const h = hanging[0];
    const warn = quality === 'Blunder' ? 'Ouch — that drops material!' : 'Careful!';
    tip = `${warn} Your ${PIECE_NAMES[h.piece[1]]} on ${FILES[h.c]}${RANKS[h.r]} is left undefended. Hit Reverse and look at ${bestSan}!`;
  } else if (quality === 'Blunder') {
    tip = `Whoa, hold up! That slipped a big edge — ${bestSan} was crucial here. Hit Reverse to try another move!`;
  } else if (quality === 'Mistake') {
    tip = `Hold on — let's rethink that! Playing ${bestSan} was much better here: ${bestDesc}`;
  } else {
    tip = `Not bad, though ${bestSan} was a touch sharper — ${bestDesc}`;
  }

  return {
    san,
    quality,
    cpLoss: Math.round(cpLoss),
    bestSan,
    bestFrom: bestMove.from,
    bestTo: bestMove.to,
    tip,
    evalCp: afterState.evalCp,
  };
}

module.exports = {
  createInitialState,
  hydrateLegalMoves,
  getLegalMoves,
  executeMove,
  chooseBestMove,
  createSnapshot,
  restoreSnapshot,
  getHintMove,
  getCoachSuggestions,
  analyzePositionAndMove,
  parseFEN,
  stateToFEN,
  uciToMove,
  buildCoachPlanFromTopLines,
  gradeMoveFromEngine,
  analyzeFullGame,
};
