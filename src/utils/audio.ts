const MUTE_STORAGE_KEY = 'dompic-party-muted';

class PartyAudioEngine {
  private ctx: AudioContext | null = null;
  private sweepOsc: OscillatorNode | null = null;
  private sweepGain: GainNode | null = null;
  private activeNodes = new Set<{ stop: () => void }>();
  private muted = this.readInitialMuted();
  private muteListeners = new Set<(muted: boolean) => void>();

  private readInitialMuted(): boolean {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    if (next) {
      this.stopAll();
    }
    for (const cb of this.muteListeners) {
      cb(next);
    }
  }

  toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    return next;
  }

  subscribeMute(cb: (muted: boolean) => void): () => void {
    this.muteListeners.add(cb);
    return () => {
      this.muteListeners.delete(cb);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
    }
    return this.ctx;
  }

  async tryPlayOnce(
    frequency: number,
    durationSec: number,
    kind: 'sine' | 'piano',
  ): Promise<boolean> {
    if (this.muted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state !== 'running') {
      return false;
    }
    if (kind === 'piano') {
      this.playPianoNote(frequency, durationSec);
    } else {
      this.playTone(frequency, durationSec, false);
    }
    return true;
  }

  playTone(frequency: number, durationSec = 1.25, harmonic = false) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
    master.gain.setValueAtTime(0.16, now + Math.max(0.08, durationSec - 0.18));
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    master.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(frequency, now);
    osc1.connect(master);

    let osc2: OscillatorNode | null = null;
    let harmGain: GainNode | null = null;
    if (harmonic) {
      osc2 = ctx.createOscillator();
      harmGain = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(frequency * 2, now);
      harmGain.gain.setValueAtTime(0.18, now);
      osc2.connect(harmGain);
      harmGain.connect(master);
      osc2.start(now);
      osc2.stop(now + durationSec + 0.04);
    }

    osc1.start(now);
    osc1.stop(now + durationSec + 0.04);

    const handle = {
      stop: () => {
        try {
          osc1.stop();
          osc2?.stop();
          master.disconnect();
        } catch {
          // ignore
        }
      },
    };
    this.activeNodes.add(handle);
    osc1.onended = () => {
      this.activeNodes.delete(handle);
      try {
        master.disconnect();
      } catch {
        // ignore
      }
    };
  }

  playPianoNote(frequency: number, durationSec = 1.6) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.24, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.09, now + 0.38);
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    master.connect(ctx.destination);

    // Rich piano harmonic partials so even low octaves (A0-C2) are clearly audible
    const partials: Array<{ mult: number; amp: number; type: OscillatorType }> = [
      { mult: 1, amp: 0.72, type: 'triangle' },
      { mult: 2, amp: 0.32, type: 'sine' },
      { mult: 3, amp: 0.14, type: 'sine' },
      { mult: 4, amp: 0.07, type: 'sine' },
    ];

    const oscs: OscillatorNode[] = [];
    for (const p of partials) {
      if (frequency * p.mult > 14000) continue;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(frequency * p.mult, now);
      g.gain.setValueAtTime(p.amp, now);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
      oscs.push(osc);
    }

    const handle = {
      stop: () => {
        for (const o of oscs) {
          try {
            o.stop();
          } catch {
            // ignore
          }
        }
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      },
    };
    this.activeNodes.add(handle);
    if (oscs[0]) {
      oscs[0].onended = () => {
        this.activeNodes.delete(handle);
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      };
    }
  }

  startSweep(frequency: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    if (!this.sweepOsc || !this.sweepGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      this.sweepOsc = osc;
      this.sweepGain = gain;
    } else {
      this.sweepOsc.frequency.setTargetAtTime(frequency, now, 0.015);
    }
  }

  updateSweep(frequency: number) {
    if (!this.ctx || !this.sweepOsc) return;
    this.sweepOsc.frequency.setTargetAtTime(frequency, this.ctx.currentTime, 0.015);
  }

  stopSweep() {
    if (!this.ctx || !this.sweepOsc || !this.sweepGain) return;
    const now = this.ctx.currentTime;
    const osc = this.sweepOsc;
    const gain = this.sweepGain;
    this.sweepOsc = null;
    this.sweepGain = null;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.stop(now + 0.08);
    } catch {
      // ignore
    }
  }

  playChime(kind: 'move' | 'win' | 'collapse') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (kind === 'move') {
      this.playTone(520, 0.12, false);
    } else if (kind === 'win') {
      this.playTone(523.25, 0.18, false);
      window.setTimeout(() => this.playTone(659.25, 0.2, false), 90);
      window.setTimeout(() => this.playTone(783.99, 0.35, true), 180);
    } else if (kind === 'collapse') {
      this.playTone(155, 0.35, true);
      window.setTimeout(() => this.playTone(110, 0.45, true), 110);
    }
  }

  stopAll() {
    this.stopSweep();
    for (const node of this.activeNodes) {
      node.stop();
    }
    this.activeNodes.clear();
  }
}

export const partyAudio = new PartyAudioEngine();
