// main-game.js — LANTERNFALL TACTICS. Light is your weapon:
// six lantern-bearers (6 classes, 12 abilities) against seven kinds
// of dark-hunting foe across 6 campaign missions, seeded skirmish,
// a daily seed and endless waves. State machine, input, turn flow,
// progression (XP, levels, stars, score) and screenshot staging.

import { ABILITIES, ENEMY_KINDS, HERO_CLASSES, HERO_ROSTER } from './data-classes.js';
import { MISSIONS, seededBattlefield } from './data-missions.js';
import {
  abilityTargets, canAttack, computeLight, livingFoes, livingHeroes,
  manhattan, reachableTiles, tileKey, unitAt,
} from './engine-grid.js';
import { applyUpkeep, floatText, logEvent, resolveAbility, resolveAttack } from './engine-combat.js';
import { activateFoe, enemyPhaseOrder, planIntents } from './ai-enemy.js';
import { TILE, drawBoard } from './render-board.js';
import {
  heroesAliveText, hideOverlay, renderAbilities, renderBanner,
  renderForecast, renderLog, renderTurnRail, renderUnitCard, showOverlay,
} from './render-ui.js';
import { isMuted, setMuted, sfx } from './audio-synth.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  mode: 'campaign', missionIndex: 0, wave: 1, seed: 1,
  map: [], units: [], light: [], flares: [], intents: [],
  turn: 1, phase: 'player', score: 0, kills: 0, starsEarned: 0,
  log: [], floaters: [], blasts: [], missionName: '', par: 8,
  partyLevel: 1, partyXp: 0, over: false,
};
const ui = {
  selectedId: null, hover: null, moveTiles: null, abilityTiles: null,
  attackable: [], armedAbility: null, forecastFrom: null, forecastTo: null,
};

function makeHero(rosterEntry, x, y) {
  const cls = HERO_CLASSES[rosterEntry.cls];
  const levelBonus = state.partyLevel - 1;
  return {
    id: rosterEntry.id, name: rosterEntry.name, side: 'hero',
    cls: rosterEntry.cls, className: cls.name, glyph: cls.glyph,
    color: cls.color, trim: cls.trim, blurb: cls.blurb,
    x, y, hp: cls.hp + levelBonus * 3, maxHp: cls.hp + levelBonus * 3,
    move: cls.move, moveLeft: cls.move, range: cls.range,
    damage: cls.damage + levelBonus, hit: cls.hit, armor: cls.armor,
    armorBuff: 0, light: cls.light, speed: cls.speed,
    abilities: cls.abilities, cooldowns: {}, level: state.partyLevel,
    acted: false, moved: false, poisonTurns: 0, burnTurns: 0, kindled: false,
  };
}

function makeFoe(kind, x, y, index) {
  const def = ENEMY_KINDS[kind];
  const scale = state.mode === 'endless' ? (state.wave - 1) * 2 : 0;
  return {
    id: `foe-${index}-${kind}`, name: def.name, side: 'foe', kind,
    className: def.name, glyph: def.glyph, color: def.color, trim: '#2a1030',
    blurb: def.blurb, x, y, hp: def.hp + scale, maxHp: def.hp + scale,
    move: def.move, moveLeft: def.move, range: def.range,
    damage: def.damage + Math.floor(scale / 2), hit: def.hit,
    armor: def.armor, armorBuff: 0, light: 0, speed: def.speed,
    darkBonus: def.darkBonus, poison: !!def.poison, healer: !!def.healer,
    phases: !!def.phases, slam: !!def.slam,
    acted: false, moved: false, poisonTurns: 0, burnTurns: 0, kindled: false,
    cooldowns: {}, level: 1,
  };
}

function startBattle(definition) {
  state.map = definition.map.slice();
  state.missionName = definition.name;
  state.par = definition.par;
  state.turn = 1;
  state.phase = 'player';
  state.over = false;
  state.flares = [];
  state.floaters = [];
  state.blasts = [];
  state.log = [];
  state.units = [
    ...HERO_ROSTER.map((entry, i) => makeHero(entry, definition.heroes[i][0], definition.heroes[i][1])),
    ...definition.foes.map(([kind, x, y], i) => makeFoe(kind, x, y, i)),
  ];
  state.light = computeLight(state);
  planIntents(state);
  logEvent(state, definition.brief);
  logEvent(state, 'Your turn. The dashed red lines are what the dark plans to do.');
  selectUnit(livingHeroes(state)[1] || livingHeroes(state)[0]);
  refresh();
}

