// engine-combat.js — resolving attacks and the twelve abilities.
// Every outcome is pushed to state.events as floating text + a log
// line, so the player always sees why something happened.

import { ABILITIES } from './data-classes.js';
import {
  combatForecast, isLit, livingFoes, livingHeroes, manhattan,
  terrainAt, unitAt, inGrid, computeLight,
} from './engine-grid.js';
import { sfx } from './audio-synth.js';

export function logEvent(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 9);
}

export function floatText(state, x, y, text, color = '#ffffff', big = false) {
  state.floaters.push({ x, y, text, color, big, born: performance.now() });
}

export function dealDamage(state, target, amount, sourceLabel, color = '#ff8fa3') {
  const dealt = Math.max(0, Math.min(amount, target.hp));
  target.hp -= amount;
  target.flashUntil = performance.now() + 260;
  floatText(state, target.x, target.y, `-${amount}`, color, amount >= 10);
  if (target.hp <= 0) {
    target.hp = 0;
    floatText(state, target.x, target.y - 0.4, '☠ DOWN', '#ffd98a', true);
    logEvent(state, `${target.name} is down. (${sourceLabel})`);
    if (target.side === 'foe') {
      state.score += target.kind === 'boss' ? 500 : 100;
      state.kills += 1;
      sfx.death();
    } else {
      sfx.heroDown();
    }
  }
  return dealt;
}

export function healUnit(state, target, amount, sourceLabel) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  floatText(state, target.x, target.y, `+${healed} HP`, '#8dffb0', healed >= 10);
  logEvent(state, `${target.name} recovers ${healed} HP. (${sourceLabel})`);
  sfx.heal();
  return healed;
}

