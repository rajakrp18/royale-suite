/**
 * ╔═══════════════════════════════════════════════════════════╗
 * ║         LUDO ROYALE SUITE — MULTIPLAYER GAME SERVER       ║
 * ║   Node.js + Express + Socket.io (Ludo • Snakes • Chess)   ║
 * ╚═══════════════════════════════════════════════════════════╝
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');

const ludoEngine = require('./games/ludo');
const snakesEngine = require('./games/snakes');
const chessEngine = require('./games/chess');
const chessPuzzles = require('./games/chess-puzzles');
const stockfishService = require('./games/stockfish-service');

stockfishService.init();

const CACHED_PUZZLES = chessPuzzles.getPuzzleList();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 120000,
  pingInterval: 30000,
});

function getOrigin(req) {
  const host = req.get('host') || 'royale.onrender.com';
  const proto = req.protocol || 'https';
  return `${proto}://${host}`;
}

app.get('/robots.txt', (req, res) => {
  const origin = getOrigin(req);
  res.type('text/plain; charset=utf-8').send([
    '# Royale Suite — Search & AI Crawler Policy',
    `# AI / LLM Context Index: ${origin}/llms.txt and ${origin}/llms-full.txt`,
    '',
    'User-agent: *',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: anthropic-ai',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    'User-agent: Applebot-Extended',
    'Allow: /',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n'));
});

app.get('/sitemap.xml', (req, res) => {
  const origin = getOrigin(req);
  res.type('application/xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${origin}/llms.txt</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${origin}/llms-full.txt</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
</urlset>
`);
});

app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/index.html') {
    res.setHeader('Link', `</llms.txt>; rel="alternate"; type="text/plain"; title="LLM Documentation"`);
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    } else if (filePath.endsWith('llms.txt') || filePath.endsWith('llms-full.txt')) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    }
  },
}));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    rooms: Object.keys(rooms).length,
    players: Object.keys(players).length,
    uptime: process.uptime(),
  });
});

const PLAYER_COLORS = ludoEngine.PLAYER_COLORS;
const VALID_GAMES = new Set(['ludo', 'snakes', 'chess']);
const SAVED_GAMES_FILE = path.join(__dirname, 'saved_games.json');
const rooms = {};
const players = {};

function sanitizeGameType(gt) {
  return VALID_GAMES.has(gt) ? gt : 'ludo';
}

function persistGames() {
  try {
    const saveData = {};
    for (const [code, room] of Object.entries(rooms)) {
      if (room.status === 'finished') continue;
      const { _destroyTimer, _chessSnapshots, ...cleanRoom } = room;
      cleanRoom.players = cleanRoom.players.map(p => {
        const { voiceReady, ...cleanP } = p;
        return {
          ...cleanP,
          id: p.isBot ? p.id : null,
          connected: p.isBot ? true : false,
        };
      });
      saveData[code] = cleanRoom;
    }
    fs.writeFileSync(SAVED_GAMES_FILE, JSON.stringify(saveData), 'utf8');
  } catch (e) {
    console.error('[PERSIST] Save failed:', e.message);
  }
}

function loadSavedGames() {
  try {
    if (!fs.existsSync(SAVED_GAMES_FILE)) return;
    const data = JSON.parse(fs.readFileSync(SAVED_GAMES_FILE, 'utf8'));
    const now = Date.now();
    let loaded = 0;
    for (const [code, room] of Object.entries(data)) {
      if (now - (room.createdAt || 0) > 30 * 60 * 1000) continue;
      room.gameType = sanitizeGameType(room.gameType);
      rooms[code] = room;
      loaded++;
    }
    if (loaded > 0) console.log(`[PERSIST] Restored ${loaded} active rooms from disk`);
  } catch (e) {
    console.error('[PERSIST] Load failed:', e.message);
  }
}

loadSavedGames();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  } while (rooms[code]);
  return code;
}

function serializePlayers(room) {
  return room.players.map(p => ({
    name: p.name,
    color: p.color,
    side: p.side || null,
    isBot: p.isBot || false,
    isCoach: p.isCoach || false,
    elo: p.elo || null,
    connected: p.connected,
  }));
}

function initGameStateForRoom(room) {
  const gameType = sanitizeGameType(room.gameType);
  room.gameType = gameType;
  room.matchEpoch = (room.matchEpoch || 0) + 1;

  if (gameType === 'snakes') {
    room.gameState = snakesEngine.createInitialState(room.players.length);
  } else if (gameType === 'chess') {
    const gs = chessEngine.createInitialState();
    // Ensure White moves first
    const whiteIdx = room.players.findIndex(p => p.side === 'w');
    gs.currentTurn = whiteIdx >= 0 ? whiteIdx : 0;
    chessEngine.hydrateLegalMoves(gs);
    if ((room.hasBots || room.isLocalGame) && !room.players[gs.currentTurn]?.isBot) {
      gs.coachPlan = chessEngine.getCoachSuggestions(gs, 2);
    } else {
      gs.coachPlan = null;
    }
    room.gameState = gs;
    room._chessSnapshots = [];
    room._chessRedoStack = [];
  } else {
    room.gameState = ludoEngine.createInitialState(room.players.length);
  }
}

function nextTurn(room) {
  const total = room.players.length;
  let next = (room.gameState.currentTurn + 1) % total;
  let attempts = 0;

  while (attempts < total) {
    if (room.players[next] && (room.players[next].connected || room.players[next].isBot)) break;
    next = (next + 1) % total;
    attempts++;
  }

  room.gameState.currentTurn = next;
  room.gameState.diceValue = null;
  room.gameState.validMoves = [];
  room.gameState.rolled = false;
  if (room.gameState.stats) {
    room.gameState.stats.turns = (room.gameState.stats.turns || 0) + 1;
  }

  if (room.players[next] && room.players[next].isBot) {
    scheduleBotTurn(room);
  }
}

// ═══════════════════════════════════════════════════════════════
// UNIFIED BOT ORCHESTRATION
// ═══════════════════════════════════════════════════════════════

function scheduleBotTurn(room) {
  if (room.status !== 'playing') return;
  const epoch = room.matchEpoch;
  const delay = room.gameType === 'chess' ? 180 : (950 + Math.random() * 650);
  setTimeout(() => {
    if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
    if (room.gameType === 'chess') playChessBotTurn(room, epoch);
    else if (room.gameType === 'snakes') playSnakesBotTurn(room, epoch);
    else playLudoBotTurn(room, epoch);
  }, delay);
}

function playLudoBotTurn(room, epoch) {
  if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
  const gs = room.gameState;
  const botIndex = gs.currentTurn;
  const bot = room.players[botIndex];
  if (!bot || !bot.isBot) return;

  const difficulty = bot.difficulty || 'medium';
  const value = Math.floor(Math.random() * 6) + 1;
  gs.diceValue = value;
  gs.rolled = true;

  if (value === 6) {
    gs.consecutiveSixes++;
    if (gs.consecutiveSixes >= 3) {
      gs.consecutiveSixes = 0;
      gs.validMoves = [];
      io.to(room.code).emit('diceRolled', { value, playerIndex: botIndex, validMoves: [], threeSixes: true });
      setTimeout(() => {
        if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
        nextTurn(room);
        io.to(room.code).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
      }, 1500);
      return;
    }
  } else {
    gs.consecutiveSixes = 0;
  }

  const validMoves = ludoEngine.getValidMoves(gs, room.players, botIndex, value);
  gs.validMoves = validMoves;

  io.to(room.code).emit('diceRolled', {
    value,
    playerIndex: botIndex,
    validMoves: validMoves.map(m => m.tokenId),
  });

  if (validMoves.length === 0) {
    const btk = gs.tokens[botIndex];
    const botAllStuck = btk.every(t => t.state === 'home' || t.state === 'finished');
    const botHasHome = btk.some(t => t.state === 'home');
    const rollAttempt = gs.rollAttempt || 1;

    if (botAllStuck && botHasHome && rollAttempt < 3) {
      gs.rollAttempt = rollAttempt + 1;
      gs.rolled = false;
      gs.diceValue = null;
      io.to(room.code).emit('autoReroll', { playerIndex: botIndex, attempt: rollAttempt + 1, previousValue: value });
      setTimeout(() => playLudoBotTurn(room, epoch), 1150);
    } else {
      gs.rollAttempt = 0;
      setTimeout(() => {
        if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
        nextTurn(room);
        io.to(room.code).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
      }, 1200);
    }
    return;
  }
  gs.rollAttempt = 0;

  setTimeout(() => {
    if (room.status !== 'playing' || room.matchEpoch !== epoch) return;

    let bestMove = validMoves[0];
    let bestScore = -Infinity;
    for (const move of validMoves) {
      const score = ludoEngine.scoreBotMove(gs, room.players, botIndex, move, difficulty);
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }

    const captured = ludoEngine.executeMove(gs, room.players, botIndex, bestMove.tokenId, bestMove);

    if (ludoEngine.checkWin(gs, botIndex)) {
      gs.winner = botIndex;
      room.status = 'finished';
      io.to(room.code).emit('tokenMoved', {
        playerIndex: botIndex, tokenId: bestMove.tokenId, move: bestMove, captured, gameState: gs,
      });
      io.to(room.code).emit('gameOver', {
        gameType: 'ludo', winner: botIndex, winnerName: bot.name, winnerColor: bot.color, gameState: gs,
      });
      return;
    }

    io.to(room.code).emit('tokenMoved', {
      playerIndex: botIndex, tokenId: bestMove.tokenId, move: bestMove, captured, gameState: gs,
    });

    const botDidFinish = bestMove.type === 'finish';
    const gotExtraTurn = value === 6 || captured !== null || botDidFinish;
    if (gotExtraTurn) {
      gs.diceValue = null;
      gs.validMoves = [];
      gs.rolled = false;
      const reason = botDidFinish ? 'Token reached home!' : (value === 6 ? 'Rolled a 6!' : 'Captured!');
      io.to(room.code).emit('extraTurn', { playerIndex: botIndex, reason });
      scheduleBotTurn(room);
    } else {
      nextTurn(room);
      io.to(room.code).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
    }
  }, 850 + Math.random() * 500);
}

function playSnakesBotTurn(room, epoch) {
  if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
  const gs = room.gameState;
  const botIndex = gs.currentTurn;
  const bot = room.players[botIndex];
  if (!bot || !bot.isBot) return;

  const value = Math.floor(Math.random() * 6) + 1;
  gs.diceValue = value;
  gs.rolled = true;

  if (value === 6) {
    gs.consecutiveSixes++;
    if (gs.consecutiveSixes >= 3) {
      gs.consecutiveSixes = 0;
      io.to(room.code).emit('diceRolled', { value, playerIndex: botIndex, validMoves: [], threeSixes: true });
      setTimeout(() => {
        if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
        nextTurn(room);
        io.to(room.code).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
      }, 1500);
      return;
    }
  } else {
    gs.consecutiveSixes = 0;
  }

  const transition = snakesEngine.applyRoll(gs, botIndex, value);
  io.to(room.code).emit('snakesMoved', {
    value, playerIndex: botIndex, transition, gameState: gs,
  });

  if (transition.won) {
    gs.winner = botIndex;
    room.status = 'finished';
    setTimeout(() => {
      if (room.matchEpoch !== epoch) return;
      io.to(room.code).emit('gameOver', {
        gameType: 'snakes', winner: botIndex, winnerName: bot.name, winnerColor: bot.color, gameState: gs,
      });
    }, 1500);
    return;
  }

  const animDuration = 750 + Math.max(1, transition.walkedTo - transition.from) * 190 + (transition.jump ? 700 : 0);
  setTimeout(() => {
    if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
    if (value === 6) {
      gs.diceValue = null;
      gs.rolled = false;
      io.to(room.code).emit('extraTurn', { playerIndex: botIndex, reason: 'Rolled a 6!' });
      scheduleBotTurn(room);
    } else {
      nextTurn(room);
      io.to(room.code).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
    }
  }, Math.min(animDuration, 4200));
}

async function playChessBotTurn(room, epoch) {
  if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
  const gs = room.gameState;
  const botIndex = gs.currentTurn;
  const bot = room.players[botIndex];
  if (!bot || !bot.isBot) return;

  const pick = await stockfishService.chooseBestMove(gs, bot.difficulty || 'medium');
  if (!pick?.move || room.status !== 'playing' || room.matchEpoch !== epoch) return;

  if (!room._chessSnapshots) room._chessSnapshots = [];
  if (!room._chessRedoStack) room._chessRedoStack = [];
  const beforeSnap = chessEngine.createSnapshot(gs);
  const result = chessEngine.executeMove(gs, room.players, pick.move.from, pick.move.to, pick.move.promotion || 'Q');
  if (!result) return;
  room._chessSnapshots.push(beforeSnap);
  room._chessRedoStack = [];

  if (pick.evalCp !== null && pick.evalCp !== undefined) {
    gs.evalCp = pick.evalCp;
  }
  if (gs.winner === null) {
    gs.coachPlan = await stockfishService.getCoachSuggestions(gs, 2);
    if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
    if (gs.coachPlan?.suggestions?.[0]?.evalCp !== undefined) {
      gs.evalCp = gs.coachPlan.suggestions[0].evalCp;
    }
  } else {
    gs.coachPlan = null;
    if (gs.resultReason === 'checkmate') {
      gs.evalCp = gs.winner === botIndex ? (bot.side === 'w' ? 9900 : -9900) : (bot.side === 'w' ? -9900 : 9900);
    } else {
      gs.evalCp = 0;
    }
  }

  io.to(room.code).emit('chessMoved', {
    playerIndex: botIndex,
    move: result.move,
    san: result.san,
    gameState: gs,
  });

  if (gs.winner !== null) {
    room.status = 'finished';
    const winnerPlayer = gs.winner === 'draw' ? null : room.players[gs.winner];
    io.to(room.code).emit('gameOver', {
      gameType: 'chess',
      winner: gs.winner,
      winnerName: winnerPlayer ? winnerPlayer.name : 'Draw',
      winnerColor: winnerPlayer ? winnerPlayer.color : null,
      resultReason: gs.resultReason,
      gameState: gs,
    });
  }
}

// ═══════════════════════════════════════════════════════════════
// SOCKET.IO EVENT HANDLERS
// ═══════════════════════════════════════════════════════════════

io.on('connection', (socket) => {
  console.log(`[CONNECT] ${socket.id}`);

  socket.on('createRoom', ({ playerName, hostColor = 'red', hostSide = 'w', gameType = 'ludo', playerId }, callback) => {
    const gt = sanitizeGameType(gameType);
    const roomCode = generateRoomCode();
    const isChess = gt === 'chess';
    const resolvedSide = hostSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (hostSide === 'b' ? 'b' : 'w');
    const side = isChess ? resolvedSide : null;
    const color = isChess ? (side === 'w' ? 'yellow' : 'blue') : hostColor;
    const availableColors = isChess ? [] : PLAYER_COLORS.filter(c => c !== color);

    const room = {
      code: roomCode,
      gameType: gt,
      host: socket.id,
      players: [
        { id: socket.id, playerId, name: playerName, color, side, connected: true },
      ],
      availableColors,
      gameState: null,
      status: 'waiting',
      maxPlayers: isChess ? 2 : 4,
      createdAt: Date.now(),
      matchEpoch: 0,
    };

    rooms[roomCode] = room;
    players[socket.id] = { roomCode, playerIndex: 0, name: playerName };
    socket.join(roomCode);

    console.log(`[ROOM CREATED] ${roomCode} (${gt}) by ${playerName}`);
    persistGames();

    callback({
      success: true,
      roomCode,
      gameType: gt,
      playerIndex: 0,
      color,
      side,
      players: serializePlayers(room),
    });
  });

  socket.on('createBotGame', ({ playerName, botCount = 1, difficulty = 'medium', hostColor = 'red', hostSide = 'w', gameType = 'ludo', isCoachMode = false, playerId }, callback) => {
    const gt = sanitizeGameType(gameType);
    const roomCode = generateRoomCode();
    const isChess = gt === 'chess';
    const bots = isChess ? 1 : Math.min(Math.max(botCount, 1), 3);

    const ludoBotNames = ['Grandmaster Bot', 'Atlas AI', 'Vanguard AI'];
    const chessBotProfiles = {
      easy: { name: 'Jimmy', elo: 600 },
      medium: { name: 'Nelson', elo: 1200 },
      hard: { name: 'Master AI', elo: 2400 },
      '600': { name: 'Coach David', elo: 600 },
      '900': { name: 'Coach David', elo: 900 },
      '1200': { name: 'Coach David', elo: 1200 },
      '1600': { name: 'Coach David', elo: 1600 },
      '2000': { name: 'Coach David', elo: 2000 },
      '2400': { name: 'Coach David', elo: 2400 },
      '2800': { name: 'Coach David', elo: 2800 },
      '3200': { name: 'Coach David', elo: 3200 },
    };

    const resolvedSide = hostSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (hostSide === 'b' ? 'b' : 'w');
    const side = isChess ? resolvedSide : null;
    const color = isChess ? (side === 'w' ? 'yellow' : 'blue') : hostColor;
    const availableColors = isChess ? [] : PLAYER_COLORS.filter(c => c !== color);

    const room = {
      code: roomCode,
      gameType: gt,
      host: socket.id,
      players: [
        { id: socket.id, playerId, name: playerName, color, side, connected: true, isBot: false },
      ],
      availableColors,
      gameState: null,
      status: 'waiting',
      maxPlayers: bots + 1,
      createdAt: Date.now(),
      hasBots: true,
      isCoachMode: Boolean(isCoachMode),
      matchEpoch: 0,
    };

    for (let i = 0; i < bots; i++) {
      const botSide = isChess ? (side === 'w' ? 'b' : 'w') : null;
      const botColor = isChess ? (botSide === 'w' ? 'yellow' : 'blue') : availableColors.shift();
      const profile = chessBotProfiles[String(difficulty)] || chessBotProfiles.medium;
      room.players.push({
        id: `bot-${roomCode}-${i}`,
        name: isChess ? (isCoachMode ? 'Coach David' : profile.name) : (ludoBotNames[i] || `Bot ${i + 1}`),
        elo: isChess ? profile.elo : null,
        isCoach: Boolean(isChess && isCoachMode),
        color: botColor,
        side: botSide,
        connected: true,
        isBot: true,
        difficulty: String(difficulty),
      });
    }

    rooms[roomCode] = room;
    players[socket.id] = { roomCode, playerIndex: 0, name: playerName };
    socket.join(roomCode);

    room.status = 'playing';
    initGameStateForRoom(room);
    persistGames();

    const playerList = serializePlayers(room);

    callback({
      success: true,
      roomCode,
      gameType: gt,
      playerIndex: 0,
      color,
      side,
      players: playerList,
    });

    setTimeout(() => {
      io.to(roomCode).emit('gameStarted', {
        gameType: gt,
        gameState: room.gameState,
        players: playerList,
        currentTurn: room.gameState.currentTurn,
      });

      const firstPlayer = room.players[room.gameState.currentTurn];
      if (firstPlayer?.isBot) {
        scheduleBotTurn(room);
      }
    }, 200);
  });

  socket.on('createLocalGame', ({ playerName, colors, gameType = 'ludo', playerId }, callback) => {
    const gt = sanitizeGameType(gameType);
    const roomCode = generateRoomCode();
    const isChess = gt === 'chess';
    const colorNames = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };

    const finalPlayers = isChess
      ? [
          { id: socket.id, playerId, name: playerName ? `${playerName} (White)` : 'White', color: 'yellow', side: 'w', connected: true, isBot: false },
          { id: socket.id, playerId: null, name: 'Black', color: 'blue', side: 'b', connected: true, isBot: false },
        ]
      : (colors && colors.length >= 2 ? colors : ['red', 'yellow']).map((color, i) => ({
          id: socket.id,
          playerId: i === 0 ? playerId : null,
          name: i === 0 ? playerName : colorNames[color],
          color,
          side: null,
          connected: true,
          isBot: false,
        }));

    const room = {
      code: roomCode,
      gameType: gt,
      host: socket.id,
      players: finalPlayers,
      gameState: null,
      status: 'playing',
      maxPlayers: finalPlayers.length,
      createdAt: Date.now(),
      isLocalGame: true,
      matchEpoch: 0,
    };

    initGameStateForRoom(room);
    rooms[roomCode] = room;
    players[socket.id] = { roomCode, playerIndex: 0, name: playerName };
    socket.join(roomCode);
    persistGames();

    const playerList = serializePlayers(room);

    callback({
      success: true,
      roomCode,
      gameType: gt,
      playerIndex: 0,
      color: finalPlayers[0].color,
      side: finalPlayers[0].side,
      players: playerList,
    });

    setTimeout(() => {
      io.to(roomCode).emit('gameStarted', {
        gameType: gt,
        gameState: room.gameState,
        players: playerList,
        currentTurn: room.gameState.currentTurn,
      });
    }, 200);
  });

  socket.on('joinRoom', ({ roomCode, playerName, playerId }, callback) => {
    const code = roomCode.toUpperCase().trim();
    const room = rooms[code];

    if (!room) return callback({ success: false, error: 'Room not found. Check the code and try again.' });
    if (room.status !== 'waiting') return callback({ success: false, error: 'Game already in progress.' });
    if (room.players.length >= room.maxPlayers) return callback({ success: false, error: `Room is full (max ${room.maxPlayers} players).` });

    const playerIndex = room.players.length;
    let finalName = playerName ? playerName.trim() : '';

    let assignedColor;
    let assignedSide = null;
    if (room.gameType === 'chess') {
      const hostSide = room.players[0]?.side || 'w';
      assignedSide = hostSide === 'w' ? 'b' : 'w';
      assignedColor = assignedSide === 'w' ? 'yellow' : 'blue';
      if (!finalName) finalName = assignedSide === 'w' ? 'White Player' : 'Black Player';
    } else {
      if (!room.availableColors || room.availableColors.length === 0) {
        const usedColors = room.players.map(p => p.color);
        room.availableColors = PLAYER_COLORS.filter(c => !usedColors.includes(c));
      }
      assignedColor = room.availableColors.shift();
      if (!assignedColor) return callback({ success: false, error: 'No colors available. Room is full.' });
      if (!finalName) finalName = assignedColor.charAt(0).toUpperCase() + assignedColor.slice(1) + ' Player';
    }

    room.players.push({
      id: socket.id,
      playerId,
      name: finalName,
      color: assignedColor,
      side: assignedSide,
      connected: true,
    });

    players[socket.id] = { roomCode: code, playerIndex, name: finalName };
    socket.join(code);
    persistGames();

    const playerList = serializePlayers(room);
    io.to(code).emit('playerJoined', { players: playerList, newPlayer: finalName, gameType: room.gameType });

    callback({
      success: true,
      gameType: room.gameType,
      playerIndex,
      color: assignedColor,
      side: assignedSide,
      players: playerList,
      roomCode: code,
    });
  });

  socket.on('startGame', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false, error: 'Not in a room.' });

    const room = rooms[playerInfo.roomCode];
    if (!room) return callback?.({ success: false, error: 'Room not found.' });
    if (room.host !== socket.id) return callback?.({ success: false, error: 'Only the host can start.' });
    if (room.players.length < 2) return callback?.({ success: false, error: 'Need at least 2 players.' });

    room.status = 'playing';
    initGameStateForRoom(room);
    persistGames();

    io.to(playerInfo.roomCode).emit('gameStarted', {
      gameType: room.gameType,
      gameState: room.gameState,
      players: serializePlayers(room),
      currentTurn: room.gameState.currentTurn,
    });

    callback?.({ success: true });
  });

  // ─── DICE ROLL (LUDO & SNAKES & LADDERS) ─────────────────
  socket.on('rollDice', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });

    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing') return callback?.({ success: false });
    if (room.gameType === 'chess') return callback?.({ success: false, error: 'Chess does not use dice.' });

    const gs = room.gameState;
    const activePlayer = room.isLocalGame ? gs.currentTurn : playerInfo.playerIndex;
    if (!room.isLocalGame && gs.currentTurn !== playerInfo.playerIndex) {
      return callback?.({ success: false, error: 'Not your turn.' });
    }
    if (gs.rolled) return callback?.({ success: false, error: 'Already rolled this turn.' });

    const value = Math.floor(Math.random() * 6) + 1;
    gs.diceValue = value;
    gs.rolled = true;
    const epoch = room.matchEpoch;

    if (value === 6) {
      gs.consecutiveSixes++;
      if (gs.consecutiveSixes >= 3) {
        gs.consecutiveSixes = 0;
        gs.validMoves = [];
        io.to(playerInfo.roomCode).emit('diceRolled', {
          value, playerIndex: activePlayer, validMoves: [], threeSixes: true,
        });
        setTimeout(() => {
          if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
          nextTurn(room);
          io.to(playerInfo.roomCode).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
        }, 1500);
        return callback?.({ success: true, value, validMoves: [], threeSixes: true });
      }
    } else {
      gs.consecutiveSixes = 0;
    }

    // ─── SNAKES & LADDERS ROLL ───
    if (room.gameType === 'snakes') {
      const transition = snakesEngine.applyRoll(gs, activePlayer, value);
      io.to(playerInfo.roomCode).emit('snakesMoved', {
        value, playerIndex: activePlayer, transition, gameState: gs,
      });

      if (transition.won) {
        gs.winner = activePlayer;
        room.status = 'finished';
        persistGames();
        setTimeout(() => {
          if (room.matchEpoch !== epoch) return;
          io.to(playerInfo.roomCode).emit('gameOver', {
            gameType: 'snakes',
            winner: activePlayer,
            winnerName: room.players[activePlayer].name,
            winnerColor: room.players[activePlayer].color,
            gameState: gs,
          });
        }, 1500);
        return callback?.({ success: true, value });
      }

      const animDuration = 750 + Math.max(1, transition.walkedTo - transition.from) * 190 + (transition.jump ? 700 : 0);
      setTimeout(() => {
        if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
        if (value === 6) {
          gs.diceValue = null;
          gs.rolled = false;
          io.to(playerInfo.roomCode).emit('extraTurn', { playerIndex: activePlayer, reason: 'Rolled a 6!' });
        } else {
          nextTurn(room);
          io.to(playerInfo.roomCode).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
        }
        persistGames();
      }, Math.min(animDuration, 4200));

      return callback?.({ success: true, value });
    }

    // ─── LUDO ROLL ───
    const validMoves = ludoEngine.getValidMoves(gs, room.players, activePlayer, value);
    gs.validMoves = validMoves;

    io.to(playerInfo.roomCode).emit('diceRolled', {
      value,
      playerIndex: activePlayer,
      validMoves: validMoves.map(m => m.tokenId),
    });

    if (validMoves.length === 0) {
      const playerTokens = gs.tokens[activePlayer];
      const allStuckInHome = playerTokens.every(t => t.state === 'home' || t.state === 'finished');
      const hasHomePawns = playerTokens.some(t => t.state === 'home');
      const rollAttempt = gs.rollAttempt || 1;

      if (allStuckInHome && hasHomePawns && rollAttempt < 3) {
        gs.rollAttempt = rollAttempt + 1;
        gs.rolled = false;
        gs.diceValue = null;
        io.to(playerInfo.roomCode).emit('autoReroll', {
          playerIndex: activePlayer,
          attempt: rollAttempt + 1,
          previousValue: value,
        });
      } else {
        gs.rollAttempt = 0;
        setTimeout(() => {
          if (room.status !== 'playing' || room.matchEpoch !== epoch) return;
          nextTurn(room);
          io.to(playerInfo.roomCode).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
        }, 1200);
      }
    } else {
      gs.rollAttempt = 0;
    }
    persistGames();

    callback?.({ success: true, value, validMoves: validMoves.map(m => m.tokenId) });
  });

  // ─── LUDO MOVE TOKEN ──────────────────────────────────────
  socket.on('moveToken', ({ tokenId }, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });

    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'ludo') return callback?.({ success: false });

    const gs = room.gameState;
    const activePlayer = room.isLocalGame ? gs.currentTurn : playerInfo.playerIndex;
    if (!room.isLocalGame && gs.currentTurn !== playerInfo.playerIndex) {
      return callback?.({ success: false, error: 'Not your turn.' });
    }

    const move = gs.validMoves.find(m => m.tokenId === tokenId);
    if (!move) return callback?.({ success: false, error: 'Invalid move.' });

    const captured = ludoEngine.executeMove(gs, room.players, activePlayer, tokenId, move);

    if (ludoEngine.checkWin(gs, activePlayer)) {
      gs.winner = activePlayer;
      room.status = 'finished';
      io.to(playerInfo.roomCode).emit('tokenMoved', {
        playerIndex: activePlayer, tokenId, move, captured, gameState: gs,
      });
      io.to(playerInfo.roomCode).emit('gameOver', {
        gameType: 'ludo',
        winner: activePlayer,
        winnerName: room.players[activePlayer].name,
        winnerColor: room.players[activePlayer].color,
        gameState: gs,
      });
      persistGames();
      return callback?.({ success: true });
    }

    io.to(playerInfo.roomCode).emit('tokenMoved', {
      playerIndex: activePlayer, tokenId, move, captured, gameState: gs,
    });

    const rolledValue = gs.diceValue;
    const didFinish = move.type === 'finish';
    const gotExtraTurn = rolledValue === 6 || captured !== null || didFinish;

    if (gotExtraTurn) {
      gs.diceValue = null;
      gs.validMoves = [];
      gs.rolled = false;
      const reason = didFinish ? 'Token reached home!' : (rolledValue === 6 ? 'Rolled a 6!' : 'Captured opponent!');
      io.to(playerInfo.roomCode).emit('extraTurn', { playerIndex: activePlayer, reason });
    } else {
      nextTurn(room);
      io.to(playerInfo.roomCode).emit('turnChanged', { currentTurn: gs.currentTurn, gameState: gs });
    }
    persistGames();

    callback?.({ success: true });
  });

  // ─── CHESS ACTIONS ────────────────────────────────────────
  socket.on('chessMove', async ({ from, to, promotion = 'Q' }, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });

    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'chess') {
      return callback?.({ success: false, error: 'No active chess match.' });
    }

    const gs = room.gameState;
    const activePlayer = room.isLocalGame ? gs.currentTurn : playerInfo.playerIndex;
    if (!room.isLocalGame && gs.currentTurn !== playerInfo.playerIndex) {
      return callback?.({ success: false, error: 'Not your turn.' });
    }
    if (room.players[activePlayer]?.side !== gs.turn) {
      return callback?.({ success: false, error: 'Not your side.' });
    }

    if (!room._chessSnapshots) room._chessSnapshots = [];
    const beforeSnap = chessEngine.createSnapshot(gs);
    const moveEpoch = room.matchEpoch || 0;

    const result = chessEngine.executeMove(gs, room.players, from, to, promotion);
    if (!result) return callback?.({ success: false, error: 'Illegal move.' });
    room._chessSnapshots.push(beforeSnap);
    room._chessRedoStack = [];

    // Run Stockfish live coach evaluation in practice modes (Vs AI or Local Pass & Play)
    if (room.hasBots || room.isLocalGame) {
      gs.coachNote = await stockfishService.analyzePlayedMove(beforeSnap, result.move, result.san, gs);
      if ((room.matchEpoch || 0) !== moveEpoch || room.status !== 'playing') return callback?.({ success: true, san: result.san });
      const nextIsBot = Boolean(room.players[gs.currentTurn]?.isBot);
      gs.coachPlan = (!nextIsBot && gs.winner === null)
        ? await stockfishService.getCoachSuggestions(gs, 2)
        : null;
      if ((room.matchEpoch || 0) !== moveEpoch || room.status !== 'playing') return callback?.({ success: true, san: result.san });
    } else {
      gs.coachNote = null;
      gs.coachPlan = null;
    }

    io.to(playerInfo.roomCode).emit('chessMoved', {
      playerIndex: activePlayer,
      move: result.move,
      san: result.san,
      gameState: gs,
    });

    if (gs.winner !== null) {
      room.status = 'finished';
      const winnerPlayer = gs.winner === 'draw' ? null : room.players[gs.winner];
      io.to(playerInfo.roomCode).emit('gameOver', {
        gameType: 'chess',
        winner: gs.winner,
        winnerName: winnerPlayer ? winnerPlayer.name : 'Draw',
        winnerColor: winnerPlayer ? winnerPlayer.color : null,
        resultReason: gs.resultReason,
        gameState: gs,
      });
    } else {
      const nextP = room.players[gs.currentTurn];
      if (nextP?.isBot) scheduleBotTurn(room);
    }

    persistGames();
    callback?.({ success: true, san: result.san });
  });

  socket.on('chessHint', async (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'chess') return callback?.({ success: false });
    if (!room.hasBots && !room.isLocalGame) {
      return callback?.({ success: false, error: 'Coach hints are only available in AI & Local practice.' });
    }
    const hint = await stockfishService.getHint(room.gameState);
    if (!hint) return callback?.({ success: false, error: 'No hint available.' });
    callback?.({ success: true, hint });
  });

  socket.on('chessUndo', async (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.gameType !== 'chess') return callback?.({ success: false });
    if (!room.hasBots && !room.isLocalGame) {
      return callback?.({ success: false, error: 'Reverse is only available in Coach, AI & Local practice.' });
    }
    const snaps = room._chessSnapshots || [];
    if (snaps.length === 0) return callback?.({ success: false, error: 'No moves to reverse.' });

    room.matchEpoch = (room.matchEpoch || 0) + 1; // Cancel any pending AI move
    room.status = 'playing';

    const gs = room.gameState;
    const isBotTurn = room.players[gs.currentTurn]?.isBot;
    const popCount = (room.hasBots && !isBotTurn && snaps.length >= 2) ? 2 : 1;
    const forwardSnap = chessEngine.createSnapshot(gs);
    const popped = [];
    let targetSnap = null;
    for (let i = 0; i < popCount && snaps.length > 0; i++) {
      targetSnap = snaps.pop();
      popped.unshift(targetSnap);
    }
    if (!targetSnap) return callback?.({ success: false });

    if (!room._chessRedoStack) room._chessRedoStack = [];
    room._chessRedoStack.push({ restoreBefore: popped, forwardSnap });

    chessEngine.restoreSnapshot(gs, targetSnap);
    const landsOnBot = Boolean(room.players[gs.currentTurn]?.isBot);
    if (!landsOnBot && (room.hasBots || room.isLocalGame)) {
      gs.coachPlan = gs.coachPlan || await stockfishService.getCoachSuggestions(gs, 2);
    }
    gs.coachNote = {
      san: 'Reverse',
      quality: 'Practice',
      tip: landsOnBot
        ? 'Move reversed — Coach is preparing a fresh response.'
        : 'Move reversed — pick a Coach suggestion or try another move!',
      evalCp: gs.evalCp || 0,
    };

    io.to(playerInfo.roomCode).emit('chessMoved', {
      playerIndex: gs.currentTurn,
      move: null,
      san: null,
      isUndo: true,
      gameState: gs,
    });
    if (landsOnBot) scheduleBotTurn(room);
    persistGames();
    callback?.({ success: true });
  });

  socket.on('chessRedo', async (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.gameType !== 'chess') return callback?.({ success: false });
    if (!room.hasBots && !room.isLocalGame) {
      return callback?.({ success: false, error: 'Redo is only available in Coach, AI & Local practice.' });
    }
    const redoStack = room._chessRedoStack || [];
    if (redoStack.length === 0) return callback?.({ success: false, error: 'No reversed move to redo.' });

    room.matchEpoch = (room.matchEpoch || 0) + 1;
    room.status = 'playing';
    const entry = redoStack.pop();
    if (!room._chessSnapshots) room._chessSnapshots = [];
    for (const s of entry.restoreBefore) room._chessSnapshots.push(s);

    const gs = room.gameState;
    chessEngine.restoreSnapshot(gs, entry.forwardSnap);
    if (!room.players[gs.currentTurn]?.isBot && (room.hasBots || room.isLocalGame)) {
      gs.coachPlan = gs.coachPlan || await stockfishService.getCoachSuggestions(gs, 2);
    }
    gs.coachNote = {
      san: 'Redo',
      quality: 'Practice',
      tip: 'Stepped forward to the previously reversed position.',
      evalCp: gs.evalCp || 0,
    };

    io.to(playerInfo.roomCode).emit('chessMoved', {
      playerIndex: gs.currentTurn,
      move: null,
      san: null,
      isUndo: true,
      gameState: gs,
    });
    persistGames();
    callback?.({ success: true });
  });

  socket.on('chessSwapSide', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.gameType !== 'chess' || !room.hasBots || room.isLocalGame) {
      return callback?.({ success: false, error: 'Side swap is available in Coach & AI matches.' });
    }

    room.players.forEach(p => {
      p.side = p.side === 'w' ? 'b' : 'w';
      p.color = p.side === 'w' ? 'yellow' : 'blue';
    });

    room.status = 'playing';
    initGameStateForRoom(room);
    persistGames();

    const playerList = serializePlayers(room);
    io.to(playerInfo.roomCode).emit('gameStarted', {
      gameType: room.gameType,
      gameState: room.gameState,
      players: playerList,
      currentTurn: room.gameState.currentTurn,
    });

    const firstPlayer = room.players[room.gameState.currentTurn];
    if (firstPlayer?.isBot) scheduleBotTurn(room);

    callback?.({
      success: true,
      side: room.players[playerInfo.playerIndex]?.side,
      players: playerList,
    });
  });

  socket.on('getChessPuzzles', (_, callback) => {
    callback?.({ success: true, puzzles: CACHED_PUZZLES });
  });

  socket.on('analyzeChessGame', ({ moves, pgn, players: matchPlayers }, callback) => {
    try {
      const analysis = chessEngine.analyzeFullGame({ moves, pgn, players: matchPlayers });
      if (analysis.error) return callback?.({ success: false, error: analysis.error });
      callback?.({ success: true, analysis });
    } catch (e) {
      callback?.({ success: false, error: 'Failed to analyze game.' });
    }
  });

  socket.on('chessResign', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'chess') return callback?.({ success: false });

    const gs = room.gameState;
    const resigningIdx = room.isLocalGame ? gs.currentTurn : playerInfo.playerIndex;
    const winnerIdx = resigningIdx === 0 ? 1 : 0;

    gs.winner = winnerIdx;
    gs.resultReason = 'resign';
    gs.legalMoves = [];
    room.status = 'finished';
    persistGames();

    const wp = room.players[winnerIdx];
    io.to(playerInfo.roomCode).emit('gameOver', {
      gameType: 'chess',
      winner: winnerIdx,
      winnerName: wp.name,
      winnerColor: wp.color,
      resultReason: 'resign',
      gameState: gs,
    });
    callback?.({ success: true });
  });

  socket.on('chessOfferDraw', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'chess') return callback?.({ success: false });

    const gs = room.gameState;
    if (room.hasBots || room.isLocalGame) {
      return callback?.({ success: false, error: 'Draw offers are for online PvP matches.' });
    }
    gs.drawOffer = playerInfo.playerIndex;
    io.to(playerInfo.roomCode).emit('chessDrawOffered', {
      fromIndex: playerInfo.playerIndex,
      fromName: playerInfo.name,
    });
    callback?.({ success: true });
  });

  socket.on('chessRespondDraw', ({ accept }, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room || room.status !== 'playing' || room.gameType !== 'chess') return callback?.({ success: false });

    const gs = room.gameState;
    if (gs.drawOffer === null || gs.drawOffer === playerInfo.playerIndex) {
      return callback?.({ success: false });
    }
    gs.drawOffer = null;
    if (accept) {
      gs.winner = 'draw';
      gs.resultReason = 'agreement';
      gs.legalMoves = [];
      room.status = 'finished';
      persistGames();
      io.to(playerInfo.roomCode).emit('gameOver', {
        gameType: 'chess',
        winner: 'draw',
        winnerName: 'Draw',
        winnerColor: null,
        resultReason: 'agreement',
        gameState: gs,
      });
    } else {
      io.to(playerInfo.roomCode).emit('chessDrawDeclined', { byName: playerInfo.name });
    }
    callback?.({ success: true });
  });

  // ─── CHAT & REMATCH ───────────────────────────────────────
  socket.on('chatMessage', ({ message }) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return;
    const room = rooms[playerInfo.roomCode];
    if (!room) return;

    const sanitized = String(message || '').slice(0, 200).replace(/[<>]/g, '');
    io.to(playerInfo.roomCode).emit('chatMessage', {
      playerIndex: playerInfo.playerIndex,
      name: playerInfo.name,
      color: room.players[playerInfo.playerIndex]?.color,
      message: sanitized,
      timestamp: Date.now(),
    });
  });

  socket.on('rematch', (_, callback) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return callback?.({ success: false });
    const room = rooms[playerInfo.roomCode];
    if (!room) return callback?.({ success: false });

    room.status = 'playing';
    initGameStateForRoom(room);
    persistGames();

    io.to(playerInfo.roomCode).emit('gameStarted', {
      gameType: room.gameType,
      gameState: room.gameState,
      players: serializePlayers(room),
      currentTurn: room.gameState.currentTurn,
    });

    const firstPlayer = room.players[room.gameState.currentTurn];
    if (firstPlayer?.isBot) scheduleBotTurn(room);

    callback?.({ success: true });
  });

  socket.on('rejoinRoom', ({ roomCode, playerName, playerId }, callback) => {
    const code = roomCode.toUpperCase().trim();
    const room = rooms[code];
    if (!room) return callback({ success: false, error: 'Room no longer exists.' });

    const slotIndex = room.players.findIndex(p => !p.isBot && (p.playerId === playerId || p.name === playerName));
    if (slotIndex === -1) return callback({ success: false, error: 'No matching slot found. Game may have ended.' });

    const slot = room.players[slotIndex];
    slot.id = socket.id;
    slot.playerId = playerId;
    slot.connected = true;

    if (room._destroyTimer) {
      clearTimeout(room._destroyTimer);
      room._destroyTimer = null;
    }

    players[socket.id] = { roomCode: code, playerIndex: slotIndex, name: playerName };
    socket.join(code);
    persistGames();

    io.to(code).emit('playerJoined', {
      players: serializePlayers(room),
      newPlayer: playerName + ' (reconnected)',
      gameType: room.gameType,
    });

    callback({
      success: true,
      gameType: room.gameType || 'ludo',
      playerIndex: slotIndex,
      color: slot.color,
      side: slot.side || null,
      roomCode: code,
      players: serializePlayers(room),
      gameState: room.gameState,
      status: room.status,
      isLocalGame: Boolean(room.isLocalGame),
      hasBots: Boolean(room.hasBots),
    });
  });

  // ─── WEBRTC SIGNALING ─────────────────────────────────────
  socket.on('voiceOffer', ({ targetId, offer }) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return;
    io.to(targetId).emit('voiceOffer', { fromId: socket.id, fromIndex: playerInfo.playerIndex, offer });
  });

  socket.on('voiceAnswer', ({ targetId, answer }) => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return;
    io.to(targetId).emit('voiceAnswer', { fromId: socket.id, fromIndex: playerInfo.playerIndex, answer });
  });

  socket.on('iceCandidate', ({ targetId, candidate }) => {
    io.to(targetId).emit('iceCandidate', { fromId: socket.id, candidate });
  });

  socket.on('voiceReady', () => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return;
    const room = rooms[playerInfo.roomCode];
    if (!room) return;

    const player = room.players[playerInfo.playerIndex];
    if (player) player.voiceReady = true;

    const otherPlayers = room.players
      .filter(p => p.id !== socket.id && p.connected && p.voiceReady)
      .map(p => ({ id: p.id, playerIndex: room.players.indexOf(p), name: p.name }));

    socket.emit('voicePeers', { peers: otherPlayers });
    socket.to(playerInfo.roomCode).emit('voiceNewPeer', {
      id: socket.id, playerIndex: playerInfo.playerIndex, name: playerInfo.name,
    });
  });

  // ─── DISCONNECT ───────────────────────────────────────────
  socket.on('disconnect', () => {
    const playerInfo = players[socket.id];
    if (!playerInfo) return;

    const room = rooms[playerInfo.roomCode];
    if (room) {
      const player = room.players[playerInfo.playerIndex];
      if (player) {
        player.connected = false;
        io.to(playerInfo.roomCode).emit('playerDisconnected', {
          playerIndex: playerInfo.playerIndex,
          name: playerInfo.name,
        });

        if (room.gameType !== 'chess' && room.gameState && room.gameState.currentTurn === playerInfo.playerIndex) {
          nextTurn(room);
          io.to(playerInfo.roomCode).emit('turnChanged', {
            currentTurn: room.gameState.currentTurn,
            gameState: room.gameState,
          });
        }

        const allHumansDisconnected = room.players.filter(p => !p.isBot).every(p => !p.connected);
        if (allHumansDisconnected) {
          if (room._destroyTimer) clearTimeout(room._destroyTimer);
          room._destroyTimer = setTimeout(() => {
            if (rooms[playerInfo.roomCode]) delete rooms[playerInfo.roomCode];
          }, 5 * 60 * 1000);
        }
      }
    }
    delete players[socket.id];
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════╗
║       ROYALE SUITE SERVER — READY             ║
║   Games: Ludo • Snakes & Ladders • Chess      ║
║   URL:   http://localhost:${PORT}             ║
╚═══════════════════════════════════════════════╝
  `);
});
