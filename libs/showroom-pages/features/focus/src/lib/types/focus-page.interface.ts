/** A task on the focus list. */
export interface FocusTask {
  id: string;
  text: string;
  done: boolean;
}

/** One kind of timer session. */
export interface TimerMode {
  value: 'focus' | 'short' | 'long';
  label: string;
  minutes: number;
}
