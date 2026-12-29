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
let gardenOutput: GainNode | undefined;
export const defaultSandVolume = 50;
let sandVolume = defaultSandVolume;
export function setSandVolume(value: number) {
  sandVolume = value;
  gardenOutput?.gain.setTargetAtTime(value / 100, context.currentTime, 0.03);
}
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
  if (muted || !sandVolume || !window.AudioContext) return;
  ensureContext();
  if (!gardenOutput) {
    gardenOutput = context.createGain();
    gardenOutput.gain.value = sandVolume / 100;
    gardenOutput.connect(output);
  }
  if (context.state === "suspended") void context.resume().catch(() => {});
  return gardenOutput;
}

// Decode the bundled field recording when the garden opens. The first
// pointer gesture still unlocks playback, even on a slow connection.
let rakeBuffer: AudioBuffer | undefined;
export function prepareRakeSound() {
  if (rakeBuffer || !window.AudioContext) return;
  ensureContext();
  loadSound("/rake.wav")
    .then((buffer) => {
      rakeBuffer = buffer;
    })
    // Leave the rake quiet if unavailable. The next garden visit retries.
    .catch(() => {});
}

// Slow pressure changes shape the swish. Short, uneven bursts of friction
// give the finer grains a dry texture without a constant bright hiss.
let sandBuffer: AudioBuffer | undefined;
function sandTexture() {
  if (sandBuffer) return sandBuffer;
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.floor(rate * 4), rate);
  const smoothing = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  const deep = smoothing(390),
    soft = smoothing(780),
    fine = smoothing(3800);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let body = 0,
      silk = 0,
      grains = 0,
      friction = 0,
      grit = 0,
      pressure = 1,
      target = 1;
    for (let i = 0; i < data.length; i++) {
      if (Math.random() < 18 / rate) target = 0.84 + Math.random() * 0.32;
      pressure += (target - pressure) * (49 / rate);
      const n = Math.random() * 2 - 1;
      body += deep * (n - body);
      silk += soft * (body - silk);
      grains += fine * (n - grains);
      if (Math.random() < 85 / rate) friction = 0.5 + Math.random() * 0.5;
      friction *= 1 - 150 / rate;
      grit += (friction - grit) * (900 / rate);
      const scrape = (grains - body) * (0.18 + grit * 0.32);
      data[i] = (silk + scrape) * pressure;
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

function startSand(rake: boolean, destination: GainNode, buffer: AudioBuffer) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  // The recording already loops cleanly. Only the brush needs its overlap.
  source.loopStart = rake ? 0 : 0.09;
  const rate = (rake ? 1 : 1.3) * (0.96 + Math.random() * 0.08);
  source.playbackRate.value = rate;
  const hp = context.createBiquadFilter();
  hp.type = "highpass";
  // Clear the low rumble so the moving grains carry the stroke at low volume.
  const lowCut = rake ? 365 : 925;
  hp.frequency.value = lowCut;
  hp.Q.value = rake ? 0 : 2;
  // Take the edge off sustained scrapes without losing fine grain detail.
  const presence = context.createBiquadFilter();
  presence.type = "peaking";
  presence.frequency.value = 3100;
  presence.Q.value = 1.25;
  presence.gain.value = rake ? -1.5 : -3.5;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2800;
  filter.Q.value = -1;
  const pan = context.createStereoPanner();
  const gain = context.createGain();
  gain.gain.value = 0;
  source
    .connect(hp)
    .connect(presence)
    .connect(filter)
    .connect(pan)
    .connect(gain)
    .connect(destination);
  source.start(0, Math.random() * source.buffer.duration);
  return { source, rate, hp, lowCut, filter, pan, gain, rake };
}
let sandRig: ReturnType<typeof startSand> | undefined;
let sandIdleTimer = 0;

