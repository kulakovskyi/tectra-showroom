import type { CardSpec, Particles } from '@showroom-engine/postcard';

/** Packs a card into a short string for the address. */
export function encodeCard(card: CardSpec): string {
  const json = JSON.stringify([card.theme, card.particles, card.props, card.to, card.message, card.from]);
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Reads a card packed by `encodeCard`, or null. */
export function decodeCard(text: string): CardSpec | null {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const json = new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    const [theme, particles, props, to, message, from] = JSON.parse(json) as [string, Particles, string[], string, string, string];
    if (typeof theme !== 'string' || !Array.isArray(props)) return null;
    return {
      theme,
      particles,
      props: props.slice(0, 3).map(String),
      to: String(to).slice(0, 40),
      message: String(message).slice(0, 160),
      from: String(from).slice(0, 40),
    };
  } catch {
    return null;
  }
}
