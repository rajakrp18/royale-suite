/**
 * LUDO ROYALE SUITE — ENTERPRISE SNAKES & LADDERS BOARD RENDERER
 * - Classic 10x10 boustrophedon board (1 bottom-left -> 100 top-left)
 * - Vector timber-and-gold ladders and S-curved sculpted snakes
 * - Multi-player enterprise tokens + cell-by-cell hop + smooth snake/ladder glide
 */

window.SnakesBoard = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const CELL = 60;
  const PAD = 12;
  const BOARD_PX = 10 * CELL + PAD * 2; // 624

  const SNAKE_PALETTES = [
    { body: '#10B981', stripe: '#047857', belly: '#6EE7B7' },
    { body: '#F43F5E', stripe: '#9F1239', belly: '#FDA4AF' },
    { body: '#8B5CF6', stripe: '#5B21B6', belly: '#C4B5FD' },
    { body: '#F97316', stripe: '#9A3412', belly: '#FDBA74' },
  ];

  function el(tag, attrs = {}) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }

  function squareToRC(n) {
    if (n <= 0) return [9.35, -0.15];
    const z = n - 1;
    const rfb = Math.floor(z / 10);
    const r = 9 - rfb;
    const cInRow = z % 10;
    const c = rfb % 2 === 0 ? cInRow : 9 - cInRow;
    return [r, c];
  }

  function squareCenter(n, playerIdx = 0) {
    if (n <= 0) {
      // Off-board staging near square 1 corner
      const baseX = PAD + 14 + (playerIdx % 2) * 16;
      const baseY = PAD + 9 * CELL + 42 + Math.floor(playerIdx / 2) * 10;
      return [baseX, baseY];
    }
    const [r, c] = squareToRC(n);
    return [PAD + c * CELL + CELL / 2, PAD + r * CELL + CELL / 2];
  }

  function computeSnakeCurve(fromSq, toSq) {
    const [x1, y1] = squareCenter(fromSq);
    const [x2, y2] = squareCenter(toSq);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const wave = Math.min(48, Math.max(24, len * 0.22));

    const cx1 = x1 + dx * 0.33 + nx * wave;
    const cy1 = y1 + dy * 0.33 + ny * wave;
    const cx2 = x1 + dx * 0.67 - nx * wave;
    const cy2 = y1 + dy * 0.67 - ny * wave;
    return { x1, y1, cx1, cy1, cx2, cy2, x2, y2 };
  }

  function cubicPoint(c, t) {
    const mt = 1 - t;
    const x = mt * mt * mt * c.x1 + 3 * mt * mt * t * c.cx1 + 3 * mt * t * t * c.cx2 + t * t * t * c.x2;
    const y = mt * mt * mt * c.y1 + 3 * mt * mt * t * c.cy1 + 3 * mt * t * t * c.cy2 + t * t * t * c.y2;
    return [x, y];
  }

  function renderBoard(svg, ladders, snakes) {
    svg.setAttribute('viewBox', `0 0 ${BOARD_PX} ${BOARD_PX}`);
    svg.innerHTML = '';

    const defs = el('defs');
    const COLORS = window.LudoBoard.COLORS;
    for (const [color, c] of Object.entries(COLORS)) {
      const rg = el('radialGradient', { id: `snTokGrad-${color}`, cx: '35%', cy: '30%', r: '70%' });
      rg.appendChild(el('stop', { offset: '0%', 'stop-color': c.lt }));
      rg.appendChild(el('stop', { offset: '55%', 'stop-color': c.bg }));
      rg.appendChild(el('stop', { offset: '100%', 'stop-color': c.dk }));
      defs.appendChild(rg);
    }

    const goldGrad = el('linearGradient', { id: 'snGoldGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    goldGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#FEF08A' }));
    goldGrad.appendChild(el('stop', { offset: '50%', 'stop-color': '#F59E0B' }));
    goldGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#B45309' }));
    defs.appendChild(goldGrad);
    svg.appendChild(defs);

    // Outer frame
    svg.appendChild(el('rect', {
      x: 0, y: 0, width: BOARD_PX, height: BOARD_PX,
      fill: '#1E293B', rx: 10, stroke: '#D4AF37', 'stroke-width': 2,
    }));

    const tileColors = ['#FDFBF7', '#F2EDE1', '#EAE3D2', '#F8F4EB'];

    // Draw 100 squares
    for (let n = 1; n <= 100; n++) {
      const [r, c] = squareToRC(n);
      const x = PAD + c * CELL;
      const y = PAD + r * CELL;

      let fill = tileColors[(r + c) % tileColors.length];
      if (n === 100) fill = '#FEF3C7';
      else if (n === 1) fill = '#DBEAFE';
      else if (ladders[n]) fill = '#DCFCE7';
      else if (snakes[n]) fill = '#FFE4E6';

      svg.appendChild(el('rect', {
        x: x + 0.5, y: y + 0.5, width: CELL - 1, height: CELL - 1,
        fill, stroke: n === 100 ? '#F59E0B' : n === 1 ? '#3B82F6' : '#CBD5E1',
        'stroke-width': n === 100 || n === 1 ? 1.4 : 0.75, rx: 4,
      }));

      // Square number
      const num = el('text', {
        x: x + 6, y: y + 14,
        'font-size': n === 100 ? 11.5 : 10.5,
        'font-weight': n === 100 || n === 1 ? '800' : '700',
        'font-family': 'Inter, system-ui, sans-serif',
        fill: n === 100 ? '#92400E' : n === 1 ? '#1D4ED8' : ladders[n] ? '#047857' : snakes[n] ? '#BE123C' : '#334155',
      });
      num.textContent = String(n);
      svg.appendChild(num);

      if (n === 1) {
        const startTag = el('text', {
          x: x + CELL / 2, y: y + CELL - 11,
          'text-anchor': 'middle',
          'font-size': 8.5, 'font-weight': '800', 'font-family': 'Inter, system-ui, sans-serif',
          'letter-spacing': '0.6px', fill: '#1D4ED8',
        });
        startTag.textContent = 'START';
        svg.appendChild(startTag);
      } else if (ladders[n]) {
        // Upward climb chevron indicator (colorblind-friendly)
        const mx = x + CELL - 10, my = y + CELL - 9;
        svg.appendChild(el('polygon', {
          points: `${mx},${my - 4.5} ${mx + 4},${my + 2.5} ${mx - 4},${my + 2.5}`,
          fill: '#059669', opacity: 0.78,
        }));
      } else if (snakes[n]) {
        // Downward slide chevron indicator (colorblind-friendly)
        const mx = x + CELL - 10, my = y + CELL - 9;
        svg.appendChild(el('polygon', {
          points: `${mx},${my + 3.5} ${mx + 4},${my - 3.5} ${mx - 4},${my - 3.5}`,
          fill: '#E11D48', opacity: 0.78,
        }));
      }

      if (n === 100) {
        // Crown emblem on Square 100
        const mx = x + CELL / 2, my = y + CELL / 2 + 5;
        svg.appendChild(el('circle', {
          cx: mx, cy: my - 1, r: 16, fill: 'rgba(245, 158, 11, 0.22)',
        }));
        svg.appendChild(el('path', {
          d: `M${mx - 11},${my + 6} L${mx + 11},${my + 6} L${mx + 13},${my - 5} L${mx + 5.5},${my} L${mx},${my - 9.5} L${mx - 5.5},${my} L${mx - 13},${my - 5} Z`,
          fill: 'url(#snGoldGrad)', stroke: '#92400E', 'stroke-width': 0.9,
        }));
      }
    }

    // Draw Ladders
    const ladderGroup = el('g', { id: 'snLadders' });
    for (const [fromStr, to] of Object.entries(ladders)) {
      const from = Number(fromStr);
      const [x1, y1] = squareCenter(from);
      const [x2, y2] = squareCenter(to);
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = (-dy / len) * 9;
      const uy = (dx / len) * 9;

      // Shadow
      ladderGroup.appendChild(el('line', {
        x1: x1 + ux + 2, y1: y1 + uy + 3, x2: x2 + ux + 2, y2: y2 + uy + 3,
        stroke: 'rgba(0,0,0,0.2)', 'stroke-width': 4.5, 'stroke-linecap': 'round',
      }));
      ladderGroup.appendChild(el('line', {
        x1: x1 - ux + 2, y1: y1 - uy + 3, x2: x2 - ux + 2, y2: y2 - uy + 3,
        stroke: 'rgba(0,0,0,0.2)', 'stroke-width': 4.5, 'stroke-linecap': 'round',
      }));

      // Rungs
      const steps = Math.max(4, Math.floor(len / 20));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const rx = x1 + dx * t, ry = y1 + dy * t;
        ladderGroup.appendChild(el('line', {
          x1: rx - ux, y1: ry - uy, x2: rx + ux, y2: ry + uy,
          stroke: '#B45309', 'stroke-width': 3.5, 'stroke-linecap': 'round',
        }));
        ladderGroup.appendChild(el('line', {
          x1: rx - ux, y1: ry - uy, x2: rx + ux, y2: ry + uy,
          stroke: '#FDE68A', 'stroke-width': 1.2, 'stroke-linecap': 'round',
        }));
      }

      // Rails
      ladderGroup.appendChild(el('line', {
        x1: x1 + ux, y1: y1 + uy, x2: x2 + ux, y2: y2 + uy,
        stroke: '#92400E', 'stroke-width': 4.5, 'stroke-linecap': 'round',
      }));
      ladderGroup.appendChild(el('line', {
        x1: x1 - ux, y1: y1 - uy, x2: x2 - ux, y2: y2 - uy,
        stroke: '#92400E', 'stroke-width': 4.5, 'stroke-linecap': 'round',
      }));
      ladderGroup.appendChild(el('line', {
        x1: x1 + ux, y1: y1 + uy, x2: x2 + ux, y2: y2 + uy,
        stroke: '#F59E0B', 'stroke-width': 1.8, 'stroke-linecap': 'round',
      }));
      ladderGroup.appendChild(el('line', {
        x1: x1 - ux, y1: y1 - uy, x2: x2 - ux, y2: y2 - uy,
        stroke: '#F59E0B', 'stroke-width': 1.8, 'stroke-linecap': 'round',
      }));
    }
    svg.appendChild(ladderGroup);

    // Draw Snakes
    const snakeGroup = el('g', { id: 'snSnakes' });
    let sIdx = 0;
    for (const [fromStr, to] of Object.entries(snakes)) {
      const from = Number(fromStr);
      const pal = SNAKE_PALETTES[sIdx++ % SNAKE_PALETTES.length];
      const curve = computeSnakeCurve(from, to);
      const d = `M ${curve.x1},${curve.y1} C ${curve.cx1},${curve.cy1} ${curve.cx2},${curve.cy2} ${curve.x2},${curve.y2}`;

      // Shadow
      snakeGroup.appendChild(el('path', {
        d, fill: 'none', stroke: 'rgba(0,0,0,0.22)', 'stroke-width': 12,
        'stroke-linecap': 'round', transform: 'translate(2,3)',
      }));
      // Outer body
      snakeGroup.appendChild(el('path', {
        d, fill: 'none', stroke: pal.stripe, 'stroke-width': 11, 'stroke-linecap': 'round',
      }));
      // Inner skin
      snakeGroup.appendChild(el('path', {
        d, fill: 'none', stroke: pal.body, 'stroke-width': 8, 'stroke-linecap': 'round',
      }));
      // Dashed dorsal pattern
      snakeGroup.appendChild(el('path', {
        d, fill: 'none', stroke: pal.belly, 'stroke-width': 3.2,
        'stroke-dasharray': '4 7', 'stroke-linecap': 'round', opacity: 0.85,
      }));

      // Sculpted snake head at (x1, y1)
      const angle = Math.atan2(curve.cy1 - curve.y1, curve.cx1 - curve.x1) * (180 / Math.PI) + 180;
      const head = el('g', { transform: `translate(${curve.x1},${curve.y1}) rotate(${angle})` });
      // Forked tongue
      head.appendChild(el('path', {
        d: 'M8,0 L14,0 M14,0 L17,-2.5 M14,0 L17,2.5',
        stroke: '#EF4444', 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round',
      }));
      head.appendChild(el('ellipse', {
        cx: 1, cy: 0, rx: 8.5, ry: 6.5, fill: pal.body, stroke: pal.stripe, 'stroke-width': 1.5,
      }));
      head.appendChild(el('circle', { cx: 3.5, cy: -2.6, r: 1.7, fill: '#FFFFFF' }));
      head.appendChild(el('circle', { cx: 3.5, cy: 2.6, r: 1.7, fill: '#FFFFFF' }));
      head.appendChild(el('circle', { cx: 4, cy: -2.6, r: 0.85, fill: '#0F172A' }));
      head.appendChild(el('circle', { cx: 4, cy: 2.6, r: 0.85, fill: '#0F172A' }));
      snakeGroup.appendChild(head);
    }
    svg.appendChild(snakeGroup);

    svg.appendChild(el('g', { id: 'snTokenGroup' }));
  }

  function drawSnakePawn(group, cx, cy, color, isCurrent, scale = 1) {
    const COLORS = window.LudoBoard.COLORS;
    const col = COLORS[color] || COLORS.red;
    const g = el('g', { transform: `translate(${cx},${cy}) scale(${scale})` });

    if (isCurrent) {
      const ring = el('circle', { cx: 0, cy: 0, r: 17, fill: 'none', stroke: '#FBBF24', 'stroke-width': 2.2 });
      ring.appendChild(el('animate', { attributeName: 'r', values: '15;20;15', dur: '1s', repeatCount: 'indefinite' }));
      ring.appendChild(el('animate', { attributeName: 'opacity', values: '0.9;0.3;0.9', dur: '1s', repeatCount: 'indefinite' }));
      g.appendChild(ring);
    }

    g.appendChild(el('ellipse', { cx: 0, cy: 4.5, rx: 12, ry: 9.5, fill: 'rgba(0,0,0,0.3)' }));
    g.appendChild(el('circle', { cx: 0, cy: 1.5, r: 12, fill: col.dk }));
    g.appendChild(el('circle', {
      cx: 0, cy: 0, r: 12, fill: `url(#snTokGrad-${color})`, stroke: '#FFFFFF', 'stroke-width': 1.8,
    }));
    g.appendChild(el('circle', { cx: 0, cy: 0, r: 5.2, fill: col.lt, stroke: col.dk, 'stroke-width': 0.8 }));
    g.appendChild(el('ellipse', {
      cx: -2, cy: -3, rx: 3.2, ry: 1.8, transform: 'rotate(-25 -2 -3)', fill: 'rgba(255,255,255,0.7)',
    }));
    group.appendChild(g);
  }

  function renderTokens(GS, animatingPlayer = -1) {
    const group = document.getElementById('snTokenGroup');
    if (!group || !GS.positions) return;
    group.innerHTML = '';

    const groups = {};
    GS.positions.forEach((pos, pi) => {
      if (pi === animatingPlayer) return;
      const key = pos <= 0 ? `start-${pi}` : `sq-${pos}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push({ pi, pos, color: GS.players[pi]?.color || 'red' });
    });

    const offsetsMap = {
      1: { scale: 1.0, offs: [[0, 0]] },
      2: { scale: 0.78, offs: [[-10, 4], [10, -4]] },
      3: { scale: 0.7, offs: [[-10, -6], [10, -6], [0, 10]] },
      4: { scale: 0.65, offs: [[-10, -8], [10, -8], [-10, 10], [10, 10]] },
    };

    for (const items of Object.values(groups)) {
      const cfg = offsetsMap[Math.min(items.length, 4)];
      items.forEach((item, idx) => {
        const [bx, by] = squareCenter(item.pos, item.pi);
        const [ox, oy] = cfg.offs[idx % cfg.offs.length];
        drawSnakePawn(group, bx + ox, by + oy, item.color, item.pi === GS.currentTurn, item.pos === 0 ? 0.72 : cfg.scale);
      });
    }
  }

  function animateTransition(GS, playerIndex, transition, onComplete) {
    const group = document.getElementById('snTokenGroup');
    if (!group) { onComplete?.(); return; }

    const color = GS.players[playerIndex]?.color || 'red';
    const animG = el('g', { id: 'snAnimPawn' });
    let finished = false;
    let activeIv = null;

    const finish = () => {
      if (finished) return;
      finished = true;
      if (activeIv) clearInterval(activeIv);
      clearTimeout(safety);
      animG.remove();
      onComplete?.();
    };

    const safety = setTimeout(finish, 8000);

    const steps = [];
    for (let sq = transition.from + 1; sq <= transition.walkedTo; sq++) {
      steps.push(squareCenter(sq, playerIndex));
    }

    let idx = 0;
    function renderAt(x, y) {
      animG.innerHTML = '';
      drawSnakePawn(animG, x, y, color, true, 1.08);
      if (!animG.parentNode) group.appendChild(animG);
    }

    function stepWalk() {
      if (finished) return;
      if (idx < steps.length) {
        const [x, y] = steps[idx++];
        renderAt(x, y);
        window.SFX?.tone(360 + idx * 30, 0.04, 'triangle', 0.05);
        setTimeout(stepWalk, 175);
        return;
      }

      if (!transition.jump) {
        finish();
        return;
      }

      // Smooth climb or slide
      const { type, from, to } = transition.jump;
      const frames = 22;
      let f = 0;

      if (type === 'ladder') {
        window.SFX?.ladderClimb();
        const [x1, y1] = squareCenter(from);
        const [x2, y2] = squareCenter(to);
        activeIv = setInterval(() => {
          f++;
          const t = f / frames;
          const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
          renderAt(x1 + (x2 - x1) * ease, y1 + (y2 - y1) * ease);
          if (f >= frames) finish();
        }, 28);
      } else {
        window.SFX?.snakeSlide();
        const curve = computeSnakeCurve(from, to);
        activeIv = setInterval(() => {
          f++;
          const t = f / frames;
          const [px, py] = cubicPoint(curve, t);
          renderAt(px, py);
          if (f >= frames) finish();
        }, 30);
      }
    }

    if (steps.length === 0) {
      finish();
    } else {
      stepWalk();
    }
  }

  return {
    renderBoard,
    renderTokens,
    animateTransition,
  };
})();
