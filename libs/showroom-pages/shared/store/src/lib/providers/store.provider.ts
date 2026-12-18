import { Provider } from '@angular/core';
import { CartService } from '../services/cart.service';
import { StageService } from '../services/stage.service';
import { StoreService } from '../services/store.service';

export function provideStore(): Provider[] {
  return [StoreService, CartService, StageService];
}
