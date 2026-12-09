const SOUND_STORAGE_KEY = 'timeshadow_sound_enabled';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.04);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Exponentially decaying white noise for natural physical transient
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.004));
  }
  noiseBuffer = buffer;
  return buffer;
}

export function getStoredSoundPreference(): boolean {
  try {
    const val = localStorage.getItem(SOUND_STORAGE_KEY);
    if (val === null) return true;
    return val === 'true';
  } catch {
    return true;
  }
}

export function setStoredSoundPreference(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

function withAudioContext(fn: (ctx: AudioContext) => void): void {
  if (!getStoredSoundPreference()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => fn(ctx))
        .catch(() => {});
    } else {
      fn(ctx);
    }
  } catch {
    // Respect autoplay / hardware restrictions silently
  }
}

/**
 * Plays a warm, felt-damped acoustic sine note (no harsh harmonics or arcade pitch bends).
 */
function playFeltNote(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  peakGain: number,
  delaySec: number = 0,
  cutoffHz: number = 950
): void {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const subGain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  // Subtle lower-octave warmth at very low level for body
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq * 0.5, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoffHz, now);
  filter.Q.setValueAtTime(0.7, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  subGain.gain.setValueAtTime(0.0001, now);
  subGain.gain.linearRampToValueAtTime(peakGain * 0.28, now + 0.012);
  subGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.85);

  osc.connect(filter);
  sub.connect(subGain);
  subGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  sub.start(now);
  osc.stop(now + durationSec + 0.03);
  sub.stop(now + durationSec + 0.03);
}

/**
 * Plays a crisp, understated physical dial/switch click (filtered micro-transient + soft low thud).
 */
function playTactileClick(ctx: AudioContext, centerHz: number = 1150, gainLevel: number = 0.2): void {
  const now = ctx.currentTime;

  // 1. Micro acoustic click transient (bandpass-filtered impulse)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(centerHz, now);
  bandpass.Q.setValueAtTime(2.2, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(gainLevel * 0.9, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

  noise.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.03);

  // 2. Subtle damped low mechanical body (165Hz -> 95Hz) for weight, not pitchiness
  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(165, now);
  body.frequency.exponentialRampToValueAtTime(95, now + 0.028);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.linearRampToValueAtTime(gainLevel * 0.85, now + 0.003);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  body.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  body.start(now);
  body.stop(now + 0.04);
}

let lastTapMs = 0;

export const soundEngine = {
  touchTap() {
    const now = performance.now();
    if (now - lastTapMs < 45) return;
    lastTapMs = now;
    withAudioContext((ctx) => {
      playTactileClick(ctx, 1180, 0.22);
    });
  },
  workflowStart() {
    withAudioContext((ctx) => {
      // Quiet architectural console wake-up (D3 -> A3)
      playFeltNote(ctx, 146.83, 0.26, 0.2, 0, 800);
      playFeltNote(ctx, 220.0, 0.34, 0.18, 0.09, 900);
    });
  },
  eventRecorded() {
    withAudioContext((ctx) => {
      // Crisp ledger tick + subtle warm felt pulse (E4)
      playTactileClick(ctx, 1420, 0.16);
      playFeltNote(ctx, 329.63, 0.11, 0.13, 0, 950);
    });
  },
  workflowComplete() {
    withAudioContext((ctx) => {
      // Calm, grounded A minor/fifth editorial resolution (A3 -> E4 -> A4)
      playFeltNote(ctx, 220.0, 0.28, 0.18, 0, 880);
      playFeltNote(ctx, 329.63, 0.32, 0.17, 0.085, 920);
      playFeltNote(ctx, 440.0, 0.45, 0.16, 0.17, 980);
    });
  },
  statusNotice() {
    withAudioContext((ctx) => {
      // Soft composed E4 felt confirmation
      playFeltNote(ctx, 329.63, 0.22, 0.16, 0, 900);
    });
  },
};
