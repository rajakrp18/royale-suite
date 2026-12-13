/**
 * ROYALE SUITE — CURATED TACTICAL CHESS PUZZLES (18 VERIFIED PUZZLES)
 * Covers Mate in 1, Mate in 2, Forks, Pins, Skewers, Discovered Attacks & Endgame.
 */

const chess = require('./chess');

const PUZZLES = [
  // ─── MATE IN 1 ─────────────────────────────────────────────
  {
    id: 'm1-back-rank',
    title: 'Back Rank Strike',
    theme: 'Mate in 1',
    category: 'mate1',
    rating: 620,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['Rd8#'],
    hint: "Black's King is trapped behind its own pawns on the 8th rank.",
    explanation: 'Rd8# delivers classic back-rank checkmate — f7, g7, and h7 block escape.',
  },
  {
    id: 'm1-scholars',
    title: 'Queen & Bishop Battery',
    theme: 'Mate in 1',
    category: 'mate1',
    rating: 680,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    solution: ['Qxf7#'],
    hint: 'Target f7 with both your Queen and Bishop.',
    explanation: 'Qxf7# is checkmate because the c4 Bishop protects the Queen.',
  },
  {
    id: 'm1-smothered',
    title: 'Smothered Corner',
    theme: 'Mate in 1',
    category: 'mate1',
    rating: 760,
    fen: '6rk/6pp/7N/8/8/8/6PP/6K1 w - - 0 1',
    solution: ['Nf7#'],
    hint: "Black's own Rook and pawns box in the King — jump in with your Knight!",
    explanation: 'Nf7# is textbook Smothered Mate: no Black piece can take the Knight.',
  },
  {
    id: 'm1-arabian',
    title: 'Arabian Mate',
    theme: 'Mate in 1',
    category: 'mate1',
    rating: 820,
    fen: '7k/6p1/5N2/8/8/8/6PP/4R2K w - - 0 1',
    solution: ['Re8#'],
    hint: 'Your Knight already covers h7 and g8 — bring the Rook to the back rank.',
    explanation: 'Re8# combines Rook and Knight geometry to seal every escape square.',
  },
  {
    id: 'm1-bishop-queen',
    title: 'Supported Queen Kiss',
    theme: 'Mate in 1',
    category: 'mate1',
    rating: 860,
    fen: '6k1/5pp1/2b5/8/8/5q2/6P1/6K1 b - - 0 1',
    solution: ['Qxg2#'],
    hint: 'Your c6 Bishop backs up an attack right in front of the White King.',
    explanation: 'Qxg2# is protected by the long diagonal Bishop on c6.',
  },

  // ─── MATE IN 2 ─────────────────────────────────────────────
  {
    id: 'm2-deflection',
    title: 'Back Rank Deflection',
    theme: 'Mate in 2',
    category: 'mate2',
    rating: 1020,
    fen: '2r3k1/5ppp/8/8/8/4Q3/5PPP/4R1K1 w - - 0 1',
    solution: ['Qe8+', 'Rxe8', 'Rxe8#'],
    hint: 'Overload the defender of the 8th rank with a Queen check.',
    explanation: '1. Qe8+ forces 1... Rxe8, clearing the way for 2. Rxe8#!',
  },
  {
    id: 'm2-overloaded',
    title: 'Overloaded Guard',
    theme: 'Mate in 2',
    category: 'mate2',
    rating: 1080,
    fen: '3rr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solution: ['Qxe8+', 'Rxe8', 'Rxe8#'],
    hint: 'Capture on e8 with your Queen first to lure the second Rook away.',
    explanation: '1. Qxe8+ Rxe8 2. Rxe8# wins by removing the back-rank guard.',
  },
  {
    id: 'm2-anastasia',
    title: "Anastasia's Sacrifice",
    theme: 'Mate in 2',
    category: 'mate2',
    rating: 1180,
    fen: '5r1k/4Nppp/8/7Q/8/4R3/6PP/6K1 w - - 0 1',
    solution: ['Qxh7+', 'Kxh7', 'Rh3#'],
    hint: 'Open the h-file with a Queen sacrifice, then swing the Rook over!',
    explanation: '1. Qxh7+ Kxh7 forces the King onto the open h-file for 2. Rh3#.',
  },
  {
    id: 'm2-opera',
    title: 'Morphy Opera Mate',
    theme: 'Mate in 2',
    category: 'mate2',
    rating: 1280,
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    solution: ['Qb8+', 'Nxb8', 'Rd8#'],
    hint: 'Sacrifice the Queen on b8 to deflect the Knight guarding d8.',
    explanation: 'Famous 1858 Paul Morphy finish: 1. Qb8+ Nxb8 2. Rd8# supported by Bg5!',
  },
  {
    id: 'm2-lolli',
    title: "Lolli's Quiet Trap",
    theme: 'Mate in 2',
    category: 'mate2',
    rating: 1350,
    fen: '6k1/pp3p1p/5Pp1/8/7Q/8/6PP/6K1 w - - 0 1',
    solution: ['Qh6', 'a6', 'Qg7#'],
    hint: 'Slip your Queen onto h6 to threaten unstoppable mate on g7.',
    explanation: '1. Qh6 sets up 2. Qg7# supported by the f6 pawn — Black has no defense.',
  },

  // ─── FORKS, PINS, SKEWERS & DISCOVERED ATTACKS ────────────
  {
    id: 't-fork-royal',
    title: 'Royal Knight Fork',
    theme: 'Knight Fork',
    category: 'tactics',
    rating: 900,
    fen: '5rk1/3q1pnp/8/8/4N3/8/8/4K3 w - - 0 1',
    solution: ['Nf6+', 'Kh8', 'Nxd7'],
    hint: 'Jump your Knight to a square that checks the King and attacks the Queen.',
    explanation: '1. Nf6+ forks King and Queen (only Kh8 is legal), then 2. Nxd7 wins the Queen!',
  },
  {
    id: 't-queen-fork',
    title: 'Double Attack Check',
    theme: 'Queen Fork',
    category: 'tactics',
    rating: 940,
    fen: 'r3k3/8/8/8/3Q4/8/8/4K3 w - - 0 1',
    solution: ['Qh8+', 'Kd7', 'Qxa8'],
    hint: 'Use a diagonal check to pick off the corner Rook!',
    explanation: '1. Qh8+ checks the King and simultaneously attacks the undefended a8 Rook.',
  },
  {
    id: 't-pin-pressure',
    title: 'Attack the Pinned Piece',
    theme: 'Pin Tactic',
    category: 'tactics',
    rating: 1060,
    fen: '4k3/4n3/8/3P4/8/8/4R3/4K3 w - - 0 1',
    solution: ['d6', 'Kd7', 'dxe7'],
    hint: "Black's Knight is pinned to its King on the e-file — push your pawn to win it without losing the Rook!",
    explanation: '1. d6 attacks the pinned Knight with a pawn, winning a full piece cleanly.',
  },
  {
    id: 't-skewer-clean',
    title: 'Rank Skewer',
    theme: 'Skewer',
    category: 'tactics',
    rating: 1120,
    fen: '2k4q/8/8/8/8/8/8/R5K1 w - - 0 1',
    solution: ['Ra8+', 'Kc7', 'Rxh8'],
    hint: 'Check the King along the 8th rank so it must abandon the Queen behind it!',
    explanation: '1. Ra8+ skewers the King on c8 to the Queen on h8, winning the Queen.',
  },
  {
    id: 't-discovered-check',
    title: 'Discovered Check Trap',
    theme: 'Discovered Attack',
    category: 'tactics',
    rating: 1260,
    fen: '4k3/3p4/8/1q6/4B3/8/4R3/4K3 w - - 0 1',
    solution: ['Bd3+', 'Kd8', 'Bxb5'],
    hint: 'Move your Bishop safely to unleash a discovered Rook check while attacking the Queen!',
    explanation: '1. Bd3+ reveals check from Re2 while targeting Qb5, winning the Black Queen.',
  },

  // ─── ENDGAME & PROMOTION ──────────────────────────────────
  {
    id: 'e-promo-queen',
    title: 'Passed Pawn Promotion',
    theme: 'Endgame Promotion',
    category: 'endgame',
    rating: 960,
    fen: '8/4P1k1/8/8/8/8/8/4R1K1 w - - 0 1',
    solution: ['e8=Q'],
    hint: 'Push your passed pawn straight to the 8th rank and promote to a Queen!',
    explanation: 'e8=Q promotes decisively with a Queen + Rook vs lone King.',
  },
  {
    id: 'e-promo-capture-mate',
    title: 'Promotion Checkmate',
    theme: 'Endgame Mate',
    category: 'endgame',
    rating: 1160,
    fen: '3r2k1/2P2ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['cxd8=Q#'],
    hint: 'Capture the Rook and promote on the back rank at the same time!',
    explanation: 'cxd8=Q# captures the defender and delivers immediate back-rank checkmate!',
  },
  {
    id: 'e-mate-before-promo',
    title: 'Look for Mate First',
    theme: 'Endgame Mate',
    category: 'endgame',
    rating: 1140,
    fen: '6k1/4Pppp/8/8/8/8/8/3R2K1 w - - 0 1',
    solution: ['Rd8#'],
    hint: 'Promoting is tempting, but you already have an immediate back-rank checkmate!',
    explanation: 'Rd8# wins on the spot — "When you see a good move, look for a better one!"',
  },
];

