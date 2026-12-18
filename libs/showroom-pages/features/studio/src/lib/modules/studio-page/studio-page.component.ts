import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { DrumVoice, Pattern, SoundEngine, VisualizerScene } from '@showroom-engine/sound';
import { TxButton } from '@tectra-ng/ui/button';
import { TxKnob } from '@tectra-ng/ui/knob';
import { TxSelect } from '@tectra-ng/ui/select';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxToastService } from '@tectra-ng/ui/toast';
import { TxTooltip } from '@tectra-ng/ui/tooltip';
import { BEAT_HASH, BEAT_KEY, DRUM_ROWS, KEYS, MIX_ROWS, NOTE_NAMES, PRESETS, SYNTHS } from '../../data/studio.data';
import { decodePattern, encodePattern } from '../../functions/pattern.function';

@Component({
  selector: 'shw-studio-page',
  imports: [FormsModule, TxButton, TxKnob, TxSelect, TxSelectButton, TxTooltip],
  templateUrl: './studio-page.component.html',
  styleUrl: './studio-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudioPageComponent {
  private document = inject(DOCUMENT);
  private toastService = inject(TxToastService);
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private engine: SoundEngine | null = null;
  private visualizer: VisualizerScene | null = null;
  protected drumRows = DRUM_ROWS;
  protected mixRows = MIX_ROWS;
  protected synths = SYNTHS;
  protected keys = KEYS;
  protected presets = PRESETS.map((preset) => ({ label: preset.name, value: preset.id }));
  protected stepIndexes = Array.from({ length: 16 }, (_, i) => i);
  protected noteRows = Array.from({ length: 8 }, (_, i) => 7 - i);
  protected pattern = signal<Pattern>(this.initialPattern());
  protected preset = signal<string | null>(null);
  protected synth = signal<'bass' | 'lead'>('bass');
  protected playing = signal(false);
  protected step = signal(-1);
  protected ready = signal(false);
  protected keyName = computed(() => NOTE_NAMES[this.pattern().root]);

  constructor() {
    effect(() => {
      const pattern = this.pattern();
      this.engine?.setPattern(pattern);
      try {
        this.document.defaultView?.localStorage.setItem(BEAT_KEY, encodePattern(pattern));
      } catch {
        return;
      }
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { SoundEngine, VisualizerScene } = await import('@showroom-engine/sound');
      const visualizer = new VisualizerScene();
      this.visualizer = visualizer;
      visualizer.attach(this.stage().nativeElement);
      const engine = new SoundEngine(this.pattern());
      this.engine = engine;
      visualizer.listen(engine.analyser);
      engine.listen(
        (step) => this.step.set(step),
        (hit) => visualizer.hit(hit),
      );
      destroyRef.onDestroy(() => {
        engine.dispose();
        visualizer.dispose();
      });
      this.ready.set(true);
    });
    const view = this.document.defaultView;
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.code !== 'Space' || target?.closest('input, textarea, button, [role="slider"], [role="combobox"]')) return;
      event.preventDefault();
      void this.toggle();
    };
    view?.addEventListener('keydown', key);
    destroyRef.onDestroy(() => view?.removeEventListener('keydown', key));
  }

  protected async toggle(): Promise<void> {
    if (!this.engine) return;
    if (this.engine.playing) {
      this.engine.stop();
      this.playing.set(false);
    } else {
      await this.engine.play();
      this.playing.set(true);
    }
  }

  protected toggleDrum(voice: DrumVoice, index: number): void {
    const on = !this.pattern().drums[voice][index];
    this.pattern.update((pattern) => ({
      ...pattern,
      drums: { ...pattern.drums, [voice]: pattern.drums[voice].map((value, i) => (i === index ? on : value)) },
    }));
    if (on && !this.playing()) this.engine?.preview(voice);
  }

  protected setNote(row: number, index: number): void {
    const synth = this.synth();
    const current = this.pattern()[synth][index];
    const next = current === row ? null : row;
    this.pattern.update((pattern) => ({ ...pattern, [synth]: pattern[synth].map((note, i) => (i === index ? next : note)) }));
    if (next !== null && !this.playing()) this.engine?.preview(synth, next);
  }

  protected hasNote(row: number, index: number): boolean {
    return this.pattern()[this.synth()][index] === row;
  }

  protected noteLabel(row: number): string {
    const semitones = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22][row];
    return NOTE_NAMES[(this.pattern().root + semitones) % 12];
  }

  protected loadPreset(id: string | null): void {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.preset.set(id);
    this.pattern.set(structuredClone(preset.pattern));
  }

  protected set<K extends 'tempo' | 'swing' | 'root' | 'delay' | 'reverb' | 'cutoff'>(key: K, value: number | null): void {
    if (value === null) return;
    this.pattern.update((pattern) => ({ ...pattern, [key]: value }));
  }

  protected setMix(voice: keyof Pattern['mix'], value: number | null): void {
    if (value === null) return;
    this.pattern.update((pattern) => ({ ...pattern, mix: { ...pattern.mix, [voice]: value / 100 } }));
  }

  protected percent(value: number): number {
    return Math.round(value * 100);
  }

  protected async share(): Promise<void> {
    const view = this.document.defaultView;
    if (!view) return;
    const url = `${view.location.origin}${view.location.pathname}#${BEAT_HASH}${encodePattern(this.pattern())}`;
    try {
      await view.navigator.clipboard.writeText(url);
      this.toastService.success('Link to this beat copied');
    } catch {
      this.toastService.info(url);
    }
  }

  protected async download(): Promise<void> {
    const image = this.visualizer?.capture();
    if (!image) return;
    const link = this.document.createElement('a');
    link.href = image;
    link.download = 'showroom-studio.png';
    link.click();
  }

  private initialPattern(): Pattern {
    const view = this.document.defaultView;
    const hash = view?.location.hash ?? '';
    if (hash.startsWith(`#${BEAT_HASH}`)) {
      const shared = decodePattern(hash.slice(BEAT_HASH.length + 1));
      if (shared) return shared;
    }
    try {
      const saved = view?.localStorage.getItem(BEAT_KEY);
      const pattern = saved ? decodePattern(saved) : null;
      if (pattern) return pattern;
    } catch {
      return structuredClone(PRESETS[0].pattern);
    }
    return structuredClone(PRESETS[0].pattern);
  }
}
