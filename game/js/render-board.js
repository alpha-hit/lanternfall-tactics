// render-board.js — the battlefield on canvas: terrain, lantern
// light pools against the blue dark, move/range overlays that never
// hide the board, telegraphed enemy intents, distinct unit
// silhouettes per class, damage floaters and blast rings.

import { GRID_W, GRID_H } from './data-missions.js';
import { manhattan, unitAt } from './engine-grid.js';

export const TILE = 68;
const TERRAIN_FILL = {
  '.': ['#2b3358', '#272f52'], ',': ['#27354a', '#232f44'],
  F: ['#1d3a34', '#1a332e'], '^': ['#3d3a55', '#37344e'],
  '~': ['#14304f', '#122b47'], '#': ['#3a3f5c', '#343a56'],
  B: ['#3a2c1c', '#342818'], S: ['#3d3654', '#37304e'],
  '*': ['#2e2a3a', '#2a2636'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainTile(ctx, state, x, y, now) {
  const ch = state.map[y][x];
  const px = x * TILE, py = y * TILE;
  const fills = TERRAIN_FILL[ch] || TERRAIN_FILL['.'];
  ctx.fillStyle = fills[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(120,140,220,0.16)';
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

  ctx.save();
  ctx.translate(px, py);
  if (ch === 'F') {
    for (const [tx, ty, s] of [[18, 44, 1], [38, 50, 1.25], [50, 36, 0.8]]) {
      ctx.fillStyle = '#0f2a22';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 30 * s); ctx.lineTo(tx - 13 * s, ty); ctx.lineTo(tx + 13 * s, ty);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e7d5b';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 30 * s); ctx.lineTo(tx - 8 * s, ty - 8 * s); ctx.lineTo(tx + 8 * s, ty - 8 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#4a5070';
    roundRect(ctx, 5, 12, 58, 46, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,30,0.55)'; ctx.lineWidth = 2;
    for (const yy of [27, 42]) { ctx.beginPath(); ctx.moveTo(5, yy); ctx.lineTo(63, yy); ctx.stroke(); }
    for (const [xx, yy] of [[24, 12], [44, 27], [24, 42]]) {
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 15); ctx.stroke();
    }
    ctx.fillStyle = '#5d6488'; ctx.fillRect(5, 12, 58, 6);
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(120,200,255,0.5)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const yy = 20 + i * 15 + Math.sin(now / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(8, yy);
      ctx.quadraticCurveTo(24, yy - 6, 38, yy);
      ctx.quadraticCurveTo(50, yy + 5, 60, yy);
      ctx.stroke();
    }
  } else if (ch === '^') {
    ctx.strokeStyle = 'rgba(255,217,138,0.75)'; ctx.lineWidth = 3.5;
    for (let i = 0; i < 2; i++) {
      const yy = 42 - i * 15;
      ctx.beginPath(); ctx.moveTo(16, yy); ctx.lineTo(34, yy - 13); ctx.lineTo(52, yy); ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#241a10';
    ctx.beginPath(); ctx.ellipse(34, 46, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(30, 46, 8, 12);
    const flicker = 1 + Math.sin(now / 130 + x * 3) * 0.14;
    const flame = ctx.createRadialGradient(34, 34, 2, 34, 34, 24 * flicker);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.45, 'rgba(255,170,60,0.75)');
    flame.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.arc(34, 34, 24 * flicker, 0, Math.PI * 2); ctx.fill();
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🔥', 34, 42);
  } else if (ch === 'S') {
    ctx.font = '30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⛩', 34, 46);
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('+4 HP', 34, 60);
  } else if (ch === '*') {
    ctx.fillStyle = 'rgba(90,70,140,0.55)';
    ctx.beginPath(); ctx.ellipse(34, 38, 24, 13, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,160,255,0.8)';
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🛢 OIL', 34, 42);
  } else if (ch === ',') {
    ctx.fillStyle = 'rgba(90,180,130,0.35)';
    for (const [mx, my] of [[16, 20], [44, 34], [26, 52]]) {
      ctx.beginPath(); ctx.ellipse(mx, my, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Warm light pools; pitch-dark tiles get a deep blue veil with a
// subtle starfield so darkness reads as a place, not a blank.
function drawLight(ctx, state, now) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const level = state.light[y][x];
      const px = x * TILE, py = y * TILE;
      if (level === 0) {
        ctx.fillStyle = 'rgba(5,8,32,0.52)';
        ctx.fillRect(px, py, TILE, TILE);
        if ((x * 7 + y * 13) % 5 === 0) {
          ctx.fillStyle = 'rgba(190,205,255,0.5)';
          ctx.fillRect(px + 12 + (x * 11) % 40, py + 10 + (y * 17) % 44, 2, 2);
        }
      } else if (level === 1) {
        ctx.fillStyle = 'rgba(10,14,44,0.30)';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,180,80,0.05)';
        ctx.fillRect(px, py, TILE, TILE);
      } else {
        const pulse = 0.10 + Math.sin(now / 500 + x + y) * 0.015;
        ctx.fillStyle = `rgba(255,190,90,${level === 3 ? pulse + 0.07 : pulse})`;
        ctx.fillRect(px, py, TILE, TILE);
      }
    }
  }
}

function drawOverlays(ctx, state, ui, now) {
  const pulse = 0.5 + Math.sin(now / 240) * 0.18;
  if (ui.moveTiles) {
    for (const key of ui.moveTiles.keys()) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = `rgba(70,160,255,${0.13 * pulse + 0.07})`;
      roundRect(ctx, x * TILE + 5, y * TILE + 5, TILE - 10, TILE - 10, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(140,205,255,0.75)'; ctx.lineWidth = 1.6;
      roundRect(ctx, x * TILE + 5, y * TILE + 5, TILE - 10, TILE - 10, 9); ctx.stroke();
      ctx.fillStyle = 'rgba(160,215,255,0.85)';
      ctx.beginPath(); ctx.arc(x * TILE + 34, y * TILE + 34, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (ui.abilityTiles) {
    for (const t of ui.abilityTiles) {
      ctx.fillStyle = `rgba(255,170,60,${0.34 * pulse + 0.16})`;
      roundRect(ctx, t.x * TILE + 4, t.y * TILE + 4, TILE - 8, TILE - 8, 9); ctx.fill();
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.5;
      roundRect(ctx, t.x * TILE + 4, t.y * TILE + 4, TILE - 8, TILE - 8, 9); ctx.stroke();
    }
  }
  for (const foe of ui.attackable || []) {
    ctx.strokeStyle = `rgba(255,70,100,${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(foe.x * TILE + 34, foe.y * TILE + 34, 29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff5d7a';
    ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚔', foe.x * TILE + 58, foe.y * TILE + 16);
  }
  if (ui.hover && ui.hover.x >= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    roundRect(ctx, ui.hover.x * TILE + 2, ui.hover.y * TILE + 2, TILE - 4, TILE - 4, 10);
    ctx.stroke();
  }
}

// Dashed red intent arrows with damage pills: the enemy plan, shown.
function drawIntents(ctx, state) {
  ctx.save();
  ctx.font = 'bold 11.5px sans-serif';
  for (const intent of state.intents) {
    const foe = state.units.find(u => u.id === intent.foeId && u.hp > 0);
    const target = state.units.find(u => u.id === intent.targetId && u.hp > 0);
    if (!foe || !target) continue;
    const x1 = foe.x * TILE + 34, y1 = foe.y * TILE + 30;
    const x2 = target.x * TILE + 34, y2 = target.y * TILE + 30;
    ctx.strokeStyle = 'rgba(255,70,100,0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    const label = intent.label;
    const w = ctx.measureText(label).width + 12;
    const lx = Math.max(4, Math.min(816 - w - 4, foe.x * TILE + 34 - w / 2));
    const ly = Math.max(2, foe.y * TILE - 18);
    ctx.fillStyle = 'rgba(74,14,30,0.92)';
    roundRect(ctx, lx, ly, w, 17, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,150,0.8)'; ctx.lineWidth = 1;
    roundRect(ctx, lx, ly, w, 17, 8); ctx.stroke();
    ctx.fillStyle = '#ffd7de'; ctx.textAlign = 'center';
    ctx.fillText(label, lx + w / 2, ly + 12.5);
  }
  ctx.restore();
}

function drawSilhouette(ctx, unit, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = unit.trim;
  ctx.lineWidth = 2.5;
  const shape = unit.cls || unit.kind;
  ctx.beginPath();
  if (shape === 'warden' || shape === 'brute') {
    ctx.moveTo(0, -24); ctx.lineTo(19, -15); ctx.lineTo(16, 12);
    ctx.lineTo(0, 24); ctx.lineTo(-16, 12); ctx.lineTo(-19, -15);
  } else if (shape === 'archer' || shape === 'spitter') {
    ctx.moveTo(0, -25); ctx.lineTo(17, 18); ctx.lineTo(-17, 18);
  } else if (shape === 'pyre' || shape === 'cultist') {
    ctx.moveTo(0, -27); ctx.lineTo(13, -4); ctx.lineTo(19, 20);
    ctx.lineTo(-19, 20); ctx.lineTo(-13, -4);
  } else if (shape === 'mender') {
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
  } else if (shape === 'shade' || shape === 'wraith') {
    ctx.moveTo(0, -24); ctx.quadraticCurveTo(20, -10, 15, 20);
    ctx.lineTo(7, 13); ctx.lineTo(0, 21); ctx.lineTo(-7, 13); ctx.lineTo(-15, 20);
    ctx.quadraticCurveTo(-20, -10, 0, -24);
  } else if (shape === 'lancer' || shape === 'hound') {
    ctx.moveTo(24, 0); ctx.lineTo(4, -15); ctx.lineTo(-20, -8);
    ctx.lineTo(-14, 8); ctx.lineTo(4, 16);
  } else if (shape === 'boss') {
    ctx.moveTo(-20, -22); ctx.lineTo(-9, -12); ctx.lineTo(0, -26);
    ctx.lineTo(9, -12); ctx.lineTo(20, -22); ctx.lineTo(17, 18);
    ctx.lineTo(-17, 18);
  } else {
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = '21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.glyph, 0, 7);
  ctx.restore();
}

function drawUnit(ctx, state, unit, ui, now) {
  const cx = unit.x * TILE + 34, cy = unit.y * TILE + 36;
  const hero = unit.side === 'hero';
  const spent = hero && unit.acted && unit.moveLeft <= 0;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  // ground shadow + lantern glow for heroes
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (hero) {
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    glow.addColorStop(0, 'rgba(255,210,120,0.5)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.fill();
  }
  // team ring
  ctx.strokeStyle = hero ? '#37d67a' : '#ff5d7a';
  ctx.lineWidth = ui.selectedId === unit.id ? 4.5 : 3;
  if (ui.selectedId === unit.id) {
    ctx.strokeStyle = '#ffd98a';
    ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 14;
  }
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;

  const bob = Math.sin(now / 420 + unit.x * 2 + unit.y) * 1.6;
  drawSilhouette(ctx, unit, cx, cy + bob);
  if (unit.flashUntil && unit.flashUntil > now) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.fill();
  }
  // name + hp bar
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  const label = hero ? unit.name : unit.name.replace('The ', '');
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = hero ? 'rgba(10,42,28,0.88)' : 'rgba(52,10,22,0.88)';
  roundRect(ctx, cx - w / 2, cy - 36, w, 15, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, cx, cy - 25);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(5,8,24,0.9)';
  roundRect(ctx, cx - 24, cy + 26, 48, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#37d67a' : frac > 0.25 ? '#ffb84d' : '#ff5d5d';
  if (frac > 0) { roundRect(ctx, cx - 23, cy + 27, 46 * frac, 7, 3); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9.5px sans-serif';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, cy + 34);
  // status icons
  const statuses = [];
  if (unit.poisonTurns > 0) statuses.push('☠');
  if (unit.burnTurns > 0) statuses.push('🔥');
  if (unit.armorBuff > 0) statuses.push('🧱');
  if (hero && !unit.acted) statuses.push('●');
  if (statuses.length) {
    ctx.font = '13px sans-serif';
    ctx.fillText(statuses.join(''), cx + 25, cy - 18);
  }
  ctx.restore();
}

function drawEffects(ctx, state, now) {
  state.blasts = state.blasts.filter(b => now - b.born < 650);
  for (const blast of state.blasts) {
    const t = (now - blast.born) / 650;
    const cx = blast.x * TILE + 34, cy = blast.y * TILE + 34;
    ctx.strokeStyle = `rgba(255,170,60,${1 - t})`;
    ctx.lineWidth = 6 - t * 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + t * (blast.radius * TILE + 30), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,140,40,${0.28 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(cx, cy, blast.radius * TILE + 26, 0, Math.PI * 2); ctx.fill();
  }
  state.floaters = state.floaters.filter(f => now - f.born < 1400);
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const t = (now - f.born) / 1400;
    const cx = f.x * TILE + 34;
    const cy = f.y * TILE + 16 - t * 34;
    ctx.globalAlpha = 1 - t * t;
    ctx.font = `900 ${f.big ? 23 : 17}px sans-serif`;
    ctx.strokeStyle = 'rgba(5,8,24,0.9)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, cx, cy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy);
  }
  ctx.globalAlpha = 1;
}

// Forecast arrow from the selected hero to the hovered foe.
function drawForecastArrow(ctx, state, ui) {
  if (!ui.forecastFrom || !ui.forecastTo) return;
  const a = ui.forecastFrom, b = ui.forecastTo;
  const x1 = a.x * TILE + 34, y1 = a.y * TILE + 34;
  const x2 = b.x * TILE + 34, y2 = b.y * TILE + 34;
  ctx.save();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 16 * Math.cos(angle - 0.42), y2 - 16 * Math.sin(angle - 0.42));
  ctx.lineTo(x2 - 16 * Math.cos(angle + 0.42), y2 - 16 * Math.sin(angle + 0.42));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBoard(ctx, state, ui, now = performance.now()) {
  ctx.clearRect(0, 0, GRID_W * TILE, GRID_H * TILE);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) drawTerrainTile(ctx, state, x, y, now);
  }
  drawLight(ctx, state, now);
  drawOverlays(ctx, state, ui, now);
  drawIntents(ctx, state);
  const ordered = state.units.filter(u => u.hp > 0).slice()
    .sort((a, b) => a.y - b.y);
  for (const unit of ordered) drawUnit(ctx, state, unit, ui, now);
  drawForecastArrow(ctx, state, ui);
  drawEffects(ctx, state, now);
  if (state.phase === 'enemy') {
    ctx.fillStyle = 'rgba(20,4,16,0.35)';
    ctx.fillRect(0, 0, GRID_W * TILE, GRID_H * TILE);
    ctx.fillStyle = '#ffc4d1';
    ctx.font = '900 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🌑 THE DARK MOVES…', GRID_W * TILE / 2, 44);
  }
}

export { manhattan, unitAt };
