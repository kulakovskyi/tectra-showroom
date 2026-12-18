import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { defaultChoices, HomeBlock, Product, StageService, StoreService } from '@showroom-pages/shared/store';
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

  constructor() {
    effect(() => {
      for (const block of this.blocks()) {
        if (block.type !== 'story') continue;
        const product = this.storeService.product(block.product);
        if (product) this.stageService.snapshot(product, defaultChoices(product));
      }
    });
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
