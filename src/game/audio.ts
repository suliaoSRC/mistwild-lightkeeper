import type { BiomeId } from "./config";

export type SfxId = "attack" | "hit" | "hurt" | "dash" | "pickup" | "ui" | "interact" | "beacon" | "win" | "lose" | "step" | "reflect";

const MUTE_KEY = "mistwild.muted";
function readMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private effects: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicPlaying = false;
  private nextBeat = 0;
  private beat = 0;
  private disposed = false;
  muted = readMuted();

  private readonly unlock = () => {
    this.ensureCtx();
    this.detachUnlock();
  };

  constructor() {
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
  }

  private detachUnlock(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.effects = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.music.gain.value = 0.24;
      this.effects.gain.value = 0.8;
      this.music.connect(this.master);
      this.effects.connect(this.master);
      this.master.connect(this.ctx.destination);
      const length = Math.floor(this.ctx.sampleRate * 0.25);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let state = 918273;
      for (let i = 0; i < length; i++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        data[i] = (state / 2147483648 - 1) * (1 - i / length);
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch { /* memory setting still works */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  startMusic(): void {
    const ctx = this.ensureCtx();
    this.musicPlaying = true;
    this.nextBeat = ctx.currentTime + 0.08;
  }

  stopMusic(): void { this.musicPlaying = false; }

  update(danger: boolean, night: boolean, biome: BiomeId): void {
    if (!this.musicPlaying || this.muted || !this.ctx || !this.music) return;
    const interval = danger ? 0.23 : 0.36;
    if (this.nextBeat < this.ctx.currentTime - 0.5) this.nextBeat = this.ctx.currentTime + 0.05;
    const roots: Record<BiomeId, number> = { haven: 220, forest: 196, marsh: 174.61, ember: 164.81, ruins: 146.83 };
    const scale = night ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12];
    while (this.nextBeat < this.ctx.currentTime + 0.12) {
      const step = this.beat % 16;
      const root = roots[biome];
      if (step % 4 === 0) {
        this.tone(root / 2, root / 2, interval * 3.8, "sine", danger ? 0.055 : 0.075, this.nextBeat, this.music);
      }
      if (!danger || step % 2 === 0) {
        const index = (step * 3 + (night ? 1 : 0)) % scale.length;
        const frequency = root * 2 * Math.pow(2, scale[index] / 12);
        this.tone(frequency, frequency * (danger ? 0.98 : 1.005), interval * 0.82, "triangle", danger ? 0.035 : 0.05, this.nextBeat, this.music);
      }
      if (danger && step % 2 === 1) this.noise(0.035, 0.045, this.nextBeat, this.music, 1400);
      if (step === 0 || step === 8) this.tone(root * 4, root * 4.01, 0.65, "sine", 0.018, this.nextBeat, this.music);
      this.nextBeat += interval;
      this.beat++;
    }
  }

  sfx(id: SfxId): void {
    if (this.disposed || this.muted) return;
    const ctx = this.ensureCtx();
    if (!this.effects) return;
    const t = ctx.currentTime;
    switch (id) {
      case "attack":
        this.noise(0.07, 0.12, t, this.effects, 2400);
        this.tone(330, 150, 0.09, "sawtooth", 0.07, t, this.effects); break;
      case "hit":
        this.noise(0.09, 0.22, t, this.effects, 900);
        this.tone(150, 58, 0.12, "square", 0.12, t, this.effects); break;
      case "hurt":
        this.tone(190, 70, 0.24, "sawtooth", 0.12, t, this.effects); break;
      case "dash":
        this.noise(0.11, 0.10, t, this.effects, 3400);
        this.tone(260, 560, 0.10, "triangle", 0.07, t, this.effects); break;
      case "pickup":
        this.tone(660, 990, 0.12, "sine", 0.09, t, this.effects);
        this.tone(990, 1320, 0.15, "sine", 0.055, t + 0.06, this.effects); break;
      case "interact":
        this.tone(392, 523, 0.13, "triangle", 0.07, t, this.effects); break;
      case "reflect":
        this.tone(740, 1480, 0.16, "square", 0.07, t, this.effects); break;
      case "beacon":
        [0, 4, 7, 12].forEach((n, i) => this.tone(261.63 * Math.pow(2, n / 12), 523 * Math.pow(2, n / 12), 0.75, "sine", 0.09, t + i * 0.11, this.effects!));
        this.noise(0.6, 0.08, t, this.effects, 4200); break;
      case "win":
        [0, 4, 7, 12, 16].forEach((n, i) => this.tone(261.63 * Math.pow(2, n / 12), 523.25 * Math.pow(2, n / 12), 1.2, "triangle", 0.08, t + i * 0.16, this.effects!)); break;
      case "lose":
        this.tone(220, 55, 0.7, "sawtooth", 0.12, t, this.effects); break;
      case "step":
        this.noise(0.025, 0.018, t, this.effects, 480); break;
      case "ui":
        this.tone(440, 540, 0.05, "sine", 0.05, t, this.effects); break;
    }
  }

  private tone(f0: number, f1: number, duration: number, type: OscillatorType, volume: number, at: number, output: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), at + duration);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + Math.min(0.018, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env).connect(output);
    osc.start(at); osc.stop(at + duration + 0.02);
  }

  private noise(duration: number, volume: number, at: number, output: AudioNode, cutoff: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = "lowpass"; filter.frequency.value = cutoff;
    env.gain.setValueAtTime(volume, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(env).connect(output);
    source.start(at); source.stop(at + duration + 0.01);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachUnlock();
    this.musicPlaying = false;
    this.master?.disconnect();
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== "closed") void ctx.close();
  }
}
