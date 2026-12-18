import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DEFAULT_HOST, MAX_FRAME_SECONDS, MAX_PIXEL_RATIO } from '../data/scene.data';
import { SceneHostOptions } from '../types/scene.interface';

/** Base of every 3D app: owns a canvas, a renderer, a camera and the frame loop, and loads models and light. */
export abstract class SceneHost {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  protected width = 1;
  protected height = 1;
  protected elapsed = 0;
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly models = new Map<string, Promise<GLTF>>();
  private observer: ResizeObserver | null = null;
  private frame = 0;
  private last = 0;
  private running = false;
  private readonly baseFov: number;

  constructor(options: Partial<SceneHostOptions> = {}) {
    const settings = { ...DEFAULT_HOST, ...options };
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'shw-app-canvas';
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: settings.transparent,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = settings.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = settings.shadows;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, settings.near, settings.far);
    this.baseFov = settings.fov;
  }

  attach(host: HTMLElement): void {
    host.appendChild(this.canvas);
    this.observer = new ResizeObserver(() => this.resize(host.clientWidth, host.clientHeight));
    this.observer.observe(host);
    this.resize(host.clientWidth, host.clientHeight);
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, MAX_FRAME_SECONDS);
      this.last = now;
      this.elapsed += dt;
      this.update(dt, this.elapsed);
      this.render();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  detach(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.observer = null;
    this.canvas.remove();
  }

  dispose(): void {
    this.detach();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const material of materials) material.dispose();
    });
    this.renderer.dispose();
  }

  /** A fresh copy of a glTF model, with shadows on and its materials cloned so they can be changed. */
  async model(url: string): Promise<THREE.Group> {
    let gltf = this.models.get(url);
    if (!gltf) {
      gltf = this.loader.loadAsync(url);
      this.models.set(url, gltf);
    }
    const copy = (await gltf).scene.clone(true);
    copy.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((material) => material.clone()) : mesh.material.clone();
    });
    return copy;
  }

  /** Image-based light from an HDRI, ready for `scene.environment`. */
  async environment(url: string): Promise<THREE.Texture> {
    const map = await new HDRLoader().loadAsync(url);
    map.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const texture = pmrem.fromEquirectangular(map).texture;
    pmrem.dispose();
    map.dispose();
    return texture;
  }

  /** The current frame as a PNG data URL. */
  capture(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  protected resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    const half = THREE.MathUtils.degToRad(this.baseFov / 2);
    this.camera.fov =
      this.camera.aspect < 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / Math.max(this.camera.aspect, 0.45))) : this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  protected render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  protected abstract update(dt: number, time: number): void;
}
