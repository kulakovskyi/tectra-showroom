import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  buildRoom,
  daylight,
  loadSurface,
  ROOM_FLOOR,
  ROOM_LIGHT,
  ROOM_WALL,
  SceneHost,
  sunColor,
  sunDirection,
} from '@showroom-engine/scene';
import { WINDOW_FRAGMENT, WINDOW_VERTEX } from '../data/focus-glsl.data';
import { DESK_AT, DESK_METERS, FOCUS_ROOM, LAMP_COLOR, PROPS, RAIN_SKY, SILL_PLANTS, SILL_SLOTS } from '../data/focus.data';
import { RoomProp } from '../types/focus.interface';

/** A quiet room for deep work: rain on the window, a desk lamp, light that follows the hour and plants that grow on the sill. */
export class FocusScene extends SceneHost {
  private controls: OrbitControls;
  private readonly sun = new THREE.DirectionalLight('#fff6ea', 1.2);
  private readonly lamp = new THREE.PointLight(LAMP_COLOR, 0, 6, 1.6);
  private readonly windowUniforms = {
    uTime: { value: 0 },
    uRain: { value: 0.8 },
    uTop: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uCity: { value: 0 },
  };
  private readonly plants: THREE.Group[] = [];
  private sill = { y: 0, z: 0 };
  private hour = 15;
  private lampOn = true;
  private focusing = false;

  constructor() {
    super({ fov: 46 });
    this.scene.background = new THREE.Color('#15120f');
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 8;
    this.sun.shadow.blurSamples = 12;
    this.sun.shadow.bias = -0.0005;
    Object.assign(this.sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
    this.scene.add(this.sun, this.sun.target, this.lamp);
    this.camera.position.set(1.25, 1.5, 1.55);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(-0.15, 1.0, -1.25);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 3.6;
    this.controls.minAzimuthAngle = -0.7;
    this.controls.maxAzimuthAngle = 0.9;
    this.controls.minPolarAngle = 0.9;
    this.controls.maxPolarAngle = 1.62;
  }

  async init(): Promise<void> {
    const [environment, floor, wall] = await Promise.all([
      this.environment(ROOM_LIGHT),
      loadSurface(ROOM_FLOOR, this.renderer),
      loadSurface(ROOM_WALL, this.renderer),
    ]);
    this.scene.environment = environment;
    const room = buildRoom(FOCUS_ROOM, floor, wall, '#d9cbb8');
    this.scene.add(room.group);
    if (room.window) {
      room.window.material = new THREE.ShaderMaterial({
        vertexShader: WINDOW_VERTEX,
        fragmentShader: WINDOW_FRAGMENT,
        uniforms: this.windowUniforms,
      });
    }
    this.sill = { y: FOCUS_ROOM.window.sill, z: -FOCUS_ROOM.depth / 2 + 0.1 };
    const desk = await this.place({ url: 'models/desk.glb', meters: DESK_METERS, at: DESK_AT, turn: 0 }, 0);
    const deskTop = new THREE.Box3().setFromObject(desk).max.y;
    await Promise.all(PROPS.map((prop) => this.place(prop, prop.onDesk ? deskTop : 0)));
    const lampProp = PROPS.find((prop) => prop.url.includes('desk-lamp'));
    if (lampProp) this.lamp.position.set(lampProp.at[0] - 0.12, deskTop + 0.42, lampProp.at[2] + 0.1);
    this.setHour(this.hour);
  }

  setHour(hour: number): void {
    this.hour = hour;
    const day = daylight(hour);
    sunDirection(hour, this.sun.position).multiplyScalar(10);
    this.sun.position.z = -Math.abs(this.sun.position.z) - 6;
    sunColor(hour, this.sun.color);
    this.sun.intensity = 0.1 + day * 1.6 * (1 - this.windowUniforms.uRain.value * 0.45);
    this.scene.environmentIntensity = 0.12 + day * 0.45;
    const palette = day > 0.6 ? RAIN_SKY.day : day > 0.12 ? RAIN_SKY.dusk : RAIN_SKY.night;
    this.windowUniforms.uTop.value.set(palette[0]);
    this.windowUniforms.uBottom.value.set(palette[1]);
    this.windowUniforms.uCity.value = 1 - day;
    this.updateLamp();
  }

  setRain(amount: number): void {
    this.windowUniforms.uRain.value = amount;
    this.setHour(this.hour);
  }

  setLamp(on: boolean): void {
    this.lampOn = on;
    this.updateLamp();
  }

  setFocusing(on: boolean): void {
    this.focusing = on;
    this.updateLamp();
  }

  async setPlants(count: number): Promise<void> {
    const wanted = Math.min(count, SILL_SLOTS);
    while (this.plants.length > wanted) {
      const plant = this.plants.pop();
      if (plant) this.scene.remove(plant);
    }
    while (this.plants.length < wanted) {
      const index = this.plants.length;
      const holder = new THREE.Group();
      this.plants.push(holder);
      const model = await this.model(SILL_PLANTS[index % SILL_PLANTS.length]);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const scale = (index % 2 === 0 ? 0.2 : 0.3) / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(scale);
      const center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      holder.add(model);
      const span = FOCUS_ROOM.window.width - 0.3;
      holder.position.set(-span / 2 + (span / (SILL_SLOTS - 1)) * index, this.sill.y, this.sill.z);
      holder.rotation.y = index * 1.3;
      holder.scale.setScalar(0.001);
      holder.userData['grow'] = 0;
      this.scene.add(holder);
    }
  }

  override dispose(): void {
    this.controls.dispose();
    super.dispose();
  }

  protected update(dt: number, time: number): void {
    this.windowUniforms.uTime.value = time;
    for (const plant of this.plants) {
      const grow = plant.userData['grow'] as number | undefined;
      if (grow === undefined) continue;
      const next = Math.min(1, grow + dt * 0.9);
      const eased = 1 + 2.2 * Math.pow(next - 1, 3) + 1.2 * Math.pow(next - 1, 2);
      plant.scale.setScalar(Math.max(0.001, eased));
      if (next >= 1) delete plant.userData['grow'];
      else plant.userData['grow'] = next;
    }
    this.lamp.intensity += (this.lampTarget() - this.lamp.intensity) * Math.min(1, dt * 4);
    this.controls.update(dt);
  }

  private lampTarget(): number {
    if (!this.lampOn) return 0;
    return (this.focusing ? 2.6 : 1.6) + (1 - daylight(this.hour)) * 1.6;
  }

  private updateLamp(): void {
    this.lamp.color.set(this.focusing ? '#ffd9a0' : '#ffc57a');
  }

  private async place(prop: RoomProp, base: number): Promise<THREE.Group> {
    const model = await this.model(prop.url);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = prop.meters / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    const holder = new THREE.Group();
    holder.add(model);
    holder.position.set(prop.at[0], base + prop.at[1], prop.at[2]);
    holder.rotation.y = THREE.MathUtils.degToRad(prop.turn);
    this.scene.add(holder);
    return holder;
  }
}
