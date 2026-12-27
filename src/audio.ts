export const sounds = [
  "rain",
  "stream",
  "birds",
  "wind",
  "thunder",
  "vinyl",
  "hearth",
  "surf",
] as const;
export type Sound = (typeof sounds)[number];
const levels = new Map<Sound, number>();
export function setLevel(kind: Sound, amount: number) {
  levels.set(kind, amount);
  const channel = active.get(kind);
  if (channel)
    channel.gain.gain.setTargetAtTime(
      amount * channel.scale,
      context.currentTime,
      0.06,
    );
}
let context: AudioContext;
let output: GainNode;
let muted = false;
const active = new Map<
  Sound,
  {
    source: AudioBufferSourceNode;
    gain: GainNode;
    scale: number;
    repeat?: number;
  }
>();
export function mute(value: boolean) {
  muted = value;
  if (output)
    output.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.08);
}
function ensureContext() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = muted ? 0 : 1;
    output.connect(context.destination);
  }
}

// Unlock Web Audio on the gesture itself, before a drag or delayed landing.
export function enableGardenAudio() {
  if (muted || !window.AudioContext) return;
  ensureContext();
  if (context.state === "suspended") void context.resume().catch(() => {});
}
type SandRig = {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  pan: StereoPannerNode;
  gain: GainNode;
  limiter: DynamicsCompressorNode;
};
let sandRig: SandRig | undefined;
let sandGrainBuf: AudioBuffer | undefined;
let sandIdleTimer = 0;
let lastGrain = -1;
let lastSpeed = 0;

function ensureSandRig() {
  if (sandRig) return sandRig;
  const rate = context.sampleRate;
  const seconds = 3.2;
  const length = Math.floor(rate * seconds);
  const fadeLen = Math.floor(rate * 0.18);
  const buffer = context.createBuffer(2, length, rate);
  // Decorrelated stereo dry-sand loop: warm mid-low body + fine quartz grit.
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    const raw = new Float32Array(length + fadeLen);
    let body = 0,
      mid = 0,
      prev = 0;
    for (let i = 0; i < raw.length; i++) {
      const n = Math.random() * 2 - 1;
      body = 0.86 * body + 0.14 * n;
      mid = 0.56 * mid + 0.44 * n;
      const air = n - prev;
      prev = n;
      // Sparse soft quartz grain micro-flutters baked into the texture.
      const micro = Math.random() < 0.0022 ? (Math.random() * 2 - 1) * 0.28 : 0;
      raw[i] = body * 1.15 + (mid - body) * 0.62 + air * 0.09 + micro;
    }
    for (let i = 0; i < length; i++) {
      if (i < fadeLen) {
        const u = i / fadeLen;
        out[i] = raw[i] * Math.sin(u * Math.PI * 0.5) + raw[length + i] * Math.cos(u * Math.PI * 0.5);
      } else {
        out[i] = raw[i];
      }
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const hp = context.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 195;
  hp.Q.value = 0.5;

  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1350;
  filter.Q.value = 0.72;

  const pan = context.createStereoPanner();
  pan.pan.value = 0;

  const gain = context.createGain();
  gain.gain.value = 0;

  // Soft ceiling so rapid back-and-forth spamming stays silky and never clips.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.knee.value = 18;
  limiter.ratio.value = 4.5;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.09;

  source.connect(hp).connect(filter).connect(pan).connect(limiter).connect(gain).connect(output);
  source.start();
  sandRig = { source, filter, pan, gain, limiter };
  return sandRig;
}

function sandPebble(speed: number, panX: number, rig: SandRig) {
  const t = context.currentTime;
  // Strictly rate-limited so frantic dragging never machine-guns.
  if (t - lastGrain < 0.078) return;
  lastGrain = t;
  const rate = context.sampleRate;
  if (!sandGrainBuf) {
    sandGrainBuf = context.createBuffer(1, Math.ceil(rate * 0.07), rate);
    const data = sandGrainBuf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < data.length; i++) {
      const u = i / data.length;
      const n = Math.random() * 2 - 1;
      lp = 0.45 * lp + 0.55 * n;
      data[i] = lp * Math.sin(Math.PI * u) * Math.exp(-u * 3.8);
    }
  }
  const src = context.createBufferSource();
  src.buffer = sandGrainBuf;
  src.playbackRate.value = 0.78 + speed * 0.42 + Math.random() * 0.34;
  const g = context.createGain();
  g.gain.value = (0.03 + speed * 0.045) * (0.7 + Math.random() * 0.45);
  rig.pan.pan.setTargetAtTime((panX - 0.5) * 0.85, t, 0.04);
  src.connect(g).connect(rig.limiter);
  src.start(t);
}

