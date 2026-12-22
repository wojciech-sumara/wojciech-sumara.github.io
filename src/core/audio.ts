/**
 * The sound of the core, generated with the Web Audio API, plus its voice line (a file made with an open-source
 * text-to-speech voice: docs/voice.md). Nothing plays in the background, only:
 *  - activation, timed to the 3D animation (core/activation.ts): a rising whoosh, electronic beeps, a "lock" each
 *    time a ring of the dial lands in place and a deep impact when the power arrives, ARRIVE s after the click;
 *    then the voice line through a light "AI" filter; its loudness (voiceLevel) makes the core pulse as it speaks,
 *  - a short HUD click on every click on the page, heard from the side of the click,
 *  - a falling tone when the core goes back to standby.
 * Sound starts only with the click on "Activate core" (browsers allow it only after a click) and can be switched
 * off in the HUD; it stops while the core is off screen or the tab is hidden.
 */
import { ARRIVE, LANDINGS, VOICE_AFTER } from './timing';

/** The volume of everything (0..1). */
const VOLUME = 0.6;
/** How loud the echo of the voice is. */
const VOICE_ECHO = 0.175;
/** The loudness of speech in the voice files after the filter (docs/voice.md: levelled to an RMS of 0.2). */
const VOICE_RMS = 0.18;
/** High notes of the data beeps. */
const HIGH = [1318.5, 1567.98, 1760, 2093, 2349.3, 2637];

/** The Web Audio API of this browser (older Safari names it webkitAudioContext); undefined where there is none. */
const AudioCtx: typeof AudioContext | undefined =
  window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

export class CoreAudio {
  /** Whether this browser can make sound at all: without it the core works the same, silently. */
  static readonly supported = AudioCtx !== undefined;
  private readonly ctx = new AudioCtx!();
  /** Everything goes out through here: at the volume while on and on screen, silent otherwise. */
  private readonly out: GainNode;
  private readonly noise: AudioBuffer;
  private readonly voices = new Map<string, Promise<AudioBuffer | null>>();
  private on = false;
  private present = true;
  private suspendTimer = 0;
  /** The sounds of the last activation (a new one silences the ones still to come). */
  private bus: GainNode | null = null;
  /** The voice line being spoken (for the core to pulse with it). */
  private speaking: AnalyserNode | null = null;
  private readonly samples = new Float32Array(1024);

  constructor() {
    const ctx = this.ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(comp);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Sound is on (switched on by the activation, off by the HUD switch or by sleep). */
  get enabled(): boolean {
    return this.on;
  }

  /** Activation: the sound now, and the voice line (if any) after the power arrives. */
  powerUp(voiceUrl: string | null): void {
    this.on = true;
    void this.ctx.resume();
    this.fade(true);
    const t = this.ctx.currentTime;
    this.bus?.disconnect();
    this.bus = this.ctx.createGain();
    this.bus.connect(this.out);
    this.startUp(t, this.bus);
    if (voiceUrl) void this.speak(voiceUrl, t + ARRIVE + VOICE_AFTER, this.bus);
  }

  /** Back to standby: a falling tone, then silence. */
  powerDown(): void {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 1.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + 1.1);
    osc.connect(filter).connect(this.env(t, 0.12, 0.05, 1.2)).connect(this.out);
    osc.start(t);
    osc.stop(t + 1.3);
    this.on = false;
    window.setTimeout(() => !this.on && this.fade(false), 1300);
  }

  /** The HUD switch: sound on or off, the core keeps running. */
  setMuted(muted: boolean): void {
    this.on = !muted;
    if (muted) this.fade(false);
    else this.setPresent(this.present); // plays only while the core is on screen
  }

  /** The core is on screen and the tab is visible: otherwise the clicks are silent and the audio stops. */
  setPresent(present: boolean): void {
    this.present = present;
    if (present && this.on) {
      void this.ctx.resume();
      this.fade(true);
    } else {
      this.fade(false);
    }
  }

  /** A click on the page: a short, crisp HUD tick; pan from −1 (left) to 1 (right). */
  clickAt(pan: number): void {
    if (!this.on || !this.present) return;
    const t = this.ctx.currentTime;
    const dest = this.panned(this.out, pan * 0.8);
    this.hiss(dest, t, { type: 'bandpass', from: 3600, q: 3, level: 0.25, attack: 0.001, end: 0.025 });
    this.tone(dest, t, { freq: 2600, level: 0.05, attack: 0.002, end: 0.05 });
  }

