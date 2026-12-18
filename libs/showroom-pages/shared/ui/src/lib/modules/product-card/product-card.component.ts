import { booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { defaultChoices, Product, StageService, StoreService, WishlistService } from '@showroom-pages/shared/store';
import { TxIcon } from '@tectra-ng/icons';
import { TxAmount } from '@tectra-ng/ui/amount';
import { TxRating } from '@tectra-ng/ui/rating';
import { TxSkeleton } from '@tectra-ng/ui/skeleton';
import { TxTag } from '@tectra-ng/ui/tag';

@Component({
  selector: 'shw-product-card',
  imports: [FormsModule, RouterLink, TxAmount, TxIcon, TxRating, TxTag, TxSkeleton],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  readonly compact = input(false, { transform: booleanAttribute });
  protected stageService = inject(StageService);
  protected storeService = inject(StoreService);
  protected wishlistService = inject(WishlistService);
  protected currency = computed(() => this.storeService.config()?.currency ?? 'EUR');
  protected image = computed(() => this.stageService.snapshotOf(this.product(), defaultChoices(this.product())));
  protected swatches = computed(() => (this.product().options ?? []).find((option) => option.type === 'swatch')?.choices ?? []);

  constructor() {
    effect(() => this.stageService.snapshot(this.product(), defaultChoices(this.product())));
  }
}