export function stopSandSound() {
  clearTimeout(sandIdleTimer);
  if (!sandRig) return;
  const t = context.currentTime;
  sandRig.gain.gain.cancelScheduledValues(t);
  sandRig.gain.gain.setTargetAtTime(0, t, 0.032);
  sandRig.source.stop(t + 0.25);
  sandRig = undefined;
}

// Screen-space direction runs from -1 (pushing up) to +1 (pulling down).
export function sandSound(
  speed: number,
  panX: number,
  teeth = 0,
  directionY = 0,
) {
  const destination = enableGardenAudio();
  if (!destination) return;
  const rake = teeth > 0;
  if (sandRig && sandRig.rake !== rake) stopSandSound();
  if (!sandRig) {
    const buffer = rake ? rakeBuffer : sandTexture();
    if (!buffer) return;
    sandRig = startSand(rake, destination, buffer);
  }
  const rig = sandRig;
  const t = context.currentTime;
  // Most of the pressure change happens between a careful line and a
  // normal sweep. Leave little extra gain for very fast flicks.
  const pace = rake ? speed / (speed + 8) : Math.sqrt(Math.min(1, speed / 68));
  const level = rake
    ? (0.074 + pace * 0.3) * (0.9 + teeth * 0.02)
    : 0.1 + pace * 0.21;
  rig.pan.pan.setTargetAtTime((panX - 0.5) * 0.5, t, 0.075);
  // Pulls drag coarser grains. Glide between textures through a turn
  // without restarting the loop or increasing the volume.
  const cadence = rake ? 0.84 + 0.55 * pace : 1;
  rig.source.playbackRate.setTargetAtTime(
    rig.rate * cadence * (1 - (rake ? 0.085 : 0.12) * directionY),
    t,
    0.05,
  );
  rig.hp.frequency.setTargetAtTime(
    (rig.lowCut + (rake ? pace * 250 : 0)) * (1 - 0.25 * directionY),
    t,
    0.05,
  );
  const highCut = rake ? 2200 + pace * 5000 : 3050 + pace * 1200;
  rig.filter.frequency.setTargetAtTime(
    highCut * (1 - 0.27 * Math.max(0, directionY)),
    t,
    0.06,
  );
  // Bridge sparse pointer samples without restarting the texture mid-stroke.
  rig.gain.gain.cancelScheduledValues(t);
  rig.gain.gain.setTargetAtTime(level, t, rake ? 0.02 : 0.03);
  rig.gain.gain.setTargetAtTime(
    0,
    t + (rake ? 0.06 : 0.105),
    rake ? 0.028 : 0.047,
  );
  clearTimeout(sandIdleTimer);
  sandIdleTimer = window.setTimeout(stopSandSound, 530);
}

function playContact(buffer: AudioBuffer, panX: number, destination: GainNode) {
  const source = context.createBufferSource();
  const pan = context.createStereoPanner();
  pan.pan.value = (panX - 0.5) * 1.15;
  source.buffer = buffer;
  source.connect(pan).connect(destination);
  source.start();
}

// A dull strike and a short spray of grains. Heavier stones settle lower.
export function stoneSound(force: number, radius: number, panX: number) {
  const destination = enableGardenAudio();
  if (!destination) return;
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.46), rate);
  const data = buffer.getChannelData(0);
  const mass = Math.min(1, radius / 5);
  const hz = 163 - mass * 89 + Math.random() * 8;
  const volume = (0.26 + 0.4 * force) * (0.68 + 0.32 * mass);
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
      (0.3 + scatter * 0.52) *
      (1 - Math.exp(-t * 150)) *
      Math.exp(-t * (21 - 10 * force));
    data[i] = volume * Math.min(1, t * 950) * (thump + sand);
  }
  playContact(buffer, panX, destination);
}

const soundBuffers = new Map<string, Promise<AudioBuffer>>();
export function releaseAudioCache() {
  // Playing sources hold their own buffer references.
  soundBuffers.clear();
  sandBuffer = undefined;
  rakeBuffer = undefined;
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
