import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CartService, OrderContact, OrderLink, orderLinks, orderText, StoreService } from '@showroom-pages/shared/store';
import { TxIcon } from '@tectra-ng/icons';
import { TxAmount } from '@tectra-ng/ui/amount';
import { TxButton } from '@tectra-ng/ui/button';
import { TxDialog } from '@tectra-ng/ui/dialog';
import { TxField } from '@tectra-ng/ui/field';
import { TxInput } from '@tectra-ng/ui/input';
import { TxRadioButton, TxRadioGroup } from '@tectra-ng/ui/radio-button';
import { TxStep, TxStepList, TxStepPanel, TxStepPanelContent, TxStepPanels, TxStepper } from '@tectra-ng/ui/stepper';
import { TxTextarea } from '@tectra-ng/ui/textarea';
import { CHANNEL_LABELS, EMPTY_CONTACT } from '../../data/checkout.data';

@Component({
  selector: 'shw-checkout-dialog',
  imports: [
    FormsModule,
    TxDialog,
    TxAmount,
    TxButton,
    TxField,
    TxIcon,
    TxInput,
    TxTextarea,
    TxRadioGroup,
    TxRadioButton,
    TxStepper,
    TxStepList,
    TxStep,
    TxStepPanels,
    TxStepPanel,
    TxStepPanelContent,
  ],
  templateUrl: './checkout-dialog.component.html',
  styleUrl: './checkout-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutDialogComponent {
  protected cartService = inject(CartService);
  protected storeService = inject(StoreService);
  private document = inject(DOCUMENT);
  protected step = signal(1);
  protected contact = signal<OrderContact>({ ...EMPTY_CONTACT });
  protected sent = signal(false);
  protected copied = signal(false);
  protected labels = CHANNEL_LABELS;
  protected store = computed(() => this.storeService.config());
  protected currency = computed(() => this.store()?.currency ?? 'EUR');
  protected deliveries = computed(() => this.store()?.checkout.deliveries ?? []);
  protected delivery = computed(() => this.deliveries().find((option) => option.id === this.contact().delivery));
  protected total = computed(() => this.cartService.subtotal() + (this.delivery()?.price ?? 0));
  protected contactReady = computed(() => {
    const contact = this.contact();
    return contact.name.trim().length > 1 && /.+@.+\..+/.test(contact.email) && contact.address.trim().length > 4;
  });
  protected text = computed(() => {
    const store = this.store();
    return store ? orderText(store, this.cartService.lines(), this.storeService.productMap(), this.contact()) : '';
  });
  protected links = computed<OrderLink[]>(() => {
    const store = this.store();
    return store ? orderLinks(store, this.text()) : [];
  });

  constructor() {
    effect(() => {
      if (!this.cartService.checkoutOpen()) return;
      this.step.set(1);
      this.sent.set(false);
      this.copied.set(false);
      const first = this.deliveries()[0]?.id ?? '';
      this.contact.update((contact) => ({ ...contact, delivery: contact.delivery || first }));
    });
  }

  protected update(field: keyof OrderContact, value: unknown): void {
    this.contact.update((contact) => ({ ...contact, [field]: typeof value === 'string' ? value : '' }));
  }

  protected async send(link: OrderLink): Promise<void> {
    if (link.copy) {
      try {
        await this.document.defaultView?.navigator.clipboard.writeText(this.text());
        this.copied.set(true);
      } catch {
        this.copied.set(false);
      }
    }
    this.document.defaultView?.open(link.url, link.channel === 'email' ? '_self' : '_blank', 'noopener');
    this.sent.set(true);
  }

  protected finish(): void {
    this.cartService.clear();
    this.cartService.checkoutOpen.set(false);
  }
}