  /** How loud the voice line is right now, about 1 while it speaks (0 between words, when it is over, or when it
   * cannot be heard: sound off, core off screen). The core pulses with it. */
  voiceLevel(): number {
    const speaking = this.speaking;
    if (!speaking || !(this.on && this.present)) return 0;
    speaking.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += v * v;
    return Math.sqrt(sum / this.samples.length) / VOICE_RMS;
  }

  // ---------------------------------------------------------------- the activation (the power arrives at t + ARRIVE)

  /** A rising whoosh over a rising hum, beeps of data coming faster, a lock for each ring, a deep impact with an echo. */
  private startUp(t: number, dest: AudioNode): void {
    this.hiss(dest, t, { type: 'bandpass', from: 200, to: 5000, q: 1.2, level: 0.15, attack: ARRIVE - 0.1, end: ARRIVE + 0.05 });
    this.hiss(dest, t, { type: 'highpass', from: 2500, to: 6000, level: 0.04, attack: ARRIVE - 0.1, end: ARRIVE + 0.05 });
    for (const detune of [-8, 8]) {
      this.tone(dest, t, { type: 'sawtooth', freq: 40, to: 160, glide: ARRIVE, level: 0.035, attack: ARRIVE - 0.2, end: ARRIVE + 0.1, detune });
    }
    this.beeps(dest, t, { from: 0.25, to: ARRIVE - 0.2, rate: [5, 22], level: 0.04 });
    this.locks(dest, t, 2600, 0.03);
    const at = t + ARRIVE;
    const room = this.echo(dest, 0.12, 0.4, 0.6);
    this.thump(room, at, 1.7, 110, 28, 1.6);
    this.tone(dest, at, { freq: 55, level: 0.22, attack: 0.01, end: 1.4 });
    this.hiss(dest, at, { type: 'lowpass', from: 2500, level: 0.12, end: 0.5 });
    this.tone(dest, at + 0.22, { freq: 2093, level: 0.03, end: 0.12 });
    this.tone(dest, at + 0.32, { freq: 2637, level: 0.03, end: 0.18 });
  }

  // ---------------------------------------------------------------- building blocks

