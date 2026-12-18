import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { CART_KEY } from '../data/store.data';
import { lineKey, unitPrice } from '../functions/pricing.function';
import { CartLine } from '../types/store.interface';
import { StoreService } from './store.service';

/** The cart, kept in this browser between visits. */
@Injectable()
export class CartService {
  private document = inject(DOCUMENT);
  private storeService = inject(StoreService);
  readonly lines = signal<CartLine[]>(this.restore());
  readonly open = signal(false);
  readonly checkoutOpen = signal(false);
  readonly count = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));
  readonly subtotal = computed(() =>
    this.lines().reduce((sum, line) => {
      const product = this.storeService.product(line.productId);
      return product ? sum + unitPrice(product, line.choices, line.extras) * line.quantity : sum;
    }, 0),
  );

  constructor() {
    effect(() => {
      const lines = this.lines();
      try {
        this.document.defaultView?.localStorage.setItem(CART_KEY, JSON.stringify(lines));
      } catch {
        return;
      }
    });
  }

  add(productId: string, choices: Record<string, string>, extras: string[], quantity: number): void {
    const key = lineKey(productId, choices, extras);
    this.lines.update((lines) => {
      const existing = lines.find((line) => line.key === key);
      if (existing) return lines.map((line) => (line === existing ? { ...line, quantity: line.quantity + quantity } : line));
      return [...lines, { key, productId, choices: { ...choices }, extras: [...extras], quantity }];
    });
  }

  setQuantity(key: string, quantity: number): void {
    if (quantity <= 0) this.remove(key);
    else this.lines.update((lines) => lines.map((line) => (line.key === key ? { ...line, quantity } : line)));
  }

  remove(key: string): void {
    this.lines.update((lines) => lines.filter((line) => line.key !== key));
  }

  clear(): void {
    this.lines.set([]);
  }

  private restore(): CartLine[] {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(CART_KEY);
      const lines = saved ? (JSON.parse(saved) as CartLine[]) : [];
      return Array.isArray(lines) ? lines.filter((line) => typeof line.productId === 'string' && line.quantity > 0) : [];
    } catch {
      return [];
    }
  }
}
