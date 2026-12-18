import { createTectraPreset, TECTRA_STYLES, TectraPreset } from '@tectra-ng/themes';
import { TectraAccent, TectraPrimary, TectraSurface } from '@tectra-ng/tokens';
import { StoreConfig } from '@showroom-pages/shared/store';

const FALLBACK_PRIMARY: TectraAccent = 'amber';
const FALLBACK_SURFACE: TectraSurface = 'stone';

/** The tectra theme for the store's brand: its primary colour and surface palette, falling back to warm defaults. */
export function brandPreset(store: StoreConfig | null): TectraPreset {
  return createTectraPreset({
    style: TECTRA_STYLES.tectra,
    primary: (store?.brand.primary ?? FALLBACK_PRIMARY) as TectraPrimary,
    surface: (store?.brand.surface ?? FALLBACK_SURFACE) as TectraSurface,
  });
}
