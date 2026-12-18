import { FocusTask, TimerMode } from '../types/focus-page.interface';

export const TIMER_MODES: TimerMode[] = [
  { value: 'focus', label: 'Focus · 25', minutes: 25 },
  { value: 'short', label: 'Break · 5', minutes: 5 },
  { value: 'long', label: 'Long · 15', minutes: 15 },
];
export const FOCUS_KEY = 'showroom.focus';
export const TICK_MS = 250;
export const STARTER_TASKS: FocusTask[] = [
  { id: 'a', text: 'Write the plan for today', done: true },
  { id: 'b', text: 'Answer the two long e-mails', done: false },
  { id: 'c', text: 'Sketch the new chair', done: false },
];