function startMode(mode, missionIndex = 0) {
  state.mode = mode;
  document.querySelectorAll('.mode-btn').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.mode === mode));
  hideOverlay();
  if (mode === 'campaign') {
    state.missionIndex = missionIndex;
    startBattle(MISSIONS[missionIndex]);
  } else if (mode === 'daily') {
    const today = new Date();
    state.seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    startBattle({ ...seededBattlefield(state.seed), name: `Daily Seed ${state.seed}` });
  } else if (mode === 'endless') {
    state.wave = 1;
    state.seed = 987654;
    startBattle(seededBattlefield(state.seed, 1));
  } else {
    state.seed = Math.floor(Math.random() * 1e9);
    startBattle(seededBattlefield(state.seed));
  }
}

const selected = () => state.units.find(u => u.id === ui.selectedId && u.hp > 0) || null;

function refresh() {
  const unit = selected();
  ui.moveTiles = unit && unit.side === 'hero' && state.phase === 'player' && !ui.armedAbility
    ? reachableTiles(state, unit).dist : null;
  ui.abilityTiles = unit && ui.armedAbility
    ? abilityTargets(state, unit, ABILITIES[ui.armedAbility]) : null;
  ui.attackable = unit && unit.side === 'hero' && !unit.acted && state.phase === 'player'
    ? livingFoes(state).filter(foe => canAttack(state, unit, foe)) : [];
  renderBanner(state);
  renderTurnRail(state, ui.selectedId);
  renderUnitCard(state, unit);
  renderAbilities(state, unit, ui.armedAbility, armAbility);
  renderLog(state);
  updateForecast();
}

function updateForecast() {
  const unit = selected();
  const hovered = ui.hover ? unitAt(state, ui.hover.x, ui.hover.y) : null;
  if (unit && hovered && hovered.side === 'foe' && canAttack(state, unit, hovered)) {
    ui.forecastFrom = unit;
    ui.forecastTo = hovered;
    renderForecast(state, unit, hovered);
  } else if (unit && hovered && hovered.side === 'foe') {
    ui.forecastFrom = null; ui.forecastTo = null;
    renderForecast(state, unit, hovered);
  } else {
    ui.forecastFrom = null; ui.forecastTo = null;
    renderForecast(state, null, null);
  }
}

function selectUnit(unit) {
  if (!unit) return;
  ui.selectedId = unit.id;
  ui.armedAbility = null;
  sfx.select();
  refresh();
}

function armAbility(abilityId) {
  const unit = selected();
  if (!unit) return;
  const ability = ABILITIES[abilityId];
  if (ability.target === 'self') {
    if (resolveAbility(state, unit, abilityId, unit.x, unit.y)) afterAction(unit);
    return;
  }
  ui.armedAbility = ui.armedAbility === abilityId ? null : abilityId;
  if (ui.armedAbility) logEvent(state, `${ability.icon} ${ability.name}: pick a highlighted target.`);
  refresh();
}

function afterAction(unit) {
  ui.armedAbility = null;
  state.light = computeLight(state);
  planIntents(state);
  if (checkBattleEnd()) return;
  if (unit && unit.hp > 0 && unit.acted && unit.moveLeft <= 0) {
    const next = livingHeroes(state).find(h => !h.acted || h.moveLeft > 0);
    if (next) ui.selectedId = next.id;
  }
  refresh();
}

function moveSelectedTo(x, y) {
  const unit = selected();
  if (!unit || !ui.moveTiles || !ui.moveTiles.has(tileKey(x, y))) return false;
  const cost = ui.moveTiles.get(tileKey(x, y));
  unit.x = x; unit.y = y;
  unit.moveLeft -= cost;
  unit.moved = true;
  state.light = computeLight(state);
  planIntents(state);
  sfx.move();
  logEvent(state, `${unit.name} moves into ${state.light[y][x] >= 2 ? 'the light' : 'the dark'}.`);
  refresh();
  return true;
}