  /** A gain that rises to `level` in `attack` s and dies away by `end` s (exponential, no clicks). */
  private env(t: number, level: number, attack: number, end: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + end);
    return g;
  }

  /** A tone: waveform, pitch (gliding to `to` within `glide` s), envelope; into `dest`. */
  private tone(
    dest: AudioNode,
    t: number,
    o: { type?: OscillatorType; freq: number; to?: number; glide?: number; level: number; attack?: number; end: number; detune?: number },
  ): void {
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.end));
    if (o.detune) osc.detune.value = o.detune;
    osc.connect(this.env(t, o.level, o.attack ?? 0.005, o.end)).connect(dest);
    osc.start(t);
    osc.stop(t + o.end + 0.05);
  }

  /** Filtered noise: a tick, a whoosh, a crash. The filter frequency sweeps from `from` to `to`. */
  private hiss(dest: AudioNode, t: number, o: { type: BiquadFilterType; from: number; to?: number; q?: number; level: number; attack?: number; end: number }): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = o.type;
    filter.Q.value = o.q ?? 0.8;
    filter.frequency.setValueAtTime(o.from, t);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + o.end * 0.9);
    src.connect(filter).connect(this.env(t, o.level, o.attack ?? 0.003, o.end)).connect(dest);
    src.start(t, Math.random());
    src.stop(t + o.end + 0.05);
  }

  /** A deep beat: a sine falling in pitch, with a soft click at its start. */
  private thump(dest: AudioNode, t: number, strength: number, from: number, to: number, decay: number): void {
    this.tone(dest, t, { freq: from, to, glide: 0.16, level: 0.43 * strength, attack: 0.008, end: decay });
    this.hiss(dest, t, { type: 'lowpass', from: 1800, level: 0.03 * strength, attack: 0.002, end: 0.03 });
  }

  /** Returns an input whose sound reaches `dest` directly and in repeats, each darker and quieter. */
  private echo(dest: AudioNode, delay: number, feedback: number, wet: number): AudioNode {
    const input = this.ctx.createGain();
    const d = this.ctx.createDelay(1);
    d.delayTime.value = delay;
    const fb = this.ctx.createGain();
    fb.gain.value = feedback;
    const dark = this.ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 2200;
    const send = this.ctx.createGain();
    send.gain.value = wet;
    input.connect(dest);
    input.connect(d);
    d.connect(dark).connect(fb).connect(d);
    dark.connect(send).connect(dest);
    return input;
  }

  /** A stereo position in front of `dest`: returns its input. */
  private panned(dest: AudioNode, pan: number): AudioNode {
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(dest);
    return panner;
  }

  /** Electronic beeps between `from` and `to` s, coming faster (`rate` per second, from [0] to [1]), each a random
   * high note, each from another side. */
  private beeps(dest: AudioNode, t: number, o: { from: number; to: number; rate: [number, number]; level: number }): void {
    for (let at = o.from; at < o.to; ) {
      const k = (at - o.from) / (o.to - o.from);
      const freq = HIGH[Math.floor(Math.random() * HIGH.length)];
      const side = this.panned(dest, (Math.random() * 2 - 1) * 0.75);
      this.tone(side, t + at, { freq, level: o.level * (0.6 + 0.4 * k), attack: 0.003, end: 0.045 + Math.random() * 0.03 });
      at += 1 / (o.rate[0] + (o.rate[1] - o.rate[0]) * k * k);
    }
  }

  /** A short double tick when a ring lands in its place (in step with the picture). */
  private locks(dest: AudioNode, t: number, freq: number, level: number): void {
    LANDINGS.forEach((at, i) => {
      const side = this.panned(dest, i % 2 ? 0.5 : -0.5);
      this.tone(side, t + at, { type: 'square', freq, level, attack: 0.002, end: 0.025 });
      this.tone(side, t + at + 0.05, { type: 'square', freq: freq * 1.5, level: level * 0.7, attack: 0.002, end: 0.025 });
    });
  }

  /** Fetches and decodes a voice file (once per address). */
  private loadVoice(url: string): Promise<AudioBuffer | null> {
    let voice = this.voices.get(url);
    if (!voice) {
      voice = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .catch(() => null);
      this.voices.set(url, voice);
    }
    return voice;
  }

  /** The voice line through a light "AI" filter: no rumble, a little presence, a faint doubled (flanged) copy
   * and a short, quiet echo. */
  private async speak(url: string, at: number, dest: AudioNode): Promise<void> {
    const buffer = await this.loadVoice(url);
    if (!buffer || this.bus !== dest) return; // no file, or the core went to sleep meanwhile
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 140;
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.gain.value = 4;
    const voice = ctx.createGain();
    voice.gain.value = 0.9;
    src.connect(low).connect(presence).connect(voice);
    // its loudness, for voiceLevel()
    const analyser = ctx.createAnalyser();
    analyser.fftSize = this.samples.length;
    voice.connect(analyser);
    this.speaking = analyser;
    const room = this.echo(dest, 0.16, 0.18, VOICE_ECHO);
    voice.connect(room);
    const start = Math.max(at, ctx.currentTime);
    src.start(start);
    src.addEventListener('ended', () => this.speaking === analyser && (this.speaking = null));
    // the doubled copy, its delay slowly wavering
    const double = ctx.createDelay(0.05);
    double.delayTime.value = 0.012;
    const waver = ctx.createOscillator();
    waver.frequency.value = 0.35;
    const depth = ctx.createGain();
    depth.gain.value = 0.002;
    waver.connect(depth).connect(double.delayTime);
    const doubleLevel = ctx.createGain();
    doubleLevel.gain.value = 0.4;
    presence.connect(double).connect(doubleLevel).connect(room);
    waver.start(start);
    waver.stop(start + buffer.duration + 0.5);
  }

  private fade(up: boolean): void {
    window.clearTimeout(this.suspendTimer);
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(up && this.present ? VOLUME : 0, t, up ? 0.08 : 0.2);
    // stop the audio thread while nothing plays (saves battery)
    if (!up) this.suspendTimer = window.setTimeout(() => void this.ctx.suspend(), 1200);
  }
}
