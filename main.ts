// Crashworks hand-in (Node 22, standard library only).
// Gathers this repository's game/ and screenshots/ into the output
// directory and writes dossier.json with the vendored make.fun library.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts
// Grader:        /output is used when MAKEFUN_OUTPUT_DIR is unset.

import { cp, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const dossierLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function present(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function mirrorTree(source, target) {
  await mkdir(target, { recursive: true });
  await cp(source, target, { recursive: true });
}

async function listShots(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries.filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
}

async function describeFailure(err) {
  const lines = [`crashworks main.ts: dossier refused — ${err.message}`];
  const shotDir = join(destination, 'screenshots');
  if (await present(shotDir)) {
    for (const name of await listShots(shotDir)) {
      const bytes = (await stat(join(shotDir, name))).size;
      if (bytes > 262144) lines.push(`  screenshots/${name}: ${bytes} bytes, over the 262144 cap`);
    }
  }
  return lines.join('\n');
}

async function handIn() {
  await mkdir(destination, { recursive: true });
  await mirrorTree(join(repoRoot, 'game'), join(destination, 'game'));
  if (await present(join(repoRoot, 'screenshots'))) {
    await mirrorTree(join(repoRoot, 'screenshots'), join(destination, 'screenshots'));
  }
  const shots = await listShots(join(destination, 'screenshots'));
  console.log(`crashworks: copied game/ + ${shots.length} screenshot(s) to ${destination}`);
  let dossier;
  try {
    dossier = buildDossier(destination, dossierLimits);
  } catch (err) {
    console.error(await describeFailure(err));
    process.exitCode = 1;
    return;
  }
  const { writeFile } = await import('node:fs/promises');
  await writeFile(join(destination, 'dossier.json'), dossier);
  console.log(`crashworks: dossier.json written (${dossier.length} bytes)`);
}

await handIn();
