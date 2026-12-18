import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SceneHost, STUDIO_LIGHT } from '@showroom-engine/scene';
import { SKY_FRAGMENT, SKY_VERTEX } from '../data/postcard-glsl.data';
import { CARD_PROPS, CARD_SIZE, OPEN_SECONDS, PARTICLE_COUNT, PROP_SPOTS, THEMES } from '../data/postcard.data';
import { cardTexture, coverTexture, dotTexture, petalTexture, squareTexture } from '../functions/card-texture.function';
import { CardSpec, CardTheme, Particles } from '../types/postcard.interface';

/** A greeting card that stands on a little table and opens into a scene with falling snow, petals, confetti or fireflies. */
export class PostcardScene extends SceneHost {
  private controls: OrbitControls;
  private readonly skyUniforms = { uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() } };
  private readonly key = new THREE.DirectionalLight('#ffffff', 1.2);
  private readonly fill = new THREE.HemisphereLight('#ffffff', '#443322', 0.5);
  private readonly glow = new THREE.PointLight('#ffb35c', 0, 1.6, 2);
  private readonly card = new THREE.Group();
  private readonly cover = new THREE.Group();
  private readonly inside: THREE.Mesh;
  private readonly coverFront: THREE.Mesh;
  private readonly props = new THREE.Group();
  private particles: THREE.Points | null = null;
  private velocity = new Float32Array(PARTICLE_COUNT * 3);
  private kind: Particles = 'snow';
  private tableTop = 0.75;
  private opening = 0;
  private spec: CardSpec | null = null;
  private shift = 0;

  constructor() {
    super({ fov: 38 });
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(40, 48, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.key.position.set(2, 4, 3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 6;
    this.key.shadow.blurSamples = 12;
    this.key.shadow.bias = -0.0004;
    Object.assign(this.key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
    const paper = new THREE.MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.85 });
    this.inside = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_SIZE.width, CARD_SIZE.height).translate(CARD_SIZE.width / 2, CARD_SIZE.height / 2, 0),
      paper.clone(),
    );
    this.coverFront = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_SIZE.width, CARD_SIZE.height).translate(CARD_SIZE.width / 2, CARD_SIZE.height / 2, 0.001),
      paper.clone(),
    );
    const coverBack = new THREE.Mesh(
      new THREE.PlaneGeometry(CARD_SIZE.width, CARD_SIZE.height).translate(CARD_SIZE.width / 2, CARD_SIZE.height / 2, -0.001),
      paper.clone(),
    );
    coverBack.rotation.y = Math.PI;
    coverBack.position.x = CARD_SIZE.width;
    for (const mesh of [this.inside, this.coverFront, coverBack]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    this.cover.add(this.coverFront, coverBack);
    this.card.add(this.inside, this.cover);
    this.scene.add(sky, this.key, this.fill, this.glow, this.card, this.props);
    this.camera.position.set(0.15, 1.15, 1.25);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 0.95, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 3.4;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.5;
  }

  async init(): Promise<void> {
    this.scene.environment = await this.environment(STUDIO_LIGHT);
    this.scene.environmentIntensity = 0.5;
    const table = await this.model('models/round-table.glb');
    const box = new THREE.Box3().setFromObject(table);
    const size = box.getSize(new THREE.Vector3());
    const scale = 1.5 / Math.max(size.x, size.y, size.z);
    table.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    table.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    this.scene.add(table);
    this.tableTop = new THREE.Box3().setFromObject(table).max.y;
    this.card.position.set(-CARD_SIZE.width / 2, this.tableTop, 0.12);
    this.card.rotation.x = -0.14;
    this.controls.target.set(0, this.tableTop + 0.2, 0);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.25 }));
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  async setCard(spec: CardSpec): Promise<void> {
    const theme = THEMES.find((item) => item.id === spec.theme) ?? THEMES[0];
    const changedProps = !this.spec || this.spec.props.join() !== spec.props.join();
    this.spec = spec;
    this.applyTheme(theme);
    const material = this.inside.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.map = cardTexture(spec.to, spec.message, spec.from, theme.paper, theme.ink);
    material.needsUpdate = true;
    const cover = this.coverFront.material as THREE.MeshStandardMaterial;
    cover.map?.dispose();
    cover.map = coverTexture(theme.sky[0], theme.sky[1], theme.paper);
    cover.needsUpdate = true;
    if (spec.particles !== this.kind || !this.particles) this.makeParticles(spec.particles);
    if (changedProps) await this.placeProps(spec.props);
  }

  setShift(pixels: number): void {
    this.shift = pixels;
    this.resize(this.width, this.height);
  }

  replay(): void {
    this.opening = 0;
    this.camera.position.set(0.1, this.tableTop + 0.35, 1.05);
  }

  protected override resize(width: number, height: number): void {
    super.resize(width, height);
    if (this.shift) this.camera.setViewOffset(width, height, -this.shift, 0, width, height);
    else this.camera.clearViewOffset();
  }

  override dispose(): void {
    this.controls.dispose();
    super.dispose();
  }

  protected update(dt: number, time: number): void {
    this.opening = Math.min(1, this.opening + dt / OPEN_SECONDS);
    const t = this.opening < 0.25 ? 0 : (this.opening - 0.25) / 0.75;
    const eased = 1 - Math.pow(1 - t, 3);
    this.cover.rotation.y = -eased * Math.PI * 0.82;
    if (this.opening < 1) {
      const pull = THREE.MathUtils.smoothstep(this.opening, 0.2, 1);
      const target = new THREE.Vector3(0.45, this.tableTop + 0.62, 1.75);
      this.camera.position.lerp(target, pull * dt * 2.2);
    }
    this.glow.intensity = this.spec?.props.some((id) => id === 'candles' || id === 'candlestick' || id === 'lamp')
      ? 0.5 + Math.sin(time * 13) * 0.06 + Math.sin(time * 7) * 0.05
      : 0;
    this.moveParticles(dt, time);
    this.controls.update(dt);
  }

  private applyTheme(theme: CardTheme): void {
    this.skyUniforms.uTop.value.set(theme.sky[0]);
    this.skyUniforms.uBottom.value.set(theme.sky[1]);
    this.key.color.set(theme.light);
    this.key.intensity = theme.lightIntensity;
    this.fill.color.set(theme.sky[1]);
    this.fill.groundColor.set(theme.sky[0]);
  }

  private async placeProps(ids: string[]): Promise<void> {
    this.props.clear();
    const chosen = ids.map((id) => CARD_PROPS.find((prop) => prop.id === id)).filter((prop) => !!prop);
    const models = await Promise.all(chosen.map((prop) => this.model(prop.url)));
    models.forEach((model, index) => {
      const prop = chosen[index];
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const scale = prop.meters / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(scale);
      const center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      const holder = new THREE.Group();
      holder.add(model);
      const spot = PROP_SPOTS[index % PROP_SPOTS.length];
      holder.position.set(spot[0], this.tableTop, spot[1]);
      holder.rotation.y = index * 0.9 + 0.4;
      this.props.add(holder);
      if (prop.id === 'candles' || prop.id === 'candlestick' || prop.id === 'lamp')
        this.glow.position.set(spot[0], this.tableTop + prop.meters + 0.12, spot[1]);
    });
  }

  private makeParticles(kind: Particles): void {
    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
    }
    this.kind = kind;
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const palette =
      kind === 'confetti'
        ? ['#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff']
        : kind === 'petals'
          ? ['#ffc2d4', '#ffd6e0', '#ffe5ec']
          : kind === 'fireflies'
            ? ['#ffd86b', '#fff1a8']
            : ['#ffffff'];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      positions.set([(Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5], i * 3);
      const color = new THREE.Color(palette[i % palette.length]);
      colors.set([color.r, color.g, color.b], i * 3);
      const fall = kind === 'snow' ? 0.18 : kind === 'petals' ? 0.12 : kind === 'confetti' ? 0.32 : 0;
      this.velocity.set([(Math.random() - 0.5) * 0.06, -fall * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.06], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const map = kind === 'petals' ? petalTexture() : kind === 'confetti' ? squareTexture() : dotTexture();
    const size = kind === 'fireflies' ? 0.045 : kind === 'confetti' ? 0.05 : kind === 'petals' ? 0.06 : 0.035;
    this.particles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size,
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: kind === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending,
        alphaTest: kind === 'fireflies' ? 0 : 0.05,
      }),
    );
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  private moveParticles(dt: number, time: number): void {
    if (!this.particles) return;
    const position = this.particles.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let x = position.getX(i) + this.velocity[i * 3] * dt;
      let y = position.getY(i) + this.velocity[i * 3 + 1] * dt;
      let z = position.getZ(i) + this.velocity[i * 3 + 2] * dt;
      if (this.kind === 'fireflies') {
        x += Math.sin(time * 0.7 + i) * 0.003;
        y += Math.sin(time * 0.9 + i * 1.7) * 0.002;
        z += Math.cos(time * 0.6 + i * 0.3) * 0.003;
      } else {
        x += Math.sin(time * 1.2 + i * 0.37) * 0.0015;
        if (y < 0) {
          y = 3;
          x = (Math.random() - 0.5) * 5;
          z = (Math.random() - 0.5) * 5;
        }
      }
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    if (this.kind === 'fireflies') (this.particles.material as THREE.PointsMaterial).opacity = 0.7 + Math.sin(time * 2) * 0.3;
  }
}
