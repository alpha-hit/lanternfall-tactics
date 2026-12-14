// data-classes.js — the six lantern-bearer classes, their twelve
// abilities, and the seven kinds of thing that hunt in the dark.
// Pure data: the engine reads these tables, nothing here mutates state.

export const HERO_CLASSES = {
  warden: {
    name: 'Warden', glyph: '🛡', color: '#ffd98a', trim: '#8a5410',
    hp: 30, move: 4, range: [1, 1], damage: 8, hit: 88, armor: 3,
    light: 2, speed: 5, blurb: 'A walking wall with a lantern on a pole.',
    abilities: ['bulwark', 'shieldShove'],
  },
  archer: {
    name: 'Archer', glyph: '🏹', color: '#8dffb0', trim: '#1d6b3a',
    hp: 20, move: 5, range: [2, 4], damage: 7, hit: 86, armor: 0,
    light: 2, speed: 8, blurb: 'Shoots what the light shows her. Nothing else.',
    abilities: ['volley', 'flareArrow'],
  },
  pyre: {
    name: 'Pyre Adept', glyph: '🔥', color: '#ff9a3d', trim: '#8a2f0f',
    hp: 19, move: 4, range: [1, 3], damage: 9, hit: 82, armor: 0,
    light: 3, speed: 6, blurb: 'Carries the biggest lantern and the shortest temper.',
    abilities: ['emberBurst', 'kindle'],
  },
  mender: {
    name: 'Mender', glyph: '✚', color: '#aee6ff', trim: '#1d5a8a',
    hp: 21, move: 5, range: [1, 2], damage: 5, hit: 84, armor: 1,
    light: 3, speed: 7, blurb: 'Her light knits wounds shut. Mostly.',
    abilities: ['mend', 'dawnBlessing'],
  },
  shade: {
    name: 'Shade', glyph: '🗡', color: '#d3a6ff', trim: '#4a1d8a',
    hp: 20, move: 6, range: [1, 1], damage: 10, hit: 90, armor: 0,
    light: 1, speed: 10, blurb: 'Fights best at the edge of someone else’s light.',
    abilities: ['shadowstep', 'venomCut'],
  },
  lancer: {
    name: 'Lancer', glyph: '⚔', color: '#ffe9a8', trim: '#6b5a10',
    hp: 25, move: 6, range: [1, 2], damage: 8, hit: 85, armor: 2,
    light: 2, speed: 9, blurb: 'A spear, a horse she left at home, and opinions.',
    abilities: ['piercingLine', 'rallyCharge'],
  },
};

export const HERO_ROSTER = [
  { id: 'bram', name: 'Bram', cls: 'warden' },
  { id: 'sella', name: 'Sella', cls: 'archer' },
  { id: 'odric', name: 'Odric', cls: 'pyre' },
  { id: 'mira', name: 'Mira', cls: 'mender' },
  { id: 'vex', name: 'Vex', cls: 'shade' },
  { id: 'tala', name: 'Tala', cls: 'lancer' },
];

// kind drives engine-combat resolution; target: foe | ally | tile | self
export const ABILITIES = {
  bulwark: {
    name: 'Bulwark', icon: '🧱', cooldown: 3, target: 'self', range: 0,
    text: '+3 armor to Bram and adjacent allies until next turn.',
    kind: 'armorAura', amount: 3,
  },
  shieldShove: {
    name: 'Shield Shove', icon: '💨', cooldown: 2, target: 'foe', range: 1,
    text: '5 damage and shove the foe 2 tiles. Walls add +4 crash.',
    kind: 'shove', damage: 5, push: 2,
  },
  volley: {
    name: 'Lantern Volley', icon: '🎯', cooldown: 3, target: 'tile', range: 4,
    text: 'Arrows rain on a 3×3 area for 5 damage each.',
    kind: 'area', damage: 5, radius: 1,
  },
  flareArrow: {
    name: 'Flare Arrow', icon: '🌟', cooldown: 3, target: 'tile', range: 5,
    text: 'Plant a blazing flare: light radius 3 for 3 turns, 3 damage.',
    kind: 'flare', damage: 3, radius: 3, turns: 3,
  },
  emberBurst: {
    name: 'Ember Burst', icon: '💥', cooldown: 3, target: 'tile', range: 3,
    text: '3×3 burst of fire: 7 damage and Burning (3/turn).',
    kind: 'areaBurn', damage: 7, radius: 1,
  },
  kindle: {
    name: 'Kindle', icon: '🕯', cooldown: 4, target: 'self', range: 0,
    text: 'Lantern flares to radius 5 this turn; adjacent foes burn.',
    kind: 'kindle', damage: 4,
  },
  mend: {
    name: 'Mend', icon: '💚', cooldown: 2, target: 'ally', range: 3,
    text: 'Heal an ally for 10. Works better in bright light (+4).',
    kind: 'heal', amount: 10,
  },
  dawnBlessing: {
    name: 'Dawn Blessing', icon: '🌅', cooldown: 4, target: 'ally', range: 3,
    text: 'Heal 6, cleanse poison/burn, +2 armor until next turn.',
    kind: 'blessing', amount: 6,
  },
  shadowstep: {
    name: 'Shadowstep', icon: '🌑', cooldown: 3, target: 'tile', range: 4,
    text: 'Vanish and reappear on any dark tile within 4. Still act after.',
    kind: 'teleport', keepsAction: true,
  },
  venomCut: {
    name: 'Venom Cut', icon: '☠', cooldown: 2, target: 'foe', range: 1,
    text: '6 damage and Poison (4/turn for 3 turns).',
    kind: 'venom', damage: 6,
  },
  piercingLine: {
    name: 'Piercing Line', icon: '➶', cooldown: 3, target: 'foe', range: 3,
    text: 'Spear through the target: 8 damage, 5 to the foe behind.',
    kind: 'pierce', damage: 8, behind: 5,
  },
  rallyCharge: {
    name: 'Rally Charge', icon: '📯', cooldown: 4, target: 'self', range: 0,
    text: 'All allies who have not moved gain +2 move this turn.',
    kind: 'rally', amount: 2,
  },
};

