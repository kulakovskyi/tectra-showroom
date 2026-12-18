import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CartLine, CartService, choicesLabel, StageService, StoreService, unitPrice } from '@showroom-pages/shared/store';
import { TxIcon } from '@tectra-ng/icons';
import { TxAmount } from '@tectra-ng/ui/amount';
import { TxButton } from '@tectra-ng/ui/button';
import { TxDrawer, TxDrawerFooter } from '@tectra-ng/ui/drawer';
import { TxInputNumber } from '@tectra-ng/ui/input-number';

@Component({
  selector: 'shw-cart-drawer',
  imports: [FormsModule, TxDrawer, TxDrawerFooter, TxAmount, TxButton, TxIcon, TxInputNumber],
  templateUrl: './cart-drawer.component.html',
  styleUrl: './cart-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartDrawerComponent {
  protected cartService = inject(CartService);
  protected storeService = inject(StoreService);
  private stageService = inject(StageService);
  private router = inject(Router);
  protected currency = computed(() => this.storeService.config()?.currency ?? 'EUR');
  protected rows = computed(() =>
    this.cartService.lines().flatMap((line) => {
      const product = this.storeService.product(line.productId);
      if (!product) return [];
      return [{ line, product, label: choicesLabel(product, line), price: unitPrice(product, line.choices, line.extras) }];
    }),
  );

  constructor() {
    effect(() => {
      if (!this.cartService.open()) return;
      for (const row of this.rows()) this.stageService.snapshot(row.product, row.line.choices);
    });
  }

  protected image(line: CartLine): string {
    const product = this.storeService.product(line.productId);
    return product ? this.stageService.snapshotOf(product, line.choices) : '';
  }

  protected setQuantity(line: CartLine, value: unknown): void {
    if (typeof value === 'number') this.cartService.setQuantity(line.key, Math.round(value));
  }

  protected browse(): void {
    this.cartService.open.set(false);
    void this.router.navigate(['/shop']);
  }

  protected checkout(): void {
    this.cartService.open.set(false);
    this.cartService.checkoutOpen.set(true);
  }
}
