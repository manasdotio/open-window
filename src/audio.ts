export const sounds = [
  "rain",
  "stream",
  "birds",
  "wind",
  "thunder",
  "vinyl",
  "hearth",
  "surf",
  "rails",
] as const;
export type Sound = (typeof sounds)[number];
const levels = new Map<Sound, number>();
export function setLevel(kind: Sound, amount: number) {
  levels.set(kind, amount);
  const channel = active.get(kind);
  if (channel)
    channel.gain.gain.setTargetAtTime(
      amount * channel.scale * outsideGain(kind),
      context.currentTime,
      0.06,
    );
}
let context: AudioContext;
let output: GainNode;
let muted = false;
let windowOpen = false;
let rainfall = 1;
type RainLayers = {
  room: GainNode;
  glass: GainNode;
  filter: BiquadFilterNode;
  drops: AudioBufferSourceNode;
};
function balanceRain(layers: RainLayers) {
  const now = context.currentTime;
  layers.room.gain.setTargetAtTime([0.68, 1, 1.18][rainfall], now, 0.35);
  layers.glass.gain.setTargetAtTime([0.23, 0.52, 0.86][rainfall], now, 0.35);
  layers.filter.frequency.setTargetAtTime(windowOpen ? 9200 : 4900, now, 0.22);
}
export function setCabinAcoustics(open: boolean, intensity: number) {
  rainfall = intensity;
  windowOpen = open;
  const layers = active.get("rain")?.layers;
  if (layers) balanceRain(layers);
  for (const kind of ["birds", "rain", "wind", "thunder"] as const) {
    if (active.has(kind)) setLevel(kind, levels.get(kind) ?? 0.65);
  }
}
let moving = true;
export function setRailMotion(value: boolean) {
  moving = value;
  if (active.has("rails")) setLevel("rails", levels.get("rails") ?? 0.52);
}
function outsideGain(kind: Sound) {
  if (kind === "rails" && !moving) return 0;
  return windowOpen && ["birds", "rain", "wind", "thunder"].includes(kind)
    ? 1.45
    : 1;
}
const active = new Map<
  Sound,
  {
    source: AudioBufferSourceNode;
    gain: GainNode;
    scale: number;
    repeat?: number;
    layers?: RainLayers;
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
// A continuous low swish with a much quieter layer of fine sand. Slow changes
// in pressure keep the sound alive without individual clicks or hard attacks.
let sandBuffer: AudioBuffer | undefined;
function sandTexture() {
  if (sandBuffer) return sandBuffer;
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.floor(rate * 4), rate);
  const smoothing = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  const deep = smoothing(390),
    soft = smoothing(780),
    fine = smoothing(2550);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let body = 0,
      silk = 0,
      grains = 0,
      pressure = 1,
      target = 1;
    for (let i = 0; i < data.length; i++) {
      if (Math.random() < 18 / rate) target = 0.84 + Math.random() * 0.32;
      pressure += (target - pressure) * (49 / rate);
      const n = Math.random() * 2 - 1;
      body += deep * (n - body);
      silk += soft * (body - silk);
      grains += fine * (n - grains);
      data[i] = (silk * 1.75 + (grains - body) * 0.31) * pressure;
    }
    const fade = Math.floor(rate * 0.09);
    for (let i = 0; i < fade; i++) {
      const k = data.length - fade + i;
      const angle = ((i / fade) * Math.PI) / 2;
      data[k] = data[k] * Math.cos(angle) + data[i] * Math.sin(angle);
    }
  }
  return (sandBuffer = buffer);
}

function startSand(rake: boolean) {
  const source = context.createBufferSource();
  source.buffer = sandTexture();
  source.loop = true;
  source.loopStart = 0.09;
  source.playbackRate.value = rake ? 0.92 : 1.38;
  const hp = context.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = rake ? 86 : 180;
  hp.Q.value = 0.68;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1150;
  filter.Q.value = 0.62;
  const pan = context.createStereoPanner();
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(hp).connect(filter).connect(pan).connect(gain).connect(output);
  source.start(0, Math.random() * source.buffer.duration);
  return { source, filter, pan, gain, rake };
}
let sandRig: ReturnType<typeof startSand> | undefined;
let sandIdleTimer = 0;

export function stopSandSound() {
  clearTimeout(sandIdleTimer);
  if (!sandRig) return;
  const t = context.currentTime;
  sandRig.gain.gain.cancelScheduledValues(t);
  sandRig.gain.gain.setTargetAtTime(0, t, 0.055);
  sandRig.source.stop(t + 0.34);
  sandRig = undefined;
}

