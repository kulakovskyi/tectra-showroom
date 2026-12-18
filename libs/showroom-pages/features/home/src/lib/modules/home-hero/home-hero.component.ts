import { DOCUMENT } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import { defaultChoices, productLook, StageService, StoreService } from '@showroom-pages/shared/store';
import { TxButton } from '@tectra-ng/ui/button';
import { TxColorSwatches } from '@tectra-ng/ui/color-swatches';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { HERO_FRAMING_NARROW, HERO_FRAMING_WIDE, HERO_WIDE_MIN_WIDTH } from '../../data/home.data';

@Component({
  selector: 'shw-home-hero',
  imports: [FormsModule, RouterLink, TxButton, TxColorSwatches, TxProgressSpinner],
  templateUrl: './home-hero.component.html',
  styleUrl: './home-hero.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeHeroComponent {
  protected storeService = inject(StoreService);
  protected stageService = inject(StageService);
  private document = inject(DOCUMENT);
  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected hero = computed(() => this.storeService.config()?.home.hero);
  protected product = computed(() => {
    const id = this.hero()?.product;
    return id ? this.storeService.product(id) : undefined;
  });
  protected swatch = computed(() => this.product()?.options?.find((option) => option.type === 'swatch'));
  protected swatchOptions = computed(() =>
    (this.swatch()?.choices ?? []).map((choice) => ({ value: choice.id, color: choice.color ?? '#ccc', label: choice.label })),
  );
  protected choices = signal<Record<string, string>>({});
  protected pickedLabel = computed(() => {
    const option = this.swatch();
    return option?.choices.find((choice) => choice.id === this.choices()[option.id])?.label ?? '';
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const view = this.document.defaultView;
      const host = this.host().nativeElement;
      const framing = () => (view && view.innerWidth >= HERO_WIDE_MIN_WIDTH ? HERO_FRAMING_WIDE : HERO_FRAMING_NARROW);
      void this.stageService.attach(host, true, false, framing());
      const onResize = () => this.stageService.setFraming(framing());
      view?.addEventListener('resize', onResize);
      destroyRef.onDestroy(() => {
        view?.removeEventListener('resize', onResize);
        this.stageService.setFraming({ x: 0, y: 0, distance: 1 });
        this.stageService.detach(host);
      });
    });
    effect(() => {
      const product = this.product();
      if (!product) return;
      untracked(() => {
        const choices = defaultChoices(product);
        this.choices.set(choices);
        void this.stageService.show(product, choices, []);
      });
    });
  }

  protected pick(value: unknown): void {
    const product = this.product();
    const option = this.swatch();
    if (!product || !option || typeof value !== 'string') return;
    const choices = { ...this.choices(), [option.id]: value };
    this.choices.set(choices);
    this.stageService.setLook(productLook(product, choices));
  }
}
