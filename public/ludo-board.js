/**
 * LUDO ROYALE — ENTERPRISE BOARD & TOKEN RENDERER
 * - Precision 15x15 SVG board with vector stars, chevrons, gradients, and royal center finish
 * - Sculpted 3D-lit enterprise tokens centered cleanly inside cells (no overlap!)
 * - Automatic multi-token sub-grid packing when 2+ tokens share a cell
 * - Smooth cell-by-cell hop animation
 */

window.LudoBoard = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const CELL = 40;
  const GAP = 1;
  const BOARD_PX = 15 * (CELL + GAP) + GAP; // 616

  const COLORS = {
    red:    { bg: '#DC2626', lt: '#F87171', dk: '#991B1B', rim: '#FCA5A5', glow: 'rgba(220,38,38,0.45)' },
    green:  { bg: '#16A34A', lt: '#4ADE80', dk: '#14532D', rim: '#86EFAC', glow: 'rgba(22,163,74,0.45)' },
    yellow: { bg: '#EAB308', lt: '#FDE047', dk: '#A16207', rim: '#FEF08A', glow: 'rgba(234,179,8,0.45)' },
    blue:   { bg: '#2563EB', lt: '#60A5FA', dk: '#1E3A8A', rim: '#93C5FD', glow: 'rgba(37,99,235,0.45)' },
  };

  const TRACK = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],[0,8],
    [1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],[8,14],
    [8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],[14,6],
    [13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],[6,0],
  ];

  const START_INDEX = { red: 0, green: 13, yellow: 26, blue: 39 };

  const HOME_COLUMNS = {
    red:    [[7,1],[7,2],[7,3],[7,4],[7,5]],
    green:  [[1,7],[2,7],[3,7],[4,7],[5,7]],
    yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
    blue:   [[13,7],[12,7],[11,7],[10,7],[9,7]],
  };

  const HOME_BASE = {
    red:    [[2,2],[2,3],[3,2],[3,3]],
    green:  [[2,11],[2,12],[3,11],[3,12]],
    yellow: [[11,11],[11,12],[12,11],[12,12]],
    blue:   [[11,2],[11,3],[12,2],[12,3]],
  };

  function gp(row, col) {
    return [GAP + col * (CELL + GAP), GAP + row * (CELL + GAP)];
  }

  function el(tag, attrs = {}) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }

  function starPath(cx, cy, outerR, innerR) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(' ');
  }

  function renderBoard(svg) {
    svg.setAttribute('viewBox', `0 0 ${BOARD_PX} ${BOARD_PX}`);
    svg.innerHTML = '';

    // Defs for enterprise 3D token gradients & subtle board shadows
    const defs = el('defs');
    for (const [color, c] of Object.entries(COLORS)) {
      const rg = el('radialGradient', { id: `tokGrad-${color}`, cx: '35%', cy: '30%', r: '70%' });
      rg.appendChild(el('stop', { offset: '0%', 'stop-color': c.lt }));
      rg.appendChild(el('stop', { offset: '55%', 'stop-color': c.bg }));
      rg.appendChild(el('stop', { offset: '100%', 'stop-color': c.dk }));
      defs.appendChild(rg);

      const bgGrad = el('linearGradient', { id: `baseGrad-${color}`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
      bgGrad.appendChild(el('stop', { offset: '0%', 'stop-color': c.bg }));
      bgGrad.appendChild(el('stop', { offset: '100%', 'stop-color': c.dk }));
      defs.appendChild(bgGrad);
    }

    const goldGrad = el('linearGradient', { id: 'ludoGoldGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    goldGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#FDE68A' }));
    goldGrad.appendChild(el('stop', { offset: '50%', 'stop-color': '#D97706' }));
    goldGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#92400E' }));
    defs.appendChild(goldGrad);

    svg.appendChild(defs);

    // Outer surface
    svg.appendChild(el('rect', {
      x: 0, y: 0, width: BOARD_PX, height: BOARD_PX,
      fill: '#F4F1EA', rx: 8, stroke: '#D4AF37', 'stroke-width': 2,
    }));

    // Home bases (6x6)
    const bases = { red: [0, 0], green: [0, 9], blue: [9, 0], yellow: [9, 9] };
    for (const [color, [sr, sc]] of Object.entries(bases)) {
      const col = COLORS[color];
      const [bx, by] = gp(sr, sc);
      const sz = 6 * (CELL + GAP) - GAP;
      const ins = CELL * 0.78;

      const baseGroup = el('g', { id: `base-${color}`, class: 'home-base-group' });
      baseGroup.appendChild(el('rect', {
        x: bx, y: by, width: sz, height: sz,
        fill: `url(#baseGrad-${color})`, rx: 8,
      }));
      // Subtle top gloss & crisp inner recessed ivory dock
      baseGroup.appendChild(el('rect', {
        x: bx + 2, y: by + 2, width: sz - 4, height: sz - 4,
        fill: 'none', stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1.2, rx: 7,
      }));
      baseGroup.appendChild(el('rect', {
        x: bx + ins, y: by + ins, width: sz - ins * 2, height: sz - ins * 2,
        fill: '#FAF8F5', rx: 14, stroke: 'rgba(255,255,255,0.55)', 'stroke-width': 2.2,
      }));

      for (const [r, c] of HOME_BASE[color]) {
        const [x, y] = gp(r, c);
        const cx = x + CELL / 2, cy = y + CELL / 2;
        baseGroup.appendChild(el('circle', {
          cx, cy, r: 15.5, fill: '#EAE4D7', stroke: col.dk, 'stroke-width': 1.3, opacity: 0.92,
        }));
        baseGroup.appendChild(el('circle', {
          cx, cy, r: 11.8, fill: '#FFFFFF', stroke: col.bg, 'stroke-width': 1.3, opacity: 0.9,
        }));
      }

      // Contrasty backdrop pill behind player name so white text reads crisply on Yellow/Green/Red/Blue
      baseGroup.appendChild(el('rect', {
        id: `playerNameBg-${color}`,
        x: bx + 8, y: by + 6, width: sz - 16, height: 22, rx: 11,
        fill: 'rgba(15, 23, 42, 0.42)', stroke: 'rgba(255, 255, 255, 0.25)', 'stroke-width': 0.8,
        style: 'pointer-events: none;',
      }));
      const nameText = el('text', {
        id: `playerName-${color}`,
        x: bx + sz / 2, y: by + 17.5,
        'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-size': 12.5, 'font-weight': '800', 'font-family': 'Inter, system-ui, sans-serif',
        'letter-spacing': '0.35px',
        fill: '#FFFFFF',
        style: 'text-shadow: 0 1px 2px rgba(0,0,0,0.6); pointer-events: none;',
      });
      baseGroup.appendChild(nameText);
      svg.appendChild(baseGroup);
    }

    // Track cells
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        const isArm = (r <= 5 && c >= 6 && c <= 8) || (r >= 9 && c >= 6 && c <= 8) ||
                      (r >= 6 && r <= 8 && c <= 5) || (r >= 6 && r <= 8 && c >= 9);
        if (!isArm) continue;
        const [x, y] = gp(r, c);
        svg.appendChild(el('rect', {
          x, y, width: CELL, height: CELL,
          fill: '#FFFFFF', stroke: '#D6D0C4', 'stroke-width': 0.8, rx: 3,
        }));
      }
    }

    // Home columns
    for (const [color, cells] of Object.entries(HOME_COLUMNS)) {
      for (const [r, c] of cells) {
        const [x, y] = gp(r, c);
        svg.appendChild(el('rect', {
          x: x + 1.5, y: y + 1.5, width: CELL - 3, height: CELL - 3,
          fill: COLORS[color].bg, rx: 4, opacity: 0.9,
        }));
        svg.appendChild(el('rect', {
          x: x + 3, y: y + 3, width: CELL - 6, height: CELL - 6,
          fill: 'none', stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1, rx: 3,
        }));
      }
    }

    // Start cells
    const starts = { red: [6, 1], green: [1, 8], yellow: [8, 13], blue: [13, 6] };
    for (const [color, [r, c]] of Object.entries(starts)) {
      const [x, y] = gp(r, c);
      svg.appendChild(el('rect', {
        x, y, width: CELL, height: CELL, fill: COLORS[color].bg, rx: 3,
      }));
    }

    // Vector Safe Stars (sharp, uniform geometric stars)
    const safeCoords = [[6, 1], [2, 6], [1, 8], [6, 12], [8, 13], [12, 8], [13, 6], [8, 2]];
    for (const [r, c] of safeCoords) {
      const [x, y] = gp(r, c);
      const isStart = Object.values(starts).some(([sr, sc]) => sr === r && sc === c);
      const cx = x + CELL / 2, cy = y + CELL / 2;
      if (!isStart) {
        svg.appendChild(el('rect', {
          x: x + 3, y: y + 3, width: CELL - 6, height: CELL - 6,
          fill: '#F3EFE6', rx: 4,
        }));
      }
      svg.appendChild(el('polygon', {
        points: starPath(cx, cy, isStart ? 11 : 10, isStart ? 4.8 : 4.4),
        fill: isStart ? '#FFFFFF' : '#94A3B8',
        stroke: isStart ? 'rgba(0,0,0,0.18)' : 'none',
        'stroke-width': 0.8,
      }));
    }

    // Entry directional chevrons (crisp SVG paths)
    const arrows = [
      [7, 0, 0, COLORS.red.bg],
      [0, 7, 90, COLORS.green.bg],
      [7, 14, 180, COLORS.yellow.bg],
      [14, 7, 270, COLORS.blue.bg],
    ];
    for (const [r, c, rot, col] of arrows) {
      const [x, y] = gp(r, c);
      const cx = x + CELL / 2, cy = y + CELL / 2;
      const g = el('g', { transform: `translate(${cx},${cy}) rotate(${rot})` });
      g.appendChild(el('path', {
        d: 'M-6,-5 L2,0 L-6,5 M1,-5 L9,0 L1,5',
        fill: 'none', stroke: col, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.75,
      }));
      svg.appendChild(g);
    }

    // Center 3x3 Finish Palace
    const [cx, cy] = gp(6, 6);
    const cs = 3 * CELL + 2 * GAP;
    const mx = cx + cs / 2, my = cy + cs / 2;

    svg.appendChild(el('rect', { x: cx, y: cy, width: cs, height: cs, fill: '#FFFFFF' }));
    const tris = [
      ['red',    `${cx},${cy} ${mx},${my} ${cx},${cy + cs}`],
      ['green',  `${cx},${cy} ${mx},${my} ${cx + cs},${cy}`],
      ['yellow', `${cx + cs},${cy} ${mx},${my} ${cx + cs},${cy + cs}`],
      ['blue',   `${cx},${cy + cs} ${mx},${my} ${cx + cs},${cy + cs}`],
    ];
    for (const [color, pts] of tris) {
      svg.appendChild(el('polygon', {
        points: pts, fill: `url(#baseGrad-${color})`, stroke: 'rgba(255,255,255,0.5)', 'stroke-width': 1,
      }));
    }
    svg.appendChild(el('rect', { x: cx, y: cy, width: cs, height: cs, fill: 'none', stroke: '#94A3B8', 'stroke-width': 1.5 }));
    svg.appendChild(el('circle', { cx: mx, cy: my, r: 19, fill: '#0F172A', stroke: 'url(#ludoGoldGrad)', 'stroke-width': 2.5 }));
    // Crown inside center medallion
    svg.appendChild(el('path', {
      d: `M${mx - 8},${my + 5} L${mx + 8},${my + 5} L${mx + 9},${my - 4} L${mx + 4},${my} L${mx},${my - 7} L${mx - 4},${my} L${mx - 9},${my - 4} Z`,
      fill: 'url(#ludoGoldGrad)',
    }));

    svg.appendChild(el('g', { id: 'tokenGroup' }));
  }

  /**
   * Draw an enterprise 3D sculpted game piece centered cleanly at (cx, cy).
   * Fits within a 28px diameter at scale=1 so it NEVER overlaps adjacent cells.
   */
  function drawToken(group, cx, cy, color, moveable, tokenId, scale = 1) {
    const col = COLORS[color];
    const g = el('g', {
      transform: `translate(${cx},${cy}) scale(${scale})`,
    });

    if (moveable) {
      const outerHalo = el('circle', {
        cx: 0, cy: 0, r: 18, fill: 'none', stroke: '#FDE047', 'stroke-width': 2.8, opacity: 0.92,
      });
      outerHalo.appendChild(el('animate', { attributeName: 'r', values: '15.5;21.5;15.5', dur: '0.85s', repeatCount: 'indefinite' }));
      outerHalo.appendChild(el('animate', { attributeName: 'opacity', values: '0.98;0.28;0.98', dur: '0.85s', repeatCount: 'indefinite' }));
      g.appendChild(outerHalo);

      const pulse = el('circle', {
        cx: 0, cy: 0, r: 16, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2.2, opacity: 0.9,
      });
      g.appendChild(pulse);

      g.appendChild(el('circle', {
        cx: 0, cy: 0, r: 16, fill: col.glow, opacity: 0.58,
      }));
    }

    // Contact shadow
    g.appendChild(el('ellipse', { cx: 0, cy: 4.5, rx: 12.5, ry: 10.5, fill: 'rgba(0,0,0,0.28)' }));

    // Lower 3D skirt / rim
    g.appendChild(el('circle', { cx: 0, cy: 1.8, r: 12.5, fill: col.dk }));

    // Outer metallic pearl/gold bezel
    g.appendChild(el('circle', {
      cx: 0, cy: 0, r: 12.5,
      fill: `url(#tokGrad-${color})`,
      stroke: '#FFFFFF',
      'stroke-width': 1.8,
    }));

    // Recessed inner ring
    g.appendChild(el('circle', {
      cx: 0, cy: 0, r: 8.2,
      fill: 'none', stroke: 'rgba(255,255,255,0.45)', 'stroke-width': 1.1,
    }));

    // Central raised crown jewel dome
    g.appendChild(el('circle', {
      cx: 0, cy: -0.3, r: 5.5,
      fill: col.lt, stroke: col.dk, 'stroke-width': 0.9,
    }));
    // Specular reflection highlight
    g.appendChild(el('ellipse', {
      cx: -2.2, cy: -3.2, rx: 3.4, ry: 1.9,
      transform: 'rotate(-25 -2.2 -3.2)',
      fill: 'rgba(255,255,255,0.68)',
    }));

    // Invisible click target (generous mobile thumb hit area)
    g.appendChild(el('circle', {
      cx: 0, cy: 0, r: 22,
      fill: 'transparent',
      cursor: moveable ? 'pointer' : 'default',
      'data-token-id': tokenId,
      'data-moveable': moveable ? '1' : '0',
    }));

    group.appendChild(g);
    return g;
  }

  function getTokenPos(color, tokenId, tokenData) {
    switch (tokenData.state) {
      case 'home': {
        const [r, c] = HOME_BASE[color][tokenId];
        const [x, y] = gp(r, c);
        return [x + CELL / 2, y + CELL / 2];
      }
      case 'active': {
        const [r, c] = TRACK[tokenData.trackPos];
        const [x, y] = gp(r, c);
        return [x + CELL / 2, y + CELL / 2];
      }
      case 'homeColumn': {
        const pos = tokenData.homeColPos;
        if (pos >= 0 && pos < HOME_COLUMNS[color].length) {
          const [r, c] = HOME_COLUMNS[color][pos];
          const [x, y] = gp(r, c);
          return [x + CELL / 2, y + CELL / 2];
        }
        const [cx, cy] = gp(7, 7);
        return [cx + CELL / 2, cy + CELL / 2];
      }
      case 'finished': {
        const finishZone = {
          red:    [-26, -8],
          green:  [0, -26],
          yellow: [26, 8],
          blue:   [0, 26],
        };
        const subOff = [[-6, -6], [6, -6], [-6, 6], [6, 6]];
        const [cx, cy] = gp(7, 7);
        const [zx, zy] = finishZone[color] || [0, 0];
        const [ox, oy] = subOff[tokenId] || [0, 0];
        return [cx + CELL / 2 + zx + ox, cy + CELL / 2 + zy + oy];
      }
      default:
        return [0, 0];
    }
  }

  function getClusterOffsets(count) {
    if (count <= 1) return { scale: 1, offsets: [[0, 0]] };
    if (count === 2) return { scale: 0.72, offsets: [[-8.5, -3], [8.5, 3]] };
    if (count === 3) return { scale: 0.65, offsets: [[-8.5, -6.5], [8.5, -6.5], [0, 8]] };
    return { scale: 0.58, offsets: [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]] };
  }

  function renderTokens(GS, onTokenClick) {
    const group = document.getElementById('tokenGroup');
    if (!group || !GS.tokens) return;
    group.innerHTML = '';

    const playerColors = GS.players.map(p => p.color);
    const isMyTurn = GS.currentTurn === GS.myIndex || GS.isLocalGame;

    // Group tokens by exact board cell key so shared squares pack cleanly
    const cellGroups = {};
    for (let pi = 0; pi < GS.tokens.length; pi++) {
      const color = playerColors[pi];
      if (!color) continue;
      for (let ti = 0; ti < GS.tokens[pi].length; ti++) {
        if (GS.animatingToken && GS.animatingToken.pi === pi && GS.animatingToken.ti === ti) continue;
        const tk = GS.tokens[pi][ti];
        const [cx, cy] = getTokenPos(color, ti, tk);
        const key = tk.state === 'finished' ? `fin-${color}-${ti}` : `${Math.round(cx)},${Math.round(cy)}`;
        if (!cellGroups[key]) cellGroups[key] = [];
        cellGroups[key].push({ pi, ti, color, tk, cx, cy });
      }
    }

    for (const items of Object.values(cellGroups)) {
      const isFinished = items[0].tk.state === 'finished';
      const { scale, offsets } = isFinished ? { scale: 0.52, offsets: [[0, 0]] } : getClusterOffsets(items.length);

      // Sort so moveable tokens render on top (last in SVG order)
      items.sort((a, b) => {
        const aMov = isMyTurn && (GS.isLocalGame ? a.pi === GS.currentTurn : a.pi === GS.myIndex) && GS.validMoveTokens.includes(a.ti);
        const bMov = isMyTurn && (GS.isLocalGame ? b.pi === GS.currentTurn : b.pi === GS.myIndex) && GS.validMoveTokens.includes(b.ti);
        return (aMov ? 1 : 0) - (bMov ? 1 : 0);
      });

      items.forEach((item, idx) => {
        const [ox, oy] = offsets[idx % offsets.length];
        const isCurrentPlayer = GS.isLocalGame ? (item.pi === GS.currentTurn) : (item.pi === GS.myIndex);
        const moveable = isMyTurn && isCurrentPlayer && GS.validMoveTokens.includes(item.ti);

        const pawnGroup = el('g', {
          class: moveable ? 'svg-token-btn is-moveable' : 'svg-token',
        });
        drawToken(pawnGroup, item.cx + ox, item.cy + oy, item.color, moveable, item.ti, scale);

        if (moveable && onTokenClick) {
          pawnGroup.style.cursor = 'pointer';
          pawnGroup.setAttribute('role', 'button');
          pawnGroup.setAttribute('tabindex', '0');
          pawnGroup.setAttribute('aria-label', `Move ${item.color} piece ${item.ti + 1}`);
          const activate = (e) => {
            e.preventDefault();
            e.stopPropagation();
            onTokenClick(item.ti);
          };
          pawnGroup.addEventListener('click', activate);
          pawnGroup.addEventListener('touchstart', activate, { passive: false });
          pawnGroup.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') activate(e);
          });
        }
        group.appendChild(pawnGroup);
      });
    }
  }

  function computeMovePath(color, playerIndex, tokenId, oldTokens, newTokens, move) {
    const oldTk = oldTokens[playerIndex][tokenId];
    const newTk = newTokens[playerIndex][tokenId];
    const path = [];

    if (move.type === 'enter') {
      const [r, c] = TRACK[move.to];
      const [x, y] = gp(r, c);
      path.push([x + CELL / 2, y + CELL / 2]);
      return path;
    }

    if (move.type === 'move' && oldTk.state === 'active') {
      let pos = oldTk.trackPos;
      for (let step = 0; step < 52; step++) {
        pos = (pos + 1) % 52;
        const [r, c] = TRACK[pos];
        const [x, y] = gp(r, c);
        path.push([x + CELL / 2, y + CELL / 2]);
        if (pos === move.to) break;
      }
      return path;
    }

    if (move.type === 'homeColumn' || move.type === 'finish') {
      if (oldTk.state === 'active') {
        const startIdx = START_INDEX[color];
        let pos = oldTk.trackPos;
        for (let s = 0; s < 52; s++) {
          pos = (pos + 1) % 52;
          const stepsNow = (pos - startIdx + 52) % 52;
          if (stepsNow > 50) break;
          const [r, c] = TRACK[pos];
          const [x, y] = gp(r, c);
          path.push([x + CELL / 2, y + CELL / 2]);
          if (stepsNow === 50) break;
        }
        const targetHP = move.homeColPos !== undefined ? move.homeColPos : (HOME_COLUMNS[color].length - 1);
        for (let hp = 0; hp <= targetHP; hp++) {
          if (hp < HOME_COLUMNS[color].length) {
            const [r, c] = HOME_COLUMNS[color][hp];
            const [x, y] = gp(r, c);
            path.push([x + CELL / 2, y + CELL / 2]);
          }
        }
      } else if (oldTk.state === 'homeColumn') {
        const targetHP = move.homeColPos !== undefined ? move.homeColPos : (HOME_COLUMNS[color].length - 1);
        for (let hp = oldTk.homeColPos + 1; hp <= targetHP; hp++) {
          if (hp < HOME_COLUMNS[color].length) {
            const [r, c] = HOME_COLUMNS[color][hp];
            const [x, y] = gp(r, c);
            path.push([x + CELL / 2, y + CELL / 2]);
          }
        }
      }
      if (move.type === 'finish') {
        path.push(getTokenPos(color, tokenId, newTk));
      }
      return path;
    }

    if (move.type === 'homeColumnMove') {
      for (let hp = oldTk.homeColPos + 1; hp <= move.homeColPos; hp++) {
        if (hp < HOME_COLUMNS[color].length) {
          const [r, c] = HOME_COLUMNS[color][hp];
          const [x, y] = gp(r, c);
          path.push([x + CELL / 2, y + CELL / 2]);
        }
      }
      return path;
    }

    path.push(getTokenPos(color, tokenId, newTk));
    return path;
  }

  return {
    COLORS,
    renderBoard,
    renderTokens,
    drawToken,
    computeMovePath,
  };
})();
