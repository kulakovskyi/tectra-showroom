import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { STORE_URL } from '../data/store.data';
import { Product, StoreConfig } from '../types/store.interface';

/** The store config read before the app starts, when the page has one. */
export const STORE_CONFIG = new InjectionToken<StoreConfig | null>('STORE_CONFIG', { factory: () => null });

/** The store read from content/store.json: brand, products and pages. Everything the site shows comes from here. */
@Injectable()
export class StoreService {
  private document = inject(DOCUMENT);
  readonly config = signal<StoreConfig | null>(inject(STORE_CONFIG));
  readonly failed = signal(false);
  readonly products = computed(() => this.config()?.products ?? []);
  readonly productMap = computed(() => new Map(this.products().map((product) => [product.id, product])));
  readonly categories = computed(() => [...new Set(this.products().map((product) => product.category))]);

  async load(): Promise<void> {
    const view = this.document.defaultView;
    if (!view || this.config()) return;
    try {
      const response = await view.fetch(STORE_URL, { cache: 'no-cache' });
      this.config.set((await response.json()) as StoreConfig);
    } catch (error) {
      console.error(error);
      this.failed.set(true);
    }
  }

  product(id: string): Product | undefined {
    return this.productMap().get(id);
  }
}
