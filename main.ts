// LANTERNFALL TACTICS — hand-in entrypoint (Node 22, stdlib only).
//
// The game is a static page under game/ (plain HTML/CSS/ES modules,
// canvas-drawn art, synthesized WebAudio, no build step, no network).
// Running this file copies game/ and screenshots/ into the output
// directory and writes dossier.json with the vendored make.fun
// library, byte-for-byte reproducible across runs.
//
//   Play it:      node serve.ts        (then open the printed URL)
//   Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const TITLE = 'LANTERNFALL TACTICS — Light Is Your Weapon';
const REQUIRED = [
  'game/index.html',
  'game/style.css',
  'game/js/main-game.js',
  'game/js/data-classes.js',
  'game/js/data-missions.js',
  'game/js/engine-grid.js',
  'game/js/engine-combat.js',
  'game/js/ai-enemy.js',
  'game/js/render-board.js',
  'game/js/render-ui.js',
  'game/js/audio-synth.js',
];

for (const rel of REQUIRED) {
  if (!existsSync(join(here, rel))) {
    console.error(`missing required file: ${rel}`);
    process.exit(1);
  }
}

const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter(name => /\.(png|jpe?g)$/i.test(name)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error(`expected 3 or 4 screenshots, found ${shots.length}: ${shots.join(', ')}`);
  process.exit(1);
}
for (const shot of shots) {
  const bytes = statSync(join(here, 'screenshots', shot)).size;
  if (bytes > 262144) {
    console.error(`screenshot ${shot} is ${bytes} bytes, over the 256 KiB cap`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

console.log(`${TITLE}`);
console.log(
  `hand-in ready in ${out}: game/ (${REQUIRED.length} source files) + ` +
  `${shots.length} screenshots (${shots.join(', ')}) + dossier.json`,
);
