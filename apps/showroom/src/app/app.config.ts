import { ApplicationConfig } from '@angular/core';
import { provideShowroomCore } from '@showroom-pages/shared/app-core';
import { StoreConfig } from '@showroom-pages/shared/store';
import { appRoutes } from './app.routes';

export function appConfig(store: StoreConfig | null): ApplicationConfig {
  return { providers: [provideShowroomCore({ routes: appRoutes, store })] };
}
