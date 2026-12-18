import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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
}
