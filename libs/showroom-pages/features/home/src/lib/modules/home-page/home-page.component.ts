import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HomeBlocksComponent } from '../home-blocks/home-blocks.component';
import { HomeHeroComponent } from '../home-hero/home-hero.component';

@Component({
  selector: 'shw-home-page',
  imports: [HomeHeroComponent, HomeBlocksComponent],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent {}
