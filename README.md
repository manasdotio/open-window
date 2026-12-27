<div align="center">
  <img src="public/logo.svg" width="96" height="96" alt="Open Window logo" />
  <h1>Open Window</h1>
  <p>A quiet collection of interactive ambient scenes and a focus timer for the browser.</p>
</div>

---

Open Window gives you calm, tactile places to leave open while you work, read, or unwind — with time-of-day lighting, ambient soundscapes, and a minimal 25-minute focus timer.

## Scenes

- **Koi Pond** — Watch koi and small fish schools drift beneath moving caustics. Click a koi to meet it, drag slowly to lead it, and Alt-click (or hold on touch) to feed. Adjust the koi population, cycle shoals, switch between *Spring*, *Lotus*, *Willow*, and *Sky* banks, override lighting, toggle rain and water audio, or press `H` to hide the UI.
- **Cabin** — An interactive 3D study. Drag to look around and scroll or pinch to zoom. Toggle window rain, the desk lamp, and a vinyl record player.
- **River** — A 3D valley bridge scene with drifting petals, swallows, fireflies, bridge lanterns, river ambience, and rain.
- **Garden** — An interactive Zen sand garden. Drag to rake sand (tap Rake to cycle widths `×3` / `×5` / `×7`), switch to smoothing, tap for rings or hold to bloom, and flick stones to throw them with synthesized sand and impact audio. Includes undo and clear.

## Features

- **Focus timer** — Persistent 25-minute session timer displayed in the browser tab title while running.
- **Ambient & procedural audio** — Recorded rain and pond water loops paired with Web Audio synthesis for vinyl crackle, river flow, sand grains, stone impacts, and stereo-panned pond splashes.
- **Time-of-day lighting** — Automatically follows your local clock (*Morning light*, *Afternoon light*, *Golden hour*, *Cozy night*), with manual lighting overrides in Koi Pond.
- **Quiet & fullscreen modes** — Fullscreen toggle, hideable hints, `H` shortcut to hide the UI in Koi Pond, and `prefers-reduced-motion` support.
- **Local persistence** — Remembers your active scene, timer, pond preferences, and mute state in `localStorage`.

## Getting started

```bash
npm install
npm run dev
```

Build for production and preview locally:

```bash
npm run build
npm run preview
```

## Tech stack

- [React](https://react.dev/) 19 & [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) 8
- [Three.js](https://threejs.org/) (Cabin & River 3D scenes)
- HTML5 Canvas 2D (Koi Pond & Zen Garden)
- Web Audio API (procedural sound & ambient playback)
- [Lucide](https://lucide.dev/) icons

## Project structure

```text
├── public/
│   ├── logo.svg         # Brand mark
│   ├── favicon.svg      # Browser tab icon
│   └── *.mp3            # Ambient rain & water loops
├── src/
│   ├── main.tsx         # App shell, scene switching, dock & focus timer
│   ├── LivingRoom.tsx   # Host wrapper for Koi Pond, Cabin & River
│   ├── Logo.tsx         # Inline brand mark component
│   ├── audio.ts         # Ambient playback & procedural Web Audio synthesis
│   ├── pond*.ts         # Koi Pond rendering, koi AI, shoals & sky variant
│   ├── room.ts          # 3D Cabin study scene
│   ├── river.ts         # 3D River & valley scene
│   └── garden*.ts       # Interactive Zen sand garden
└── index.html
```
