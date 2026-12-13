/**
 * ROYALE SUITE — STOCKFISH 10 WASM ENGINE BRIDGE
 * Provides Grandmaster-strength AI moves (~3100 Elo at Skill Level 20),
 * realistic Elo-scaled Coach David strength (600–3200), MultiPV live hints,
 * and accurate centipawn/mate position grading with zero-crash fallback.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const chessEngine = require('./chess');

let engineCtx = null;
let ready = false;
let initPromise = null;
let lineListener = null;
let queue = Promise.resolve();

function getTierProfile(difficulty) {
  const map = {
    easy:   { skill: 0,  mode: 'depth', depth: 2,  movetime: 120 },
    medium: { skill: 7,  mode: 'depth', depth: 5,  movetime: 250 },
    hard:   { skill: 18, mode: 'time',  depth: 12, movetime: 600 },
    '600':  { skill: 0,  mode: 'depth', depth: 2,  movetime: 100 },
    '900':  { skill: 3,  mode: 'depth', depth: 4,  movetime: 150 },
    '1200': { skill: 7,  mode: 'depth', depth: 5,  movetime: 220 },
    '1600': { skill: 11, mode: 'depth', depth: 7,  movetime: 320 },
    '2000': { skill: 15, mode: 'time',  depth: 10, movetime: 450 },
    '2400': { skill: 18, mode: 'time',  depth: 12, movetime: 650 },
    '2800': { skill: 20, mode: 'time',  depth: 14, movetime: 850 },
    '3200': { skill: 20, mode: 'time',  depth: 16, movetime: 1150 },
  };
  return map[String(difficulty)] || map.medium;
}

function bootEngine() {
  if (initPromise) return initPromise;
  initPromise = new Promise((resolve) => {
    try {
      const sfPkgPath = require.resolve('stockfish.js/package.json');
      const sfDir = path.dirname(sfPkgPath);
      const wasmJsPath = path.join(sfDir, 'stockfish.wasm.js');
      const code = fs.readFileSync(wasmJsPath, 'utf8');

      const safeProcess = Object.create(process);
      safeProcess.on = () => safeProcess;
      safeProcess.once = () => safeProcess;
      safeProcess.off = () => safeProcess;
      safeProcess.prependListener = () => safeProcess;
      safeProcess.cwd = () => sfDir;

      const ctx = {
        require,
        process: safeProcess,
        Buffer,
        console,
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        WebAssembly,
        Uint8Array,
        Int32Array,
        Float64Array,
        ArrayBuffer,
        __dirname: sfDir,
        __filename: wasmJsPath,
        module: { exports: {} },
        postMessage: (msg) => lineListener?.(String(msg)),
        close: () => {},
        Module: {
          locateFile: (f) => path.join(sfDir, f),
        },
      };
      ctx.global = ctx;
      ctx.globalThis = ctx;

      const prevCwd = process.cwd();
      try {
        process.chdir(sfDir);
        vm.runInNewContext(code, ctx);
      } finally {
        process.chdir(prevCwd);
      }
      engineCtx = ctx;

      let uciTimer = setTimeout(() => {
        if (!ready) resolve(false);
      }, 4000);

      lineListener = (line) => {
        if (line === 'uciok') {
          ctx.onmessage({ data: 'setoption name Hash value 32' });
          ctx.onmessage({ data: 'isready' });
        } else if (line === 'readyok') {
          clearTimeout(uciTimer);
          ready = true;
          resolve(true);
        }
      };
      ctx.onmessage({ data: 'uci' });
    } catch (e) {
      console.error('[STOCKFISH] Init skipped (using JS fallback):', e.message);
      ready = false;
      resolve(false);
    }
  });
  return initPromise;
}

function enqueue(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => null);
  return run;
}

function runSearch({ fen, skill = 20, multiPv = 1, mode = 'time', depth = 10, movetime = 250 }) {
  return enqueue(async () => {
    const ok = ready || (await bootEngine());
    if (!ok || !engineCtx) return null;

    return new Promise((resolve) => {
      const pvMap = new Map();
      let bestUci = null;
      let settled = false;

      const timeoutMs = (mode === 'depth' ? Math.max(400, movetime * 3) : movetime) + 1500;
      const timer = setTimeout(() => {
        if (settled) return;
        try { engineCtx.onmessage({ data: 'stop' }); } catch {}
        setTimeout(() => {
          if (!settled) {
            settled = true;
            lineListener = null;
            resolve(null);
          }
        }, 120);
      }, timeoutMs);

      lineListener = (line) => {
        if (settled) return;
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const mpvMatch = line.match(/\bmultipv\s+(\d+)/);
          const pvNum = mpvMatch ? Number(mpvMatch[1]) : 1;
          const depthMatch = line.match(/\bdepth\s+(\d+)/);
          const pvDepth = depthMatch ? Number(depthMatch[1]) : 0;
          const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
          const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
          const pvMatch = line.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)/);

          if (pvMatch) {
            let moverScore = 0;
            let mateIn = null;
            if (mateMatch) {
              mateIn = Number(mateMatch[1]);
              moverScore = mateIn >= 0
                ? (10000 - Math.abs(mateIn) * 10)
                : (-10000 + Math.abs(mateIn) * 10);
            } else if (cpMatch) {
              moverScore = Number(cpMatch[1]);
            }
            const prev = pvMap.get(pvNum);
            if (!prev || pvDepth >= prev.depth) {
              pvMap.set(pvNum, {
                pvNum,
                depth: pvDepth,
                uci: pvMatch[1],
                moverScore,
                mateIn,
              });
            }
          }
        } else if (line.startsWith('bestmove')) {
          clearTimeout(timer);
          settled = true;
          lineListener = null;
          const bm = line.match(/^bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
          bestUci = bm ? bm[1] : null;
          const lines = [...pvMap.values()].sort((a, b) => a.pvNum - b.pvNum);
          resolve({ bestUci, lines });
        }
      };

      engineCtx.onmessage({ data: `setoption name Skill Level value ${skill}` });
      engineCtx.onmessage({ data: `setoption name MultiPV value ${multiPv}` });
      engineCtx.onmessage({ data: `position fen ${fen}` });
      const goCmd = mode === 'depth'
        ? `go depth ${depth}`
        : `go movetime ${movetime}`;
      engineCtx.onmessage({ data: goCmd });
    });
  });
}

async function chooseBestMove(gameState, difficulty = 'medium') {
  const cfg = getTierProfile(difficulty);
  try {
    const fen = chessEngine.stateToFEN(gameState);
    const res = await runSearch({
      fen,
      skill: cfg.skill,
      multiPv: 1,
      mode: cfg.mode,
      depth: cfg.depth,
      movetime: cfg.movetime,
    });
    if (res?.bestUci) {
      const m = chessEngine.uciToMove(gameState, res.bestUci);
      if (m) {
        const line = res.lines[0];
        const moverScore = line ? line.moverScore : 0;
        return {
          move: m,
          evalCp: gameState.turn === 'w' ? Math.round(moverScore) : -Math.round(moverScore),
        };
      }
    }
  } catch (e) {
    console.error('[STOCKFISH] Move fallback:', e.message);
  }
  const fallbackMove = chessEngine.chooseBestMove(gameState, difficulty);
  return fallbackMove ? { move: fallbackMove, evalCp: null } : null;
}

async function getCoachSuggestions(gameState, limit = 2) {
  if (!gameState || gameState.winner !== null) return null;
  try {
    const fen = chessEngine.stateToFEN(gameState);
    const res = await runSearch({
      fen,
      skill: 20,
      multiPv: Math.max(1, limit),
      mode: 'time',
      movetime: 170,
    });
    if (res?.lines?.length > 0) {
      const scoredLines = res.lines
        .map(l => ({
          move: chessEngine.uciToMove(gameState, l.uci),
          moverScore: l.moverScore,
          mateIn: l.mateIn,
        }))
        .filter(x => x.move);
      if (scoredLines.length > 0) {
        return chessEngine.buildCoachPlanFromTopLines(gameState, scoredLines);
      }
    }
  } catch (e) {}
  return chessEngine.getCoachSuggestions(gameState, limit);
}

async function getHint(gameState) {
  const plan = await getCoachSuggestions(gameState, 1);
  return plan?.suggestions?.[0] || chessEngine.getHintMove(gameState);
}

async function analyzePlayedMove(beforeSnap, playedMove, san, afterState) {
  try {
    const beforeFen = chessEngine.stateToFEN(beforeSnap);
    const beforeRes = await runSearch({
      fen: beforeFen,
      skill: 20,
      multiPv: 1,
      mode: 'time',
      movetime: 130,
    });
    if (beforeRes?.bestUci) {
      const bestMove = chessEngine.uciToMove(beforeSnap, beforeRes.bestUci);
      const bestVal = beforeRes.lines[0]?.moverScore ?? 0;
      if (bestMove) {
        const isBestPlayed =
          bestMove.from[0] === playedMove.from[0] &&
          bestMove.from[1] === playedMove.from[1] &&
          bestMove.to[0] === playedMove.to[0] &&
          bestMove.to[1] === playedMove.to[1] &&
          (!bestMove.promotion || !playedMove.promotion || bestMove.promotion === playedMove.promotion);

        let playedVal = bestVal;
        if (!isBestPlayed) {
          if (afterState.winner === 'draw') playedVal = 0;
          else if (afterState.resultReason === 'checkmate') playedVal = 9990;
          else {
            const afterFen = chessEngine.stateToFEN(afterState);
            const afterRes = await runSearch({
              fen: afterFen,
              skill: 20,
              multiPv: 1,
              mode: 'time',
              movetime: 105,
            });
            if (afterRes?.lines?.[0]) {
              // Negate opponent's perspective in afterState to get mover's score
              playedVal = -afterRes.lines[0].moverScore;
            }
          }
        }
        return chessEngine.gradeMoveFromEngine(beforeSnap, playedMove, san, afterState, bestMove, bestVal, playedVal);
      }
    }
  } catch (e) {}
  return chessEngine.analyzePositionAndMove(beforeSnap, playedMove, san, afterState);
}

module.exports = {
  init: bootEngine,
  chooseBestMove,
  getCoachSuggestions,
  getHint,
  analyzePlayedMove,
};
