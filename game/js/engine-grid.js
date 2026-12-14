// engine-grid.js — pure board maths: distances, movement flood-fill,
// line of sight, lantern light levels, flanking, and the combat
// forecast (hit chance with every reason spelled out, so a miss
// never feels like the game lied to you).

import { TERRAIN } from './data-classes.js';
import { GRID_W, GRID_H } from './data-missions.js';

export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const tileKey = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (state, x, y) => TERRAIN[state.map[y][x]] || TERRAIN['.'];
export const unitAt = (state, x, y) =>
  state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
export const livingHeroes = state => state.units.filter(u => u.side === 'hero' && u.hp > 0);
export const livingFoes = state => state.units.filter(u => u.side === 'foe' && u.hp > 0);

// Dijkstra flood-fill of every tile a unit can reach this turn,
// honouring terrain cost, walls, water and bodies in the way.
export function reachableTiles(state, unit, budget = unit.moveLeft) {
  const dist = new Map([[tileKey(unit.x, unit.y), 0]]);
  const cameFrom = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(tileKey(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inGrid(nx, ny)) continue;
      const terr = terrainAt(state, nx, ny);
      if (terr.blocks && !unit.phases) continue;
      const blocker = unitAt(state, nx, ny);
      if (blocker && blocker !== unit) continue;
      const step = unit.phases ? 1 : terr.cost;
      const nd = cur.d + step;
      if (nd > budget) continue;
      if (nd < (dist.get(tileKey(nx, ny)) ?? Infinity)) {
        dist.set(tileKey(nx, ny), nd);
        cameFrom.set(tileKey(nx, ny), tileKey(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  dist.delete(tileKey(unit.x, unit.y));
  return { dist, cameFrom };
}

export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let key = tileKey(tx, ty);
  if (!reach.dist.has(key)) return path;
  while (key && key !== tileKey(unit.x, unit.y)) {
    const [x, y] = key.split(',').map(Number);
    path.unshift({ x, y });
    key = reach.cameFrom.get(key);
  }
  return path;
}

// Bresenham line of sight: ruined walls block shots, nothing else does.
export function hasLineOfSight(state, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === b.x && y === b.y) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y)) {
      if (state.map[y][x] === '#') return false;
    }
  }
  return true;
}

// Light level 0 (pitch dark) .. 3 (bright) for every tile, from hero
// lanterns, braziers and planted flares. This one grid drives hit
// chances, enemy dark bonuses, oil ignition and the whole look.
export function computeLight(state) {
  const light = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(0));
  const sources = [];
  for (const u of livingHeroes(state)) {
    sources.push({ x: u.x, y: u.y, radius: u.light + (u.kindled ? 2 : 0) });
  }
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (state.map[y][x] === 'B') sources.push({ x, y, radius: 3 });
    }
  }
  for (const flare of state.flares) sources.push(flare);
  for (const src of sources) {
    for (let y = Math.max(0, src.y - src.radius); y <= Math.min(GRID_H - 1, src.y + src.radius); y++) {
      for (let x = Math.max(0, src.x - src.radius); x <= Math.min(GRID_W - 1, src.x + src.radius); x++) {
        const d = Math.abs(x - src.x) + Math.abs(y - src.y);
        if (d > src.radius) continue;
        const level = d <= 1 ? 3 : d === src.radius ? 1 : 2;
        if (level > light[y][x]) light[y][x] = level;
      }
    }
  }
  return light;
}

export const lightAt = (state, x, y) => state.light[y][x];
export const isLit = (state, unit) => lightAt(state, unit.x, unit.y) >= 2;
export const isDark = (state, unit) => lightAt(state, unit.x, unit.y) === 0;

// Flanking: an ally of the attacker stands opposite the defender.
export function isFlanking(state, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (Math.abs(defender.x - attacker.x) + Math.abs(defender.y - attacker.y) !== 1) return false;
  const beyond = unitAt(state, defender.x + dx, defender.y + dy);
  return !!beyond && beyond.side === attacker.side;
}

export function canAttack(state, attacker, defender) {
  const d = manhattan(attacker, defender);
  if (d < attacker.range[0] || d > attacker.range[1]) return false;
  return d <= 1 || hasLineOfSight(state, attacker, defender);
}

// The forecast panel and the real roll share this function, so the
// numbers on screen are the numbers the dice use. Every modifier is
// returned as a labelled reason for the UI.
export function combatForecast(state, attacker, defender) {
  const reasons = [];
  let hit = attacker.hit;
  reasons.push({ label: `${attacker.name} base aim`, delta: attacker.hit, base: true });

  const defenderLight = lightAt(state, defender.x, defender.y);
  if (attacker.side === 'hero') {
    if (defenderLight >= 2) { hit += 10; reasons.push({ label: 'target in lantern light', delta: 10 }); }
    else if (defenderLight === 1) { hit -= 5; reasons.push({ label: 'target in dim light', delta: -5 }); }
    else { hit -= 20; reasons.push({ label: 'target in darkness', delta: -20 }); }
  } else if (defenderLight === 0 && attacker.darkBonus) {
    reasons.push({ label: `darkness feeds it (+${attacker.darkBonus} dmg)`, delta: 0 });
  }

  const cover = terrainAt(state, defender.x, defender.y).cover || 0;
  if (cover && manhattan(attacker, defender) > 1) {
    hit -= cover;
    reasons.push({ label: 'pine cover', delta: -cover });
  }
  const atkH = terrainAt(state, attacker.x, attacker.y).height || 0;
  const defH = terrainAt(state, defender.x, defender.y).height || 0;
  if (atkH > defH) { hit += 15; reasons.push({ label: 'high ground', delta: 15 }); }
  if (atkH < defH) { hit -= 10; reasons.push({ label: 'shooting uphill', delta: -10 }); }

  const flank = isFlanking(state, attacker, defender);
  if (flank) { hit += 15; reasons.push({ label: 'flanking', delta: 15 }); }

  hit = Math.max(5, Math.min(100, hit));
  let damage = attacker.damage + (flank ? 2 : 0);
  if (attacker.side === 'foe' && defenderLight === 0) damage += attacker.darkBonus || 0;
  const armor = (defender.armor || 0) + (defender.armorBuff || 0);
  const dealt = Math.max(1, damage - armor);
  const critChance = defenderLight >= 2 && flank ? 35 : defenderLight >= 2 ? 15 : 0;
  return {
    hit, damage: dealt, rawDamage: damage, armor, critChance,
    kills: dealt >= defender.hp, reasons, flank,
    defenderLight,
  };
}

// Tiles an ability may target from the unit's current position.
export function abilityTargets(state, unit, ability) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d > ability.range) continue;
      const occupant = unitAt(state, x, y);
      if (ability.target === 'foe' && (!occupant || occupant.side !== 'foe')) continue;
      if (ability.target === 'ally' && (!occupant || occupant.side !== 'hero')) continue;
      if (ability.target === 'tile') {
        if (terrainAt(state, x, y).blocks) continue;
        if (ability.kind === 'teleport' && (occupant || lightAt(state, x, y) >= 2)) continue;
      }
      if (d > 1 && ability.target !== 'tile' && !hasLineOfSight(state, unit, { x, y })) continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}
