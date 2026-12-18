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
import type { FocusScene, RainSound } from '@showroom-engine/focus';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxCheckbox } from '@tectra-ng/ui/checkbox';
import { TxInput } from '@tectra-ng/ui/input';
import { TxInputGroup } from '@tectra-ng/ui/input-group';
import { TxKnob } from '@tectra-ng/ui/knob';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxSlider } from '@tectra-ng/ui/slider';
import { TxTextarea } from '@tectra-ng/ui/textarea';
import { TxToastService } from '@tectra-ng/ui/toast';
import { TxToggleSwitch } from '@tectra-ng/ui/toggle-switch';
import { FOCUS_KEY, STARTER_TASKS, TICK_MS, TIMER_MODES } from '../../data/focus-page.data';
import { FocusTask, TimerMode } from '../../types/focus-page.interface';

@Component({
  selector: 'shw-focus-page',
  imports: [
    FormsModule,
    TxIcon,
    TxButton,
    TxCheckbox,
    TxInput,
    TxInputGroup,
    TxKnob,
    TxProgressSpinner,
    TxSelectButton,
    TxSlider,
    TxTextarea,
    TxToggleSwitch,
  ],
  templateUrl: './focus-page.component.html',
  styleUrl: './focus-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusPageComponent {
  private document = inject(DOCUMENT);
  private toastService = inject(TxToastService);
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private scene: FocusScene | null = null;
  private sound: RainSound | null = null;
  private saved = this.restore();
  protected modes = TIMER_MODES;
  protected ready = signal(false);
  protected mode = signal<TimerMode['value']>('focus');
  protected left = signal(TIMER_MODES[0].minutes * 60);
  protected running = signal(false);
  protected sessions = signal(this.saved.sessions);
  protected tasks = signal<FocusTask[]>(this.saved.tasks);
  protected draft = signal('');
  protected notes = signal(this.saved.notes);
  protected rain = signal(0.8);
  protected soundOn = signal(false);
  protected lampOn = signal(true);
  protected followClock = signal(true);
  protected hour = signal(new Date().getHours() + new Date().getMinutes() / 60);
  protected total = computed(() => (TIMER_MODES.find((mode) => mode.value === this.mode())?.minutes ?? 25) * 60);
  protected progress = computed(() => Math.round((1 - this.left() / this.total()) * 100));
  protected clock = computed(() => {
    const left = Math.max(0, Math.ceil(this.left()));
    return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  });
  protected done = computed(() => this.tasks().filter((task) => task.done).length);
  protected hourLabel = computed(() => {
    const hour = this.hour();
    return `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
  });
  private endsAt = 0;

  constructor() {
    effect(() => {
      const state = { tasks: this.tasks(), notes: this.notes(), sessions: this.sessions() };
      try {
        this.document.defaultView?.localStorage.setItem(FOCUS_KEY, JSON.stringify(state));
      } catch {
        return;
      }
    });
    effect(() => void this.scene?.setPlants(this.done()));
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { FocusScene, RainSound } = await import('@showroom-engine/focus');
      const scene = new FocusScene();
      this.scene = scene;
      this.sound = new RainSound();
      destroyRef.onDestroy(() => {
        scene.dispose();
        this.sound?.dispose();
      });
      scene.attach(this.stage().nativeElement);
      await scene.init();
      scene.setHour(this.hour());
      scene.setRain(this.rain());
      await scene.setPlants(this.done());
      this.ready.set(true);
      const view = this.document.defaultView;
      if (!view) return;
      const tick = view.setInterval(() => this.tick(), TICK_MS);
      destroyRef.onDestroy(() => view.clearInterval(tick));
    });
  }

  protected setMode(value: unknown): void {
    const mode = TIMER_MODES.find((item) => item.value === value);
    if (!mode) return;
    this.mode.set(mode.value);
    this.running.set(false);
    this.left.set(mode.minutes * 60);
    this.scene?.setFocusing(false);
  }

  protected toggleTimer(): void {
    if (this.running()) {
      this.running.set(false);
      this.scene?.setFocusing(false);
      return;
    }
    if (this.left() <= 0) this.left.set(this.total());
    this.endsAt = Date.now() + this.left() * 1000;
    this.running.set(true);
    this.scene?.setFocusing(this.mode() === 'focus');
  }

  protected reset(): void {
    this.running.set(false);
    this.left.set(this.total());
    this.scene?.setFocusing(false);
  }

  protected addTask(): void {
    const text = this.draft().trim();
    if (!text) return;
    this.tasks.update((tasks) => [...tasks, { id: Math.random().toString(36).slice(2, 9), text, done: false }]);
    this.draft.set('');
  }

  protected setDone(id: string, done: boolean): void {
    this.tasks.update((tasks) => tasks.map((task) => (task.id === id ? { ...task, done } : task)));
    if (done) this.toastService.success('Done — a new plant on the sill');
  }

  protected removeTask(id: string): void {
    this.tasks.update((tasks) => tasks.filter((task) => task.id !== id));
  }

  protected setRain(value: number): void {
    this.rain.set(value);
    this.scene?.setRain(value);
    this.sound?.setVolume(value);
  }

  protected async setSound(on: boolean): Promise<void> {
    this.soundOn.set(on);
    if (on) {
      await this.sound?.start();
      this.sound?.setVolume(this.rain());
    } else this.sound?.stop();
  }

  protected setLamp(on: boolean): void {
    this.lampOn.set(on);
    this.scene?.setLamp(on);
  }

  protected setFollow(on: boolean): void {
    this.followClock.set(on);
    if (on) this.syncClock();
  }

  protected setHour(value: number): void {
    this.followClock.set(false);
    this.hour.set(value);
    this.scene?.setHour(value);
  }

  private tick(): void {
    if (this.followClock()) this.syncClock();
    if (!this.running()) return;
    const left = (this.endsAt - Date.now()) / 1000;
    this.left.set(Math.max(0, left));
    if (left > 0) return;
    this.running.set(false);
    this.scene?.setFocusing(false);
    void this.sound?.chime();
    if (this.mode() === 'focus') {
      this.sessions.update((count) => count + 1);
      this.toastService.success('Focus session done. Take a short break.');
      this.setMode('short');
    } else {
      this.toastService.info('Break is over. Ready for the next one?');
      this.setMode('focus');
    }
  }

  private syncClock(): void {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    if (Math.abs(hour - this.hour()) < 0.01) return;
    this.hour.set(hour);
    this.scene?.setHour(hour);
  }

  private restore(): { tasks: FocusTask[]; notes: string; sessions: number } {
    try {
      const saved = JSON.parse(this.document.defaultView?.localStorage.getItem(FOCUS_KEY) ?? 'null') as {
        tasks: FocusTask[];
        notes: string;
        sessions: number;
      } | null;
      if (saved && Array.isArray(saved.tasks)) return { tasks: saved.tasks, notes: saved.notes ?? '', sessions: saved.sessions ?? 0 };
    } catch {
      return { tasks: STARTER_TASKS, notes: '', sessions: 0 };
    }
    return { tasks: STARTER_TASKS, notes: '', sessions: 0 };
  }
}
