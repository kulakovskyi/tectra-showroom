import { BASS_OCTAVE, FFT_SIZE, LEAD_OCTAVE, LOOKAHEAD_MS, SCHEDULE_AHEAD, STEPS } from '../data/sound.data';
import { midiToHz, scaleNote } from '../functions/note.function';
import { DrumVoice, Pattern, SoundHit } from '../types/sound.interface';

/** A small groovebox on the Web Audio API: synthesised drums, a bass, a lead, delay, reverb and a filter, played on a 16-step loop. */
export class SoundEngine {
  readonly context = new AudioContext();
  readonly analyser = this.context.createAnalyser();
  private readonly master = this.context.createGain();
  private readonly filter = this.context.createBiquadFilter();
  private readonly delaySend = this.context.createGain();
  private readonly delay = this.context.createDelay(2);
  private readonly feedback = this.context.createGain();
  private readonly reverbSend = this.context.createGain();
  private readonly reverb = this.context.createConvolver();
  private readonly noise: AudioBuffer;
  private pattern: Pattern;
  private timer = 0;
  private step = 0;
  private nextTime = 0;
  private onStep: (step: number) => void = () => undefined;
  private onHit: (hit: SoundHit) => void = () => undefined;

  constructor(pattern: Pattern) {
    this.pattern = pattern;
    this.analyser.fftSize = FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0.82;
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.7;
    this.master.gain.value = 0.85;
    this.feedback.gain.value = 0.38;
    this.delay.connect(this.feedback).connect(this.delay);
    this.delaySend.connect(this.delay).connect(this.filter);
    this.reverb.buffer = this.impulse(2.6);
    this.reverbSend.connect(this.reverb).connect(this.filter);
    this.filter.connect(this.master).connect(this.analyser).connect(this.context.destination);
    this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.setPattern(pattern);
  }

  get playing(): boolean {
    return this.timer !== 0;
  }

  listen(onStep: (step: number) => void, onHit: (hit: SoundHit) => void): void {
    this.onStep = onStep;
    this.onHit = onHit;
  }

  setPattern(pattern: Pattern): void {
    this.pattern = pattern;
    const now = this.context.currentTime;
    this.delay.delayTime.setTargetAtTime((60 / pattern.tempo) * 0.75, now, 0.05);
    this.delaySend.gain.setTargetAtTime(pattern.delay * 0.6, now, 0.05);
    this.reverbSend.gain.setTargetAtTime(pattern.reverb * 0.7, now, 0.05);
    this.filter.frequency.setTargetAtTime(200 * Math.pow(100, pattern.cutoff), now, 0.05);
  }

  async play(): Promise<void> {
    if (this.timer) return;
    await this.context.resume();
    this.step = 0;
    this.nextTime = this.context.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS);
    this.schedule();
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
    this.onStep(-1);
  }

  preview(voice: DrumVoice | 'bass' | 'lead', row = 0): void {
    void this.context.resume();
    this.trigger(voice, this.context.currentTime + 0.01, row);
  }

  dispose(): void {
    this.stop();
    void this.context.close();
  }

  private schedule(): void {
    const sixteenth = 60 / this.pattern.tempo / 4;
    while (this.nextTime < this.context.currentTime + SCHEDULE_AHEAD) {
      const step = this.step;
      const time = this.nextTime + (step % 2 === 1 ? sixteenth * this.pattern.swing * 0.6 : 0);
      for (const voice of ['kick', 'snare', 'hat', 'clap'] as DrumVoice[]) if (this.pattern.drums[voice][step]) this.trigger(voice, time);
      const bass = this.pattern.bass[step];
      if (bass !== null && bass !== undefined) this.trigger('bass', time, bass);
      const lead = this.pattern.lead[step];
      if (lead !== null && lead !== undefined) this.trigger('lead', time, lead);
      const delay = Math.max(0, (time - this.context.currentTime) * 1000);
      window.setTimeout(() => this.onStep(step), delay);
      this.nextTime += sixteenth;
      this.step = (this.step + 1) % STEPS;
    }
  }

  private trigger(voice: DrumVoice | 'bass' | 'lead', time: number, row = 0): void {
    const level = this.pattern.mix[voice];
    if (level <= 0) return;
    const out = this.context.createGain();
    out.gain.value = level;
    out.connect(this.filter);
    if (voice === 'kick') this.kick(time, out);
    else if (voice === 'snare') this.snare(time, out);
    else if (voice === 'hat') this.hat(time, out);
    else if (voice === 'clap') this.clap(time, out);
    else if (voice === 'bass') this.bass(time, out, scaleNote(BASS_OCTAVE, this.pattern.root, row));
    else this.lead(time, out, scaleNote(LEAD_OCTAVE, this.pattern.root, row));
    const delay = Math.max(0, (time - this.context.currentTime) * 1000);
    window.setTimeout(() => this.onHit({ voice, energy: level }), delay);
  }

  private kick(time: number, out: AudioNode): void {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    gain.gain.setValueAtTime(1.1, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + 0.5);
  }

  private snare(time: number, out: AudioNode): void {
    this.noiseHit(time, out, 'highpass', 1200, 0.22, 0.55);
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, time);
    osc.frequency.exponentialRampToValueAtTime(120, time + 0.1);
    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(gain).connect(out);
    osc.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private hat(time: number, out: AudioNode): void {
    this.noiseHit(time, out, 'highpass', 7500, 0.06, 0.32);
  }

  private clap(time: number, out: AudioNode): void {
    for (const offset of [0, 0.012, 0.024]) this.noiseHit(time + offset, out, 'bandpass', 1500, 0.09, 0.45);
    this.noiseHit(time, this.reverbSend, 'bandpass', 1500, 0.2, 0.25);
  }

  private bass(time: number, out: AudioNode, note: number): void {
    const osc = this.context.createOscillator();
    const sub = this.context.createOscillator();
    const lowpass = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const length = (60 / this.pattern.tempo / 4) * 1.8;
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.value = midiToHz(note);
    sub.frequency.value = midiToHz(note - 12);
    lowpass.type = 'lowpass';
    lowpass.Q.value = 6;
    lowpass.frequency.setValueAtTime(1600, time);
    lowpass.frequency.exponentialRampToValueAtTime(180, time + length);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.42, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    osc.connect(lowpass);
    sub.connect(lowpass);
    lowpass.connect(gain).connect(out);
    for (const source of [osc, sub]) {
      source.start(time);
      source.stop(time + length + 0.05);
    }
  }

  private lead(time: number, out: AudioNode, note: number): void {
    const length = (60 / this.pattern.tempo / 4) * 2.4;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.2, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    gain.connect(out);
    gain.connect(this.delaySend);
    gain.connect(this.reverbSend);
    for (const detune of [-7, 7]) {
      const osc = this.context.createOscillator();
      osc.type = 'square';
      osc.frequency.value = midiToHz(note);
      osc.detune.value = detune;
      const tone = this.context.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 3200;
      osc.connect(tone).connect(gain);
      osc.start(time);
      osc.stop(time + length + 0.05);
    }
  }

  private noiseHit(time: number, out: AudioNode, type: BiquadFilterType, frequency: number, length: number, level: number): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(time, Math.random() * 0.5);
    source.stop(time + length + 0.02);
  }

  private impulse(seconds: number): AudioBuffer {
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(2, length, this.context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
    }
    return buffer;
  }
}
