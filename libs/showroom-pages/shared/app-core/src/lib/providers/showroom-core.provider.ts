import { EnvironmentProviders, makeEnvironmentProviders, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
  withViewTransitions,
} from '@angular/router';
import { provideStore, STORE_CONFIG } from '@showroom-pages/shared/store';
import { provideTectra } from '@tectra-ng/core/config';
import { provideTxIcons, TX_ICONS } from '@tectra-ng/icons';
import { brandPreset } from '../functions/brand-preset.function';
import { markStageSwap } from '../functions/stage-transition.function';
import { StoreTitleStrategy } from '../services/store-title.strategy';
import { ShowroomCoreConfig } from '../types/app-core.interface';

export function provideShowroomCore(config: ShowroomCoreConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      config.routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
      withViewTransitions({ onViewTransitionCreated: markStageSwap }),
    ),
    provideTectra({ preset: brandPreset(config.store), mode: 'light', ripple: true }),
    provideTxIcons(TX_ICONS),
    { provide: STORE_CONFIG, useValue: config.store },
    provideStore(),
    { provide: TitleStrategy, useClass: StoreTitleStrategy },
  ]);
}
