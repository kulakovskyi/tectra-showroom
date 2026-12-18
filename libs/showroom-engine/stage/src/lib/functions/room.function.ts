import * as THREE from 'three';
import { ROOM_DEPTH, ROOM_HEIGHT, ROOM_WIDTH, SKIRTING_HEIGHT } from '../data/stage-tuning.data';
import { RoomSurface } from '../types/stage-internal.interface';

export async function loadSurface(prefix: string, renderer: THREE.WebGLRenderer, repeat: [number, number]): Promise<RoomSurface> {
  const loader = new THREE.TextureLoader();
  const [color, normal, rough] = await Promise.all(
    ['color', 'normal', 'rough'].map((suffix) => loader.loadAsync(`${prefix}-${suffix}.webp`)),
  );
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  for (const texture of [color, normal, rough]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.anisotropy = anisotropy;
  }
  color.colorSpace = THREE.SRGBColorSpace;
  return { color, normal, rough };
}

export function buildRoom(floor: RoomSurface, wall: RoomSurface, unitsPerMeter: number): THREE.Group {
  const width = ROOM_WIDTH * unitsPerMeter;
  const depth = ROOM_DEPTH * unitsPerMeter;
  const height = ROOM_HEIGHT * unitsPerMeter;
  const room = new THREE.Group();
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floor.color,
    normalMap: floor.normal,
    roughnessMap: floor.rough,
    envMapIntensity: 0.8,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), floorMaterial);
  floorMesh.receiveShadow = true;
  room.add(floorMesh);
  const wallMaterial = new THREE.MeshStandardMaterial({
    normalMap: wall.normal,
    roughnessMap: wall.rough,
    color: '#dccfbe',
    side: THREE.BackSide,
    envMapIntensity: 1.25,
  });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), [
    wallMaterial,
    wallMaterial,
    new THREE.MeshStandardMaterial({ color: '#f6f1ea', side: THREE.BackSide }),
    new THREE.MeshBasicMaterial({ visible: false }),
    wallMaterial,
    wallMaterial,
  ]);
  walls.position.y = height / 2;
  walls.receiveShadow = true;
  room.add(walls);
  const skirtingMaterial = new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.5 });
  const skirting = SKIRTING_HEIGHT * unitsPerMeter;
  const thickness = 0.02 * unitsPerMeter;
  for (const [x, z, w, d] of [
    [0, -depth / 2 + thickness / 2, width, thickness],
    [0, depth / 2 - thickness / 2, width, thickness],
    [-width / 2 + thickness / 2, 0, thickness, depth],
    [width / 2 - thickness / 2, 0, thickness, depth],
  ]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, skirting, d), skirtingMaterial);
    board.position.set(x, skirting / 2, z);
    board.receiveShadow = true;
    room.add(board);
  }
  const fill = new THREE.HemisphereLight('#fff7ec', '#9c7a58', 0.45);
  fill.position.set(0, height, 0);
  room.add(fill);
  return room;
}