// One attack roll, using exactly the forecast the player was shown.
export function resolveAttack(state, attacker, defender, rng = Math.random) {
  const fc = combatForecast(state, attacker, defender);
  const roll = Math.floor(rng() * 100) + 1;
  attacker.acted = true;
  if (roll > fc.hit) {
    const why = fc.reasons.filter(r => r.delta < 0).map(r => r.label).join(', ');
    floatText(state, defender.x, defender.y, 'MISS', '#b9c4e8', true);
    logEvent(state, `${attacker.name} misses ${defender.name} (${roll} > ${fc.hit}%${why ? ' — ' + why : ''}).`);
    sfx.miss();
    return { hit: false, roll, forecast: fc };
  }
  const crit = rng() * 100 < fc.critChance;
  const damage = crit ? fc.damage + 4 : fc.damage;
  if (crit) floatText(state, defender.x, defender.y - 0.45, '✦ CRIT', '#ffd98a', true);
  logEvent(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (crit!)' : ''} (${roll} ≤ ${fc.hit}%).`);
  dealDamage(state, defender, damage, attacker.name);
  if (attacker.poison && defender.hp > 0) {
    defender.poisonTurns = 3;
    floatText(state, defender.x, defender.y + 0.35, '☠ poisoned', '#b6ff7d');
  }
  if (crit) sfx.crit(); else sfx.hit();
  return { hit: true, crit, damage, roll, forecast: fc };
}

function shoveUnit(state, unit, dx, dy, distance) {
  let crashed = false;
  for (let step = 0; step < distance; step++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    if (!inGrid(nx, ny) || terrainAt(state, nx, ny).blocks || unitAt(state, nx, ny)) {
      crashed = true;
      break;
    }
    unit.x = nx; unit.y = ny;
    if (state.map[ny][nx] === '~') {
      floatText(state, nx, ny, '💦 soaked', '#aee6ff');
      break;
    }
  }
  return crashed;
}

function areaDamage(state, cx, cy, radius, damage, label, burn = false) {
  state.blasts.push({ x: cx, y: cy, radius, born: performance.now() });
  for (const foe of livingFoes(state)) {
    if (Math.abs(foe.x - cx) <= radius && Math.abs(foe.y - cy) <= radius) {
      dealDamage(state, foe, Math.max(1, damage - (foe.armor || 0)), label, '#ffb84d');
      if (burn && foe.hp > 0) foe.burnTurns = 2;
    }
  }
}

// Resolve one of the twelve abilities. Returns true if it fired.
export function resolveAbility(state, unit, abilityId, tx, ty) {
  const ability = ABILITIES[abilityId];
  if (!ability || (unit.cooldowns[abilityId] || 0) > 0) return false;
  const target = unitAt(state, tx, ty);
  logEvent(state, `${unit.name} uses ${ability.icon} ${ability.name}.`);

  switch (ability.kind) {
    case 'armorAura':
      for (const ally of livingHeroes(state)) {
        if (manhattan(unit, ally) <= 1) {
          ally.armorBuff = ability.amount;
          floatText(state, ally.x, ally.y, '🧱 +3 armor', '#ffd98a');
        }
      }
      sfx.select();
      break;
    case 'shove': {
      if (!target) return false;
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      dealDamage(state, target, ability.damage, ability.name);
      if (target.hp > 0 && shoveUnit(state, target, dx, dy, ability.push)) {
        dealDamage(state, target, 4, 'crash into the wall');
        floatText(state, target.x, target.y - 0.4, '💥 CRASH +4', '#ffd98a', true);
      }
      sfx.hit();
      break;
    }
    case 'area':
      areaDamage(state, tx, ty, ability.radius, ability.damage, ability.name);
      sfx.fire();
      break;
    case 'areaBurn':
      areaDamage(state, tx, ty, ability.radius, ability.damage, ability.name, true);
      sfx.fire();
      break;
    case 'flare':
      state.flares.push({ x: tx, y: ty, radius: ability.radius, turns: ability.turns });
      state.light = computeLight(state);
      floatText(state, tx, ty, '🌟 FLARE', '#ffd98a', true);
      if (target && target.side === 'foe') dealDamage(state, target, ability.damage, ability.name, '#ffb84d');
      sfx.flare();
      break;
    case 'kindle':
      unit.kindled = true;
      state.light = computeLight(state);
      floatText(state, unit.x, unit.y - 0.4, '🕯 KINDLED', '#ffd98a', true);
      for (const foe of livingFoes(state)) {
        if (manhattan(unit, foe) <= 1) {
          dealDamage(state, foe, ability.damage, ability.name, '#ffb84d');
          if (foe.hp > 0) foe.burnTurns = 2;
        }
      }
      sfx.fire();
      break;
    case 'heal': {
      if (!target) return false;
      const bonus = isLit(state, target) ? 4 : 0;
      healUnit(state, target, ability.amount + bonus, ability.name + (bonus ? ', bright light' : ''));
      break;
    }
    case 'blessing':
      if (!target) return false;
      target.poisonTurns = 0;
      target.burnTurns = 0;
      target.armorBuff = 2;
      healUnit(state, target, ability.amount, ability.name);
      floatText(state, target.x, target.y - 0.4, '🌅 blessed', '#ffe9a8');
      break;
    case 'teleport':
      floatText(state, unit.x, unit.y, '🌑', '#d3a6ff', true);
      unit.x = tx; unit.y = ty;
      floatText(state, tx, ty, '🌑', '#d3a6ff', true);
      state.light = computeLight(state);
      sfx.select();
      break;
    case 'venom':
      if (!target) return false;
      dealDamage(state, target, ability.damage, ability.name, '#b6ff7d');
      if (target.hp > 0) target.poisonTurns = 3;
      sfx.hit();
      break;
    case 'pierce': {
      if (!target) return false;
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      dealDamage(state, target, ability.damage, ability.name);
      const behind = unitAt(state, target.x + dx, target.y + dy);
      if (behind && behind.side === 'foe') {
        dealDamage(state, behind, ability.behind, ability.name + ' (through)');
        floatText(state, behind.x, behind.y - 0.4, '➶ pierced', '#ffe9a8');
      }
      sfx.hit();
      break;
    }
    case 'rally':
      for (const ally of livingHeroes(state)) {
        if (!ally.moved) {
          ally.moveLeft += ability.amount;
          floatText(state, ally.x, ally.y, '📯 +2 move', '#ffe9a8');
        }
      }
      sfx.turn();
      break;
    default:
      return false;
  }

  unit.cooldowns[abilityId] = ability.cooldown;
  if (!ability.keepsAction) unit.acted = true;
  state.light = computeLight(state);
  return true;
}

// Start-of-turn damage over time, shrine mending, oil ignition.
export function applyUpkeep(state, side) {
  for (const unit of state.units) {
    if (unit.hp <= 0 || unit.side !== side) continue;
    if (unit.poisonTurns > 0) {
      unit.poisonTurns -= 1;
      dealDamage(state, unit, 4, 'poison', '#b6ff7d');
    }
    if (unit.hp > 0 && unit.burnTurns > 0) {
      unit.burnTurns -= 1;
      dealDamage(state, unit, 3, 'burning', '#ffb84d');
    }
    if (unit.hp > 0 && side === 'hero' && state.map[unit.y][unit.x] === 'S') {
      healUnit(state, unit, 4, 'Shrine of Dawn');
    }
    if (unit.hp > 0 && state.map[unit.y][unit.x] === '*' && isLit(state, unit)) {
      dealDamage(state, unit, 5, 'oil slick ignites in the light', '#ffb84d');
      state.map[unit.y] = state.map[unit.y].substring(0, unit.x) + '.' +
        state.map[unit.y].substring(unit.x + 1);
      logEvent(state, `The oil under ${unit.name} catches fire!`);
      sfx.fire();
    }
  }
}
