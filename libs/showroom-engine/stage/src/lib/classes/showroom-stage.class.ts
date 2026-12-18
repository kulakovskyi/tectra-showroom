import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  AUTO_ROTATE_SPEED,
  DEFAULT_STAGE,
  HotspotSpec,
  LookItem,
  LookShot,
  lookFor,
  PODIUM_HEIGHT,
  PODIUM_RADIUS,
  PRODUCT_SIZE,
  ProductLook,
  ScreenPoint,
  StageFraming,
  StageMode,
  StageOptions,
  SWAP_SECONDS,
  UNITS_PER_METER,
} from '@showroom-engine/core';
import { BACKDROP_FRAGMENT, BACKDROP_VERTEX } from '../data/backdrop-glsl.data';
import {
  CAMERA_FOV,
  FLOOR_REPEAT,
  FOCUS_SECONDS,
  HOTSPOT_LIFT,
  IDLE_RESUME_SECONDS,
  LOOK_EASE,
  MEASURE_ZOOM,
  ROOM_BACKGROUND,
  ROOM_DECOR,
  SHADOW_SIZE,
  SNAPSHOT_MARGIN,
  SWAP_IN_FROM,
  SWAP_OUT,
  WALL_REPEAT,
} from '../data/stage-tuning.data';
import { buildRoom, loadSurface } from '../functions/room.function';
import { lookTarget, makeRecolorable } from '../functions/recolor-material.function';
import { RoomSet, StagedProduct } from '../types/stage-internal.interface';

