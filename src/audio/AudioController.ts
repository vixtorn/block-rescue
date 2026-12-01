export type Sound = "pickup" | "place" | "invalid" | "clear" | "unlock" | "rescue";

export class AudioController {
  private context: AudioContext | null = null;
  muted = true;

  toggle(): void {
    this.muted = !this.muted;
    if (!this.muted) {
      try { this.context ??= new AudioContext(); void this.context.resume().catch(() => {}); } catch { this.muted = true; }
    }
  }

  play(sound: Sound): void {
    if (this.muted || !this.context || this.context.state !== "running") return;
    const frequency: Record<Sound, number> = { pickup: 440, place: 330, invalid: 165, clear: 520, unlock: 660, rescue: 784 };
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency[sound], now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency[sound] * (sound === "invalid" ? 0.7 : 1.25), now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start(now); oscillator.stop(now + 0.17);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  destroy(): void { if (this.context) void this.context.close(); this.context = null; }
}
