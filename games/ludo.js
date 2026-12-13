/**
 * LUDO ROYALE — ENTERPRISE LUDO GAME ENGINE
 * Standard Ludo King / Enterprise rules:
 * - 52-cell clockwise outer track, 8 safe cells (starts + stars)
 * - 5-cell colored home column + center finish (step 56)
 * - Own tokens may stack on any cell (track or home column)
 * - Any home token can be tapped to enter on a 6
 * - Capturing opponent tokens on non-safe squares returns them home & grants bonus turn
 * - Bonus turn on 6, capture, or reaching center home
 * - Three consecutive 6s forfeits turn
 * - Up to 3 roll attempts when all un-finished tokens are stuck in home
 */

const PLAYER_COLORS = ['red', 'yellow', 'green', 'blue'];
const TOKENS_PER_PLAYER = 4;
const BOARD_SIZE = 52;
const HOME_STRETCH = 6; // 0..4 = home column, 5 = finished center

const START_POSITIONS = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE_POSITIONS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function createTokens() {
  return Array.from({ length: TOKENS_PER_PLAYER }, (_, i) => ({
    id: i,
    state: 'home', // 'home' | 'active' | 'homeColumn' | 'finished'
    trackPos: -1,
    homeColPos: -1,
  }));
}

function createInitialState(playerCount) {
  return {
    gameType: 'ludo',
    tokens: Array.from({ length: playerCount }, () => createTokens()),
    currentTurn: 0,
    diceValue: null,
    validMoves: [],
    rolled: false,
    consecutiveSixes: 0,
    rollAttempt: 0,
    winner: null,
    stats: { captures: Array(playerCount).fill(0), turns: 0 },
  };
}

function getTrackPosition(color, steps) {
  return (START_POSITIONS[color] + steps) % BOARD_SIZE;
}

function isSafePosition(trackPos) {
  return SAFE_POSITIONS.has(trackPos);
}

function getValidMoves(gameState, players, playerIndex, diceValue) {
  const player = players[playerIndex];
  if (!player) return [];
  const color = player.color;
  const tokens = gameState.tokens[playerIndex];
  const moves = [];

  tokens.forEach((token, idx) => {
    switch (token.state) {
      case 'home':
        if (diceValue === 6) {
          moves.push({ tokenId: idx, type: 'enter', to: START_POSITIONS[color] });
        }
        break;

      case 'active': {
        const stepsFromStart = (token.trackPos - START_POSITIONS[color] + BOARD_SIZE) % BOARD_SIZE;
        const newSteps = stepsFromStart + diceValue;
        const LAST_TRACK_STEP = 50;
        const MAX_STEPS = LAST_TRACK_STEP + HOME_STRETCH; // 56

        if (newSteps > MAX_STEPS) break;

        if (newSteps > LAST_TRACK_STEP) {
          const homePos = newSteps - LAST_TRACK_STEP - 1;
          if (homePos === HOME_STRETCH - 1) {
            moves.push({ tokenId: idx, type: 'finish', homeColPos: homePos });
          } else {
            moves.push({ tokenId: idx, type: 'homeColumn', homeColPos: homePos });
          }
        } else {
          const newTrackPos = getTrackPosition(color, newSteps);
          moves.push({ tokenId: idx, type: 'move', to: newTrackPos });
        }
        break;
      }

      case 'homeColumn': {
        const newHomePos = token.homeColPos + diceValue;
        if (newHomePos > HOME_STRETCH - 1) break;
        if (newHomePos === HOME_STRETCH - 1) {
          moves.push({ tokenId: idx, type: 'finish', homeColPos: newHomePos });
        } else {
          moves.push({ tokenId: idx, type: 'homeColumnMove', homeColPos: newHomePos });
        }
        break;
      }

      case 'finished':
        break;
    }
  });

  return moves;
}

function checkCapture(gameState, players, attackerIndex, trackPos) {
  if (isSafePosition(trackPos)) return null;

  const capturedList = [];
  for (let i = 0; i < players.length; i++) {
    if (i === attackerIndex || !players[i]) continue;
    const opponentTokens = gameState.tokens[i];
    if (!opponentTokens) continue;

    for (let t = 0; t < opponentTokens.length; t++) {
      if (opponentTokens[t].state === 'active' && opponentTokens[t].trackPos === trackPos) {
        opponentTokens[t].state = 'home';
        opponentTokens[t].trackPos = -1;
        capturedList.push({
          playerIndex: i,
          tokenId: t,
          color: players[i].color,
        });
      }
    }
  }

  if (capturedList.length === 0) return null;
  if (gameState.stats?.captures) {
    gameState.stats.captures[attackerIndex] = (gameState.stats.captures[attackerIndex] || 0) + capturedList.length;
  }
  return {
    ...capturedList[0],
    count: capturedList.length,
    all: capturedList,
  };
}

