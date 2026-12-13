import meowUrl from "../assets/audio/kitten-mew.ogg?inline";

export type Sound = "pickup" | "place" | "invalid" | "row" | "complete" | "cascade" | "cage" | "meow" | "victory" | "failure" | "confirm";
type AudioState = "muted" | "ready" | "unavailable" | "waiting";

export class AudioController {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private mutedByUser = false;
  private platformActive = true;
  private pending = false;
  private generation = 0;
  private failed = false;
  private error = "";
  private voices = new Set<AudioScheduledSourceNode>();
  private meow: AudioBuffer | null = null;
  private noise: AudioBuffer | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private confirmationPending = false;
  private destroyed = false;
  private lastUserActivation = false;
  private analyser: AnalyserNode | null = null;

  constructor() { document.addEventListener("visibilitychange", this.onVisibility); }
  get muted(): boolean { return this.mutedByUser; }
  get state(): AudioState {
    if (this.mutedByUser) return "muted";
    if (this.context?.state === "running" && !document.hidden && this.platformActive) return "ready";
    return this.failed ? "unavailable" : "waiting";
  }

  // Called synchronously from the native pointer event, before any async work.
  gesture(confirm = false): void {
    if (this.destroyed || this.mutedByUser || document.hidden || !this.platformActive) return;
    if (import.meta.env.DEV) this.lastUserActivation = navigator.userActivation?.isActive ?? false;
    if (confirm) this.confirmationPending = true;
    if (this.state === "ready") { if (this.confirmationPending) { this.confirmationPending = false; this.play("confirm"); } return; }
    if (this.pending) return;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(this.context.destination);
        if (import.meta.env.DEV) {
          this.analyser = this.context.createAnalyser(); this.analyser.fftSize = 2048;
          this.master.connect(this.analyser);
        }
      }
      const context = this.context;
      const generation = ++this.generation;
      this.failed = false; this.error = ""; this.pending = true;
      // resume() is invoked during the gesture; the timer only observes a stalled promise.
      const resumed = context.resume();
      if (!this.meow) {
        void fetch(meowUrl).then(response => response.arrayBuffer()).then(data => context.decodeAudioData(data))
          .then(buffer => { if (!this.destroyed && this.context === context) this.meow = buffer; }).catch(() => {});
      }
      this.timeout = setTimeout(() => {
        if (this.generation === generation && this.pending) {
          this.pending = false; this.failed = true; this.error = "Audio activation timed out; tap the speaker to retry."; this.generation++;
        }
      }, 1800);
      void resumed.then(() => {
        if (this.generation !== generation || this.destroyed) {
          if (!this.destroyed && !this.platformActive) void context.suspend().catch(() => {});
          return;
        }
        this.clearTimer(); this.pending = false; this.failed = context.state !== "running";
        if (this.failed) this.error = `Audio remains ${context.state}; tap the speaker to retry.`;
        if (!this.failed && this.confirmationPending && !this.mutedByUser && !document.hidden) {
          this.confirmationPending = false; this.play("confirm");
        }
      }).catch(error => {
        if (this.generation !== generation || this.destroyed) return;
        this.clearTimer(); this.pending = false; this.failed = true; this.error = String(error);
      });
    } catch (error) { this.pending = false; this.failed = true; this.error = String(error); }
  }

  controlGesture(): void {
    if (this.state === "ready" && !this.mutedByUser) {
      this.mutedByUser = true; this.confirmationPending = false; this.stopVoices();
    } else {
      this.mutedByUser = false;
      this.gesture(true);
    }
  }

  play(sound: Sound): void {
    if (this.state !== "ready" || !this.context || !this.master) return;
    const context = this.context;
    if (sound === "meow" && this.meow) {
      const source = context.createBufferSource(); const gain = context.createGain();
      source.buffer = this.meow; gain.gain.value = 0.65;
      source.connect(gain).connect(this.master); this.voices.add(source);
      source.onended = () => { this.voices.delete(source); source.disconnect(); gain.disconnect(); };
      source.start(); return;
    }
    const notes: Record<Sound, number[]> = {
      pickup:[560], place:[180,260], invalid:[180,140], row:[440,550], complete:[440,554,659],
      cascade:[300,240,190], cage:[980,650], meow:[500,360], victory:[523,659,784,1047], failure:[260,195], confirm:[620,830],
    };
    notes[sound].forEach((frequency, i) => {
      const oscillator = context.createOscillator(); const gain = context.createGain();
      const start = context.currentTime + i * (sound === "cascade" ? 0.055 : 0.08);
      const duration = sound === "place" || sound === "pickup" ? 0.075 : 0.15;
      oscillator.type = sound === "place" || sound === "cascade" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * (sound === "invalid" ? 0.7 : 0.87), start + duration);
      gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(0.32, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(this.master!); this.voices.add(oscillator);
      oscillator.onended = () => { this.voices.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start); oscillator.stop(start + duration + 0.01);
    });
    if (["pickup", "place", "invalid", "cascade", "cage"].includes(sound)) this.playTexture(sound);
  }

  private playTexture(sound: Sound): void {
    const context = this.context;
    if (!context || !this.master) return;
    if (!this.noise) {
      this.noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.09), context.sampleRate);
      const samples = this.noise.getChannelData(0); let seed = 1729;
      for (let i = 0; i < samples.length; i++) { seed = (seed * 16807) % 2147483647; samples[i] = seed / 1073741823 - 1; }
    }
    const source = context.createBufferSource(); const filter = context.createBiquadFilter(); const gain = context.createGain();
    source.buffer = this.noise; filter.type = "bandpass";
    filter.frequency.value = sound === "cage" ? 2800 : sound === "place" ? 1200 : 650;
    filter.Q.value = sound === "cage" ? 4 : 0.8;
    const start = context.currentTime;
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(sound === "pickup" ? 0.06 : 0.12, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    source.connect(filter).connect(gain).connect(this.master); this.voices.add(source);
    source.onended = () => { this.voices.delete(source); source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(start); source.stop(start + 0.08);
  }

  diagnostics() {
    if (!import.meta.env.DEV) return null;
    let peak = 0;
    if (this.analyser) {
      const data = new Float32Array(this.analyser.fftSize);
      this.analyser.getFloatTimeDomainData(data);
      for (const sample of data) peak = Math.max(peak, Math.abs(sample));
    }
    return { state: this.state, contextState: this.context?.state ?? "not-created", mutedByUser: this.mutedByUser,
      userActivation: navigator.userActivation?.isActive ?? false, pending: this.pending, error: this.error,
      lastUserActivation: this.lastUserActivation, peak, masterGain: this.master?.gain.value ?? 0,
      destinationChannels: this.context?.destination.maxChannelCount ?? 0, outputLatency: this.context?.outputLatency ?? 0,
      activeVoices: this.voices.size, meowLoaded: !!this.meow };
  }
  stopVoices(): void { for (const voice of this.voices) { try { voice.stop(); } catch { /* already stopped */ } } this.voices.clear(); }
  setPlatformActive(active: boolean): void {
    if (this.destroyed || this.platformActive === active) return;
    this.platformActive = active;
    if (!active) {
      this.generation++; this.pending = false; this.confirmationPending = false; this.clearTimer(); this.stopVoices();
      if (this.context) void this.context.suspend().catch(() => {});
    } else if (this.context && !this.mutedByUser && !document.hidden) {
      const context = this.context; const generation = ++this.generation;
      void context.resume().then(() => {
        if ((generation !== this.generation || !this.platformActive) && !this.destroyed && !this.platformActive) void context.suspend().catch(() => {});
      }).catch(() => { /* A later trusted gesture can retry. */ });
    }
  }
  destroy(): void {
    this.destroyed = true; this.generation++; this.clearTimer(); document.removeEventListener("visibilitychange", this.onVisibility);
    this.stopVoices(); if (this.context) void this.context.close(); this.context = null; this.master = null; this.analyser = null;
  }
  private clearTimer(): void { if (this.timeout !== null) clearTimeout(this.timeout); this.timeout = null; }
  private readonly onVisibility = (): void => {
    if (document.hidden) {
      this.generation++; this.pending = false; this.confirmationPending = false; this.clearTimer(); this.stopVoices();
      if (this.context) void this.context.suspend().catch(() => {});
    }
  };
}
