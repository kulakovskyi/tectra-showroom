import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { HotspotSpec, LookShot, ProductLook, ScreenPoint, StageFraming, StageMode } from '@showroom-engine/core';
import type { ShowroomStage } from '@showroom-engine/stage';
import { SNAPSHOT_SIZE } from '../data/store.data';
import { productLook, realMeters } from '../functions/pricing.function';
import { Product } from '../types/store.interface';
import { StoreService } from './store.service';

/** The one 3D stage of the site. It moves between pages (the home hero, the product page) and paints the catalog pictures. */
@Injectable()
export class StageService {
  private document = inject(DOCUMENT);
  private storeService = inject(StoreService);
  private stage: ShowroomStage | null = null;
  private ready: Promise<ShowroomStage | null> | null = null;
  private snapshotQueue: Promise<unknown> = Promise.resolve();
  readonly loaded = signal(false);
  readonly failed = signal(false);
  readonly snapshots = signal<Record<string, string>>({});
  readonly mode = signal<StageMode>('studio');
  readonly looks = signal<Record<string, LookShot | null>>({});
  private product: Product | null = null;

  async attach(
    host: HTMLElement,
    interactive: boolean,
    zoom = interactive,
    framing: Partial<StageFraming> = {},
  ): Promise<ShowroomStage | null> {
    const stage = await this.boot();
    if (!stage) return null;
    stage.attach(host);
    stage.setInteractive(interactive, zoom, true);
    stage.setFraming({ x: 0, y: 0, distance: 1, ...framing });
    return stage;
  }

  setFraming(framing: Partial<StageFraming>): void {
    this.stage?.setFraming(framing);
  }

  detach(host: HTMLElement): void {
    if (this.stage && this.stage.canvas.parentElement === host) this.stage.detach();
  }

  async show(product: Product, choices: Record<string, string>, hotspots: HotspotSpec[] = product.hotspots ?? []): Promise<void> {
    const stage = await this.boot();
    if (!stage) return;
    const brand = this.storeService.config()?.brand;
    const backdrop = product.stage?.backdrop ?? brand?.backdrop;
    if (backdrop) stage.setBackdrop(backdrop[0], backdrop[1], product.stage?.podium ?? brand?.podium);
    this.product = product;
    if (this.mode() === 'room') await stage.setMode('room', realMeters(product));
    await stage.show(product.model, productLook(product, choices), hotspots);
    this.loaded.set(true);
  }

  async setMode(mode: StageMode): Promise<void> {
    this.mode.set(mode);
    const stage = await this.boot();
    await stage?.setMode(mode, this.product ? realMeters(this.product) : 1);
  }

  setDimensions(size: [number, number, number] | null): void {
    this.stage?.setDimensions(size);
  }

  dimensionPoints(): (ScreenPoint & { text: string })[] {
    return this.stage?.dimensionPoints() ?? [];
  }

  lookShot(
    key: string,
    items: { product: Product; at: [number, number]; turn: number; choices: Record<string, string> }[],
    width: number,
    height: number,
  ): void {
    if (key in this.looks()) return;
    this.looks.update((all) => ({ ...all, [key]: null }));
    this.snapshotQueue = this.snapshotQueue.then(async () => {
      const stage = await this.boot();
      if (!stage) return;
      const shot = await stage.snapshotLook(
        items.map((item) => ({
          url: item.product.model,
          look: productLook(item.product, item.choices),
          at: item.at,
          turn: item.turn,
          meters: realMeters(item.product),
        })),
        width,
        height,
      );
      this.looks.update((all) => ({ ...all, [key]: shot }));
    });
  }

  setLook(look: ProductLook): void {
    this.stage?.setLook(look);
  }

  hotspotPoints(): ScreenPoint[] {
    return this.stage?.hotspotPoints() ?? [];
  }

  focusHotspot(index: number): void {
    this.stage?.focusHotspot(index);
  }

  snapshot(product: Product, choices: Record<string, string> = {}): void {
    const key = `${product.id}:${JSON.stringify(choices)}`;
    if (this.snapshots()[key] !== undefined) return;
    this.snapshots.update((all) => ({ ...all, [key]: '' }));
    this.snapshotQueue = this.snapshotQueue.then(async () => {
      const stage = await this.boot();
      if (!stage) return;
      const url = await stage.snapshot(product.model, productLook(product, choices), SNAPSHOT_SIZE);
      this.snapshots.update((all) => ({ ...all, [key]: url }));
    });
  }

  snapshotOf(product: Product, choices: Record<string, string> = {}): string {
    return this.snapshots()[`${product.id}:${JSON.stringify(choices)}`] ?? '';
  }

  private boot(): Promise<ShowroomStage | null> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      if (!this.document.defaultView) return null;
      try {
        const brand = this.storeService.config()?.brand;
        const { ShowroomStage } = await import('@showroom-engine/stage');
        const stage = new ShowroomStage(brand ? { backdrop: brand.backdrop, podium: brand.podium } : {});
        await stage.init();
        this.stage = stage;
        return stage;
      } catch (error) {
        console.error(error);
        this.failed.set(true);
        return null;
      }
    })();
    return this.ready;
  }
}
