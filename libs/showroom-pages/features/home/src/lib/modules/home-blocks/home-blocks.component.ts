import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  CartService,
  defaultChoices,
  formatMoney,
  HomeBlock,
  LookPlacement,
  Product,
  StageService,
  StoreService,
  unitPrice,
} from '@showroom-pages/shared/store';
import { LOOK_SHOT } from '../../data/home.data';
import { ProductCardComponent } from '@showroom-pages/shared/ui';
import { TxIcon } from '@tectra-ng/icons';
import { TxAccordion, TxAccordionContent, TxAccordionHeader, TxAccordionPanel } from '@tectra-ng/ui/accordion';
import { TxButton } from '@tectra-ng/ui/button';
import { TxInput } from '@tectra-ng/ui/input';
import { TxRating } from '@tectra-ng/ui/rating';

@Component({
  selector: 'shw-home-blocks',
  imports: [
    FormsModule,
    RouterLink,
    ProductCardComponent,
    TxIcon,
    TxAccordion,
    TxAccordionPanel,
    TxAccordionHeader,
    TxAccordionContent,
    TxButton,
    TxInput,
    TxRating,
  ],
  templateUrl: './home-blocks.component.html',
  styleUrl: './home-blocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeBlocksComponent {
  protected storeService = inject(StoreService);
  protected stageService = inject(StageService);
  protected blocks = computed(() => this.storeService.config()?.home.blocks ?? []);
  protected email = signal('');
  protected subscribed = signal(false);
  protected openDot = signal<string | null>(null);
  private cartService = inject(CartService);

  constructor() {
    effect(() => {
      this.blocks().forEach((block, index) => {
        if (block.type === 'look') this.stageService.lookShot(`look-${index}`, this.placed(block.items), LOOK_SHOT.width, LOOK_SHOT.height);
      });
      for (const block of this.blocks()) {
        if (block.type !== 'story') continue;
        const product = this.storeService.product(block.product);
        if (product) this.stageService.snapshot(product, defaultChoices(product));
      }
    });
  }

  protected lookOf(index: number) {
    return this.stageService.looks()[`look-${index}`] ?? null;
  }

  protected placed(items: LookPlacement[]) {
    return items.flatMap((item) => {
      const product = this.storeService.product(item.product);
      return product ? [{ product, at: item.at, turn: item.turn, choices: { ...defaultChoices(product), ...(item.choices ?? {}) } }] : [];
    });
  }

  protected lookTotal(items: LookPlacement[]): string {
    const config = this.storeService.config();
    const total = this.placed(items).reduce((sum, item) => sum + unitPrice(item.product, item.choices, []), 0);
    return config ? formatMoney(config, total) : '';
  }

  protected priceOf(item: { product: Product; choices: Record<string, string> }): string {
    const config = this.storeService.config();
    return config ? formatMoney(config, unitPrice(item.product, item.choices, [])) : '';
  }

  protected toggleDot(key: string): void {
    this.openDot.update((open) => (open === key ? null : key));
  }

  protected addLook(items: LookPlacement[]): void {
    for (const item of this.placed(items)) this.cartService.add(item.product.id, item.choices, [], 1);
    this.cartService.open.set(true);
  }

  protected productsOf(ids: string[]): Product[] {
    return ids.flatMap((id) => this.storeService.product(id) ?? []);
  }

  protected storyImage(id: string): string {
    const product = this.storeService.product(id);
    if (!product) return '';
    return this.stageService.snapshotOf(product, defaultChoices(product));
  }

  protected subscribeLink(block: Extract<HomeBlock, { type: 'newsletter' }>): string {
    return `mailto:${block.email}?subject=${encodeURIComponent('Subscribe')}&body=${encodeURIComponent(`Please add ${this.email()} to the letters.`)}`;
  }

  protected subscribe(): void {
    this.subscribed.set(true);
  }

  protected track(product: Product): string {
    return product.id;
  }
}
