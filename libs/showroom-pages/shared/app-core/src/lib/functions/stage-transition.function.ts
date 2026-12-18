import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ViewTransitionInfo } from '@angular/router';
import { STAGE_SWAP_CLASS } from '../data/app-core.data';

function isProduct(route: ActivatedRouteSnapshot): boolean {
  for (let current: ActivatedRouteSnapshot | null = route; current; current = current.firstChild) {
    if (current.routeConfig?.path === 'p/:id') return true;
  }
  return false;
}

/** Marks a product-to-product navigation so the old 3D stage is not cross-faded over the live one. */
export function markStageSwap({ transition, from, to }: ViewTransitionInfo): void {
  const root = inject(DOCUMENT).documentElement;
  if (!isProduct(from) || !isProduct(to)) return;
  root.classList.add(STAGE_SWAP_CLASS);
  void transition.finished.finally(() => root.classList.remove(STAGE_SWAP_CLASS));
}
