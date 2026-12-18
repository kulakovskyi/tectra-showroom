/** Soft rain on a window, synthesised: filtered noise with now and then a drop, plus a gentle chime for the timer. */
export class RainSound {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private timer = 0;
  private volume = 0.5;

  async start(): Promise<void> {
    if (this.source) return;
    const context = this.context ?? new AudioContext();
    this.context = context;
    await context.resume();
    const length = context.sampleRate * 4;
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
        data[i] = last * 6 + (Math.random() * 2 - 1) * 0.04;
      }
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2600;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(this.volume * 0.5, context.currentTime, 0.8);
    source.connect(lowpass).connect(gain).connect(context.destination);
    source.start();
    this.source = source;
    this.gain = gain;
    this.timer = window.setInterval(() => this.drop(), 180);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
    if (this.gain && this.context) this.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.4);
    const source = this.source;
    this.source = null;
    window.setTimeout(() => source?.stop(), 1500);
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.gain && this.context) this.gain.gain.setTargetAtTime(volume * 0.5, this.context.currentTime, 0.2);
  }

  async chime(): Promise<void> {
    const context = this.context ?? new AudioContext();
    this.context = context;
    await context.resume();
    [784, 988, 1175].forEach((frequency, index) => {
      const time = context.currentTime + index * 0.18;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.25, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.6);
      osc.connect(gain).connect(context.destination);
      osc.start(time);
      osc.stop(time + 1.7);
    });
  }

  dispose(): void {
    this.stop();
    void this.context?.close();
  }

  private drop(): void {
    if (!this.context || !this.gain || Math.random() > 0.35) return;
    const context = this.context;
    const time = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.setValueAtTime(1800 + Math.random() * 2400, time);
    osc.frequency.exponentialRampToValueAtTime(400, time + 0.04);
    gain.gain.setValueAtTime(0.02 * this.volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    osc.connect(gain).connect(context.destination);
    osc.start(time);
    osc.stop(time + 0.06);
  }
}
