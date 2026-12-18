import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, StoreService, WishlistService } from '@showroom-pages/shared/store';
import { ProductCardComponent } from '@showroom-pages/shared/ui';
import { TxButton } from '@tectra-ng/ui/button';
import { TxSelect } from '@tectra-ng/ui/select';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { SHOP_SORTS } from '../../data/shop.data';
import { ShopSort } from '../../types/shop.interface';

@Component({
  selector: 'shw-shop-page',
  imports: [FormsModule, ProductCardComponent, TxButton, TxSelect, TxSelectButton],
  templateUrl: './shop-page.component.html',
  styleUrl: './shop-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopPageComponent {
  readonly category = input<string>();
  readonly saved = input<string>();
  protected storeService = inject(StoreService);
  protected wishlistService = inject(WishlistService);
  protected onlySaved = signal<boolean | null>(null);
  protected showSaved = computed(() => this.onlySaved() ?? this.saved() === '1');
  protected sorts = SHOP_SORTS;
  protected sort = signal<ShopSort>('featured');
  protected picked = signal<string | null>(null);
  protected active = computed(() => this.picked() ?? this.category() ?? 'All');
  protected categories = computed(() => ['All', ...this.storeService.categories()]);
  protected products = computed(() => {
    const category = this.active();
    const saved = this.showSaved();
    const list = this.storeService
      .products()
      .filter((product) => (category === 'All' || product.category === category) && (!saved || this.wishlistService.has(product.id)));
    const sort = this.sort();
    if (sort === 'price-up') return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price-down') return [...list].sort((a, b) => b.price - a.price);
    if (sort === 'rating') return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return list;
  });

  protected pickCategory(value: unknown): void {
    if (typeof value === 'string') this.picked.set(value);
  }

  protected pickSort(value: unknown): void {
    if (SHOP_SORTS.some((sort) => sort.value === value)) this.sort.set(value as ShopSort);
  }

  protected track(product: Product): string {
    return product.id;
  }
}
