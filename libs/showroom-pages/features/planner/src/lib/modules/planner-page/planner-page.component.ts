import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { PlacedPiece, PlannerScene, PlannerView } from '@showroom-engine/planner';
import { CartService, defaultChoices, formatMoney, Product, realMeters, StageService, StoreService } from '@showroom-pages/shared/store';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxDrawer } from '@tectra-ng/ui/drawer';
import { TxInputNumber } from '@tectra-ng/ui/input-number';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxSlider } from '@tectra-ng/ui/slider';
import { TxToastService } from '@tectra-ng/ui/toast';
import { TxTooltip } from '@tectra-ng/ui/tooltip';
import { PLAN_HASH, PLAN_KEY, ROOM_LIMITS, STARTER_PLAN, TURN_STEP, VIEWS, WALK_KEYS } from '../../data/planner-page.data';
import { decodePlan, encodePlan } from '../../functions/plan.function';
import { SavedPlan } from '../../types/planner-page.interface';

@Component({
  selector: 'shw-planner-page',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    RouterLink,
    TxIcon,
    TxButton,
    TxDrawer,
    TxInputNumber,
    TxProgressSpinner,
    TxSelectButton,
    TxSlider,
    TxTooltip,
  ],
  templateUrl: './planner-page.component.html',
  styleUrl: './planner-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlannerPageComponent {
  protected storeService = inject(StoreService);
  protected stageService = inject(StageService);
  private cartService = inject(CartService);
  private toastService = inject(TxToastService);
  private document = inject(DOCUMENT);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private scene: PlannerScene | null = null;
  private counter = 0;
  private keys = { forward: false, back: false, left: false, right: false };
  protected limits = ROOM_LIMITS;
  protected views = VIEWS;
  protected ready = signal(false);
  protected width = signal(STARTER_PLAN.width);
  protected depth = signal(STARTER_PLAN.depth);
  protected hour = signal(STARTER_PLAN.hour);
  protected view = signal<PlannerView>('orbit');
  protected pieces = signal<PlacedPiece[]>([]);
  protected selected = signal<string | null>(null);
  protected catalogOpen = signal(false);
  protected catalog = computed(() => this.storeService.products().filter((product) => product.size));
  protected selectedPiece = computed(() => this.pieces().find((piece) => piece.key === this.selected()) ?? null);
  protected selectedProduct = computed(() => {
    const piece = this.selectedPiece();
    return piece ? (this.storeService.product(piece.product) ?? null) : null;
  });
  protected total = computed(() => this.pieces().reduce((sum, piece) => sum + (this.storeService.product(piece.product)?.price ?? 0), 0));
  protected area = computed(() => (this.width() * this.depth()).toFixed(1));
  protected hourLabel = computed(() => {
    const hour = this.hour();
    return `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
  });

  constructor() {
    effect(() => {
      for (const product of this.catalog()) untracked(() => this.stageService.snapshot(product, defaultChoices(product)));
    });
    effect(() => {
      const plan = this.plan();
      if (!this.ready()) return;
      try {
        this.document.defaultView?.localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
      } catch {
        return;
      }
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { PlannerScene } = await import('@showroom-engine/planner');
      const scene = new PlannerScene();
      this.scene = scene;
      destroyRef.onDestroy(() => scene.dispose());
      scene.attach(this.stage().nativeElement);
      await scene.init({
        select: (key) => this.selected.set(key),
        move: (key, x, z) => this.pieces.update((pieces) => pieces.map((piece) => (piece.key === key ? { ...piece, x, z } : piece))),
      });
      await this.apply(this.initialPlan());
      this.ready.set(true);
      const wanted = this.storeService.product(this.route.snapshot.queryParamMap.get('add') ?? '');
      if (wanted?.size) {
        await this.addProduct(wanted);
        this.toastService.success(`${wanted.name} is in your room — drag it where it belongs`);
        void this.router.navigate([], { queryParams: {}, replaceUrl: true });
      }
    });
    const view = this.document.defaultView;
    const down = (event: KeyboardEvent) => this.key(event, true);
    const up = (event: KeyboardEvent) => this.key(event, false);
    view?.addEventListener('keydown', down);
    view?.addEventListener('keyup', up);
    destroyRef.onDestroy(() => {
      view?.removeEventListener('keydown', down);
      view?.removeEventListener('keyup', up);
    });
  }

  protected thumb(product: Product): string {
    return this.stageService.snapshotOf(product, defaultChoices(product));
  }

  protected price(amount: number): string {
    const config = this.storeService.config();
    return config ? formatMoney(config, amount) : '';
  }

  protected sizeOf(product: Product): string {
    return product.size ? `${product.size[0]} × ${product.size[1]} cm` : '';
  }

  protected async addProduct(product: Product): Promise<void> {
    const piece = this.makePiece(product, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0);
    this.pieces.update((pieces) => [...pieces, piece]);
    this.catalogOpen.set(false);
    await this.scene?.add(piece);
    this.scene?.select(piece.key);
  }

  protected setWidth(value: number | null): void {
    this.width.set(value ?? this.width());
    this.scene?.setRoom(this.width(), this.depth());
  }

  protected setDepth(value: number | null): void {
    this.depth.set(value ?? this.depth());
    this.scene?.setRoom(this.width(), this.depth());
  }

  protected setHour(value: number): void {
    this.hour.set(value);
    this.scene?.setHour(value);
  }

  protected setView(value: unknown): void {
    if (value !== 'orbit' && value !== 'walk') return;
    this.view.set(value);
    this.scene?.setView(value);
  }

  protected turn(degrees: number): void {
    const key = this.selected();
    if (!key) return;
    this.scene?.turn(key, degrees);
    this.pieces.update((pieces) =>
      pieces.map((piece) => (piece.key === key ? { ...piece, turn: (piece.turn + degrees + 360) % 360 } : piece)),
    );
  }

  protected async duplicate(): Promise<void> {
    const piece = this.selectedPiece();
    const product = this.selectedProduct();
    if (!piece || !product) return;
    const copy = this.makePiece(product, piece.x + 0.5, piece.z + 0.4, piece.turn);
    this.pieces.update((pieces) => [...pieces, copy]);
    await this.scene?.add(copy);
    this.scene?.select(copy.key);
  }

  protected remove(): void {
    const key = this.selected();
    if (!key) return;
    this.scene?.remove(key);
    this.pieces.update((pieces) => pieces.filter((piece) => piece.key !== key));
  }

  protected clear(): void {
    this.scene?.clear();
    this.pieces.set([]);
  }

  protected addAllToCart(): void {
    for (const piece of this.pieces()) {
      const product = this.storeService.product(piece.product);
      if (product) this.cartService.add(product.id, defaultChoices(product), [], 1);
    }
    this.cartService.open.set(true);
  }

  protected async share(): Promise<void> {
    const view = this.document.defaultView;
    if (!view) return;
    const url = `${view.location.origin}${view.location.pathname}#${PLAN_HASH}${encodePlan(this.plan())}`;
    try {
      await view.navigator.clipboard.writeText(url);
      this.toastService.success('Link to this room copied');
    } catch {
      this.toastService.info(url);
    }
  }

  private plan(): SavedPlan {
    return {
      width: this.width(),
      depth: this.depth(),
      hour: this.hour(),
      pieces: this.pieces().map((piece) => ({ product: piece.product, x: piece.x, z: piece.z, turn: piece.turn })),
    };
  }

  private initialPlan(): SavedPlan {
    const view = this.document.defaultView;
    const hash = view?.location.hash ?? '';
    if (hash.startsWith(`#${PLAN_HASH}`)) {
      const shared = decodePlan(hash.slice(PLAN_HASH.length + 1));
      if (shared) return shared;
    }
    try {
      const saved = JSON.parse(view?.localStorage.getItem(PLAN_KEY) ?? 'null') as SavedPlan | null;
      if (saved && Array.isArray(saved.pieces)) return saved;
    } catch {
      return STARTER_PLAN;
    }
    return STARTER_PLAN;
  }

  private async apply(plan: SavedPlan): Promise<void> {
    this.width.set(plan.width);
    this.depth.set(plan.depth);
    this.hour.set(plan.hour);
    this.scene?.setRoom(plan.width, plan.depth);
    this.scene?.setHour(plan.hour);
    const pieces = plan.pieces.flatMap((saved) => {
      const product = this.storeService.product(saved.product);
      return product?.size ? [this.makePiece(product, saved.x, saved.z, saved.turn)] : [];
    });
    this.pieces.set(pieces);
    await Promise.all(pieces.map((piece) => this.scene?.add(piece)));
  }

  private makePiece(product: Product, x: number, z: number, turn: number): PlacedPiece {
    return { key: `${product.id}-${++this.counter}`, product: product.id, url: product.model, meters: realMeters(product), x, z, turn };
  }

  private key(event: KeyboardEvent, pressed: boolean): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable="true"]')) return;
    const walk = WALK_KEYS[event.code];
    if (walk && this.view() === 'walk') {
      this.keys = { ...this.keys, [walk]: pressed };
      this.scene?.setKeys(this.keys);
      event.preventDefault();
      return;
    }
    if (!pressed || !this.selected()) return;
    if (event.key === 'r' || event.key === 'R') this.turn(event.shiftKey ? -TURN_STEP : TURN_STEP);
    else if (event.key === 'Delete' || event.key === 'Backspace') this.remove();
    else if (event.key === 'Escape') this.scene?.select(null);
  }
}
