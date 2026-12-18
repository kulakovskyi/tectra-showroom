import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  buildRoom,
  daylight,
  loadSurface,
  ROOM_FLOOR,
  ROOM_LIGHT,
  ROOM_WALL,
  RoomShell,
  SceneHost,
  sunColor,
  sunDirection,
  Surface,
} from '@showroom-engine/scene';
import {
  EYE_HEIGHT,
  LOOK_SPEED,
  NIGHT_LAMP,
  ROOM_HEIGHT,
  SELECT_COLOR,
  SMALL_METERS,
  WALK_SPEED,
  WALL_MARGIN,
  WINDOW_SPEC,
} from '../data/planner.data';
import { PlacedPiece, PlannerEvents, PlannerView, WalkKeys } from '../types/planner.interface';

interface LivePiece {
  piece: PlacedPiece;
  root: THREE.Group;
  footprint: number;
  small: boolean;
}

/** A furnished room you can edit: place, drag and turn pieces, light it for any hour and walk through it. */
export class PlannerScene extends SceneHost {
  private controls!: OrbitControls;
  private room: RoomShell | null = null;
  private surfaces: { floor: Surface; wall: Surface } | null = null;
  private readonly sun = new THREE.DirectionalLight('#fff6ea', 1.4);
  private readonly lamp = new THREE.PointLight(NIGHT_LAMP, 0, 12, 1.4);
  private readonly pieces = new Map<string, LivePiece>();
  private readonly ring: THREE.Mesh;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly probe = new THREE.Raycaster();
  private readonly probeFrom = new THREE.Vector3();
  private readonly floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private selected: string | null = null;
  private dragging: { key: string; offset: THREE.Vector3 } | null = null;
  private size = { width: 5, depth: 4 };
  private view: PlannerView = 'orbit';
  private keys: WalkKeys = { forward: false, back: false, left: false, right: false };
  private yaw = 0;
  private pitch = 0;
  private looking: { x: number; y: number } | null = null;
  private hour = 14;
  private events: Partial<PlannerEvents> = {};

  constructor() {
    super({ fov: 50 });
    this.scene.background = new THREE.Color('#1b1714');
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 6;
    this.sun.shadow.blurSamples = 12;
    this.sun.shadow.bias = -0.0005;
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
    this.lamp.position.set(0, ROOM_HEIGHT - 0.3, 0);
    this.scene.add(this.sun, this.sun.target, this.lamp);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: SELECT_COLOR, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.ring.position.y = 0.012;
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.camera.position.set(4.2, 5.4, 6.4);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 16;
    this.controls.target.set(0, 0.6, 0);
    this.canvas.addEventListener('pointerdown', this.down);
    this.canvas.addEventListener('pointermove', this.move);
    this.canvas.addEventListener('pointerup', this.up);
    this.canvas.addEventListener('pointercancel', this.up);
  }

  async init(events: Partial<PlannerEvents>): Promise<void> {
    this.events = events;
    const [environment, floor, wall] = await Promise.all([
      this.environment(ROOM_LIGHT),
      loadSurface(ROOM_FLOOR, this.renderer),
      loadSurface(ROOM_WALL, this.renderer),
    ]);
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.6;
    this.surfaces = { floor, wall };
    this.rebuildRoom();
    this.setHour(this.hour);
  }

  setRoom(width: number, depth: number): void {
    this.size = { width, depth };
    this.rebuildRoom();
    for (const live of this.pieces.values()) this.clampPiece(live);
  }

  setHour(hour: number): void {
    this.hour = hour;
    const day = daylight(hour);
    sunDirection(hour, this.sun.position).multiplyScalar(12);
    this.sun.position.z = -Math.abs(this.sun.position.z) - 4;
    sunColor(hour, this.sun.color);
    this.sun.intensity = 0.15 + day * 2.4;
    this.lamp.intensity = (1 - day) * 9;
    this.scene.environmentIntensity = 0.18 + day * 0.55;
    const glass = this.room?.window?.material as THREE.MeshBasicMaterial | undefined;
    glass?.color.set(day > 0.5 ? '#cfe3f5' : day > 0.1 ? '#f2b07a' : '#1d2742');
  }

