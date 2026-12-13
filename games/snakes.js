/**
 * LUDO ROYALE SUITE — ENTERPRISE SNAKES & LADDERS ENGINE
 * - 10x10 classic 1-100 boustrophedon board
 * - 8 balanced ladders, 8 balanced snakes (all 32 endpoints unique, zero loops)
 * - Exact roll to reach 100
 * - Rolling a 6 grants a bonus turn (3 consecutive 6s forfeits turn)
 */

const LADDERS = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

const SNAKES = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
};

function createInitialState(playerCount) {
  return {
    gameType: 'snakes',
    positions: Array(playerCount).fill(0),
    currentTurn: 0,
    diceValue: null,
    rolled: false,
    consecutiveSixes: 0,
    winner: null,
    ladders: LADDERS,
    snakes: SNAKES,
    stats: {
      ladders: Array(playerCount).fill(0),
      snakes: Array(playerCount).fill(0),
      rolls: Array(playerCount).fill(0),
    },
  };
}

/**
 * Apply a dice roll for playerIndex in Snakes & Ladders.
 * Returns transition details for client animation.
 */
function applyRoll(gameState, playerIndex, value) {
  const from = gameState.positions[playerIndex] || 0;
  if (gameState.stats?.rolls) {
    gameState.stats.rolls[playerIndex] = (gameState.stats.rolls[playerIndex] || 0) + 1;
  }

  let target = from + value;
  let overshoot = false;
  let jump = null;

  if (target > 100) {
    overshoot = true;
    target = from;
  } else {
    if (LADDERS[target]) {
      jump = { type: 'ladder', from: target, to: LADDERS[target] };
      target = LADDERS[target];
      if (gameState.stats?.ladders) gameState.stats.ladders[playerIndex]++;
    } else if (SNAKES[target]) {
      jump = { type: 'snake', from: target, to: SNAKES[target] };
      target = SNAKES[target];
      if (gameState.stats?.snakes) gameState.stats.snakes[playerIndex]++;
    }
  }

  gameState.positions[playerIndex] = target;
  const won = target === 100;

  return {
    from,
    walkedTo: overshoot ? from : from + value,
    to: target,
    overshoot,
    jump,
    won,
  };
}

module.exports = {
  LADDERS,
  SNAKES,
  createInitialState,
  applyRoll,
};