export function stopSandSound() {
  if (!sandRig || !context) return;
  clearTimeout(sandIdleTimer);
  sandIdleTimer = 0;
  lastSpeed = 0;
  sandRig.gain.gain.setTargetAtTime(0, context.currentTime, 0.055);
}

export function sandSound(speed: number, panX = 0.5, tap = false) {
  if (muted || !window.AudioContext) return;
  ensureContext();
  if (context.state === "suspended") void context.resume().catch(() => {});
  const rig = ensureSandRig();
  const t = context.currentTime;
  const clamped = Math.max(0, Math.min(1, speed));
  const pos = Math.max(0, Math.min(1, panX));
  // Smooth velocity curves: slow raking is deep & cozy, fast raking opens softly.
  const eased = lastSpeed * 0.35 + clamped * 0.65;
  lastSpeed = eased;
  const targetGain = 0.14 + Math.pow(eased, 0.72) * 0.32;
  const targetCutoff = 980 + Math.pow(eased, 0.8) * 2150;

  rig.pan.pan.setTargetAtTime((pos - 0.5) * 0.85, t, 0.045);
  rig.filter.frequency.setTargetAtTime(targetCutoff, t, 0.035);
  rig.gain.gain.setTargetAtTime(targetGain, t, tap ? 0.018 : 0.025);
  if (tap || clamped > 0.14) sandPebble(eased, pos, rig);

  clearTimeout(sandIdleTimer);
  sandIdleTimer = window.setTimeout(() => {
    sandIdleTimer = 0;
    lastSpeed = 0;
    if (sandRig && context)
      sandRig.gain.gain.setTargetAtTime(0, context.currentTime, tap ? 0.085 : 0.07);
  }, tap ? 160 : 95);
}
// A short, low impact followed by grains settling. Larger stones land lower.
export function stoneSound(force: number, radius: number) {
  if (muted || !window.AudioContext) return;
  ensureContext();
  if (context.state === "suspended") void context.resume().catch(() => {});
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.44), rate);
  const data = buffer.getChannelData(0);
  const hz = 148 - radius * 15;
  let low = 0,
    grit = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += 0.08 * (noise - low);
    grit += 0.38 * (noise - grit);
    const phase = 2 * Math.PI * hz * (t + 0.009 * (1 - Math.exp(-t * 68)));
    const thump =
      (0.42 * Math.sin(phase) + 0.14 * Math.sin(phase * 1.62) + low) *
      Math.exp(-t * 29);
    const rush =
      (grit - low) * 0.46 * (1 - Math.exp(-t * 95)) * Math.exp(-t * 12);
    data[i] = (0.55 + 0.42 * force) * Math.min(1, t * 700) * (thump + rush);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.start();
}