function onTileClick(x, y) {
  if (state.phase !== 'player' || state.over) return;
  const unit = selected();
  const occupant = unitAt(state, x, y);

  if (unit && ui.armedAbility) {
    const legal = (ui.abilityTiles || []).some(t => t.x === x && t.y === y);
    if (legal && resolveAbility(state, unit, ui.armedAbility, x, y)) {
      afterAction(unit);
      return;
    }
    ui.armedAbility = null;
    refresh();
    return;
  }
  if (occupant && occupant.side === 'hero') { selectUnit(occupant); return; }
  if (unit && occupant && occupant.side === 'foe' && !unit.acted &&
      canAttack(state, unit, occupant)) {
    resolveAttack(state, unit, occupant);
    state.partyXp += occupant.hp <= 0 ? 30 : 8;
    afterAction(unit);
    return;
  }
  if (occupant && occupant.side === 'foe') { selectUnit(occupant); return; }
  moveSelectedTo(x, y);
}

function endPlayerTurn() {
  if (state.phase !== 'player' || state.over) return;
  state.phase = 'enemy';
  ui.armedAbility = null;
  sfx.enemyTurn();
  logEvent(state, '🌑 The dark moves…');
  refresh();
  const queue = enemyPhaseOrder(state);
  const step = () => {
    if (checkBattleEnd()) return;
    const foe = queue.shift();
    if (!foe) { beginPlayerTurn(); return; }
    if (foe.hp > 0) {
      activateFoe(state, foe);
      state.light = computeLight(state);
      refresh();
    }
    setTimeout(step, 430);
  };
  setTimeout(step, 420);
}

function beginPlayerTurn() {
  state.turn += 1;
  state.phase = 'player';
  applyUpkeep(state, 'hero');
  applyUpkeep(state, 'foe');
  for (const hero of livingHeroes(state)) {
    hero.moveLeft = hero.move;
    hero.acted = false;
    hero.moved = false;
    hero.armorBuff = 0;
    hero.kindled = false;
    for (const id of Object.keys(hero.cooldowns)) {
      hero.cooldowns[id] = Math.max(0, hero.cooldowns[id] - 1);
    }
  }
  state.flares = state.flares
    .map(f => ({ ...f, turns: f.turns - 1 }))
    .filter(f => f.turns > 0);
  state.light = computeLight(state);
  planIntents(state);
  if (checkBattleEnd()) return;
  sfx.turn();
  logEvent(state, `Turn ${state.turn}. Your move, lantern-bearer.`);
  const first = livingHeroes(state).find(h => !h.acted);
  if (first) ui.selectedId = first.id;
  refresh();
}

function checkBattleEnd() {
  if (state.over) return true;
  if (!livingFoes(state).length) { winBattle(); return true; }
  if (!livingHeroes(state).length) { loseBattle(); return true; }
  return false;
}

function winBattle() {
  state.over = true;
  const heroesDown = 6 - livingHeroes(state).length;
  let stars = 1;
  if (state.turn <= state.par) stars += 1;
  if (heroesDown === 0) stars += 1;
  state.starsEarned = Math.max(state.starsEarned, stars);
  state.score += 300 + Math.max(0, (state.par - state.turn + 2)) * 50;
  state.partyXp += 60;
  const leveled = state.partyXp >= state.partyLevel * 120;
  if (leveled) { state.partyLevel += 1; state.partyXp = 0; }
  sfx.victory();
  refresh();
  const isFinal = state.mode === 'campaign' && state.missionIndex >= MISSIONS.length - 1;
  const overlay = showOverlay(`
    <h2>🏮 THE LIGHT HOLDS</h2>
    <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <p style="text-align:center">${state.missionName} cleared in ${state.turn} turns
    (par ${state.par}) · ${heroesAliveText(state)} · Score ${state.score}<br>
    Party XP ${state.partyXp}${leveled ? ` · <b>LEVEL UP! Party level ${state.partyLevel}</b> (+3 HP, +1 damage)` : ''}</p>
    ${state.mode === 'endless'
      ? `<button id="ov-next">Wave ${state.wave + 1} ▶</button>`
      : isFinal
        ? '<p style="text-align:center">The Abbot’s collection is dark, and yours still burns. Campaign complete!</p><button id="ov-next">Play again</button>'
        : state.mode === 'campaign'
          ? `<button id="ov-next">Mission ${state.missionIndex + 2} ▶</button>`
          : '<button id="ov-next">New battle</button>'}
    <button id="ov-replay">Replay</button>`);
  overlay.querySelector('#ov-next').addEventListener('click', () => {
    if (state.mode === 'endless') {
      state.wave += 1;
      hideOverlay();
      startBattle(seededBattlefield(state.seed + state.wave * 7919, state.wave));
    } else if (state.mode === 'campaign' && !isFinal) {
      startMode('campaign', state.missionIndex + 1);
    } else {
      state.partyLevel = 1; state.partyXp = 0; state.score = 0; state.starsEarned = 0;
      startMode(state.mode, 0);
    }
  });
  overlay.querySelector('#ov-replay').addEventListener('click', () => startMode(state.mode, state.missionIndex));
}