export const ENEMY_KINDS = {
  husk: {
    name: 'Gloam Husk', glyph: '👁', color: '#7d8fc9', hp: 14, move: 4,
    range: [1, 1], damage: 6, hit: 78, armor: 0, speed: 4,
    darkBonus: 3, blurb: 'It was a lamplighter once. It remembers the route.',
  },
  hound: {
    name: 'Night Hound', glyph: '🐺', color: '#9a7dd1', hp: 12, move: 6,
    range: [1, 1], damage: 7, hit: 84, armor: 0, speed: 9,
    darkBonus: 2, blurb: 'Fast, and it hunts whoever stands darkest.',
  },
  spitter: {
    name: 'Cinder Spitter', glyph: '🦎', color: '#7dd18a', hp: 13, move: 4,
    range: [2, 3], damage: 6, hit: 80, armor: 0, speed: 6,
    darkBonus: 2, poison: true, blurb: 'Spits slow poison from the treeline.',
  },
  brute: {
    name: 'Dusk Brute', glyph: '🦏', color: '#c97d7d', hp: 30, move: 3,
    range: [1, 1], damage: 11, hit: 74, armor: 3, speed: 3,
    darkBonus: 4, blurb: 'Armor like roof tiles. Shove it into things.',
  },
  cultist: {
    name: 'Umbral Acolyte', glyph: '🕯', color: '#d1c07d', hp: 15, move: 4,
    range: [1, 3], damage: 6, hit: 80, armor: 0, speed: 5,
    darkBonus: 2, healer: true, blurb: 'Mends the dark’s servants. Kill it first.',
  },
  wraith: {
    name: 'Pale Wraith', glyph: '👻', color: '#cfe8ff', hp: 16, move: 5,
    range: [1, 2], damage: 9, hit: 86, armor: 0, speed: 8,
    darkBonus: 5, phases: true, blurb: 'Walls are a rumour to it. Light is not.',
  },
  boss: {
    name: 'The Umbral Abbot', glyph: '👑', color: '#ff5d7a', hp: 64, move: 3,
    range: [1, 2], damage: 13, hit: 82, armor: 2, speed: 2,
    darkBonus: 5, slam: true, blurb: 'He collects lanterns. Yours are next.',
  },
};

export const TERRAIN = {
  '.': { name: 'Flagstones', cost: 1, cover: 0 },
  ',': { name: 'Moss', cost: 1, cover: 0 },
  F: { name: 'Pine cover', cost: 2, cover: 20 },
  '^': { name: 'High ground', cost: 2, cover: 0, height: 1 },
  '~': { name: 'Black water', cost: 2, cover: 0 },
  '#': { name: 'Ruined wall', cost: Infinity, cover: 0, blocks: true },
  B: { name: 'Brazier', cost: Infinity, cover: 0, blocks: true, light: 3 },
  S: { name: 'Shrine of Dawn', cost: 1, cover: 0, shrine: true },
  '*': { name: 'Oil slick', cost: 1, cover: 0, oil: true },
};
