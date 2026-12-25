// Zero-asset procedural Web Audio API synthesizer for tactile UI polish

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private padGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(next?: boolean): boolean {
    this.enabled = typeof next === "boolean" ? next : !this.enabled;
    if (this.enabled) {
      this.startAmbientPad();
      this.playChime("unlock");
    } else {
      this.stopAmbientPad();
    }
    return this.enabled;
  }

  public playChime(kind: "step" | "flip" | "unlock" | "seal"): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes: Record<typeof kind, number[]> = {
      step: [523.25, 659.25],
      flip: [440, 587.33],
      unlock: [523.25, 659.25, 783.99, 1046.5],
      seal: [392.0, 523.25, 783.99],
    };

    notes[kind].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "unlock" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.3);
    });
  }

  private startAmbientPad(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.padOscs.length > 0) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.016, ctx.currentTime + 1.2);
    master.connect(ctx.destination);
    this.padGain = master;

    // Warm Cmaj9 ambient drone
    const freqs = [130.81, 196.0, 246.94, 293.66];
    this.padOscs = freqs.map((f) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(master);
      osc.start();
      return osc;
    });
  }

  private stopAmbientPad(): void {
    if (!this.ctx || !this.padGain) return;
    const now = this.ctx.currentTime;
    try {
      this.padGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    } catch {
      // ignore audio ramp errors
    }
    const oscs = this.padOscs;
    this.padOscs = [];
    setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
    }, 350);
  }
}

export const soundEngine = new ProceduralSoundEngine();
