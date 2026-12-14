// ai-enemy.js — how the dark thinks. Every foe telegraphs its intent
// during the player turn (target + predicted damage), then acts on
// it: hounds hunt the darkest hero, acolytes mend their wounded,
// the Abbot slams a telegraphed 3×3, wraiths drift through walls.

import {
  canAttack, combatForecast, isDark, livingFoes, livingHeroes,
  manhattan, reachableTiles,
} from './engine-grid.js';
import { dealDamage, floatText, healUnit, logEvent, resolveAttack } from './engine-combat.js';
import { sfx } from './audio-synth.js';

// Score a hero as a target: reachable, weak, dark and alone is best.
function targetScore(state, foe, hero) {
  let score = 100 - manhattan(foe, hero) * 6 - hero.hp;
  if (isDark(state, hero)) score += 26;
  if (foe.kind === 'hound' && isDark(state, hero)) score += 30;
  const fc = combatForecast(state, foe, hero);
  if (fc.kills) score += 60;
  score += fc.damage * 2;
  return score;
}

export function chooseTarget(state, foe) {
  const heroes = livingHeroes(state);
  if (!heroes.length) return null;
  if (foe.healer) {
    const wounded = livingFoes(state)
      .filter(f => f !== foe && f.hp < f.maxHp * 0.6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded && manhattan(foe, wounded) <= 6) {
      return { unit: wounded, action: 'heal' };
    }
  }
  const best = heroes
    .map(hero => ({ hero, score: targetScore(state, foe, hero) }))
    .sort((a, b) => b.score - a.score)[0];
  return { unit: best.hero, action: foe.slam ? 'slam' : 'attack' };
}

// Publish every foe's plan for the player turn: dashed intent lines
// and damage pills are drawn from this list.
export function planIntents(state) {
  state.intents = [];
  for (const foe of livingFoes(state)) {
    const plan = chooseTarget(state, foe);
    if (!plan) continue;
    let label;
    if (plan.action === 'heal') label = '✚ mend';
    else if (plan.action === 'slam') label = '💥 SLAM!';
    else {
      const fc = combatForecast(state, foe, plan.unit);
      label = `🎯${fc.damage}·${fc.hit}%`;
    }
    state.intents.push({ foeId: foe.id, targetId: plan.unit.id, action: plan.action, label });
  }
  return state.intents;
}

// Best reachable tile for a foe: one it can attack its target from,
// preferring darkness (its damage bonus) and cover.
function bestMoveTile(state, foe, target) {
  const reach = reachableTiles(state, foe, foe.move);
  const candidates = [{ x: foe.x, y: foe.y }, ...[...reach.dist.keys()]
    .map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; })];
  let best = null;
  for (const tile of candidates) {
    const ghost = { ...foe, x: tile.x, y: tile.y };
    const d = manhattan(ghost, target);
    const inRange = d >= foe.range[0] && d <= foe.range[1];
    let score = -d * 10;
    if (inRange) score += 120;
    if (state.light[tile.y][tile.x] === 0) score += 18;
    if (state.map[tile.y][tile.x] === 'F') score += 10;
    if (state.map[tile.y][tile.x] === '^') score += 8;
    if (!best || score > best.score) best = { ...tile, score };
  }
  return best;
}

// One foe activation. Returns a short narration for the log.
export function activateFoe(state, foe) {
  if (foe.hp <= 0) return;
  const plan = chooseTarget(state, foe);
  if (!plan) return;
  const target = plan.unit;

  if (plan.action === 'heal') {
    const tile = bestMoveTile(state, foe, target);
    foe.x = tile.x; foe.y = tile.y;
    if (manhattan(foe, target) <= 3) {
      healUnit(state, target, 9, foe.name);
      floatText(state, foe.x, foe.y - 0.4, '🕯 mends', '#d1c07d');
    }
    return;
  }

  const tile = bestMoveTile(state, foe, target);
  foe.x = tile.x; foe.y = tile.y;

  if (plan.action === 'slam' && manhattan(foe, target) <= 3) {
    state.blasts.push({ x: target.x, y: target.y, radius: 1, born: performance.now() });
    logEvent(state, `${foe.name} SLAMS the ground around ${target.name}!`);
    for (const hero of livingHeroes(state)) {
      if (Math.abs(hero.x - target.x) <= 1 && Math.abs(hero.y - target.y) <= 1) {
        dealDamage(state, hero, Math.max(1, 10 - (hero.armor + (hero.armorBuff || 0))), 'Abbot slam');
      }
    }
    sfx.fire();
    return;
  }

  if (target.hp > 0 && canAttack(state, foe, target)) {
    resolveAttack(state, foe, target);
  } else {
    logEvent(state, `${foe.name} prowls toward ${target.name}.`);
  }
}

// The whole enemy phase, fastest first — the turn rail order.
export function enemyPhaseOrder(state) {
  return livingFoes(state).slice().sort((a, b) => b.speed - a.speed);
}