  setView(view: PlannerView): void {
    this.view = view;
    this.controls.enabled = view === 'orbit';
    if (view === 'walk') {
      this.camera.position.set(0, EYE_HEIGHT, this.size.depth / 2 - 0.6);
      this.yaw = 0;
      this.pitch = -0.08;
      this.select(null);
    } else {
      this.camera.position.set(this.size.width * 0.8, Math.max(this.size.width, this.size.depth) * 1.05, this.size.depth * 1.5);
      this.controls.target.set(0, 0.6, 0);
    }
  }

  setKeys(keys: WalkKeys): void {
    this.keys = keys;
  }

  async add(piece: PlacedPiece): Promise<void> {
    const root = new THREE.Group();
    const model = await this.model(piece.url);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = piece.meters / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.add(model);
    root.userData['key'] = piece.key;
    const live: LivePiece = {
      piece: { ...piece },
      root,
      footprint: (Math.max(size.x, size.z) * scale) / 2,
      small: piece.meters <= SMALL_METERS,
    };
    this.pieces.set(piece.key, live);
    this.scene.add(root);
    this.place(live);
    this.settleAll();
    root.scale.setScalar(0.001);
    live.root.userData['grow'] = 0;
  }

  update(dt: number): void {
    for (const live of this.pieces.values()) {
      const grow = live.root.userData['grow'] as number | undefined;
      if (grow === undefined) continue;
      const next = Math.min(1, grow + dt * 3.2);
      const eased = 1 + 2.2 * Math.pow(next - 1, 3) + 1.2 * Math.pow(next - 1, 2);
      live.root.scale.setScalar(Math.max(0.001, eased));
      if (next >= 1) delete live.root.userData['grow'];
      else live.root.userData['grow'] = next;
    }
    if (this.selected) {
      const live = this.pieces.get(this.selected);
      if (live) {
        this.ring.position.set(live.root.position.x, live.root.position.y + 0.012, live.root.position.z);
        this.ring.scale.setScalar(live.footprint + 0.12);
      }
    }
    if (this.view === 'walk') this.walk(dt);
    else this.controls.update(dt);
  }

  turn(key: string, degrees: number): void {
    const live = this.pieces.get(key);
    if (!live) return;
    live.piece.turn = (live.piece.turn + degrees + 360) % 360;
    this.place(live);
    this.settleAll();
  }

  remove(key: string): void {
    const live = this.pieces.get(key);
    if (!live) return;
    this.scene.remove(live.root);
    this.pieces.delete(key);
    this.settleAll();
    if (this.selected === key) this.select(null);
  }

  clear(): void {
    for (const key of [...this.pieces.keys()]) this.remove(key);
  }

  select(key: string | null): void {
    this.selected = key;
    this.ring.visible = !!key;
    this.events.select?.(key);
  }

