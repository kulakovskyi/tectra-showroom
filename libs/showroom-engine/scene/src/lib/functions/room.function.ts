import * as THREE from 'three';
import { FLOOR_TILE_METERS, SKIRTING_METERS, WALL_TILE_METERS } from '../data/scene.data';
import { RoomShell, RoomSpec, Surface } from '../types/scene.interface';

/** Loads the colour, normal and roughness maps of a surface (`<prefix>-color.webp` and so on). */
export async function loadSurface(prefix: string, renderer: THREE.WebGLRenderer): Promise<Surface> {
  const loader = new THREE.TextureLoader();
  const [color, normal, rough] = await Promise.all(
    ['color', 'normal', 'rough'].map((suffix) => loader.loadAsync(`${prefix}-${suffix}.webp`)),
  );
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  for (const texture of [color, normal, rough]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = anisotropy;
  }
  color.colorSpace = THREE.SRGBColorSpace;
  return { color, normal, rough };
}

function tiled(surface: Surface, x: number, y: number): Surface {
  const copy = { color: surface.color.clone(), normal: surface.normal.clone(), rough: surface.rough.clone() };
  for (const texture of [copy.color, copy.normal, copy.rough]) texture.repeat.set(x, y);
  return copy;
}

function wallPanel(width: number, height: number, hole: RoomSpec['window'] | undefined): THREE.BufferGeometry {
  if (!hole) return new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.lineTo(-width / 2, 0);
  const opening = new THREE.Path();
  opening.moveTo(-hole.width / 2, hole.sill);
  opening.lineTo(-hole.width / 2, hole.sill + hole.height);
  opening.lineTo(hole.width / 2, hole.sill + hole.height);
  opening.lineTo(hole.width / 2, hole.sill);
  opening.lineTo(-hole.width / 2, hole.sill);
  shape.holes.push(opening);
  const geometry = new THREE.ShapeGeometry(shape);
  const position = geometry.attributes['position'];
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = (position.getX(i) + width / 2) / width;
    uv[i * 2 + 1] = position.getY(i) / height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Builds a room in metres: a textured floor, plaster walls (one with a window opening), skirting boards and a fill light. */
export function buildRoom(spec: RoomSpec, floor: Surface, wall: Surface, wallTint = '#e6dccd'): RoomShell {
  const group = new THREE.Group();
  const floorMaps = tiled(floor, spec.width / FLOOR_TILE_METERS, spec.depth / FLOOR_TILE_METERS);
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width, spec.depth).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: floorMaps.color,
      normalMap: floorMaps.normal,
      roughnessMap: floorMaps.rough,
      envMapIntensity: 0.8,
    }),
  );
  floorMesh.receiveShadow = true;
  floorMesh.name = 'floor';
  group.add(floorMesh);
  const walls: THREE.Mesh[] = [];
  const sides: { name: 'back' | 'left' | 'right' | 'front'; length: number; position: [number, number]; turn: number }[] = [
    { name: 'back', length: spec.width, position: [0, -spec.depth / 2], turn: 0 },
    { name: 'front', length: spec.width, position: [0, spec.depth / 2], turn: Math.PI },
    { name: 'left', length: spec.depth, position: [-spec.width / 2, 0], turn: Math.PI / 2 },
    { name: 'right', length: spec.depth, position: [spec.width / 2, 0], turn: -Math.PI / 2 },
  ];
  let windowMesh: THREE.Mesh | null = null;
  for (const side of sides) {
    const hole = spec.window?.wall === side.name ? spec.window : undefined;
    const maps = tiled(wall, side.length / WALL_TILE_METERS, spec.height / WALL_TILE_METERS);
    const material = new THREE.MeshStandardMaterial({
      normalMap: maps.normal,
      roughnessMap: maps.rough,
      color: wallTint,
      envMapIntensity: 1.1,
    });
    const mesh = new THREE.Mesh(wallPanel(side.length, spec.height, hole), material);
    mesh.position.set(side.position[0], 0, side.position[1]);
    mesh.rotation.y = side.turn;
    mesh.receiveShadow = true;
    mesh.name = `wall-${side.name}`;
    group.add(mesh);
    walls.push(mesh);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(side.length, SKIRTING_METERS, 0.02),
      new THREE.MeshStandardMaterial({ color: '#f3eee7', roughness: 0.5 }),
    );
    board.position.set(side.position[0], SKIRTING_METERS / 2, side.position[1]);
    board.rotation.y = side.turn;
    board.translateZ(0.01);
    group.add(board);
    if (hole) {
      windowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(hole.width, hole.height),
        new THREE.MeshBasicMaterial({ color: '#cfe3f5', toneMapped: false }),
      );
      windowMesh.position.set(side.position[0], hole.sill + hole.height / 2, side.position[1]);
      windowMesh.rotation.y = side.turn;
      windowMesh.translateZ(-0.12);
      windowMesh.name = 'window';
      group.add(windowMesh);
      const frameMaterial = new THREE.MeshStandardMaterial({ color: '#f6f2ec', roughness: 0.4 });
      for (const [w, h, x, y] of [
        [hole.width + 0.12, 0.06, 0, hole.sill - 0.03],
        [hole.width + 0.12, 0.06, 0, hole.sill + hole.height + 0.03],
        [0.06, hole.height, -hole.width / 2 - 0.03, hole.sill + hole.height / 2],
        [0.06, hole.height, hole.width / 2 + 0.03, hole.sill + hole.height / 2],
        [0.04, hole.height, 0, hole.sill + hole.height / 2],
      ]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameMaterial);
        bar.position.set(side.position[0], y, side.position[1]);
        bar.rotation.y = side.turn;
        bar.translateX(x);
        bar.translateZ(-0.04);
        bar.castShadow = true;
        group.add(bar);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(hole.width + 0.3, 0.04, 0.28), frameMaterial);
      sill.position.set(side.position[0], hole.sill - 0.02, side.position[1]);
      sill.rotation.y = side.turn;
      sill.translateZ(0.08);
      sill.receiveShadow = true;
      sill.castShadow = true;
      sill.name = 'sill';
      group.add(sill);
    }
  }
  const fill = new THREE.HemisphereLight('#fff7ec', '#9c7a58', 0.5);
  fill.position.set(0, spec.height, 0);
  group.add(fill);
  return { group, floor: floorMesh, walls, window: windowMesh };
}
