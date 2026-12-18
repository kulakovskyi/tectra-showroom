import { Routes } from '@angular/router';
import { StoreConfig } from '@showroom-pages/shared/store';

/** What the app shell passes to the core providers. */
export interface ShowroomCoreConfig {
  routes: Routes;
  store: StoreConfig | null;
}
