import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HotspotSpec, ScreenPoint, StageMode } from '@showroom-engine/core';
import { StageService } from '@showroom-pages/shared/store';
import { FormsModule } from '@angular/forms';
import { TxButton } from '@tectra-ng/ui/button';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { STAGE_MODES } from '../../data/product.data';

@Component({
  selector: 'shw-product-stage',
  imports: [FormsModule, TxButton, TxProgressSpinner, TxSelectButton],
  templateUrl: './product-stage.component.html',
  styleUrl: './product-stage.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductStageComponent {
  readonly hotspots = input<HotspotSpec[]>([]);
  readonly interactive = input(true);
  readonly size = input<[number, number, number] | undefined>(undefined);
  protected stageService = inject(StageService);
  private document = inject(DOCUMENT);
  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected points = signal<ScreenPoint[]>([]);
  protected opened = signal<number | null>(null);
  protected hinted = signal(false);
  protected touch = signal(false);
  protected modes = STAGE_MODES;
  protected measuring = signal(false);
  protected labels = signal<(ScreenPoint & { text: string })[]>([]);

  constructor() {
    effect(() => {
      this.size();
      untracked(() => this.measure(false));
    });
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
        const labels = this.measuring() ? this.stageService.dimensionPoints() : [];
        const shown = this.labels();
        if (
          labels.length !== shown.length ||
          labels.some(
            (label, i) =>
              Math.abs(label.x - shown[i].x) > 0.5 || Math.abs(label.y - shown[i].y) > 0.5 || label.visible !== shown[i].visible,
          )
        )
          this.labels.set(labels.map((label) => ({ ...label, x: Math.round(label.x), y: Math.round(label.y) })));
      };
      follow();
      destroyRef.onDestroy(() => {
        view?.cancelAnimationFrame(frame);
        this.stageService.setDimensions(null);
        this.stageService.detach(host);
      });
    });
  }

  protected setMode(mode: unknown): void {
    if (mode === 'studio' || mode === 'room') void this.stageService.setMode(mode as StageMode).then(() => this.measure(this.measuring()));
  }

  protected measure(on: boolean): void {
    this.measuring.set(on);
    this.stageService.setDimensions(on ? (this.size() ?? null) : null);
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
