import { CartLine, OrderContact, OrderLink, Product, StoreConfig } from '../types/store.interface';
import { choicesLabel, unitPrice } from './pricing.function';

/** Money as the store writes it. */
export function formatMoney(store: StoreConfig, amount: number): string {
  return new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency, maximumFractionDigits: 0 }).format(amount);
}

/** The order as plain text, ready for an e-mail or a chat message. */
export function orderText(store: StoreConfig, lines: CartLine[], products: Map<string, Product>, contact: OrderContact): string {
  const delivery = store.checkout.deliveries.find((option) => option.id === contact.delivery);
  const rows = lines.flatMap((line) => {
    const product = products.get(line.productId);
    if (!product) return [];
    const price = unitPrice(product, line.choices, line.extras);
    return [`• ${line.quantity} × ${product.name} (${choicesLabel(product, line)}) — ${formatMoney(store, price * line.quantity)}`];
  });
  const subtotal = lines.reduce((sum, line) => {
    const product = products.get(line.productId);
    return product ? sum + unitPrice(product, line.choices, line.extras) * line.quantity : sum;
  }, 0);
  const total = subtotal + (delivery?.price ?? 0);
  return [
    `Hello ${store.brand.name}, I would like to order:`,
    '',
    ...rows,
    '',
    `Delivery: ${delivery?.label ?? '—'}${delivery?.price ? ` (${formatMoney(store, delivery.price)})` : ''}`,
    `Total: ${formatMoney(store, total)}`,
    '',
    `Name: ${contact.name}`,
    `E-mail: ${contact.email}`,
    contact.phone ? `Phone: ${contact.phone}` : '',
    `Address: ${contact.address}`,
    contact.note ? `Note: ${contact.note}` : '',
  ]
    .filter((row, index, all) => row !== '' || all[index - 1] !== '')
    .join('\n');
}

/** Where each channel sends the prepared order; Telegram cannot prefill a chat, so its text is copied first. */
export function orderLinks(store: StoreConfig, text: string): OrderLink[] {
  const checkout = store.checkout;
  return checkout.channels.flatMap((channel): OrderLink[] => {
    if (channel === 'email' && checkout.email)
      return [
        {
          channel,
          copy: false,
          url: `mailto:${checkout.email}?subject=${encodeURIComponent(`Order — ${store.brand.name}`)}&body=${encodeURIComponent(text)}`,
        },
      ];
    if (channel === 'whatsapp' && checkout.whatsapp)
      return [{ channel, copy: false, url: `https://wa.me/${checkout.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` }];
    if (channel === 'telegram' && checkout.telegram)
      return [{ channel, copy: true, url: `https://t.me/${checkout.telegram.replace(/^@/, '')}` }];
    return [];
  });
}
