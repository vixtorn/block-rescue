export type Sound = "pickup" | "place" | "invalid" | "row" | "complete" | "cascade" | "cage" | "meow" | "victory" | "failure";

export class AudioController {
  private context: AudioContext | null = null;
  private mutedByUser = false;
  private starting: Promise<void> | null = null;
  private voices = new Set<OscillatorNode>();
  private failed = false;

  constructor() { document.addEventListener("visibilitychange", this.onVisibility); }
  get muted(): boolean { return this.mutedByUser; }
  get state(): "muted" | "ready" | "unavailable" | "waiting" {
    if (this.mutedByUser) return "muted";
    if (this.context?.state === "running" && !document.hidden) return "ready";
    return this.failed ? "unavailable" : "waiting";
  }
  gesture(): void {
    if (this.mutedByUser || document.hidden || this.starting) return;
    try {
      this.context ??= new AudioContext();
      const context = this.context;
      this.starting = context.resume().then(() => { this.failed = context.state !== "running"; })
        .catch(() => { this.failed = true; }).finally(() => { this.starting = null; });
    } catch { this.failed = true; }
  }
  toggle(): void {
    this.mutedByUser = !this.mutedByUser;
    if (this.mutedByUser) this.stopVoices(); else this.gesture();
  }
  play(sound: Sound): void {
    if (this.state !== "ready" || !this.context) return;
    const frequencies: Record<Sound, number[]> = {
      pickup: [400], place: [270, 405], invalid: [170], row: [490, 610],
      complete: [520, 660, 780], cascade: [220, 330], cage: [440, 580],
      meow: [620, 410], victory: [523, 659, 784, 1047], failure: [280, 200],
    };
    const context = this.context;
    const now = context.currentTime;
    frequencies[sound].forEach((frequency, i) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + i * 0.09;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.025, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
      oscillator.connect(gain).connect(context.destination);
      this.voices.add(oscillator);
      oscillator.onended = () => { this.voices.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start); oscillator.stop(start + 0.14);
    });
  }
  stopVoices(): void { for (const voice of this.voices) { try { voice.stop(); } catch { /* already ended */ } } this.voices.clear(); }
  destroy(): void { document.removeEventListener("visibilitychange", this.onVisibility); this.stopVoices(); if (this.context) void this.context.close(); this.context = null; }
  private readonly onVisibility = (): void => { if (document.hidden) { this.stopVoices(); if (this.context) void this.context.suspend(); } };
}
