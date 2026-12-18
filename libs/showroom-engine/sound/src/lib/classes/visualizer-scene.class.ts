import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SceneHost } from '@showroom-engine/scene';
import { BAR_COUNT, RING_RADIUS, SPARK_COUNT, VOICE_COLORS } from '../data/visualizer.data';
import { SoundHit } from '../types/sound.interface';

/** A stage that dances to the music: a ring of bars from the spectrum, a core that thumps with the kick and sparks on every hit. */
export class VisualizerScene extends SceneHost {
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly bars: THREE.InstancedMesh;
  private readonly core: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private readonly sparks: THREE.Points;
  private readonly sparkVelocity = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkLife = new Float32Array(SPARK_COUNT);
  private readonly bins: Uint8Array<ArrayBuffer>;
  private readonly matrix = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private analyser: AnalyserNode | null = null;
  private thump = 0;
  private nextSpark = 0;
  private hue = 0;

  constructor() {
    super({ fov: 45, shadows: false, exposure: 1.1 });
    this.scene.background = new THREE.Color('#07060b');
    this.scene.fog = new THREE.FogExp2('#07060b', 0.06);
    this.bins = new Uint8Array(new ArrayBuffer(128));
    const barMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16).translate(0, 0.5, 0), barMaterial, BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) this.bars.setColorAt(i, new THREE.Color().setHSL(i / BAR_COUNT, 0.8, 0.55));
    this.core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.9, 5),
      new THREE.MeshStandardMaterial({
        color: '#1a1030',
        emissive: '#7b4fd1',
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.6,
        flatShading: true,
      }),
    );
    this.core.position.y = 1.4;
    this.halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.025, 12, 160),
      new THREE.MeshBasicMaterial({ color: '#9b7bff', toneMapped: false }),
    );
    this.halo.position.y = 1.4;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 96).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#0c0a12', roughness: 0.35, metalness: 0.6 }),
    );
    const grid = new THREE.PolarGridHelper(12, 24, 16, 96, '#2a2140', '#1a1528');
    grid.position.y = 0.002;
    const sparkGeometry = new THREE.BufferGeometry();
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARK_COUNT * 3), 3));
    sparkGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARK_COUNT * 3), 3));
    this.sparks = new THREE.Points(
      sparkGeometry,
      new THREE.PointsMaterial({
        size: 0.16,
        map: this.dot(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sparks.frustumCulled = false;
    const key = new THREE.PointLight('#9b7bff', 14, 20, 1.6);
    key.position.set(0, 4, 0);
    this.scene.add(this.bars, this.core, this.halo, floor, grid, this.sparks, key, new THREE.AmbientLight('#403060', 0.6));
    this.camera.position.set(0, 3.2, 8.5);
    this.camera.lookAt(0, 1.2, 0);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 0.62);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.layoutBars(0);
  }

  listen(analyser: AnalyserNode): void {
    this.analyser = analyser;
  }

  hit(hit: SoundHit): void {
    if (hit.voice === 'kick') this.thump = 1;
    const count = hit.voice === 'kick' ? 40 : hit.voice === 'hat' ? 6 : hit.voice === 'lead' ? 14 : 24;
    const color = new THREE.Color(VOICE_COLORS[hit.voice]);
    const position = this.sparks.geometry.attributes['position'] as THREE.BufferAttribute;
    const colors = this.sparks.geometry.attributes['color'] as THREE.BufferAttribute;
    for (let n = 0; n < count; n++) {
      const i = this.nextSpark;
      this.nextSpark = (this.nextSpark + 1) % SPARK_COUNT;
      const direction = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize();
      const origin =
        hit.voice === 'hat' || hit.voice === 'lead'
          ? direction.clone().multiplyScalar(RING_RADIUS).setY(0.2)
          : new THREE.Vector3(0, 1.4, 0);
      position.setXYZ(i, origin.x, origin.y, origin.z);
      colors.setXYZ(i, color.r, color.g, color.b);
      const speed = hit.voice === 'kick' ? 5 : 3;
      this.sparkVelocity.set([direction.x * speed, direction.y * speed, direction.z * speed], i * 3);
      this.sparkLife[i] = 1;
    }
    position.needsUpdate = true;
    colors.needsUpdate = true;
  }

  override dispose(): void {
    this.composer.dispose();
    super.dispose();
  }

  protected override resize(width: number, height: number): void {
    super.resize(width, height);
    this.composer?.setSize(width, height);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
  }

  protected override render(): void {
    this.composer.render();
  }

  protected update(dt: number, time: number): void {
    this.analyser?.getByteFrequencyData(this.bins);
    this.layoutBars(time);
    this.thump = Math.max(0, this.thump - dt * 3.2);
    const low = this.average(0, 6);
    this.core.scale.setScalar(1 + this.thump * 0.28 + low * 0.15);
    this.core.rotation.y += dt * (0.25 + low);
    this.core.rotation.x += dt * 0.12;
    this.hue = (this.hue + dt * 0.03) % 1;
    const material = this.core.material as THREE.MeshStandardMaterial;
    material.emissive.setHSL((0.75 + this.hue) % 1, 0.7, 0.45);
    material.emissiveIntensity = 0.5 + this.thump * 1.4;
    this.halo.scale.setScalar(1 + this.thump * 0.35);
    this.halo.rotation.x = Math.PI / 2 + Math.sin(time * 0.4) * 0.3;
    this.halo.rotation.y = time * 0.3;
    (this.halo.material as THREE.MeshBasicMaterial).color.setHSL((0.72 + this.hue) % 1, 0.8, 0.6 + this.thump * 0.3);
    this.bloom.strength = 0.45 + this.thump * 0.45;
    const position = this.sparks.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkLife[i] -= dt * 0.9;
      this.sparkVelocity[i * 3 + 1] -= dt * 2.2;
      position.setXYZ(
        i,
        position.getX(i) + this.sparkVelocity[i * 3] * dt,
        Math.max(0.02, position.getY(i) + this.sparkVelocity[i * 3 + 1] * dt),
        position.getZ(i) + this.sparkVelocity[i * 3 + 2] * dt,
      );
      if (this.sparkLife[i] <= 0) position.setXYZ(i, 0, -50, 0);
    }
    position.needsUpdate = true;
    const angle = time * 0.08;
    this.camera.position.set(Math.sin(angle) * 8.5, 3 + Math.sin(time * 0.2) * 0.5, Math.cos(angle) * 8.5);
    this.camera.lookAt(0, 1.2, 0);
  }

  private layoutBars(time: number): void {
    for (let i = 0; i < BAR_COUNT; i++) {
      const bin = this.bins[Math.floor((i / BAR_COUNT) * 90)] / 255;
      const idle = 0.08 + Math.sin(time * 1.5 + i * 0.4) * 0.04;
      const angle = (i / BAR_COUNT) * Math.PI * 2;
      this.matrix.position.set(Math.cos(angle) * RING_RADIUS, 0, Math.sin(angle) * RING_RADIUS);
      this.matrix.rotation.y = -angle;
      this.matrix.scale.set(1, Math.max(idle, bin * 2.6), 1);
      this.matrix.updateMatrix();
      this.bars.setMatrixAt(i, this.matrix.matrix);
      this.tint.setHSL((i / BAR_COUNT + this.hue) % 1, 0.9, 0.32 + bin * 0.28);
      this.bars.setColorAt(i, this.tint);
    }
    this.bars.instanceMatrix.needsUpdate = true;
    if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
  }

  private dot(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.7)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(canvas);
  }

  private average(from: number, to: number): number {
    let sum = 0;
    for (let i = from; i < to; i++) sum += this.bins[i];
    return sum / ((to - from) * 255);
  }
}