function loseBattle() {
  state.over = true;
  sfx.defeat();
  refresh();
  const overlay = showOverlay(`
    <h2>🌑 THE DARK TAKES THE LANTERNS</h2>
    <p style="text-align:center">${state.missionName} · survived ${state.turn} turns ·
    ${state.kills} foes routed · Score ${state.score}<br>
    Tip: keep foes in your light (+10 hit), stay out of theirs,
    and watch the dashed red intent lines.</p>
    <button id="ov-retry">Try again (R)</button>`);
  overlay.querySelector('#ov-retry').addEventListener('click', () =>
    startMode(state.mode, state.missionIndex));
}

function showHelp() {
  const overlay = showOverlay(`
    <h2>🏮 How to play</h2>
    <p><b>Goal:</b> rout every foe on the map before your six lantern-bearers fall.</p>
    <p><b>Light is the whole game.</b> Heroes and braziers light the tiles around them.
    A foe in bright light: you hit at +10 and can crit. A foe in darkness: −20 to hit,
    and it deals bonus damage to heroes standing in the dark.</p>
    <p><b>Each hero</b> moves (blue tiles) and acts once per turn, in any order:
    click a red-ringed foe to attack, or use an ability (Q/W) — volleys, flares,
    shadowsteps, shoves, mends and more. Hover any foe for the full forecast.</p>
    <p><b>The dark telegraphs:</b> dashed red lines show each foe’s target and predicted
    damage. Hounds hunt your darkest hero; acolytes mend their wounded; the Abbot slams.</p>
    <p>Forest cover −20 hit · high ground +15 · flanking +15 and +2 damage ·
    oil ignites in bright light · shrines mend heroes who end a turn on them.</p>
    <button id="ov-close">Back to the battle</button>`);
  overlay.querySelector('#ov-close').addEventListener('click', hideOverlay);
}

// ---- input ----------------------------------------------------------
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE);
  const y = Math.floor((event.clientY - rect.top) / TILE);
  return { x, y };
}
canvas.addEventListener('click', event => {
  const { x, y } = tileFromEvent(event);
  onTileClick(x, y);
});
canvas.addEventListener('mousemove', event => {
  ui.hover = tileFromEvent(event);
  updateForecast();
});
document.getElementById('end-turn-btn').addEventListener('click', endPlayerTurn);
document.getElementById('wait-btn').addEventListener('click', () => {
  const unit = selected();
  if (unit && unit.side === 'hero') {
    unit.acted = true; unit.moveLeft = 0;
    logEvent(state, `${unit.name} holds position, lantern high.`);
    afterAction(unit);
  }
});
document.querySelectorAll('.mode-btn').forEach(btn =>
  btn.addEventListener('click', () => startMode(btn.dataset.mode)));
