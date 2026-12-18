import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { HotspotSpec, ScreenPoint } from '@showroom-engine/core';
import { StageService } from '@showroom-pages/shared/store';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';

@Component({
  selector: 'shw-product-stage',
  imports: [TxProgressSpinner],
  templateUrl: './product-stage.component.html',
  styleUrl: './product-stage.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductStageComponent {
  readonly hotspots = input<HotspotSpec[]>([]);
  readonly interactive = input(true);
  protected stageService = inject(StageService);
  private document = inject(DOCUMENT);
  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected points = signal<ScreenPoint[]>([]);
  protected opened = signal<number | null>(null);
  protected hinted = signal(false);
  protected touch = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const view = this.document.defaultView;
      const host = this.host().nativeElement;
      this.touch.set(view?.matchMedia('(pointer: coarse)').matches ?? false);
      void this.stageService.attach(host, this.interactive());
      let frame = 0;
      const follow = () => {
        frame = view?.requestAnimationFrame(follow) ?? 0;
        const next = this.stageService.hotspotPoints();
        const current = this.points();
        const moved =
          next.length !== current.length ||
          next.some(
            (point, i) =>
              Math.abs(point.x - current[i].x) > 0.5 || Math.abs(point.y - current[i].y) > 0.5 || point.visible !== current[i].visible,
          );
        if (moved) this.points.set(next.map((point) => ({ x: Math.round(point.x), y: Math.round(point.y), visible: point.visible })));
      };
      follow();
      destroyRef.onDestroy(() => {
        view?.cancelAnimationFrame(frame);
        this.stageService.detach(host);
      });
    });
  }

  protected toggle(index: number): void {
    const next = this.opened() === index ? null : index;
    this.opened.set(next);
    if (next !== null) this.stageService.focusHotspot(next);
  }

  protected touched(): void {
    this.hinted.set(true);
  }
}