// Speed changes pressure and brightness gently, without pitching the rake up.
export function sandSound(speed: number, panX: number, teeth = 0) {
  if (muted || !window.AudioContext) return;
  enableGardenAudio();
  const rake = teeth > 0;
  if (sandRig && sandRig.rake !== rake) stopSandSound();
  const rig = (sandRig ??= startSand(rake));
  const t = context.currentTime;
  const pace = Math.sqrt(Math.min(1, speed / 68));
  const level = rake
    ? (0.14 + pace * 0.32) * (0.9 + teeth * 0.02)
    : 0.08 + pace * 0.19;
  rig.pan.pan.setTargetAtTime((panX - 0.5) * 0.68, t, 0.075);
  rig.filter.frequency.setTargetAtTime(
    rake ? 1250 + pace * 1450 : 2500 + pace * 1600,
    t,
    0.09,
  );
  // Bridge sparse pointer samples without restarting the texture mid-stroke.
  rig.gain.gain.cancelScheduledValues(t);
  rig.gain.gain.setTargetAtTime(level, t, 0.038);
  rig.gain.gain.setTargetAtTime(0, t + 0.16, 0.085);
  clearTimeout(sandIdleTimer);
  sandIdleTimer = window.setTimeout(stopSandSound, 530);
}

function playContact(buffer: AudioBuffer, panX: number) {
  const source = context.createBufferSource();
  const pan = context.createStereoPanner();
  pan.pan.value = (panX - 0.5) * 1.15;
  source.buffer = buffer;
  source.connect(pan).connect(output);
  source.start();
}

// A dull strike and a short spray of grains. Heavier stones settle lower.
export function stoneSound(force: number, radius: number, panX: number) {
  if (muted || !window.AudioContext) return;
  enableGardenAudio();
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.46), rate);
  const data = buffer.getChannelData(0);
  const mass = Math.min(1, radius / 5);
  const hz = 163 - mass * 89 + Math.random() * 8;
  const volume = (0.35 + 0.54 * force) * (0.68 + 0.32 * mass);
  let low = 0,
    grit = 0,
    scatter = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += 0.07 * (noise - low);
    grit += 0.4 * (noise - grit);
    const phase = 2 * Math.PI * hz * (t + 0.005 * (1 - Math.exp(-t * 72)));
    const thump =
      (0.32 * Math.sin(phase) + 0.13 * Math.sin(phase * 1.73) + low) *
      Math.exp(-t * (44 - 16 * mass));
    if (Math.random() < 95 / rate) scatter = Math.random();
    scatter *= 1 - 225 / rate;
    const sand =
      (grit - low) *
      (0.38 + scatter * 0.65) *
      (1 - Math.exp(-t * 150)) *
      Math.exp(-t * (21 - 10 * force));
    data[i] = volume * Math.min(1, t * 950) * (thump + sand);
  }
  playContact(buffer, panX);
}

const soundBuffers = new Map<string, Promise<AudioBuffer>>();
export function releaseAudioCache() {
  // Playing sources hold their own buffer references.
  soundBuffers.clear();
  if (!sandRig) sandBuffer = undefined;
}
function loadSound(path: string) {
  const cached = soundBuffers.get(path);
  if (cached) {
    soundBuffers.delete(path);
    soundBuffers.set(path, cached);
    return cached;
  }
  const loading = fetch(path)
    .then(async (response) => {
      if (!response.ok) throw Error("Ambient audio unavailable");
      const buffer = await context.decodeAudioData(
        await response.arrayBuffer(),
      );
      if (path === "/birds.mp3") {
        // Blend the start into the tail. The source loops from the end of this overlap.
        const overlap = Math.round(buffer.sampleRate * 0.35);
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          const samples = buffer.getChannelData(c);
          for (let i = 0; i < overlap; i++) {
            const a = ((i / overlap) * Math.PI) / 2;
            const j = samples.length - overlap + i;
            samples[j] = samples[j] * Math.cos(a) + samples[i] * Math.sin(a);
          }
        }
      }

      return buffer;
    })
    .catch((error) => {
      if (soundBuffers.get(path) === loading) soundBuffers.delete(path);
      throw error;
    });
  soundBuffers.set(path, loading);
  // Keep only the three most recently used tracks for quick mixer changes.
  if (soundBuffers.size > 3) soundBuffers.delete(soundBuffers.keys().next().value!);
  return loading;
}

const requests = new Map<Sound, number>();