document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  const heroes = livingHeroes(state);
  if (key >= '1' && key <= '6' && heroes[Number(key) - 1]) selectUnit(heroes[Number(key) - 1]);
  else if (key === 'e') endPlayerTurn();
  else if (key === 'q' || key === 'w') {
    const unit = selected();
    if (unit && unit.abilities) armAbility(unit.abilities[key === 'q' ? 0 : 1]);
  } else if (key === 'h') showHelp();
  else if (key === 'm') { setMuted(!isMuted()); logEvent(state, isMuted() ? 'Sound off.' : 'Sound on.'); refresh(); }
  else if (key === 'r') startMode(state.mode, state.missionIndex);
  else if (key === ' ') { event.preventDefault(); document.getElementById('wait-btn').click(); }
});

// ---- staged screenshot scenes (?shot=1..4): real mid-battle states --
function place(id, x, y, hpFrac = 1) {
  const unit = state.units.find(u => u.id === id) ||
    state.units.filter(u => u.kind === id)[place.count = (place.count || 0) + 1] ||
    state.units.find(u => u.kind === id);
  if (!unit) return null;
  unit.x = x; unit.y = y;
  unit.hp = Math.max(1, Math.round(unit.maxHp * hpFrac));
  return unit;
}
function stageShot(n) {
  place.count = -1;
  if (n === 1) {
    startMode('campaign', 0);
    state.turn = 3; state.score = 240;
    place('bram', 5, 4); place('sella', 3, 3); place('odric', 4, 6);
    place('mira', 3, 5, 0.8); place('vex', 6, 2); place('tala', 6, 6);
    const foes = livingFoes(state);
    const spots = [[7, 3, 0.6], [8, 5, 1], [7, 6, 0.75], [9, 3, 1], [8, 4, 0.5], [9, 7, 1]];
    foes.forEach((foe, i) => { foe.x = spots[i][0]; foe.y = spots[i][1]; foe.hp = Math.round(foe.maxHp * spots[i][2]); });
    state.flares.push({ x: 8, y: 4, radius: 3, turns: 2 });
    state.light = computeLight(state);
    planIntents(state);
    selectUnit(state.units.find(u => u.id === 'sella'));
    ui.hover = { x: 7, y: 3 };
    floatText(state, 7, 3, '-7', '#ff8fa3', true);
    floatText(state, 6, 3, '✦ CRIT', '#ffd98a', true);
    logEvent(state, 'Sella hits Gloam Husk for 7 (crit!) in the flare light.');
    refresh(); updateForecast();
  } else if (n === 2) {
    startMode('campaign', 2);
    state.turn = 4; state.score = 520;
    place('bram', 4, 4); place('sella', 3, 2); place('odric', 5, 4);
    place('mira', 4, 6); place('vex', 6, 5, 0.7); place('tala', 5, 3);
    const spots = [[7, 4, 0.8], [10, 2, 1], [8, 6, 0.65], [7, 2, 0.5], [7, 6, 1], [8, 4, 0.9], [9, 7, 1]];
    livingFoes(state).forEach((foe, i) => { foe.x = spots[i][0]; foe.y = spots[i][1]; foe.hp = Math.round(foe.maxHp * spots[i][2]); });
    state.light = computeLight(state);
    planIntents(state);
    selectUnit(state.units.find(u => u.id === 'odric'));
    armAbility('emberBurst');
    ui.hover = { x: 7, y: 4 };
    state.blasts.push({ x: 7, y: 4, radius: 1, born: performance.now() - 200 });
    floatText(state, 7, 4, '💥 EMBER BURST', '#ffb84d', true);
    logEvent(state, 'Odric uses 💥 Ember Burst on the market square.');
    refresh();
  } else if (n === 3) {
    startMode('campaign', 5);
    state.turn = 6; state.score = 1180; state.starsEarned = 2;
    place('bram', 5, 4, 0.75); place('sella', 4, 2); place('odric', 5, 6);
    place('mira', 4, 4, 0.85); place('vex', 7, 3, 0.65); place('tala', 6, 5);
    const spots = [[9, 4, 0.7], [11, 2, 1], [11, 6, 0.8], [8, 2, 0.6], [8, 6, 1], [8, 4, 0.55], [9, 3, 1], [9, 5, 0.75]];
    livingFoes(state).forEach((foe, i) => { foe.x = spots[i][0]; foe.y = spots[i][1]; foe.hp = Math.round(foe.maxHp * spots[i][2]); });
    state.flares.push({ x: 9, y: 4, radius: 3, turns: 3 });
    state.light = computeLight(state);
    planIntents(state);
    selectUnit(state.units.find(u => u.id === 'vex'));
    ui.hover = { x: 8, y: 4 };
    floatText(state, 9.6, 3.1, '💥 SLAM telegraphed', '#ff8fa3', true);
    floatText(state, 8, 4.2, '-11', '#ff8fa3', true);
    logEvent(state, 'The Umbral Abbot telegraphs a SLAM — scatter!');
    refresh(); updateForecast();
  } else {
    startMode('campaign', 3);
    state.turn = 5; state.score = 760;
    place('bram', 5, 4); place('sella', 4, 3); place('odric', 5, 5, 0.8);
    place('mira', 4, 5); place('vex', 7, 4, 0.7); place('tala', 6, 3);
    const spots = [[8, 4, 0.65], [10, 3, 1], [10, 5, 0.8], [9, 4, 0.5], [11, 4, 1], [9, 2, 0.9], [8, 6, 1]];
    livingFoes(state).forEach((foe, i) => { foe.x = spots[i][0]; foe.y = spots[i][1]; foe.hp = Math.round(foe.maxHp * spots[i][2]); });
    const odric = state.units.find(u => u.id === 'odric');
    odric.kindled = true;
    state.light = computeLight(state);
    planIntents(state);
    selectUnit(state.units.find(u => u.id === 'tala'));
    ui.hover = { x: 8, y: 4 };
    floatText(state, 5, 5, '🕯 KINDLED', '#ffd98a', true);
    floatText(state, 7, 4, '☠ poisoned', '#b6ff7d');
    logEvent(state, 'Odric kindles his lantern — the whole causeway lights up.');
    refresh(); updateForecast();
  }
}

