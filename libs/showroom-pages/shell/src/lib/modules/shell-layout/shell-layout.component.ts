import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CartDrawerComponent, CheckoutDialogComponent } from '@showroom-pages/cart';
import { StoreService } from '@showroom-pages/shared/store';
import { SiteFooterComponent, SiteHeaderComponent } from '@showroom-pages/shared/ui';
import { TxToast } from '@tectra-ng/ui/toast';

@Component({
  selector: 'shw-shell-layout',
  imports: [RouterOutlet, SiteHeaderComponent, SiteFooterComponent, CartDrawerComponent, CheckoutDialogComponent, TxToast],
  templateUrl: './shell-layout.component.html',
  styleUrl: './shell-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellLayoutComponent {
  protected storeService = inject(StoreService);
  private router = inject(Router);
  protected inApp = signal(this.isApp(this.router.url));

  constructor() {
    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) this.inApp.set(this.isApp(event.urlAfterRedirects));
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  }

  private isApp(url: string): boolean {
    return /^\/room(\/|\?|#|$)/.test(url);
  }
}