// Filtered rolling noise and the two wheelsets crossing a rail joint.
function railNoise(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(2, rate * 8, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let low = 0,
      body = 0,
      air = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate,
        noise = Math.random() * 2 - 1;
      low += (noise - low) * Math.min(1, 360 / rate);
      body += (noise - body) * Math.min(1, 1420 / rate);
      air += (noise - air) * Math.min(1, 8300 / rate);
      const phase = (t + 0.003 * ch) % 0.8;
      const bump =
        Math.exp(-phase * 22) + 0.72 * Math.exp(-((phase + 0.65) % 0.8) * 22);
      data[i] =
        (low * 1.34 + body * 0.21 + air * 0.016) *
          (0.83 + 0.14 * Math.cos(t * Math.PI * 0.75)) +
        bump * (body * 1.32 + air * 0.18);
    }
  }
  return buf;
}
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
    else {
      const end = context.currentTime + 0.45;
      old.source.stop(end);
      old.layers?.drops.stop(end);
    }
    active.delete(kind);
  }
  if (!on) return;
  await context.resume();
  if (requests.get(kind) !== request) return;
  let buffer: AudioBuffer;
  let glassBuffer: AudioBuffer | undefined;
  if (kind === "rails") {
    buffer = railNoise(context);
  } else if (kind === "rain" && scene === "cabin") {
    [buffer, glassBuffer] = await Promise.all([
      loadSound("/rain-room.mp3"),
      loadSound("/rain-glass.mp3"),
    ]);
    if (requests.get(kind) !== request) return;
  } else if (kind !== "vinyl" && !(kind === "stream" && scene === "river")) {
    const path =
      kind === "rain"
        ? `/${scene === "pond" ? "pond" : ["window", "fireplace", "train"].includes(scene) ? "cabin" : "river"}-rain.mp3`
        : kind === "stream"
          ? "/pond-water.mp3"
          : `/${kind}.mp3`;
    buffer = await loadSound(path);
    if (requests.get(kind) !== request) return;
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
    kind === "birds"
      ? 1.65
      : kind === "thunder"
        ? 0.85
        : kind === "rain" && (pond || scene === "cabin")
          ? 0.94
          : kind === "stream"
            ? 0.72
            : 0.76;
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(output);
  gain.gain.setTargetAtTime(
    outsideGain(kind) * scale * (levels.get(kind) ?? 0.65),
    context.currentTime,
    0.25,
  );

  // Keep distant calls above the rain and give the rumble some presence on small speakers.
  let input: AudioNode = gain;
  if (kind === "birds" || kind === "thunder") {
    const filter = context.createBiquadFilter();
    const birds = kind === "birds";
    filter.type = birds ? "highpass" : "peaking";
    filter.frequency.value = birds ? 1050 : 285;
    filter.Q.value = 0.63;
    filter.gain.value = 6;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = birds ? -22 : -13;
    compressor.knee.value = 7;
    compressor.ratio.value = 4;
    filter.connect(compressor).connect(gain);
    input = filter;
  }
  function play() {
    if (requests.get(kind) !== request) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = kind !== "thunder";
    if (pond && kind === "stream") source.playbackRate.value = 0.932;
    if (kind === "thunder")
      source.playbackRate.value = 0.89 + Math.random() * 0.19;
    if (kind === "birds") source.loopStart = 0.35;
    let layers: RainLayers | undefined;
    if (glassBuffer) {
      // The room wash and close impacts loop independently on one mixer fader.
      const room = context.createGain();
      const glass = context.createGain();
      glass.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.6;
      const drops = context.createBufferSource();
      drops.buffer = glassBuffer;
      drops.loop = true;
      layers = { room, glass, filter, drops };
      balanceRain(layers);
      source.connect(room).connect(input);
      drops.connect(filter).connect(glass).connect(input);
      drops.start(0, Math.random() * glassBuffer.duration);
    } else source.connect(input);
    source.onended = () => {
      source.disconnect();
      if (layers) {
        layers.drops.disconnect();
        layers.room.disconnect();
        layers.glass.disconnect();
        layers.filter.disconnect();
      }
      if (requests.get(kind) !== request) {
        gain.disconnect();
        return;
      }
      const channel = active.get(kind);
      if (kind === "thunder" && channel) {
        channel.repeat = window.setTimeout(play, 6500 + Math.random() * 14500);
      }
    };
    if (kind === "thunder") window.dispatchEvent(new Event("thunder-roll"));
    source.start(0, kind === "thunder" ? 1.8 : 0);
    active.set(kind, { source, gain, scale, layers });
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
