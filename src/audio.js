export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.osc1 = null;
    this.osc2 = null;
    this.gain = null;
    this.enabled = false;
    this.started = false;
  }

  init() {
    if (this.started) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0.0;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 58;

      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.value = 116;

      this.osc1.connect(filter);
      this.osc2.connect(filter);
      filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      this.osc1.start();
      this.osc2.start();
      this.started = true;
    } catch {
      this.started = false;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    if (this.gain) {
      this.gain.gain.value = this.enabled ? 0.05 : 0.0;
    }
    return this.enabled;
  }

  update(speedMs, gas) {
    if (!this.started || !this.enabled || !this.osc1 || !this.gain) return;
    const baseFreq = 52 + speedMs * 2.8 + (gas ? 18 : 0);
    this.osc1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.06);
    this.osc2.frequency.setTargetAtTime(baseFreq * 1.98, this.ctx.currentTime, 0.06);
    const vol = Math.min(0.11, 0.035 + speedMs * 0.0015 + (gas ? 0.025 : 0));
    this.gain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08);
  }
}