function executeMove(gameState, players, playerIndex, tokenId, move) {
  const token = gameState.tokens[playerIndex][tokenId];
  let captured = null;

  switch (move.type) {
    case 'enter':
      token.state = 'active';
      token.trackPos = move.to;
      captured = checkCapture(gameState, players, playerIndex, move.to);
      break;
    case 'move':
      token.trackPos = move.to;
      captured = checkCapture(gameState, players, playerIndex, move.to);
      break;
    case 'homeColumn':
      token.state = 'homeColumn';
      token.trackPos = -1;
      token.homeColPos = move.homeColPos;
      break;
    case 'homeColumnMove':
      token.homeColPos = move.homeColPos;
      break;
    case 'finish':
      token.state = 'finished';
      token.trackPos = -1;
      token.homeColPos = move.homeColPos;
      break;
  }

  return captured;
}

function checkWin(gameState, playerIndex) {
  const tokens = gameState.tokens[playerIndex];
  return Boolean(tokens && tokens.every(t => t.state === 'finished'));
}

function scoreBotMove(gameState, players, botIndex, move, difficulty) {
  const botColor = players[botIndex].color;
  const tokens = gameState.tokens[botIndex];
  const token = tokens[move.tokenId];

  if (difficulty === 'easy') {
    let score = Math.random() * 50;
    if (move.type === 'finish') score += 30;
    if (move.type === 'enter') score += 15;
    return score;
  }

  let score = 10;

  if (move.type === 'finish') score += 110;

  // Capture evaluation
  if ((move.type === 'move' || move.type === 'enter') && !isSafePosition(move.to)) {
    for (let i = 0; i < players.length; i++) {
      if (i === botIndex) continue;
      const oppTokens = gameState.tokens[i];
      if (!oppTokens) continue;
      for (const ot of oppTokens) {
        if (ot.state === 'active' && ot.trackPos === move.to) {
          const oppSteps = (ot.trackPos - START_POSITIONS[players[i].color] + BOARD_SIZE) % BOARD_SIZE;
          score += 85 + Math.min(oppSteps, 25);
        }
      }
    }
  }

  if (move.type === 'enter') {
    const tokensInHome = tokens.filter(t => t.state === 'home').length;
    score += 42 + tokensInHome * 6;
  }

  if (move.type === 'move' && isSafePosition(move.to)) {
    score += 28;
  }

  if (move.type === 'homeColumn') score += 68;
  if (move.type === 'homeColumnMove') score += 54 + move.homeColPos * 5;

  if (move.type === 'move' && token.state === 'active') {
    const stepsFromStart = (token.trackPos - START_POSITIONS[botColor] + BOARD_SIZE) % BOARD_SIZE;
    score += stepsFromStart * 0.35;
  }

  if (move.type === 'move' && token.state === 'active' && difficulty === 'hard') {
    // Check if current square is threatened
    let currentlyThreatened = false;
    let destinationThreatened = false;

    for (let i = 0; i < players.length; i++) {
      if (i === botIndex) continue;
      const oppTokens = gameState.tokens[i];
      if (!oppTokens) continue;
      const oppColor = players[i].color;
      for (const ot of oppTokens) {
        if (ot.state !== 'active') continue;
        const oppSteps = (ot.trackPos - START_POSITIONS[oppColor] + BOARD_SIZE) % BOARD_SIZE;
        for (let d = 1; d <= 6; d++) {
          if (oppSteps + d > 50) continue;
          const oppTarget = getTrackPosition(oppColor, oppSteps + d);
          if (oppTarget === token.trackPos && !isSafePosition(token.trackPos)) currentlyThreatened = true;
          if (oppTarget === move.to && !isSafePosition(move.to)) destinationThreatened = true;
        }
      }
    }
    if (currentlyThreatened) score += 22;
    if (destinationThreatened) score -= 18;
  }

  if (difficulty === 'medium') score += Math.random() * 14;
  return score;
}

module.exports = {
  PLAYER_COLORS,
  START_POSITIONS,
  SAFE_POSITIONS,
  createInitialState,
  getValidMoves,
  executeMove,
  checkWin,
  scoreBotMove,
};
