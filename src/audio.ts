type Sound = "rain" | "vinyl" | "stream";
let context: AudioContext;
let output: GainNode;
let muted = false;
const active = new Map<
  Sound,
  { source: AudioBufferSourceNode; gain: GainNode }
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
let sand: AudioBuffer | undefined;
let lastGrain = -1;
export function sandSound(speed: number) {
  if (muted || !window.AudioContext) return;
  ensureContext();
  if (context.state === "suspended") void context.resume().catch(() => {});
  const t = context.currentTime;
  if (t - lastGrain < 0.035) return;
  lastGrain = t;
  if (!sand) {
    sand = context.createBuffer(
      1,
      Math.ceil(context.sampleRate * 0.15),
      context.sampleRate,
    );
    const data = sand.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      const u = i / data.length;
      smooth = 0.82 * smooth + 0.18 * (Math.random() * 2 - 1);
      data[i] = smooth * Math.sin(Math.PI * u) ** 2;
    }
  }
  const source = context.createBufferSource(),
    gain = context.createGain();
  source.buffer = sand;
  source.playbackRate.value = 0.7 + speed * 0.45 + Math.random() * 0.12;
  gain.gain.value = 0.075 + speed * 0.15;
  source.connect(gain).connect(output);
  source.start();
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
    old.gain.gain.setTargetAtTime(0, context.currentTime, 0.07);
    old.source.stop(context.currentTime + 0.45);
    active.delete(kind);
  }
  if (!on) return;
  await context.resume();
  if (requests.get(kind) !== request) return;
  let buffer: AudioBuffer;
  if (kind === "rain" || (pond && kind === "stream")) {
    const path = kind === "rain" ? `/${scene}-rain.mp3` : "/pond-water.mp3";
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
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  if (pond && kind === "stream") source.playbackRate.value = 0.932;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(output);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  gain.gain.setTargetAtTime(
    pond ? (kind === "rain" ? 0.61 : 0.46) : 0.48,
    context.currentTime,
    0.25,
  );
  source.start();
  active.set(kind, { source, gain });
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
  gain.gain.value = 0.07 + strength * 0.25;
  source.connect(gain).connect(pan).connect(output);
  source.start(now);
}
