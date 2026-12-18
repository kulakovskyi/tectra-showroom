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
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { defaultChoices, LinkItem, Product, StageService, StoreService } from '@showroom-pages/shared/store';
import { ProductCardComponent } from '@showroom-pages/shared/ui';
import { TxIcon } from '@tectra-ng/icons';

@Component({
  selector: 'shw-links-page',
  imports: [RouterLink, ProductCardComponent, TxIcon],
  templateUrl: './links-page.component.html',
  styleUrl: './links-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinksPageComponent {
  protected storeService = inject(StoreService);
  private stageService = inject(StageService);
  private document = inject(DOCUMENT);
  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected links = computed(() => this.storeService.config()?.links);
  protected brand = computed(() => this.storeService.config()?.brand);
  protected featured = computed<Product[]>(() => (this.links()?.featured ?? []).flatMap((id) => this.storeService.product(id) ?? []));

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const host = this.host().nativeElement;
      void this.stageService.attach(host, true, false);
      destroyRef.onDestroy(() => this.stageService.detach(host));
    });
    effect(() => {
      const product = this.featured()[0];
      if (product) untracked(() => void this.stageService.show(product, defaultChoices(product), []));
    });
  }

  protected internal(link: LinkItem): boolean {
    return link.url.startsWith('/');
  }

  protected track(product: Product): string {
    return product.id;
  }

  protected year = new Date().getFullYear();
  protected origin = this.document.location?.host ?? '';
}
