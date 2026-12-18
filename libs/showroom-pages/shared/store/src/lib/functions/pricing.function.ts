import { mergeLooks, ProductLook } from '@showroom-engine/core';
import { CartLine, OptionChoice, Product } from '../types/store.interface';

/** The choice picked for each option, falling back to the first choice. */
export function pickedChoices(product: Product, choices: Record<string, string>): OptionChoice[] {
  return (product.options ?? []).map((option) => option.choices.find((choice) => choice.id === choices[option.id]) ?? option.choices[0]);
}

/** The first choice of every option: what a product page starts with. */
export function defaultChoices(product: Product): Record<string, string> {
  return Object.fromEntries((product.options ?? []).map((option) => [option.id, option.choices[0]?.id ?? '']));
}

/** Price of one piece with the picked choices and extras. */
export function unitPrice(product: Product, choices: Record<string, string>, extras: string[] = []): number {
  const options = pickedChoices(product, choices).reduce((sum, choice) => sum + (choice?.price ?? 0), 0);
  const added = (product.extras ?? []).filter((extra) => extras.includes(extra.id)).reduce((sum, extra) => sum + extra.price, 0);
  return product.price + options + added;
}

/** How the picked choices recolour the model. */
export function productLook(product: Product, choices: Record<string, string>): ProductLook {
  return mergeLooks(product.look ?? {}, ...pickedChoices(product, choices).map((choice) => choice?.look ?? {}));
}

/** A short text of the picked choices and extras, e.g. "Sage · Swivel base · Care kit". */
export function choicesLabel(product: Product, line: Pick<CartLine, 'choices' | 'extras'>): string {
  const picked = pickedChoices(product, line.choices).map((choice) => choice?.label);
  const extras = (product.extras ?? []).filter((extra) => line.extras.includes(extra.id)).map((extra) => extra.label);
  return [...picked, ...extras].filter(Boolean).join(' · ');
}

/** A stable key for a product with its choices and extras, so the same configuration adds up in the cart. */
export function lineKey(productId: string, choices: Record<string, string>, extras: string[]): string {
  const picked = Object.entries(choices)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([option, choice]) => `${option}=${choice}`);
  return [productId, ...picked, ...[...extras].sort()].join('|');
}

/** The product's largest real side in metres, from its size in centimetres (one metre when unknown). */
export function realMeters(product: Product): number {
  return product.size ? Math.max(...product.size) / 100 : 1;
}
