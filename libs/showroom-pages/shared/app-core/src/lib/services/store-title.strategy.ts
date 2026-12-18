import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { StoreService } from '@showroom-pages/shared/store';

/** Tab titles from the store: "Page — Brand", the brand and its tagline on the home page, the product name on a product page. */
@Injectable()
export class StoreTitleStrategy extends TitleStrategy {
  private title = inject(Title);
  private storeService = inject(StoreService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const brand = this.storeService.config()?.brand;
    const name = brand?.name ?? 'Showroom';
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    const product = route.params['id'] ? this.storeService.product(route.params['id']) : undefined;
    const page = product?.name ?? this.buildTitle(snapshot);
    this.title.setTitle(page ? `${page} — ${name}` : `${name} — ${brand?.tagline ?? ''}`.replace(/ — $/, ''));
  }
}
