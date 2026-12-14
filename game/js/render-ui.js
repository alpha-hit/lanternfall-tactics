// render-ui.js — everything around the board: the turn-order rail,
// selected-unit card, combat forecast with labelled hit reasons,
// ability buttons with cooldowns, mission banner and battle log.

import { ABILITIES } from './data-classes.js';
import { combatForecast, isDark, isLit, livingFoes, livingHeroes } from './engine-grid.js';

const el = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderBanner(state) {
  el('mission-name').textContent =
    (state.mode === 'campaign' ? `Mission ${state.missionIndex + 1} · ` : '') +
    state.missionName;
  const stars = '★'.repeat(state.starsEarned) + '☆'.repeat(Math.max(0, 3 - state.starsEarned));
  el('objective').textContent =
    `Objective: rout every foe (${livingFoes(state).length} left) · Turn ${state.turn}` +
    ` · Score ${state.score} · ${stars}` +
    (state.mode === 'endless' ? ` · Wave ${state.wave}` : '');
}

export function renderTurnRail(state, selectedId) {
  const order = state.units.filter(u => u.hp > 0).slice()
    .sort((a, b) => (a.side === b.side ? b.speed - a.speed : a.side === 'hero' ? -1 : 1));
  const chips = order.map(u => {
    const done = u.side === 'hero' && u.acted && u.moveLeft <= 0;
    const current = u.id === selectedId;
    return `<span class="rail-chip ${u.side}${current ? ' current' : ''}${done ? ' done' : ''}">` +
      `${u.glyph} ${esc(u.name.split(' ').pop())} ${u.hp}hp</span>`;
  }).join('<span style="color:#5a6aa8">›</span>');
  el('turn-rail').innerHTML =
    `<span class="rail-label">${state.phase === 'player' ? 'YOUR TURN' : 'DARK TURN'}<br>ORDER</span>${chips}`;
}

export function renderUnitCard(state, unit) {
  const card = el('unit-card');
  if (!unit) {
    card.innerHTML = '<h2>Unit</h2><p>Click a hero to command them.</p>';
    return;
  }
  const frac = Math.max(0, unit.hp / unit.maxHp);
  const lightNote = unit.side === 'hero'
    ? `🏮 lantern radius ${unit.light + (unit.kindled ? 2 : 0)}`
    : isDark(state, unit) ? '🌑 in darkness (+damage)' : isLit(state, unit) ? '🏮 caught in the light' : 'dim light';
  card.innerHTML = `
    <div class="unit-head">
      <span class="unit-name">${unit.glyph} ${esc(unit.name)}</span>
      <span class="unit-class">${esc(unit.className)} · Lv ${unit.level || 1}</span>
    </div>
    <div class="hp-track"><div class="hp-fill${frac < 0.35 ? ' low' : ''}" style="width:${frac * 100}%"></div></div>
    <div class="stat-grid">
      <div><b>${unit.hp}/${unit.maxHp}</b>hit points</div>
      <div><b>${unit.moveLeft}/${unit.move}</b>move left</div>
      <div><b>${unit.damage}</b>damage · rng ${unit.range[0]}–${unit.range[1]}</div>
      <div><b>${unit.armor + (unit.armorBuff || 0)}</b>armor</div>
    </div>
    <p style="font-size:12.5px;color:#b9c4e8;margin-top:6px">${esc(unit.blurb)}<br>${lightNote}` +
    `${unit.poisonTurns ? ' · ☠ poisoned' : ''}${unit.burnTurns ? ' · 🔥 burning' : ''}</p>`;
}

export function renderForecast(state, attacker, defender) {
  const card = el('forecast-card');
  if (!attacker || !defender) {
    card.innerHTML = `<h2>Combat forecast</h2>
      <p style="font-size:13px;line-height:1.55">Hover a red-ringed foe to preview the shot:
      hit chance, damage, crit chance and <b>every reason</b> behind the number —
      lantern light, darkness, cover, high ground, flanking.</p>`;
    return;
  }
  const fc = combatForecast(state, attacker, defender);
  const rows = fc.reasons.map(r => {
    if (r.base) return `<li>${esc(r.label)}: <b>${r.delta}%</b></li>`;
    const cls = r.delta > 0 ? 'good' : r.delta < 0 ? 'bad' : '';
    const sign = r.delta > 0 ? '+' : '';
    return `<li class="${cls}">${sign}${r.delta || ''} ${esc(r.label)}</li>`;
  }).join('');
  card.innerHTML = `
    <div class="fc-title">⚔ ${esc(attacker.name)} → ${esc(defender.name)}</div>
    <div><span class="fc-big">${fc.hit}% hit</span>
      <span style="font-size:16px">· ${fc.damage} dmg${fc.armor ? ` (armor −${fc.armor})` : ''}` +
      `${fc.critChance ? ` · ✦ ${fc.critChance}% crit +4` : ''}` +
      `${fc.kills ? ' · <b style="color:#8dffb0">LETHAL</b>' : ''}</span></div>
    <ul>${rows}</ul>`;
}

export function renderAbilities(state, unit, armedAbility, onAbility) {
  const wrap = el('ability-buttons');
  wrap.innerHTML = '';
  if (!unit || unit.side !== 'hero') {
    wrap.innerHTML = '<p style="font-size:13px;color:#b9c4e8">Select a hero to see their abilities.</p>';
    return;
  }
  for (const [index, abilityId] of (unit.abilities || []).entries()) {
    const ability = ABILITIES[abilityId];
    const cooldown = unit.cooldowns[abilityId] || 0;
    const btn = document.createElement('button');
    btn.className = 'ability-btn' + (armedAbility === abilityId ? ' armed' : '');
    btn.disabled = cooldown > 0 || unit.acted || state.phase !== 'player';
    btn.innerHTML = `${ability.icon} <b>${esc(ability.name)}</b> ` +
      `<span style="color:#ffb84d">[${index === 0 ? 'Q' : 'W'}]</span>` +
      (cooldown > 0 ? ` — ready in ${cooldown}` : '') +
      `<small>${esc(ability.text)}</small>`;
    btn.addEventListener('click', () => onAbility(abilityId));
    wrap.appendChild(btn);
  }
}

export function renderLog(state) {
  el('battle-log').innerHTML = state.log.slice(0, 5)
    .map(line => `<li>${esc(line)}</li>`).join('');
}

export function showOverlay(html) {
  const overlay = el('overlay');
  overlay.innerHTML = `<div class="overlay-box">${html}</div>`;
  overlay.hidden = false;
  return overlay;
}

export function hideOverlay() {
  el('overlay').hidden = true;
}

export function heroesAliveText(state) {
  return `${livingHeroes(state).length} of 6 lantern-bearers standing`;
}
