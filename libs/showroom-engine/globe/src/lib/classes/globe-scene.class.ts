import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SceneHost } from '@showroom-engine/scene';
import { ATMOSPHERE_FRAGMENT, CLOUD_FRAGMENT, EARTH_FRAGMENT, EARTH_VERTEX } from '../data/globe-glsl.data';
import {
  ATMOSPHERE_SCALE,
  CLOUD_LIFT,
  EARTH_DAY,
  EARTH_NIGHT,
  EARTH_RADIUS_KM,
  FLY_SECONDS,
  FOCUS_DISTANCE,
  HOME_DISTANCE,
  STAR_COUNT,
} from '../data/globe.data';
import { geoToVector, subsolarPoint } from '../functions/geo.function';
import { GeoPoint, GlobeCity, GlobeEvents, GlobeLayers } from '../types/globe.interface';

/** The Earth right now: real day and night, city lights, moving clouds, cities to pick and the space station on its orbit. */
export class GlobeScene extends SceneHost {
  private controls: OrbitControls;
  private readonly sun = new THREE.Vector3(1, 0, 0);
  private readonly earthUniforms = {
    uDay: { value: null as THREE.Texture | null },
    uNight: { value: null as THREE.Texture | null },
    uSun: { value: this.sun },
    uLights: { value: 1 },
  };
  private readonly cloudUniforms = { uSun: { value: this.sun }, uTime: { value: 0 } };
  private readonly clouds: THREE.Mesh;
  private readonly cities = new THREE.Group();
  private readonly station = new THREE.Group();
  private readonly orbit: THREE.Line;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private fly: { from: THREE.Vector3; to: THREE.Vector3; time: number } | null = null;
  private moment = new Date();
  private events: Partial<GlobeEvents> = {};
  private pressed: { x: number; y: number } | null = null;
  private selected: string | null = null;

