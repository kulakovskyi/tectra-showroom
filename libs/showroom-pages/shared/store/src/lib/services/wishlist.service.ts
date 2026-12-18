import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { WISHLIST_KEY } from '../data/store.data';

/** Products the visitor saved for later, kept in this browser. */
@Injectable()
export class WishlistService {
  private document = inject(DOCUMENT);
  readonly ids = signal<string[]>(this.restore());
  readonly count = computed(() => this.ids().length);

  constructor() {
    effect(() => {
      const ids = this.ids();
      try {
        this.document.defaultView?.localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
      } catch {
        return;
      }
    });
  }

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(id: string): boolean {
    const saved = !this.has(id);
    this.ids.update((ids) => (saved ? [...ids, id] : ids.filter((item) => item !== id)));
    return saved;
  }

  private restore(): string[] {
    try {
      const saved = JSON.parse(this.document.defaultView?.localStorage.getItem(WISHLIST_KEY) ?? '[]') as unknown;
      return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }
}
