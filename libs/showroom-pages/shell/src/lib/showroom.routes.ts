import { Routes } from '@angular/router';
import { ShellLayoutComponent } from './modules/shell-layout/shell-layout.component';

export const SHOWROOM_ROUTES: Routes = [
  {
    path: '',
    component: ShellLayoutComponent,
    children: [
      {
        path: '',
        loadChildren: () => import('@showroom-pages/home').then((m) => m.HOME_ROUTES),
        title: 'Halden — Objects for slow living',
      },
      { path: 'shop', loadChildren: () => import('@showroom-pages/shop').then((m) => m.SHOP_ROUTES), title: 'Shop' },
      { path: 'p/:id', loadChildren: () => import('@showroom-pages/product').then((m) => m.PRODUCT_ROUTES) },
      { path: 'links', loadChildren: () => import('@showroom-pages/links').then((m) => m.LINKS_ROUTES), title: 'Links' },
      { path: 'apps', loadChildren: () => import('@showroom-pages/apps').then((m) => m.APPS_ROUTES), title: 'Apps' },
      { path: 'apps/planner', loadChildren: () => import('@showroom-pages/planner').then((m) => m.PLANNER_ROUTES), title: 'Room planner' },
      { path: 'apps/globe', loadChildren: () => import('@showroom-pages/globe').then((m) => m.GLOBE_ROUTES), title: 'Live globe' },
      { path: 'apps/studio', loadChildren: () => import('@showroom-pages/studio').then((m) => m.STUDIO_ROUTES), title: 'Music studio' },
      { path: 'apps/focus', loadChildren: () => import('@showroom-pages/focus').then((m) => m.FOCUS_ROUTES), title: 'Focus room' },
      {
        path: 'apps/postcard',
        loadChildren: () => import('@showroom-pages/postcard').then((m) => m.POSTCARD_ROUTES),
        title: '3D postcard',
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
