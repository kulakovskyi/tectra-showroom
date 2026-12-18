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
  ['Rockingchair_01', 'rocking-chair', 1024],
  ['dining_chair_02', 'dining-chair', 1024],
  ['GreenChair_01', 'salon-chair', 1024],
  ['round_wooden_table_01', 'round-table', 1024],
  ['brass_vase_01', 'brass-vase', 1024],
  ['ceramic_vase_03', 'tall-vase', 1024],
  ['vintage_oil_lamp', 'oil-lamp', 1024],
  ['mantel_clock_01', 'mantel-clock', 1024],
  ['potted_plant_02', 'decor-plant', 1024],
  ['fancy_picture_frame_01', 'decor-painting', 1024],
  ['metal_office_desk', 'desk', 1024],
  ['classic_laptop', 'laptop', 1024],
  ['desk_lamp_arm_01', 'desk-lamp', 1024],
  ['alarm_clock_01', 'alarm-clock', 1024],
  ['binder_notebook', 'notebook', 1024],
  ['wooden_bookshelf_worn', 'bookshelf', 1024],
  ['gallinera_chair', 'work-chair', 1024],
  ['strawberry_chocolate_cake', 'cake', 1024],
  ['brass_candleholders', 'candles', 512],
  ['wooden_candlestick', 'candlestick', 512],
];
const HDRIS = [
  ['studio_small_08', 'studio'],
  ['lebombo', 'room'],
];

const TEXTURES = [
  ['herringbone_parquet', 'floor', '2k'],
  ['beige_wall_001', 'wall', '1k'],
];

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

const sharp = (await import('sharp')).default;
const MAPS = [
  ['Diffuse', 'color'],
  ['nor_gl', 'normal'],
  ['Rough', 'rough'],
];
for (const [id, name, size] of TEXTURES) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  for (const [map, suffix] of MAPS) {
    const jpg = join(source, 'textures', `${id}_${suffix}_${size}.jpg`);
    await download(files[map][size].jpg.url, jpg);
    const output = join(root, 'apps', 'showroom', 'public', 'textures', `${name}-${suffix}.webp`);
    mkdirSync(dirname(output), { recursive: true });
    await sharp(jpg).webp({ quality: suffix === 'color' ? 84 : 78 }).toFile(output);
    console.log(`textures/${name}-${suffix}.webp: ${Math.round(statSync(output).size / 1024)} KB`);
  }
}

const EARTH = [
  ['https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/december/world.200412.3x5400x2700.jpg', 'earth-day', 4096, 82],
  ['https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/79000/79765/dnb_land_ocean_ice.2012.3600x1800.jpg', 'earth-night', 4096, 78],
];
for (const [url, name, width, quality] of EARTH) {
  const jpg = join(source, 'earth', `${name}.jpg`);
  await download(url, jpg);
  const output = join(root, 'apps', 'showroom', 'public', 'textures', `${name}.webp`);
  await sharp(jpg).resize(width, width / 2).webp({ quality }).toFile(output);
  console.log(`textures/${name}.webp: ${Math.round(statSync(output).size / 1024)} KB`);
}