const soundBuffers = new Map<string, AudioBuffer>();
const requests = new Map<Sound, number>();
export async function ambience(kind: Sound, on: boolean, scene = "pond") {
  const pond = scene === "pond";
  const request = (requests.get(kind) ?? 0) + 1;
  requests.set(kind, request);
  if (!on && !active.has(kind)) return;
  ensureContext();
  const old = active.get(kind);
  if (old) {
    clearTimeout(old.repeat);
    old.gain.gain.setTargetAtTime(0, context.currentTime, 0.07);
    if (old.repeat !== undefined) old.gain.disconnect();
    else old.source.stop(context.currentTime + 0.45);
    active.delete(kind);
  }
  if (!on) return;
  await context.resume();
  if (requests.get(kind) !== request) return;
  let buffer: AudioBuffer;
  if (kind !== "vinyl" && !(kind === "stream" && scene === "river")) {
    const path =
      kind === "rain"
        ? `/${scene === "pond" ? "pond" : ["cabin", "window", "fireplace"].includes(scene) ? "cabin" : "river"}-rain.mp3`
        : kind === "stream"
          ? "/pond-water.mp3"
          : `/${kind}.mp3`;
    const cached = soundBuffers.get(path);
    if (cached) buffer = cached;
    else {
      const response = await fetch(path);
      if (!response.ok) throw Error("Ambient audio unavailable");
      buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (requests.get(kind) !== request) return;
      soundBuffers.set(path, buffer);
    }
  } else {
    buffer = context.createBuffer(
      1,
      context.sampleRate * 8,
      context.sampleRate,
    );
    const data = buffer.getChannelData(0);
    if (kind === "stream") {
      let low = 0,
        mid = 0;
      const rate = context.sampleRate;
      for (let i = 0; i < data.length; i++) {
        const noise = Math.random() * 2 - 1;
        low += 0.031 * (noise - low);
        mid += 0.19 * (noise - mid);
        const phase = (i / data.length) * 2 * Math.PI;
        data[i] =
          (low * 1.34 + mid * 0.14) *
          (0.85 + 0.09 * Math.sin(phase * 5) + 0.06 * Math.sin(phase * 13));
      }
      // Short, overlapping bubbles rise in pitch as they surface.
      for (let n = 0; n < 470; n++) {
        const start = Math.floor(Math.random() * data.length),
          freq = 290 + Math.random() * 1100;
        for (let j = 0; j < rate * 0.066; j++) {
          const t = j / rate;
          data[(start + j) % data.length] +=
            0.038 *
            Math.sin(2 * Math.PI * freq * t * (1 + t * 2)) *
            Math.exp(-t * 80);
        }
      }
    } else {
      let smooth = 0,
        pop = 0;
      for (let i = 0; i < data.length; i++) {
        const noise = Math.random() * 2 - 1;
        smooth = 0.94 * smooth + 0.06 * noise;
        if (Math.random() < 0.0008) pop = noise * 0.65;
        pop *= 0.89;
        data[i] = pop + smooth * 0.12;
      }
    }
  }
  const scale =
    kind === "rain" && pond ? 0.94 : kind === "stream" ? 0.72 : 0.76;
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(output);
  gain.gain.setTargetAtTime(
    scale * (levels.get(kind) ?? 0.65),
    context.currentTime,
    0.25,
  );

  function play() {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = kind !== "thunder";
    if (pond && kind === "stream") source.playbackRate.value = 0.932;
    if (kind === "thunder")
      source.playbackRate.value = 0.89 + Math.random() * 0.19;
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      if (requests.get(kind) !== request) {
        gain.disconnect();
        return;
      }
      const channel = active.get(kind);
      if (kind === "thunder" && channel) {
        channel.repeat = window.setTimeout(play, 14000 + Math.random() * 42000);
      }
    };
    source.start();
    active.set(kind, { source, gain, scale });
  }
  play();
}

// A short surface splash placed under the corresponding ripple.
export function pondSplash(position: number, strength: number) {
  if (muted || !context || (!active.has("rain") && !active.has("stream")))
    return;
  const now = context.currentTime,
    rate = context.sampleRate;
  const duration = 0.075 + strength * 0.085;
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const data = buffer.getChannelData(0);
  const hz = (1150 + Math.random() * 680) / (1 + strength * 2.6);
  let grain = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    grain += 0.32 * (Math.random() * 2 - 1 - grain);
    const bubble = Math.sin(2 * Math.PI * hz * t * (1 + 2.8 * t));
    data[i] =
      (grain + 0.29 * bubble) *
      Math.min(1, t * 900) *
      Math.exp((-7 * t) / duration);
  }
  const source = context.createBufferSource(),
    gain = context.createGain();
  const pan = context.createStereoPanner();
  pan.pan.value = (position - 0.5) * 1.45;
  source.buffer = buffer;
  gain.gain.value =
    ((0.07 + strength * 0.25) *
      Math.max(
        active.has("rain") ? (levels.get("rain") ?? 0.65) : 0,
        active.has("stream") ? (levels.get("stream") ?? 0.65) : 0,
      )) /
    0.65;
  source.connect(gain).connect(pan).connect(output);
  source.start(now);
}

// A single struck glass bell. Resume on the start gesture so the alarm can
// sound later even if the ambient mixer has no active tracks.
export function armBell() {
  if (!window.AudioContext) return;
  ensureContext();
  void context.resume().catch(() => {});
}
export function bell() {
  if (!context || context.state !== "running") return;
  const now = context.currentTime;
  for (const [frequency, level, decay] of [
    [632, 0.067, 2.6],
    [634, 0.029, 2.25],
    [1533, 0.013, 1.3],
    [2451, 0.006, 0.64],
  ]) {
    const tone = context.createOscillator(),
      vol = context.createGain();
    tone.frequency.value = frequency;
    vol.gain.setValueAtTime(0, now);
    vol.gain.linearRampToValueAtTime(level, now + 0.021);
    vol.gain.exponentialRampToValueAtTime(0.00001, now + decay);
    tone.connect(vol).connect(context.destination);
    tone.start(now);
    tone.stop(now + decay + 0.01);
  }
}