  override dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
    this.controls.dispose();
    super.dispose();
  }

  private rebuildRoom(): void {
    if (!this.surfaces) return;
    if (this.room) this.scene.remove(this.room.group);
    this.room = buildRoom(
      { width: this.size.width, depth: this.size.depth, height: ROOM_HEIGHT, window: WINDOW_SPEC },
      this.surfaces.floor,
      this.surfaces.wall,
    );
    this.scene.add(this.room.group);
    this.setHour(this.hour);
  }

  private settleAll(): void {
    for (const live of this.pieces.values()) if (live.small) this.settle(live);
  }

  private settle(live: LivePiece): void {
    const others = [...this.pieces.values()].filter((other) => other !== live && !other.small).map((other) => other.root);
    let top = 0;
    if (others.length) {
      for (const [dx, dz] of [
        [0, 0],
        [0.06, 0],
        [-0.06, 0],
        [0, 0.06],
        [0, -0.06],
      ]) {
        this.probeFrom.set(live.root.position.x + dx, 6, live.root.position.z + dz);
        this.probe.set(this.probeFrom, new THREE.Vector3(0, -1, 0));
        const hit = this.probe.intersectObjects(others, true)[0];
        if (hit && hit.point.y < 1.6) top = Math.max(top, hit.point.y);
      }
    }
    live.root.position.y = top;
  }

  private place(live: LivePiece): void {
    this.clampPiece(live);
    live.root.position.x = live.piece.x;
    live.root.position.z = live.piece.z;
    live.root.rotation.y = THREE.MathUtils.degToRad(live.piece.turn);
  }

  private clampPiece(live: LivePiece): void {
    const limitX = Math.max(0, this.size.width / 2 - live.footprint * 0.7);
    const limitZ = Math.max(0, this.size.depth / 2 - live.footprint * 0.7);
    live.piece.x = THREE.MathUtils.clamp(live.piece.x, -limitX, limitX);
    live.piece.z = THREE.MathUtils.clamp(live.piece.z, -limitZ, limitZ);
    live.root.position.x = live.piece.x;
    live.root.position.z = live.piece.z;
  }

  private walk(dt: number): void {
    const forward = (this.keys.forward ? 1 : 0) - (this.keys.back ? 1 : 0);
    const side = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const direction = new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, Math.sin(this.yaw));
    this.camera.position.addScaledVector(direction, forward * WALK_SPEED * dt).addScaledVector(right, side * WALK_SPEED * dt);
    this.camera.position.x = THREE.MathUtils.clamp(
      this.camera.position.x,
      -this.size.width / 2 + WALL_MARGIN,
      this.size.width / 2 - WALL_MARGIN,
    );
    this.camera.position.z = THREE.MathUtils.clamp(
      this.camera.position.z,
      -this.size.depth / 2 + WALL_MARGIN,
      this.size.depth / 2 - WALL_MARGIN,
    );
    this.camera.position.y = EYE_HEIGHT;
    this.camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ');
  }

  private hit(event: PointerEvent): { key: string | null; point: THREE.Vector3 | null } {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const roots = [...this.pieces.values()].map((live) => live.root);
    const found = this.raycaster.intersectObjects(roots, true)[0];
    let key: string | null = null;
    for (let object: THREE.Object3D | null = found?.object ?? null; object; object = object.parent) {
      if (object.userData['key']) {
        key = object.userData['key'] as string;
        break;
      }
    }
    const point = this.raycaster.ray.intersectPlane(this.floorPlane, new THREE.Vector3());
    return { key, point };
  }

  private down = (event: PointerEvent): void => {
    if (this.view === 'walk') {
      this.looking = { x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
      return;
    }
    const { key, point } = this.hit(event);
    if (key && point) {
      const live = this.pieces.get(key);
      if (!live) return;
      this.select(key);
      this.dragging = { key, offset: live.root.position.clone().sub(point) };
      this.controls.enabled = false;
      this.canvas.setPointerCapture(event.pointerId);
    } else this.select(null);
  };

  private move = (event: PointerEvent): void => {
    if (this.looking) {
      this.yaw += (event.clientX - this.looking.x) * LOOK_SPEED;
      this.pitch = THREE.MathUtils.clamp(this.pitch - (event.clientY - this.looking.y) * LOOK_SPEED, -1.2, 1.2);
      this.looking = { x: event.clientX, y: event.clientY };
      return;
    }
    if (!this.dragging) {
      if (this.view === 'orbit') this.canvas.style.cursor = this.hit(event).key ? 'grab' : '';
      return;
    }
    const { point } = this.hit(event);
    const live = this.pieces.get(this.dragging.key);
    if (!point || !live) return;
    live.piece.x = point.x + this.dragging.offset.x;
    live.piece.z = point.z + this.dragging.offset.z;
    this.clampPiece(live);
    if (live.small) this.settle(live);
    this.canvas.style.cursor = 'grabbing';
  };

  private up = (event: PointerEvent): void => {
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    this.looking = null;
    if (!this.dragging) return;
    const live = this.pieces.get(this.dragging.key);
    if (live) this.events.move?.(live.piece.key, live.piece.x, live.piece.z);
    this.settleAll();
    this.dragging = null;
    this.controls.enabled = this.view === 'orbit';
    this.canvas.style.cursor = '';
  };
}
