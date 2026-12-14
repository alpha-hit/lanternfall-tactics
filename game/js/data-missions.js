// data-missions.js — six campaign battlefields, each a 12×9 grid.
// Legend: . flagstones  , moss  F pine cover  ^ high ground
//         ~ black water  # ruined wall  B brazier (light)
//         S shrine of dawn  * oil slick (burns in bright light)

export const GRID_W = 12;
export const GRID_H = 9;

export const MISSIONS = [
  {
    name: 'The Drowned Steps',
    brief: 'The river took the lower town. Something took the rest. Light the steps and rout them.',
    par: 6,
    map: [
      '....F....F..',
      '..F....##...',
      '....~~......',
      '.S..~~..B.F.',
      '....~~......',
      '..F....##.F.',
      '....F.......',
      '.F......*...',
      '.....^^..F..',
    ],
    heroes: [[1, 3], [1, 5], [2, 4], [0, 4], [2, 6], [1, 2]],
    foes: [
      ['husk', 9, 2], ['husk', 10, 5], ['hound', 9, 6],
      ['spitter', 10, 3], ['husk', 8, 4], ['hound', 10, 7],
    ],
  },
  {
    name: 'Pinewood Ambush',
    brief: 'The pines lean in. Cover is everywhere — for both sides. Flank, flare, and finish it.',
    par: 7,
    map: [
      '.F..F....F..',
      '...F..##..F.',
      '.F....F.....',
      '....B...F.F.',
      '..F.....##..',
      '.F..*.......',
      '....F...B...',
      '..F....F..F.',
      '.S...^^.....',
    ],
    heroes: [[1, 4], [0, 3], [1, 5], [0, 5], [2, 3], [1, 6]],
    foes: [
      ['hound', 9, 1], ['spitter', 10, 4], ['husk', 8, 3],
      ['cultist', 11, 5], ['hound', 9, 7], ['brute', 10, 6],
      ['spitter', 8, 6],
    ],
  },
  {
    name: 'The Sunken Market',
    brief: 'Stalls, oil, and a shrine nobody prays at any more. Mind what your light sets burning.',
    par: 7,
    map: [
      '...##....##.',
      '.F....**....',
      '....##..F...',
      '..B....##...',
      '....S.......',
      '.##....**...',
      '....F...##..',
      '..*......B..',
      '.F....^^....',
    ],
    heroes: [[1, 4], [0, 3], [1, 5], [0, 4], [2, 4], [1, 3]],
    foes: [
      ['brute', 9, 4], ['cultist', 11, 2], ['spitter', 10, 6],
      ['husk', 8, 2], ['husk', 8, 6], ['wraith', 10, 4],
      ['hound', 9, 7],
    ],
  },
  {
    name: 'Causeway of Teeth',
    brief: 'One bridge, black water both sides, and the dark holding the far end. Push them off.',
    par: 8,
    map: [
      '~~~....~~~~~',
      '~~~.F..~~~~~',
      '~~~....~~~~~',
      '....BB......',
      '..S......F..',
      '....BB......',
      '~~~....~~~~~',
      '~~~..F.~~~~~',
      '~~~....~~~~~',
    ],
    heroes: [[1, 4], [0, 3], [1, 5], [0, 4], [2, 4], [1, 3]],
    foes: [
      ['brute', 8, 4], ['spitter', 10, 3], ['spitter', 10, 5],
      ['hound', 9, 4], ['cultist', 11, 4], ['wraith', 9, 2],
      ['husk', 8, 6],
    ],
  },
  {
    name: 'The Abbot’s Garden',
    brief: 'Statues of saints with their lanterns smashed. His gardeners are already awake.',
    par: 8,
    map: [
      '.F..#....#..',
      '....F..F....',
      '..#....B....',
      '.F...##...F.',
      '....S....*..',
      '..B....##...',
      '.F..F.......',
      '....#...F...',
      '.^^....#....',
    ],
    heroes: [[1, 4], [0, 3], [1, 5], [0, 5], [2, 6], [1, 2]],
    foes: [
      ['wraith', 9, 2], ['wraith', 10, 6], ['cultist', 11, 4],
      ['brute', 9, 4], ['hound', 8, 7], ['spitter', 10, 1],
      ['husk', 8, 3], ['hound', 9, 6],
    ],
  },
  {
    name: 'Lanternfall — The Umbral Abbot',
    brief: 'He has collected four hundred lanterns. Tonight the collection closes — one way or the other.',
    par: 10,
    map: [
      '..F..##..F..',
      '....F....F..',
      '.#....B...#.',
      '....^^......',
      '.S..^^^^..*.',
      '....^^......',
      '.#....B...#.',
      '....F....F..',
      '..F..##..F..',
    ],
    heroes: [[1, 4], [0, 3], [1, 5], [0, 4], [2, 3], [1, 6]],
    foes: [
      ['boss', 10, 4], ['cultist', 11, 2], ['cultist', 11, 6],
      ['wraith', 9, 1], ['wraith', 9, 7], ['brute', 8, 4],
      ['hound', 9, 3], ['hound', 9, 5],
    ],
  },
];

// A skirmish/daily/endless battlefield rolled from a seed: same seed,
// same map, so a daily seed is a fair fight for everyone that day.
export function seededBattlefield(seed, wave = 1) {
  let s = (seed >>> 0) || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const tiles = ['.', '.', '.', '.', ',', 'F', 'F', '^', '~', '*'];
  const map = [];
  for (let y = 0; y < GRID_H; y++) {
    let row = '';
    for (let x = 0; x < GRID_W; x++) {
      if (x < 3) row += x === 0 && y === 4 ? 'S' : '.';
      else if (x === 6 && (y === 2 || y === 6)) row += 'B';
      else if (rnd() < 0.07) row += '#';
      else row += tiles[Math.floor(rnd() * tiles.length)];
    }
    map.push(row);
  }
  const kinds = ['husk', 'hound', 'spitter', 'cultist', 'wraith', 'brute'];
  const foes = [];
  const count = Math.min(6 + wave, 11);
  const used = new Set();
  while (foes.length < count) {
    const x = 8 + Math.floor(rnd() * 4);
    const y = Math.floor(rnd() * GRID_H);
    const key = x + ',' + y;
    if (used.has(key) || map[y][x] === '#') continue;
    used.add(key);
    const kind = wave >= 3 && foes.length === 0 ? 'boss'
      : kinds[Math.floor(rnd() * Math.min(2 + wave, kinds.length))];
    foes.push([kind, x, y]);
  }
  return {
    name: wave > 1 ? `Endless Night — Wave ${wave}` : 'Seeded Skirmish',
    brief: 'A battlefield rolled from a seed. Rout every foe before the dark routs you.',
    par: 8,
    map,
    heroes: [[1, 4], [0, 3], [1, 5], [0, 4], [2, 3], [1, 6]],
    foes,
  };
}
