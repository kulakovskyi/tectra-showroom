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
      { path: 'room', loadChildren: () => import('@showroom-pages/planner').then((m) => m.PLANNER_ROUTES), title: 'Furnish a room' },
      { path: '**', redirectTo: '' },
    ],
  },
];
