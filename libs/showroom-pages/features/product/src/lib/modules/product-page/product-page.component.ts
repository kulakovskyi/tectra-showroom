import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DOCUMENT, Location } from '@angular/common';
import { TxTooltip } from '@tectra-ng/ui/tooltip';
import {
  CartService,
  defaultChoices,
  Product,
  productLook,
  ProductOption,
  StageService,
  StoreService,
  unitPrice,
  WishlistService,
} from '@showroom-pages/shared/store';
import { ProductCardComponent } from '@showroom-pages/shared/ui';
import { TxAccordion, TxAccordionContent, TxAccordionHeader, TxAccordionPanel } from '@tectra-ng/ui/accordion';
import { TxAmount } from '@tectra-ng/ui/amount';
import { TxButton } from '@tectra-ng/ui/button';
import { TxCheckbox } from '@tectra-ng/ui/checkbox';
import { TxColorSwatches } from '@tectra-ng/ui/color-swatches';
import { TxInputNumber } from '@tectra-ng/ui/input-number';
import { TxRating } from '@tectra-ng/ui/rating';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxTag } from '@tectra-ng/ui/tag';
import { TxToastService } from '@tectra-ng/ui/toast';
import { ProductStageComponent } from '../product-stage/product-stage.component';

@Component({
  selector: 'shw-product-page',
  imports: [
    FormsModule,
    RouterLink,
    ProductStageComponent,
    ProductCardComponent,
    TxAccordion,
    TxAccordionPanel,
    TxAccordionHeader,
    TxAccordionContent,
    TxAmount,
    TxButton,
    TxCheckbox,
    TxColorSwatches,
    TxInputNumber,
    TxRating,
    TxSelectButton,
    TxTag,
    TxTooltip,
  ],
  templateUrl: './product-page.component.html',
  styleUrl: './product-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPageComponent {
  readonly id = input.required<string>();
  protected storeService = inject(StoreService);
  protected cartService = inject(CartService);
  private stageService = inject(StageService);
  private toastService = inject(TxToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private document = inject(DOCUMENT);
  private location = inject(Location);
  protected wishlistService = inject(WishlistService);
  protected product = computed(() => this.storeService.product(this.id()));
  protected currency = computed(() => this.storeService.config()?.currency ?? 'EUR');
  protected choices = signal<Record<string, string>>({});
  protected extras = signal<string[]>([]);
  protected quantity = signal(1);
  protected price = computed(() => {
    const product = this.product();
    return product ? unitPrice(product, this.choices(), this.extras()) : 0;
  });
  protected total = computed(() => this.price() * this.quantity());
  protected related = computed(() => {
    const product = this.product();
    if (!product) return [];
    const others = this.storeService.products().filter((other) => other.id !== product.id);
    return [
      ...others.filter((other) => other.category === product.category),
      ...others.filter((other) => other.category !== product.category),
    ].slice(0, 3);
  });
  protected openDetails = signal<string[]>(['0']);

  constructor() {
    effect(() => {
      const product = this.product();
      if (!product) return;
      untracked(() => {
        const choices = this.choicesFromUrl(product);
        this.choices.set(choices);
        this.extras.set([]);
        this.quantity.set(1);
        void this.stageService.show(product, choices);
      });
    });
    effect(() => {
      const product = this.product();
      const choices = this.choices();
      if (!product) return;
      untracked(() => {
        this.stageService.setLook(productLook(product, choices));
        const defaults = defaultChoices(product);
        const changed = Object.fromEntries(Object.entries(choices).filter(([option, choice]) => defaults[option] !== choice));
        const query = new URLSearchParams(changed).toString();
        const path = this.location.path().split('?')[0];
        if (this.location.path() !== (query ? `${path}?${query}` : path)) this.location.replaceState(path, query);
      });
    });
  }

  protected swatchOptions(option: ProductOption): { value: string; color: string; label: string }[] {
    return option.choices.map((choice) => ({ value: choice.id, color: choice.color ?? '#ccc', label: choice.label }));
  }

  protected choiceOptions(option: ProductOption): { value: string; label: string }[] {
    return option.choices.map((choice) => ({
      value: choice.id,
      label: choice.price ? `${choice.label} +${this.money(choice.price)}` : choice.label,
    }));
  }

  protected picked(option: ProductOption): { label: string; price: number } {
    const choice = option.choices.find((item) => item.id === this.choices()[option.id]) ?? option.choices[0];
    return { label: choice?.label ?? '', price: choice?.price ?? 0 };
  }

  protected pick(option: ProductOption, value: unknown): void {
    if (typeof value !== 'string' || !option.choices.some((choice) => choice.id === value)) return;
    this.choices.update((choices) => ({ ...choices, [option.id]: value }));
  }

  protected toggleExtra(id: string, on: unknown): void {
    this.extras.update((extras) => (on ? [...new Set([...extras, id])] : extras.filter((extra) => extra !== id)));
  }

  protected setQuantity(value: unknown): void {
    if (typeof value === 'number' && value >= 1) this.quantity.set(Math.min(20, Math.round(value)));
  }

  protected addToCart(buyNow = false): void {
    const product = this.product();
    if (!product) return;
    this.cartService.add(product.id, this.choices(), this.extras(), this.quantity());
    if (buyNow) {
      this.cartService.checkoutOpen.set(true);
      return;
    }
    this.toastService.success(`${product.name} is in your cart`, {
      actions: [{ label: 'View cart', run: () => this.cartService.open.set(true) }],
    });
  }

  protected money(amount: number): string {
    const store = this.storeService.config();
    return new Intl.NumberFormat(store?.locale ?? 'en', {
      style: 'currency',
      currency: store?.currency ?? 'EUR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  protected toggleSaved(id: string): void {
    const saved = this.wishlistService.toggle(id);
    this.toastService.info(
      saved ? 'Saved for later' : 'Removed from saved',
      saved ? { actions: [{ label: 'See saved', run: () => void this.router.navigate(['/shop'], { queryParams: { saved: 1 } }) }] } : {},
    );
  }

  protected async share(name: string): Promise<void> {
    const view = this.document.defaultView;
    if (!view) return;
    const url = view.location.href;
    try {
      if (view.navigator.share) await view.navigator.share({ title: name, url });
      else {
        await view.navigator.clipboard.writeText(url);
        this.toastService.success('Link to this configuration copied');
      }
    } catch {
      return;
    }
  }

  private choicesFromUrl(product: Product): Record<string, string> {
    const params = this.route.snapshot.queryParamMap;
    const choices = defaultChoices(product);
    for (const option of product.options ?? []) {
      const wanted = params.get(option.id);
      if (wanted && option.choices.some((choice) => choice.id === wanted)) choices[option.id] = wanted;
    }
    return choices;
  }

  protected back(): void {
    void this.router.navigate(['/shop']);
  }

  protected trackProduct(product: Product): string {
    return product.id;
  }
}