  constructor() {
    super({ fov: 35, near: 0.01, far: 200, shadows: false });
    this.scene.background = new THREE.Color('#05070d');
    const segments = 160;
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, segments, segments / 2),
      new THREE.ShaderMaterial({ vertexShader: EARTH_VERTEX, fragmentShader: EARTH_FRAGMENT, uniforms: this.earthUniforms }),
    );
    earth.name = 'earth';
    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(CLOUD_LIFT, segments, segments / 2),
      new THREE.ShaderMaterial({
        vertexShader: EARTH_VERTEX,
        fragmentShader: CLOUD_FRAGMENT,
        uniforms: this.cloudUniforms,
        transparent: true,
        depthWrite: false,
      }),
    );
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(ATMOSPHERE_SCALE, 96, 48),
      new THREE.ShaderMaterial({
        vertexShader: EARTH_VERTEX,
        fragmentShader: ATMOSPHERE_FRAGMENT,
        uniforms: { uSun: { value: this.sun } },
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(earth, this.clouds, atmosphere, this.stars(), this.cities, this.station);
    this.orbit = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: '#7fd1ff', transparent: true, opacity: 0.55 }),
    );
    this.scene.add(this.orbit);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#7fd1ff', transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.station.add(marker, halo);
    this.station.visible = false;
    this.camera.position.set(0, 0.6, HOME_DISTANCE);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 7;
    this.controls.rotateSpeed = 0.5;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener('start', () => {
      this.controls.autoRotate = false;
      this.fly = null;
    });
    this.canvas.addEventListener('pointerdown', this.down);
    this.canvas.addEventListener('pointerup', this.up);
  }

  async init(events: Partial<GlobeEvents>): Promise<void> {
    this.events = events;
    const loader = new THREE.TextureLoader();
    const [day, night] = await Promise.all([loader.loadAsync(EARTH_DAY), loader.loadAsync(EARTH_NIGHT)]);
    for (const texture of [day, night]) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    }
    this.earthUniforms.uDay.value = day;
    this.earthUniforms.uNight.value = night;
    this.setMoment(new Date());
  }

  setMoment(date: Date): void {
    this.moment = date;
    geoToVector(subsolarPoint(date), 1, this.sun).normalize();
  }

  setLayers(layers: GlobeLayers): void {
    this.clouds.visible = layers.clouds;
    this.earthUniforms.uLights.value = layers.lights ? 1 : 0;
    this.station.visible = layers.station && this.station.userData['known'] === true;
    this.orbit.visible = layers.station;
  }

  setCities(cities: GlobeCity[]): void {
    this.cities.clear();
    for (const city of cities) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd28a' }));
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.011, 0.015, 32),
        new THREE.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
      );
      const group = new THREE.Group();
      group.add(dot, ring);
      geoToVector(city, 1.003, group.position);
      group.lookAt(group.position.clone().multiplyScalar(2));
      group.userData['city'] = city.id;
      this.cities.add(group);
    }
  }

  focus(point: GeoPoint, id: string | null = null): void {
    this.selected = id;
    this.controls.autoRotate = false;
    const distance = this.camera.position.length();
    const to = geoToVector(point, Math.min(distance, FOCUS_DISTANCE));
    to.y += 0.15;
    to.setLength(Math.min(distance, FOCUS_DISTANCE));
    this.fly = { from: this.camera.position.clone(), to, time: 0 };
  }

  setStation(now: GeoPoint & { altitude: number }, path: GeoPoint[]): void {
    const radius = 1 + now.altitude / EARTH_RADIUS_KM;
    geoToVector(now, radius, this.station.position);
    this.station.userData['known'] = true;
    this.station.visible = this.orbit.visible;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = geoToVector(path[i], radius);
      const b = geoToVector(path[i + 1], radius);
      for (let step = 0; step < 12; step++)
        points.push(
          a
            .clone()
            .lerp(b, step / 12)
            .setLength(radius),
        );
    }
    if (path.length) points.push(geoToVector(path[path.length - 1], radius));
    this.orbit.geometry.dispose();
    this.orbit.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }

  override dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointerup', this.up);
    this.controls.dispose();
    super.dispose();
  }

  protected update(dt: number, time: number): void {
    this.cloudUniforms.uTime.value = time;
    this.clouds.rotation.y += dt * 0.004;
    const pulse = 1 + Math.sin(time * 3) * 0.18;
    for (const group of this.cities.children) {
      const ring = group.children[1];
      const selected = group.userData['city'] === this.selected;
      ring.scale.setScalar(selected ? pulse * 1.8 : pulse);
      ((ring as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(selected ? '#ff9a52' : '#ffd28a');
    }
    const halo = this.station.children[1];
    halo.scale.setScalar(1 + Math.sin(time * 4) * 0.25);
    if (this.fly) {
      this.fly.time = Math.min(1, this.fly.time + dt / FLY_SECONDS);
      const t = this.fly.time < 0.5 ? 4 * this.fly.time ** 3 : 1 - Math.pow(-2 * this.fly.time + 2, 3) / 2;
      const from = this.fly.from.clone().normalize();
      const to = this.fly.to.clone().normalize();
      const length = THREE.MathUtils.lerp(this.fly.from.length(), this.fly.to.length(), t) + Math.sin(t * Math.PI) * 0.6;
      this.camera.position.copy(from.lerp(to, t).normalize().multiplyScalar(length));
      if (this.fly.time >= 1) this.fly = null;
    }
    this.controls.update(dt);
  }

  private stars(): THREE.Points {
    const positions = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      const direction = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
        .normalize()
        .multiplyScalar(60 + Math.random() * 40);
      positions.set([direction.x, direction.y, direction.z], i * 3);
      sizes[i] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: '#cfd8ff', size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.85 }),
    );
  }

  private down = (event: PointerEvent): void => {
    this.pressed = { x: event.clientX, y: event.clientY };
  };

  private up = (event: PointerEvent): void => {
    if (!this.pressed || Math.hypot(event.clientX - this.pressed.x, event.clientY - this.pressed.y) > 5) return;
    this.pressed = null;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.params.Points = { threshold: 0 };
    const hit = this.raycaster.intersectObjects(this.cities.children, true)[0];
    let id: string | null = null;
    for (let object: THREE.Object3D | null = hit?.object ?? null; object; object = object.parent) {
      if (object.userData['city']) {
        id = object.userData['city'] as string;
        break;
      }
    }
    if (id) this.events.pick?.(id);
  };
}
