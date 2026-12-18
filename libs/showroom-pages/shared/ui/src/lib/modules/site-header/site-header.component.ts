import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CartService, StoreService, WishlistService } from '@showroom-pages/shared/store';
import { TxButton } from '@tectra-ng/ui/button';
import { TxOverlayBadge } from '@tectra-ng/ui/overlay-badge';

@Component({
  selector: 'shw-site-header',
  imports: [RouterLink, RouterLinkActive, TxButton, TxOverlayBadge],
  templateUrl: './site-header.component.html',
  styleUrl: './site-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeaderComponent {
  protected storeService = inject(StoreService);
  protected cartService = inject(CartService);
  protected wishlistService = inject(WishlistService);
  protected brand = computed(() => this.storeService.config()?.brand);
}