function getPuzzleList() {
  const players = [{ name: 'W', side: 'w' }, { name: 'B', side: 'b' }];
  return PUZZLES.map(p => {
    const gs = chess.parseFEN(p.fen);
    const states = [{
      board: gs.board.map(r => r.slice()),
      turn: gs.turn,
      inCheck: gs.inCheck,
      legalMoves: gs.legalMoves,
      lastMove: null,
    }];
    const solutionMoves = [];

    for (const targetSan of p.solution) {
      const legal = chess.getLegalMoves(gs, gs.turn);
      let chosen = null;
      for (const m of legal) {
        const snap = chess.createSnapshot(gs);
        const test = chess.executeMove(snap, players, m.from, m.to, m.promotion || 'Q');
        if (test && test.san === targetSan) {
          chosen = m;
          break;
        }
      }
      if (chosen) {
        const exec = chess.executeMove(gs, players, chosen.from, chosen.to, chosen.promotion || 'Q');
        solutionMoves.push({
          from: chosen.from,
          to: chosen.to,
          promotion: chosen.promotion || null,
          san: exec.san,
          captured: Boolean(chosen.captured),
          castle: chosen.castle || null,
          check: Boolean(gs.inCheck),
          checkmate: gs.resultReason === 'checkmate',
        });
        states.push({
          board: gs.board.map(r => r.slice()),
          turn: gs.turn,
          inCheck: gs.inCheck,
          legalMoves: gs.legalMoves,
          lastMove: { from: chosen.from, to: chosen.to },
        });
      }
    }

    return {
      id: p.id,
      title: p.title,
      theme: p.theme,
      category: p.category,
      rating: p.rating,
      fen: p.fen,
      solution: p.solution,
      solutionMoves,
      states,
      hint: p.hint,
      explanation: p.explanation,
      side: states[0].turn,
    };
  });
}

module.exports = {
  PUZZLES,
  getPuzzleList,
};
