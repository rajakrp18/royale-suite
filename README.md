# Royale Suite — Multiplayer Tabletop & Strategy Arena

An enterprise-grade real-time multiplayer tabletop suite featuring **Ludo Royale**, **Snakes & Ladders**, and **Royal Chess** — complete with AI engines, local Pass & Play, WebRTC voice & video chat, a live **Pro Chess Coach**, **Tactical Puzzles**, and a full **Game Analyzer**.

**Tech Stack:** Node.js · Express · Socket.io · WebRTC · Web Audio API · Vanilla JS · Custom Vector SVG  
**Platforms:** Desktop browsers, Mobile browsers (iOS / Android), Tablets

---

## Table of Contents

1. [Overview & Games Included](#overview--games-included)
2. [Quick Start](#quick-start)
3. [Project Architecture](#project-architecture)
4. [Game Modes & Rules](#game-modes--rules)
   - [Ludo Royale](#1-ludo-royale)
   - [Snakes & Ladders](#2-snakes--ladders)
   - [Royal Chess, Pro Coach, Puzzles & Analyzer](#3-royal-chess-pro-coach-puzzles--analyzer)
5. [Audio, Visual & Social Features](#audio-visual--social-features)
6. [Socket.io & REST API Reference](#socketio--rest-api-reference)
7. [Deployment Guide](#deployment-guide)
8. [Customization & Troubleshooting](#customization--troubleshooting)
9. [License & Credits](#license--credits)

---

## Overview & Games Included

| Game | Players | Modes | Highlights |
| :--- | :--- | :--- | :--- |
| **Ludo Royale** | 2–4 | Online Room, Vs AI (1–3 Bots), Pass & Play | Enterprise Ludo rules, stacking tokens, smart multi-token sub-grid packing, sculpted 3D SVG pieces, 3-roll stuck rule, 30s turn clock |
| **Snakes & Ladders** | 2–4 | Online Room, Vs AI (1–3 Bots), Pass & Play | Classic 10×10 boustrophedon board (1–100), 8 ladders, 8 S-curved vector snakes, exact-100 finish, smooth walk + glide animations |
| **Royal Chess** | 2 (1v1) | Online Room, Vs AI (3 Tiers), Pass & Play, Puzzles, Analyzer | Full FIDE-legal engine, Alpha-Beta AI, sculpted Staunton SVG pieces, acoustic wood/chime SFX, Pro Coach, 18 Tactical Puzzles, PGN & Accuracy Analyzer |

---

## Quick Start

### Prerequisites

- **Node.js 16+** ([nodejs.org](https://nodejs.org/))
- **npm** (bundled with Node.js)

### Install & Run

```bash
cd ludo-royale
npm install
npm start
```

Open **http://localhost:3000** in your browser.

For development with auto-restart (`nodemon`):

```bash
npm run dev
```

### Testing Multiplayer Locally

1. Open two browser tabs at `http://localhost:3000`.
2. **Tab 1:** Select a game (`Ludo`, `Snakes`, or `Chess`), enter your name, pick your token color or piece side, and click **Create Room**.
3. **Tab 2:** Enter another name, click **Join Room**, and enter the 6-character room code (or open the invite link `?room=CODE`).
4. **Tab 1:** Click **Start Match** once players have joined.

---

## Project Architecture

The server is the **single source of truth** for all multiplayer, AI, puzzle, and game-analysis logic. Clients send intents over Socket.io (`rollDice`, `moveToken`, `chessMove`), and the server validates rules, updates state, and broadcasts results to the room.

```text
ludo-royale/
├── server.js                  # Express static server, Socket.io rooms, bot orchestration, WebRTC signaling
├── package.json               # Dependencies (express, socket.io) & npm scripts
├── saved_games.json           # Disk persistence for active rooms across server restarts
├── DEPLOY_GUIDE.md            # Step-by-step deployment walkthrough
├── README.md                  # Documentation
│
├── games/                     # Server-authoritative game engines
│   ├── ludo.js                # Ludo rules, stacking, capture detection, 3-tier AI scoring
│   ├── snakes.js              # Snakes & Ladders 100-square engine, ladder/snake tables, stats
│   ├── chess.js               # FIDE Chess rules, Alpha-Beta AI, Coach, FEN/PGN parser, Full-Game Analyzer
│   └── chess-puzzles.js       # 18 curated tactical puzzles with precomputed legal move states
│
└── public/                    # Frontend SPA (zero build step)
    ├── index.html             # Multi-screen UI (Hub, Lobby, Game Arena, Winner, Puzzles, Analyzer, Modals)
    ├── styles.css             # Obsidian & brushed gold glassmorphic responsive design system
    ├── icons.js               # Unified stroke/vector SVG icon library (RoyaleIcons)
    ├── ludo-board.js          # 15×15 Ludo SVG renderer, 3D sculpted tokens, sub-grid clustering
    ├── snakes-board.js        # 10×10 Snakes & Ladders SVG renderer & bezier glide animator
    ├── chess-board.js         # Staunton SVG piece library, arrow overlay, threat vision, eval bar
    ├── chess-studio.js        # Tactical Puzzle Arena & Game Review / Accuracy / PGN Analyzer
    └── game.js                # Unified Socket.io client, Web Audio SFX engine, WebRTC voice/video, timers
```

---

## Game Modes & Rules

### 1. Ludo Royale

- **Board:** 15×15 vector grid with 52 clockwise outer track cells, 4 colored home bases, 4 five-cell home columns, and the center finish palace.
- **Safe Zones:** 8 starred squares (`4` starting squares + `4` mid-track stars) where pieces cannot be captured.
- **Enterprise Rules:**
  - Roll a **6** to deploy any piece from your home base onto your starting square (all home tokens are clickable).
  - Own pieces **can stack** on any square (start, track, or home column); shared cells automatically arrange up to 4 pieces in a symmetrical mini-grid.
  - Landing on an opponent outside a safe star sends their piece(s) back to their home base and grants a **bonus roll**.
  - Rolling a **6** or reaching the center finish also grants a **bonus roll**.
  - Rolling **three consecutive 6s** forfeits your turn.
  - **3-Roll Stuck Rule:** When all remaining unfinished pieces are inside home base, you receive up to 3 automatic re-roll attempts to roll a 6.
  - **30-Second Turn Clock:** Auto-acts if time expires.
- **AI Opponents:** Choose **1, 2, or 3 Bots** across `Casual`, `Balanced`, and `Master` difficulty levels.

### 2. Snakes & Ladders

- **Board:** Classic 10×10 zig-zag (boustrophedon) board numbered **1** (bottom-left) to **100** (top-left).
- **Ladders (Climb Up):** `4→14`, `9→31`, `20→38`, `28→84`, `40→59`, `51→67`, `63→81`, `71→91`.
- **Snakes (Slide Down):** `17→7`, `54→34`, `62→19`, `64→60`, `87→24`, `93→73`, `95→75`, `99→78`.
- **Rules:**
  - Roll the die to hop square-by-square along the track, then glide smoothly up ladders or down curved snakes.
  - Rolling a **6** awards an extra roll (three consecutive 6s forfeits the turn).
  - **Exact Finish:** You must roll the exact number to land on Square **100**; overshoots hold position.
- **AI Opponents:** Play with 1–3 AI bots or Pass & Play locally with 2–4 players.

### 3. Royal Chess, Pro Coach, Puzzles & Analyzer

#### Full FIDE Chess Engine & AI
- **Legal Rules:** Castling (kingside & queenside with full through-check validation), En Passant, Pawn Promotion (`Q`, `R`, `B`, `N` picker modal), Check/Pin legal move filtering, Checkmate, Stalemate, Threefold Repetition, 50-Move Rule, and Insufficient Material draws.
- **Controls:** Auto-orientation for Black, manual **Flip Board**, **Offer/Accept/Decline Draw** (online PvP), and **Resign**.
- **AI Tiers:**
  - `Casual`: Light capture/promotion heuristic with variety.
  - `Balanced`: Depth-2 Alpha-Beta search with Piece-Square Tables (PST) and MVV-LVA move ordering.
  - `Master`: Depth-3 Alpha-Beta search with PST, MVV-LVA move ordering, and positional heuristics.

#### Pro Chess Coach (AI & Local Practice)
- **Live Evaluation Bar & Opening Detection:** Displays engine advantage (`+0.4`, `+M`) and recognizes 35+ classic openings (*Ruy Lopez*, *Italian Game*, *Sicilian Defense*, *Queen's Gambit*, *London System*, *French Defense*, *Caro-Kann*, etc.).
- **Move Quality Grading:** Grades every move (`Best`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`), flags hanging pieces, and suggests stronger lines.
- **Hint Arrow (`Hint`):** Draws a directional gold arrow on the board for the strongest move with an explanation.
- **Takeback (`Undo`):** Restores prior position (2-ply undo vs AI, 1-ply in local practice).
- **Threat Vision (`Vision`):** Highlights undefended pieces currently under attack.
- **Pro Chess Masterclass (`Lessons`):** Built-in guide covering Openings, Tactics (Forks, Pins, Skewers, CCT), Endgames, and Pro Habits.

#### Tactical Chess Puzzles (`Solve Puzzles`)
- **18 Verified Puzzles** across `Mate in 1`, `Mate in 2`, `Tactics` (Forks, Pins, Skewers, Discovered Attacks), and `Endgame` promotions (ratings `620–1350`).
- Tracks persistent **Puzzle Rating** (starts at `800`) and **Streak** in `localStorage`.
- Supports multi-move combinations with automatic forced opponent replies, visual Hint arrows, Retry, and Solution reveal.

#### Game Analyzer & Match History (`Game Analyzer` / `Review Game`)
- **Accuracy Scoring:** Computes **White Accuracy %** and **Black Accuracy %** along with counts of Best, Good, Inaccuracy, Mistake, and Blunder moves.
- **Interactive Evaluation Graph:** Click any point along the SVG eval chart or move list (or use `|<`, `<`, `>`, `>|` / arrow keys) to step through the game.
- **Best-Move Arrows:** Displays an emerald best-move arrow whenever inspecting an inaccuracy, mistake, or blunder.
- **Saved Match History & PGN Import:** Automatically stores finished Chess games locally (`royale_chess_history`) for one-click review, and lets you paste external PGN move lists (e.g. from Chess.com or Lichess) for instant analysis.

---

## Audio, Visual & Social Features

- **Enterprise SVG Iconography:** All navigation, player badges, controls, rules, and modal icons are crisp vector SVGs (`public/icons.js`) — no cartoonish OS emojis.
- **Procedural Web Audio SFX:** Zero external audio files required. Includes dice rolls, pawn hops, captures, ladder climbs, snake slides, and acoustic wooden Chess taps, double-tap castling, crystal check chimes, and promotion arpeggios.
- **WebRTC P2P Voice & Video:** Peer-to-peer microphone audio and optional side-by-side / mobile-top camera video strip relayed via Socket.io signaling and public STUN/TURN servers.
- **In-Game Chat & Quick Chips:** Real-time room chat with one-tap tactical phrases (`GG`, `Nice`, `Close`, `Rematch`).
- **Session Persistence & Auto-Rejoin:** Saves active room metadata in `localStorage` and `saved_games.json` so refreshing the page or briefly losing connection automatically restores your seat and board state.

---

## Socket.io & REST API Reference

### REST Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the Royale Suite web application |
| `GET` | `/health` | Returns server status, active rooms count, connected players count, and uptime |

### Client → Server Socket Events

| Event | Payload | Description |
| :--- | :--- | :--- |
| `createRoom` | `{ playerName, hostColor, hostSide, gameType, playerId }` | Create an online multiplayer room (`ludo`, `snakes`, or `chess`) |
| `createBotGame` | `{ playerName, botCount, difficulty, hostColor, hostSide, gameType, playerId }` | Launch an instant match against AI bots |
| `createLocalGame` | `{ playerName, colors, gameType, playerId }` | Launch a same-device Pass & Play match |
| `joinRoom` | `{ roomCode, playerName, playerId }` | Join an existing room in `waiting` state |
| `rejoinRoom` | `{ roomCode, playerName, playerId }` | Reconnect to an active room after refresh/disconnect |
| `startGame` | `—` | Host starts the match (requires 2+ players) |
| `rollDice` | `—` | Roll die in Ludo or Snakes & Ladders |
| `moveToken` | `{ tokenId }` | Move a Ludo piece (`0–3`) |
| `chessMove` | `{ from, to, promotion }` | Submit a Chess move (`[r, c]` coordinates) |
| `chessHint` | `—` | Request Coach best move hint (AI / Local practice only) |
| `chessUndo` | `—` | Undo last turn/ply (AI / Local practice only) |
| `chessResign` | `—` | Resign current Chess match |
| `chessOfferDraw` | `—` | Send draw offer in online PvP Chess |
| `chessRespondDraw` | `{ accept }` | Accept or decline a draw offer |
| `getChessPuzzles` | `—` | Fetch the curated puzzle set with precomputed legal states |
| `analyzeChessGame` | `{ moves, pgn, players }` | Run full-game accuracy & move-by-move analysis |
| `rematch` | `—` | Restart the match with the same players |
| `chatMessage` | `{ message }` | Broadcast a sanitized chat message to the room |
| `voiceReady` / `voiceOffer` / `voiceAnswer` / `iceCandidate` | WebRTC signaling payloads | Relay peer-to-peer audio/video connection setup |

### Server → Client Socket Events

| Event | Payload | Description |
| :--- | :--- | :--- |
| `playerJoined` | `{ players, newPlayer, gameType }` | Room roster updated |
| `playerDisconnected` | `{ playerIndex, name }` | Player disconnected |
| `gameStarted` | `{ gameType, gameState, players, currentTurn }` | Match initialized |
| `diceRolled` | `{ value, playerIndex, validMoves, threeSixes }` | Ludo roll result or three-6s forfeit |
| `autoReroll` | `{ playerIndex, attempt, previousValue }` | Ludo 3-roll stuck attempt notification |
| `tokenMoved` | `{ playerIndex, tokenId, move, captured, gameState }` | Ludo piece moved / captured |
| `snakesMoved` | `{ value, playerIndex, transition, gameState }` | Snakes & Ladders roll + walk/jump transition |
| `chessMoved` | `{ playerIndex, move, san, isUndo, gameState }` | Chess board updated with SAN, eval, and coach note |
| `chessDrawOffered` / `chessDrawDeclined` | `{ fromIndex, fromName }` / `{ byName }` | Chess draw offer updates |
| `extraTurn` | `{ playerIndex, reason }` | Bonus roll awarded |
| `turnChanged` | `{ currentTurn, gameState }` | Active turn moved to next player |
| `gameOver` | `{ gameType, winner, winnerName, winnerColor, resultReason, gameState }` | Match ended |
| `chatMessage` | `{ playerIndex, name, color, message, timestamp }` | Incoming room chat message |

---

## Deployment Guide

See [DEPLOY_GUIDE.md](file:///c:/ludo-royale/DEPLOY_GUIDE.md) for detailed instructions on deploying to **Render**, **Railway**, or testing over the internet with **ngrok**.

Quick summary for **Render**:
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment:** Node 16+ (uses `process.env.PORT || 3000`)

---

## Customization & Troubleshooting

### Change Server Port

```bash
PORT=4000 npm start
```

### Port 3000 Already in Use

```powershell
# Windows PowerShell
Get-NetTCPConnection -LocalPort 3000 | Select-Object OwningProcess
Stop-Process -Id <PID> -Force
```

```bash
# macOS / Linux
lsof -ti:3000 | xargs kill -9
```

### Browser Shows Old UI After Updating
Hard-refresh your browser (`Ctrl + F5` on Windows/Linux or `Cmd + Shift + R` on macOS) to clear cached static assets in `public/`, and ensure your Node server (`npm start`) was restarted after backend edits.

### Customize Colors & Themes
- Token colors are defined in `COLORS` inside [public/ludo-board.js](file:///c:/ludo-royale/public/ludo-board.js) and CSS variables (`--red`, `--green`, `--yellow`, `--blue`) in [public/styles.css](file:///c:/ludo-royale/public/styles.css).
- Snakes & Ladders snake palettes are configured in `SNAKE_PALETTES` inside [public/snakes-board.js](file:///c:/ludo-royale/public/snakes-board.js).

---

## License & Credits

- **License:** MIT
- **Original Author:** Raj Poddar
