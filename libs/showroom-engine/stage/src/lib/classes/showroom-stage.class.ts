import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  AUTO_ROTATE_SPEED,
  DEFAULT_STAGE,
  HotspotSpec,
  lookFor,
  PODIUM_HEIGHT,
  PODIUM_RADIUS,
  PRODUCT_SIZE,
  ProductLook,
  ScreenPoint,
  StageFraming,
  StageOptions,
  SWAP_SECONDS,
} from '@showroom-engine/core';
import { BACKDROP_FRAGMENT, BACKDROP_VERTEX } from '../data/backdrop-glsl.data';
import { CAMERA_FOV, FOCUS_SECONDS, SNAPSHOT_MARGIN, IDLE_RESUME_SECONDS, LOOK_EASE, SHADOW_SIZE } from '../data/stage-tuning.data';
import { lookTarget, makeRecolorable } from '../functions/recolor-material.function';
import { StagedProduct } from '../types/stage-internal.interface';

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
  private host: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frame = 0;
  private running = false;
  private idle = 0;
  private focus: { from: THREE.Vector3; to: THREE.Vector3; time: number } | null = null;
  private environment: THREE.Texture | null = null;
  private framing: StageFraming = { x: 0, y: 0, distance: 1 };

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
    podium.receiveShadow = true;
    podium.castShadow = true;

    this.light.position.set(2.6, 6, 3.4);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    this.light.shadow.radius = 9;
    this.light.shadow.blurSamples = 16;
    this.light.shadow.bias = -0.0004;
    Object.assign(this.light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });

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
      return;
    }
    const staged = this.stage(await this.load(url));
    staged.url = url;
    this.hotspots = hotspots;
    if (this.leaving) this.holder.remove(this.leaving.root);
    this.leaving = this.current;
    this.current = staged;
    this.applyLook(staged, look, true);
    this.holder.add(staged.root);
    this.swapTime = 0;
    this.frameCamera(staged);
  }

  setLook(look: ProductLook, instant = false): void {
    if (this.current) this.applyLook(this.current, look, instant);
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
      const out = Math.min(1, this.swapTime * 2);
      if (this.leaving) {
        const sink = out * out;
        this.leaving.root.position.y = -sink * 0.6;
        this.leaving.root.scale.setScalar(1 - sink * 0.25);
        this.leaving.root.rotation.y += dt * 3 * (1 - sink);
        if (out >= 1) {
          this.holder.remove(this.leaving.root);
          this.leaving = null;
        }
      }
      if (this.current) {
        const t = Math.max(0, (this.swapTime - 0.35) / 0.65);
        const ease = 1 - Math.pow(1 - t, 3);
        this.current.root.visible = t > 0;
        this.current.root.position.y = (1 - ease) * -0.5;
        this.current.root.scale.setScalar(0.9 + ease * 0.1);
        this.current.root.rotation.y = (1 - ease) * -0.9;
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
    sphere.center.y += PODIUM_HEIGHT;
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(CAMERA_FOV / 2))) * 1.15 * this.framing.distance;
    this.controls.target.copy(sphere.center);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.6;
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.focus = { from: this.camera.position.clone(), to: sphere.center.clone().addScaledVector(direction, distance), time: 0 };
  }

  private hotspotWorld(hotspot: HotspotSpec): THREE.Vector3 {
    const box = this.current?.box ?? new THREE.Box3();
    const point = new THREE.Vector3(
      THREE.MathUtils.lerp(box.min.x, box.max.x, hotspot.at[0]),
      THREE.MathUtils.lerp(box.min.y, box.max.y, hotspot.at[1]) + PODIUM_HEIGHT,
      THREE.MathUtils.lerp(box.min.z, box.max.z, hotspot.at[2]),
    );
    return point.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.holder.rotation.y);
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