// ---- headless logic checks (?autotest=1) ----------------------------
function runAutotest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  startMode('campaign', 0);
  check('six heroes and six foes on mission 1',
    livingHeroes(state).length === 6 && livingFoes(state).length === 6);
  check('twelve abilities across six classes',
    livingHeroes(state).reduce((n, h) => n + h.abilities.length, 0) === 12);
  check('light grid computed with bright and dark tiles',
    state.light.flat().includes(3) && state.light.flat().includes(0));
  const archer = state.units.find(u => u.id === 'sella');
  check('archer has reachable move tiles', reachableTiles(state, archer).dist.size > 8);
  check('every foe telegraphs an intent', state.intents.length === livingFoes(state).length);
  const foe = livingFoes(state)[0];
  foe.x = archer.x + 3; foe.y = archer.y;
  state.light = computeLight(state);
  check('archer can attack a foe in range', canAttack(state, archer, foe));
  const hpBefore = foe.hp;
  resolveAttack(state, archer, foe, () => 0.01);
  check('forced hit deals damage', foe.hp < hpBefore);
  const mira = state.units.find(u => u.id === 'mira');
  const bram = state.units.find(u => u.id === 'bram');
  bram.hp = 10;
  check('mend heals an ally', resolveAbility(state, mira, 'mend', bram.x, bram.y) && bram.hp > 10);
  const vex = state.units.find(u => u.id === 'vex');
  check('shadowstep targets exist', abilityTargets(state, vex, ABILITIES.shadowstep).length > 0);
  check('seeded battlefield is deterministic',
    JSON.stringify(seededBattlefield(42).map) === JSON.stringify(seededBattlefield(42).map));
  check('six campaign missions defined', MISSIONS.length === 6);
  check('manhattan distance sane', manhattan({ x: 0, y: 0 }, { x: 3, y: 4 }) === 7);
  const passed = results.filter(r => r.startsWith('PASS')).length;
  const div = document.createElement('div');
  div.id = 'autotest-result';
  div.textContent = `AUTOTEST ${passed}/${results.length}\n` + results.join('\n');
  document.body.appendChild(div);
  document.title = `AUTOTEST ${passed}/${results.length}`;
}

// ---- boot + render loop ---------------------------------------------
if (params.get('autotest')) runAutotest();
else if (params.get('shot')) stageShot(Number(params.get('shot')) || 1);
else startMode('campaign', 0);

function frame(now) {
  drawBoard(ctx, state, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
