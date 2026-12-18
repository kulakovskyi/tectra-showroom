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
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { CardSpec, Particles, PostcardScene } from '@showroom-engine/postcard';
import { TxButton } from '@tectra-ng/ui/button';
import { TxInput } from '@tectra-ng/ui/input';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxTextarea } from '@tectra-ng/ui/textarea';
import { TxToastService } from '@tectra-ng/ui/toast';
import { TxToggleButton } from '@tectra-ng/ui/toggle-button';
import { TxTooltip } from '@tectra-ng/ui/tooltip';
import {
  CARD_HASH,
  DEFAULT_CARD,
  MAX_PROPS,
  MESSAGE_LIMIT,
  PARTICLE_CHOICES,
  PROP_CHOICES,
  THEME_CHOICES,
} from '../../data/postcard-page.data';
import { decodeCard, encodeCard } from '../../functions/card.function';

@Component({
  selector: 'shw-postcard-page',
  imports: [FormsModule, TxButton, TxInput, TxProgressSpinner, TxSelectButton, TxTextarea, TxToggleButton, TxTooltip],
  templateUrl: './postcard-page.component.html',
  styleUrl: './postcard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostcardPageComponent {
  private document = inject(DOCUMENT);
  private toastService = inject(TxToastService);
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private scene: PostcardScene | null = null;
  private shared = this.sharedCard();
  protected themes = THEME_CHOICES;
  protected particleChoices = PARTICLE_CHOICES;
  protected propChoices = PROP_CHOICES;
  protected messageLimit = MESSAGE_LIMIT;
  protected maxProps = MAX_PROPS;
  protected viewing = signal(!!this.shared);
  protected ready = signal(false);
  protected card = signal<CardSpec>(this.shared ?? DEFAULT_CARD);
  protected left = computed(() => MESSAGE_LIMIT - this.card().message.length);

  constructor() {
    effect(() => {
      const card = this.card();
      if (this.ready()) void this.scene?.setCard(card);
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { PostcardScene } = await import('@showroom-engine/postcard');
      const scene = new PostcardScene();
      this.scene = scene;
      destroyRef.onDestroy(() => scene.dispose());
      scene.attach(this.stage().nativeElement);
      const view = this.document.defaultView;
      const frame = () => scene.setShift(!this.viewing() && (view?.innerWidth ?? 0) > 900 ? 190 : 0);
      frame();
      view?.addEventListener('resize', frame);
      destroyRef.onDestroy(() => view?.removeEventListener('resize', frame));
      await scene.init();
      await scene.setCard(this.card());
      scene.replay();
      this.ready.set(true);
    });
  }

  protected update<K extends keyof CardSpec>(key: K, value: CardSpec[K]): void {
    this.card.update((card) => ({ ...card, [key]: value }));
  }

  protected setTheme(id: string): void {
    const particles: Record<string, Particles> = { winter: 'snow', birthday: 'confetti', spring: 'petals', night: 'fireflies' };
    this.card.update((card) => ({ ...card, theme: id, particles: particles[id] ?? card.particles }));
    this.scene?.replay();
  }

  protected hasProp(id: string): boolean {
    return this.card().props.includes(id);
  }

  protected toggleProp(id: string, on: boolean): void {
    this.card.update((card) => {
      const props = on ? [...card.props.filter((item) => item !== id), id].slice(-MAX_PROPS) : card.props.filter((item) => item !== id);
      return { ...card, props };
    });
  }

  protected replay(): void {
    this.scene?.replay();
  }

  protected async share(): Promise<void> {
    const view = this.document.defaultView;
    if (!view) return;
    const url = `${view.location.origin}${view.location.pathname}#${CARD_HASH}${encodeCard(this.card())}`;
    try {
      await view.navigator.clipboard.writeText(url);
      this.toastService.success('Link to your card copied — send it to someone');
    } catch {
      this.toastService.info(url);
    }
  }

  protected download(): void {
    const image = this.scene?.capture();
    if (!image) return;
    const link = this.document.createElement('a');
    link.href = image;
    link.download = 'showroom-card.png';
    link.click();
  }

  protected makeOwn(): void {
    this.viewing.set(false);
    this.scene?.setShift((this.document.defaultView?.innerWidth ?? 0) > 900 ? 190 : 0);
    const view = this.document.defaultView;
    view?.history.replaceState(null, '', view.location.pathname);
  }

  private sharedCard(): CardSpec | null {
    const hash = this.document.defaultView?.location.hash ?? '';
    return hash.startsWith(`#${CARD_HASH}`) ? decodeCard(hash.slice(CARD_HASH.length + 1)) : null;
  }
}