/** A photo studio for one product at a time: soft studio light from an HDRI, a podium with a soft shadow, an orbit camera that turns by itself, smooth swaps between products and live recolouring. */
export class ShowroomStage {
  readonly canvas: HTMLCanvasElement;
  private readonly options: StageOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.05, 200);
  private readonly controls: OrbitControls;
  private readonly holder = new THREE.Group();
  private readonly light = new THREE.DirectionalLight('#ffffff', 1.6);
  private readonly backdrop: THREE.ShaderMaterial;
  private readonly podium: THREE.MeshPhysicalMaterial;
  private readonly loader: GLTFLoader;
  private readonly models = new Map<string, Promise<GLTF>>();
  private readonly timer = new THREE.Timer();
  private current: StagedProduct | null = null;
  private leaving: StagedProduct | null = null;
  private swapTime = 1;
  private hotspots: HotspotSpec[] = [];
  private anchors: THREE.Vector3[] = [];
  private host: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frame = 0;
  private running = false;
  private idle = 0;
  private focus: { from: THREE.Vector3; to: THREE.Vector3; time: number } | null = null;
  private environment: THREE.Texture | null = null;
  private framing: StageFraming = { x: 0, y: 0, distance: 1 };
  private sky: THREE.Mesh | null = null;
  private podiumMesh: THREE.Mesh | null = null;
  private room: RoomSet | null = null;
  private studioFloor: THREE.Mesh | null = null;
  private mode: StageMode = 'studio';
  private realSize = 1;
  private measureZoom = 1;
  private readonly dimensions = new THREE.Group();
  private dimensionLabels: { at: THREE.Vector3; text: string }[] = [];

  constructor(options: Partial<StageOptions> = {}) {
    this.options = { ...DEFAULT_STAGE, ...options };
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'shw-stage-canvas';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;

    this.backdrop = new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERTEX,
      fragmentShader: BACKDROP_FRAGMENT,
      uniforms: {
        uTop: { value: new THREE.Color(this.options.backdrop[0]) },
        uBottom: { value: new THREE.Color(this.options.backdrop[1]) },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), this.backdrop);
    sky.renderOrder = -1;
    this.sky = sky;

    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
    floor.receiveShadow = true;

    this.podium = new THREE.MeshPhysicalMaterial({ color: this.options.podium, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const profile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(PODIUM_RADIUS - 0.02, 0),
      new THREE.Vector2(PODIUM_RADIUS, 0.02),
      new THREE.Vector2(PODIUM_RADIUS, PODIUM_HEIGHT - 0.02),
      new THREE.Vector2(PODIUM_RADIUS - 0.02, PODIUM_HEIGHT),
      new THREE.Vector2(0, PODIUM_HEIGHT),
    ];
    const podium = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), this.podium);
    this.podiumMesh = podium;
    podium.receiveShadow = true;
    podium.castShadow = true;

    this.light.position.set(2.6, 6, 3.4);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    this.light.shadow.radius = 9;
    this.light.shadow.blurSamples = 16;
    this.light.shadow.bias = -0.0004;
    Object.assign(this.light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });

    this.studioFloor = floor;
    this.holder.position.y = PODIUM_HEIGHT;
    this.scene.add(sky, floor, podium, this.light, this.holder);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.enabled = this.options.interactive;
    this.controls.autoRotate = this.options.autoRotate;
    this.controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.addEventListener('start', () => {
      this.idle = 0;
      this.focus = null;
      this.controls.autoRotate = false;
    });
    this.camera.position.set(3.4, 1.9, 4.6);

    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
  }

  async init(): Promise<void> {
    this.holder.add(this.dimensions);
    const hdr = await new HDRLoader().loadAsync(this.options.environment);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromEquirectangular(hdr).texture;
    pmrem.dispose();
    hdr.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.9;
  }

  attach(host: HTMLElement): void {
    this.host = host;
    host.appendChild(this.canvas);
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    if (!this.running) {
      this.running = true;
      this.timer.reset();
      this.frame = requestAnimationFrame(this.loop);
    }
  }

  detach(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.canvas.remove();
    this.host = null;
  }

  setBackdrop(top: string, bottom: string, podium?: string): void {
    this.backdrop.uniforms['uTop'].value.set(top);
    this.backdrop.uniforms['uBottom'].value.set(bottom);
    if (podium) this.podium.color.set(podium);
  }

  setInteractive(interactive: boolean, zoom = interactive, autoRotate = this.options.autoRotate): void {
    this.controls.enabled = interactive;
    this.controls.enableZoom = zoom;
    this.canvas.style.touchAction = zoom ? 'none' : 'pan-y';
    this.options.autoRotate = autoRotate;
    this.controls.autoRotate = autoRotate;
  }

  setFraming(framing: Partial<StageFraming>): void {
    const distanceChanged = framing.distance !== undefined && framing.distance !== this.framing.distance;
    this.framing = { ...this.framing, ...framing };
    this.resize();
    if (distanceChanged && this.current) this.frameCamera(this.current);
  }

  async show(url: string, look: ProductLook = {}, hotspots: HotspotSpec[] = []): Promise<void> {
    if (this.current?.url === url) {
      this.setLook(look, true);
      this.hotspots = hotspots;
      this.anchors = this.snapHotspots(this.current, hotspots);
      return;
    }
    const staged = this.stage(await this.load(url));
    staged.url = url;
    this.hotspots = hotspots;
    this.anchors = this.snapHotspots(staged, hotspots);
    this.dimensions.clear();
    this.dimensionLabels = [];
    this.measureZoom = 1;
    if (this.leaving) this.holder.remove(this.leaving.root);
    this.leaving = this.current;
    this.current = staged;
    this.applyLook(staged, look, true);
    this.holder.add(staged.root);
    this.swapTime = this.leaving ? 0 : SWAP_IN_FROM;
    this.frameCamera(staged);
  }

  setLook(look: ProductLook, instant = false): void {
    if (this.current) this.applyLook(this.current, look, instant);
  }

  async setMode(mode: StageMode, realSize = this.realSize): Promise<void> {
    this.realSize = realSize;
    if (mode === 'room' && !this.room) this.room = await this.loadRoom();
    this.mode = mode;
    const room = mode === 'room' && this.room;
    if (this.sky) this.sky.visible = !room;
    if (this.podiumMesh) this.podiumMesh.visible = !room;
    if (this.studioFloor) this.studioFloor.visible = !room;
    if (this.room) this.room.group.visible = !!room;
    const reach = room ? 8 : 3;
    Object.assign(this.light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: room ? 30 : 14 });
    this.light.shadow.camera.updateProjectionMatrix();
    this.light.position.set(room ? 5 : 2.6, room ? 9 : 6, room ? 4 : 3.4);
    this.scene.background = room ? new THREE.Color(ROOM_BACKGROUND) : null;
    this.scene.environment = room ? this.room!.environment : this.environment;
    this.scene.environmentIntensity = room ? 1 : 0.9;
    this.holder.position.y = room ? 0 : PODIUM_HEIGHT;
    this.holder.scale.setScalar(room ? (realSize * UNITS_PER_METER) / PRODUCT_SIZE : 1);
    this.light.intensity = room ? 0.85 : 1.6;
    if (this.current) this.frameCamera(this.current);
  }

  setDimensions(size: [number, number, number] | null): void {
    this.dimensions.clear();
    this.dimensionLabels = [];
    const zoom = size ? MEASURE_ZOOM : 1;
    if (zoom !== this.measureZoom && this.current) {
      this.measureZoom = zoom;
      this.frameCamera(this.current);
    }
    this.measureZoom = zoom;
    if (!size || !this.current) return;
    const box = this.current.box;
    const gap = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.08;
    const material = new THREE.LineBasicMaterial({ color: '#1f1b16', transparent: true, opacity: 0.75, depthTest: false });
    const tick = gap * 0.35;
    const segment = (from: THREE.Vector3, to: THREE.Vector3, across: THREE.Vector3) => {
      const points = [
        from,
        to,
        from.clone().addScaledVector(across, tick),
        from.clone().addScaledVector(across, -tick),
        to.clone().addScaledVector(across, tick),
        to.clone().addScaledVector(across, -tick),
      ];
      const geometry = new THREE.BufferGeometry().setFromPoints([points[0], points[1], points[2], points[3], points[4], points[5]]);
      geometry.setIndex([0, 1, 2, 3, 4, 5]);
      const lines = new THREE.LineSegments(geometry, material);
      lines.renderOrder = 10;
      this.dimensions.add(lines);
    };
    const y = 0.01;
    const front = box.max.z + gap;
    const right = box.max.x + gap;
    segment(new THREE.Vector3(box.min.x, y, front), new THREE.Vector3(box.max.x, y, front), new THREE.Vector3(0, 0, 1));
    segment(new THREE.Vector3(right, y, box.min.z), new THREE.Vector3(right, y, box.max.z), new THREE.Vector3(1, 0, 0));
    segment(new THREE.Vector3(right, 0, front), new THREE.Vector3(right, box.max.y, front), new THREE.Vector3(1, 0, 0));
    this.dimensionLabels = [
      { at: new THREE.Vector3((box.min.x + box.max.x) / 2, y, front), text: `W ${size[0]} cm` },
      { at: new THREE.Vector3(right, y, (box.min.z + box.max.z) / 2), text: `D ${size[1]} cm` },
      { at: new THREE.Vector3(right, box.max.y / 2, front), text: `H ${size[2]} cm` },
    ];
  }

  dimensionPoints(): (ScreenPoint & { text: string })[] {
    if (!this.dimensionLabels.length) return [];
    this.holder.updateMatrixWorld(true);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    return this.dimensionLabels.map((label) => {
      const projected = this.holder.localToWorld(label.at.clone()).project(this.camera);
      return {
        x: ((projected.x + 1) / 2) * width,
        y: ((1 - projected.y) / 2) * height,
        visible: this.swapTime >= 1 && projected.z < 1,
        text: label.text,
      };
    });
  }

  hotspotPoints(): ScreenPoint[] {
    if (!this.current) return [];
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const toCamera = this.camera.position.clone().sub(this.controls.target).normalize();
    return this.hotspots.map((hotspot) => {
      const world = this.hotspotWorld(hotspot);
      const facing = world.clone().sub(this.controls.target).setY(0).normalize().dot(toCamera.clone().setY(0).normalize());
      const projected = world.project(this.camera);
      return {
        x: ((projected.x + 1) / 2) * width,
        y: ((1 - projected.y) / 2) * height,
        visible: this.swapTime >= 1 && facing > -0.15 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1,
      };
    });
  }

  focusHotspot(index: number): void {
    const hotspot = this.hotspots[index];
    if (!hotspot || !this.current) return;
    const world = this.hotspotWorld(hotspot);
    const distance = this.camera.position.distanceTo(this.controls.target);
    const direction = world.clone().sub(this.controls.target).setY(0);
    if (direction.lengthSq() < 0.0001) direction.set(0, 0, 1);
    direction.normalize();
    const to = this.controls.target
      .clone()
      .addScaledVector(direction, distance * 0.92)
      .setY(this.controls.target.y + distance * 0.32);
    this.controls.autoRotate = false;
    this.idle = 0;
    this.focus = { from: this.camera.position.clone(), to, time: 0 };
  }

  async snapshot(url: string, look: ProductLook = {}, size = 640): Promise<string> {
    const staged = this.stage(await this.load(url));
    staged.root.visible = true;
    this.applyLook(staged, look, true);
    const scene = new THREE.Scene();
    scene.environment = this.environment;
    scene.environmentIntensity = this.scene.environmentIntensity;
    const light = this.light.clone();
    scene.add(staged.root, light);
    const sphere = staged.box.getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.05, 100);
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(CAMERA_FOV / 2))) * SNAPSHOT_MARGIN;
    camera.position.copy(sphere.center).add(new THREE.Vector3(0.62, 0.36, 1).normalize().multiplyScalar(distance));
    camera.lookAt(sphere.center);
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const background = this.renderer.getClearColor(new THREE.Color());
    const alpha = this.renderer.getClearAlpha();
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor('#000000', 0);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    const pixels = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(background, alpha);
    target.dispose();
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return '';
    const image = context.createImageData(size, size);
    for (let row = 0; row < size; row++)
      image.data.set(pixels.subarray((size - row - 1) * size * 4, (size - row) * size * 4), row * size * 4);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.9);
  }

  async snapshotLook(items: LookItem[], width: number, height: number): Promise<LookShot> {
    if (!this.room) this.room = await this.loadRoom();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ROOM_BACKGROUND);
    scene.environment = this.room.environment;
    const set = this.room.group.clone(true);
    set.visible = true;
    const light = new THREE.DirectionalLight('#fff3e4', 0.75);
    light.position.set(4, 9, 6);
    light.castShadow = true;
    light.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    light.shadow.radius = 10;
    light.shadow.blurSamples = 16;
    light.shadow.bias = -0.0004;
    Object.assign(light.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    scene.add(set, light);
    const group = new THREE.Group();
    const tops: THREE.Vector3[] = [];
    for (const item of items) {
      const staged = this.stage(await this.load(item.url));
      staged.root.visible = true;
      this.applyLook(staged, item.look, true);
      staged.root.scale.setScalar((item.meters * UNITS_PER_METER) / PRODUCT_SIZE);
      staged.root.position.set(item.at[0] * UNITS_PER_METER, 0, item.at[1] * UNITS_PER_METER);
      staged.root.rotation.y = THREE.MathUtils.degToRad(item.turn);
      group.add(staged.root);
      tops.push(staged.box.getCenter(new THREE.Vector3()).setY(staged.box.max.y * 0.82));
    }
    scene.add(group);
    group.updateMatrixWorld(true);
    const worldTops = tops.map((top, index) => group.children[index].localToWorld(top.clone()));
    const box = new THREE.Box3().setFromObject(group);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV + 8, width / height, 0.05, 200);
    const fit = sphere.radius / Math.sin(THREE.MathUtils.degToRad((CAMERA_FOV + 8) / 2)) / Math.min(1, width / height);
    camera.position.copy(sphere.center).add(new THREE.Vector3(0.1, 0.2, 1).normalize().multiplyScalar(fit * 0.82));
    camera.lookAt(sphere.center.clone().setY(sphere.center.y * 0.8));
    camera.updateMatrixWorld(true);
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, camera);
    const pixels = new Uint8Array(width * height * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    this.renderer.setRenderTarget(null);
    target.dispose();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return { image: '', points: [] };
    const image = context.createImageData(width, height);
    for (let row = 0; row < height; row++)
      image.data.set(pixels.subarray((height - row - 1) * width * 4, (height - row) * width * 4), row * width * 4);
    context.putImageData(image, 0, 0);
    const points = worldTops.map((top) => {
      const projected = top.project(camera);
      return { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2 };
    });
    return { image: canvas.toDataURL('image/webp', 0.9), points };
  }

  dispose(): void {
    this.detach();
    this.controls.dispose();
    this.renderer.dispose();
    this.environment?.dispose();
  }

  private readonly loop = (): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.loop);
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    this.tick(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private tick(dt: number): void {
    if (this.swapTime < 1) {
      this.swapTime = Math.min(1, this.swapTime + dt / SWAP_SECONDS);
      if (this.leaving) {
        const t = Math.min(1, this.swapTime / SWAP_OUT);
        const ease = t * t * (2.7 * t - 1.7);
        this.leaving.root.scale.setScalar(Math.max(0.001, 1 - ease));
        this.leaving.root.position.y = -t * t * 0.25;
        this.leaving.root.rotation.y += dt * 4 * t;
        if (t >= 1) {
          this.holder.remove(this.leaving.root);
          this.leaving = null;
        }
      }
      if (this.current) {
        const t = Math.max(0, (this.swapTime - SWAP_IN_FROM) / (1 - SWAP_IN_FROM));
        const ease = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
        this.current.root.visible = t > 0;
        this.current.root.scale.setScalar(Math.max(0.001, ease));
        this.current.root.position.y = (1 - Math.min(1, t * 1.4)) * -0.2;
        this.current.root.rotation.y = (1 - Math.min(1, ease)) * -1.1;
      }
    }
    if (this.current) {
      const k = 1 - Math.exp(-LOOK_EASE * dt);
      for (const { uniforms, goal } of this.current.materials) {
        if (!goal) continue;
        uniforms.uRecolor.value.lerp(goal.recolor, k);
        uniforms.uRecolorTint.value.lerp(goal.tint, k);
        uniforms.uRecolorRange.value.lerp(goal.range, k);
        uniforms.uRecolorBelow.value.lerp(goal.below, k);
        uniforms.uRecolorSaturationBelow.value.lerp(goal.saturationBelow, k);
        uniforms.uRecolorGain.value += (goal.gain - uniforms.uRecolorGain.value) * k;
      }
    }
    if (this.focus) {
      this.focus.time = Math.min(1, this.focus.time + dt / FOCUS_SECONDS);
      const t = this.focus.time;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.focus.from, this.focus.to, ease);
      if (t >= 1) this.focus = null;
    }
    if (this.options.autoRotate && !this.controls.autoRotate && !this.focus) {
      this.idle += dt;
      if (this.idle > IDLE_RESUME_SECONDS) this.controls.autoRotate = true;
    }
    this.controls.update(dt);
  }

  private async loadRoom(): Promise<RoomSet> {
    const [map, floor, wall] = await Promise.all([
      new HDRLoader().loadAsync(this.options.room),
      loadSurface(this.options.floor, this.renderer, FLOOR_REPEAT),
      loadSurface(this.options.wall, this.renderer, WALL_REPEAT),
    ]);
    map.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const environment = pmrem.fromEquirectangular(map).texture;
    pmrem.dispose();
    map.dispose();
    const group = buildRoom(floor, wall, UNITS_PER_METER);
    for (const decor of ROOM_DECOR) {
      const model = (await this.load(decor.url)).scene.clone(true);
      model.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      model.scale.setScalar(decor.scale * UNITS_PER_METER);
      model.position.set(decor.at[0] * UNITS_PER_METER, decor.at[1] * UNITS_PER_METER, decor.at[2] * UNITS_PER_METER);
      model.rotation.y = THREE.MathUtils.degToRad(decor.turn);
      group.add(model);
    }
    group.visible = false;
    this.scene.add(group);
    return { group, environment };
  }

  private load(url: string): Promise<GLTF> {
    let model = this.models.get(url);
    if (!model) {
      model = this.loader.loadAsync(url);
      this.models.set(url, model);
    }
    return model;
  }

  private stage(gltf: GLTF): StagedProduct {
    const root = new THREE.Group();
    const model = gltf.scene.clone(true);
    const materials: StagedProduct['materials'] = [];
    model.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((source) => {
        const material = (source as THREE.MeshStandardMaterial).clone();
        materials.push({ name: source.name, uniforms: makeRecolorable(material), goal: null });
        return material;
      });
      mesh.material = Array.isArray(mesh.material) ? list : list[0];
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = PRODUCT_SIZE / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.add(model);
    root.visible = false;
    const half = size.clone().multiplyScalar(scale / 2);
    return {
      url: '',
      root,
      materials,
      box: new THREE.Box3(new THREE.Vector3(-half.x, 0, -half.z), new THREE.Vector3(half.x, half.y * 2, half.z)),
    };
  }

  private applyLook(staged: StagedProduct, look: ProductLook, instant: boolean): void {
    for (const material of staged.materials) {
      const goal = lookTarget(lookFor(look, material.name));
      const uniforms = material.uniforms;
      material.goal = goal;
      if (instant) {
        uniforms.uRecolor.value.copy(goal.recolor);
        uniforms.uRecolorTint.value.copy(goal.tint);
        uniforms.uRecolorRange.value.copy(goal.range);
        uniforms.uRecolorBelow.value.copy(goal.below);
        uniforms.uRecolorSaturationBelow.value.copy(goal.saturationBelow);
        uniforms.uRecolorGain.value = goal.gain;
      }
    }
  }

  private frameCamera(staged: StagedProduct): void {
    const sphere = staged.box.getBoundingSphere(new THREE.Sphere());
    sphere.center.multiplyScalar(this.holder.scale.x);
    sphere.radius *= this.holder.scale.x;
    sphere.center.y += this.holder.position.y;
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(CAMERA_FOV / 2))) * 1.15 * this.framing.distance * this.measureZoom;
    this.controls.target.copy(sphere.center);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.6;
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.focus = { from: this.camera.position.clone(), to: sphere.center.clone().addScaledVector(direction, distance), time: 0 };
  }

  private hotspotWorld(hotspot: HotspotSpec): THREE.Vector3 {
    const anchor = this.anchors[this.hotspots.indexOf(hotspot)] ?? new THREE.Vector3();
    this.holder.updateMatrixWorld(true);
    return this.holder.localToWorld(anchor.clone());
  }

  private snapHotspots(staged: StagedProduct, hotspots: HotspotSpec[]): THREE.Vector3[] {
    const box = staged.box;
    const center = box.getCenter(new THREE.Vector3());
    const reach = box.getSize(new THREE.Vector3()).length();
    const saved = {
      position: staged.root.position.clone(),
      rotation: staged.root.rotation.y,
      scale: staged.root.scale.x,
      parent: staged.root.parent,
    };
    staged.root.removeFromParent();
    staged.root.position.set(0, 0, 0);
    staged.root.rotation.y = 0;
    staged.root.scale.setScalar(1);
    staged.root.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    const anchors = hotspots.map((hotspot) => {
      const target = new THREE.Vector3(
        THREE.MathUtils.lerp(box.min.x, box.max.x, hotspot.at[0]),
        THREE.MathUtils.lerp(box.min.y, box.max.y, hotspot.at[1]),
        THREE.MathUtils.lerp(box.min.z, box.max.z, hotspot.at[2]),
      );
      const axis = new THREE.Vector3(center.x, target.y, center.z);
      const out = target.clone().sub(axis);
      if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
      out.normalize();
      raycaster.set(axis.clone().addScaledVector(out, reach), out.clone().negate());
      const hit = raycaster.intersectObject(staged.root, true)[0];
      return hit ? hit.point.clone().addScaledVector(out, HOTSPOT_LIFT) : target;
    });
    staged.root.position.copy(saved.position);
    staged.root.rotation.y = saved.rotation;
    staged.root.scale.setScalar(saved.scale);
    saved.parent?.add(staged.root);
    return anchors;
  }

  private resize(): void {
    const host = this.host;
    if (!host) return;
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.camera.aspect = width / height;
    if (this.framing.x || this.framing.y)
      this.camera.setViewOffset(width, height, -width * this.framing.x, -height * this.framing.y, width, height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
}
