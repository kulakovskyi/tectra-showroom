import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
const RESOLUTION = '1k';
const MODELS = [
  ['mid_century_lounge_chair', 'lounge-chair', 1024],
  ['modern_arm_chair_01', 'arm-chair', 1024],
  ['sofa_02', 'sofa', 1024],
  ['Ottoman_01', 'ottoman', 1024],
  ['side_table_01', 'side-table', 1024],
  ['modern_coffee_table_01', 'coffee-table', 1024],
  ['ceramic_vase_01', 'vase', 1024],
  ['modern_ceiling_lamp_01', 'pendant-lamp', 1024],
  ['potted_plant_04', 'succulent', 1024],
  ['throw_pillows_01', 'pillows', 1024],
];
const HDRIS = [['studio_small_08', 'studio']];

if (!source) {
  console.error('Usage: npm run models -- <empty folder for the downloaded sources>');
  process.exit(1);
}

async function download(url, file) {
  if (existsSync(file)) return;
  mkdirSync(dirname(file), { recursive: true });
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
}

const cli = join(root, 'node_modules', '.bin', 'gltf-transform');
for (const [id, name, texture] of MODELS) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  const gltf = files.gltf[RESOLUTION].gltf;
  const folder = join(source, id);
  const main = join(folder, gltf.url.split('/').pop());
  await download(gltf.url, main);
  for (const [path, include] of Object.entries(gltf.include)) await download(include.url, join(folder, path));
  const output = join(root, 'apps', 'showroom', 'public', 'models', `${name}.glb`);
  mkdirSync(dirname(output), { recursive: true });
  execFileSync(
    cli,
    ['optimize', main, output, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', String(texture), '--simplify', 'false'],
    { stdio: 'ignore' },
  );
  console.log(`models/${name}.glb: ${Math.round(statSync(output).size / 1024)} KB`);
}

for (const [id, name] of HDRIS) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  const output = join(root, 'apps', 'showroom', 'public', 'env', `${name}.hdr`);
  await download(files.hdri['1k'].hdr.url, output);
  console.log(`env/${name}.hdr: ${Math.round(statSync(output).size / 1024)} KB`);
}
