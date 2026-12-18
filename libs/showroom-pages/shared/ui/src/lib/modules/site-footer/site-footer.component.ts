import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreService } from '@showroom-pages/shared/store';

@Component({
  selector: 'shw-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.component.html',
  styleUrl: './site-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooterComponent {
  protected storeService = inject(StoreService);
  protected brand = computed(() => this.storeService.config()?.brand);
  protected year = new Date().getFullYear();
}
