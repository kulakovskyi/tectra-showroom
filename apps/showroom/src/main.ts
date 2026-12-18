import { bootstrapApplication } from '@angular/platform-browser';
import { StoreConfig } from '@showroom-pages/shared/store';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

async function readStore(): Promise<StoreConfig | null> {
  try {
    const response = await fetch('content/store.json', { cache: 'no-cache' });
    return response.ok ? ((await response.json()) as StoreConfig) : null;
  } catch {
    return null;
  }
}

readStore()
  .then((store) => bootstrapApplication(AppComponent, appConfig(store)))
  .catch((error: unknown) => console.error(error));
