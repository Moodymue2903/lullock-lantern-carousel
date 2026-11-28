// audio.js — everything heard is synthesised in the browser: two soft
// detuned drone tones, a low brown-noise bed, and one chime per settled
// lantern from a descending pentatonic. No audio files, no network.
// The master gain follows the session's quieting curve.

import { gainOf } from './dimming.js';
import { SETTLE_NOTES } from './lanterns.js';

export class LullabyAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.breathGain = null;
    this.targetGain = 1;
    this.started = false;
  }

  /** Start the sound on the player's first gesture (browsers need one). */
  ensure() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.started = true;

    this.master = ctx.createGain();
    this.master.gain.value = this.targetGain;
    this.master.connect(ctx.destination);

    // Two detuned sine drones, a fifth apart, very soft.
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.05;
    this.droneGain.connect(this.master);
    for (const [freq, detune] of [
      [110.0, -4],
      [164.81, 3],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(this.droneGain);
      osc.start();
    }

    // A low brown-noise bed, like distant night air.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 320;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.035;
    noise.connect(lowpass);
    lowpass.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start();

    // A slow swell voice for the breathing cue, silent until it is needed.
    this.breathGain = ctx.createGain();
    this.breathGain.gain.value = 0;
    this.breathGain.connect(this.master);
    const breathOsc = ctx.createOscillator();
    breathOsc.type = 'sine';
    breathOsc.frequency.value = 220.0;
    breathOsc.connect(this.breathGain);
    breathOsc.start();
  }

  /** Ease the master gain toward the curve for progress p. */
  setProgress(p) {
    this.targetGain = gainOf(p);
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.targetGain, this.ctx.currentTime, 0.6);
    }
  }

  /** One soft chime for the settled lantern at this index. */
  chime(index) {
    if (!this.ctx || !this.master) return;
    const freq = SETTLE_NOTES[Math.min(index, SETTLE_NOTES.length - 1)];
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    gain.connect(this.master);
    for (const [mult, level] of [
      [1, 1],
      [2, 0.25],
    ]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      const og = this.ctx.createGain();
      og.gain.value = level;
      osc.connect(og);
      og.connect(gain);
      osc.start(now);
      osc.stop(now + 2.8);
    }
  }

  /** The breathing swell: 0 on the out-breath, 1 at the top of the in-breath. */
  setBreathSwell(swell) {
    if (!this.ctx || !this.breathGain) return;
    this.breathGain.gain.setTargetAtTime(0.05 * swell, this.ctx.currentTime, 0.4);
  }
}
