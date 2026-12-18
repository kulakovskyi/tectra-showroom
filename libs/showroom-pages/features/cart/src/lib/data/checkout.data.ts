import { OrderContact } from '@showroom-pages/shared/store';

export const EMPTY_CONTACT: OrderContact = { name: '', email: '', phone: '', address: '', delivery: '', note: '' };

export const CHANNEL_LABELS: Record<'email' | 'whatsapp' | 'telegram', { label: string; icon: string }> = {
  email: { label: 'Send the order by e-mail', icon: 'envelope' },
  whatsapp: { label: 'Send it on WhatsApp', icon: 'comment' },
  telegram: { label: 'Copy it and open Telegram', icon: 'send' },
};
