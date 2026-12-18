import { Routes } from '@angular/router';

export const appRoutes: Routes = [{ path: '', loadChildren: () => import('@showroom-pages/shell').then((m) => m.SHOWROOM_ROUTES) }];
