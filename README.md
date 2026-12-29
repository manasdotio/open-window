<div align="center">
  <img src="public/logo.svg" width="96" height="96" alt="Open Window logo" />
  <h1>Open Window</h1>
  <p>A quiet collection of interactive ambient scenes and a focus timer for the browser.</p>
</div>

---

Open Window gives you calm, tactile places to leave open while you work, read, or unwind. It includes local time lighting, a sound mixer and a customizable focus timer.

## Scenes

Open the scene name at the top to see all four places, or use the arrows to move between them. The top-right button opens the Settings sidebar with General, Focus and Spaces. Close it with Escape, the close button or a tap outside.

Tap or drag the water in Koi Pond to send ripples through the reflections.

- **Koi Pond** — Watch koi and small fish schools drift beneath moving caustics. Click a koi to meet it and select it under Settings → Name your koi. Watch for a fish nibbling a drifting leaf or resting in shade. Drag slowly to lead it, and Alt-click (or hold on touch) to feed. Adjust the koi population, cycle shoals, switch between *Spring*, *Lotus*, *Willow*, and *Sky* banks, override lighting, toggle rain and water audio, or press `H` to hide the UI.
- **Cabin** — A 3D study overlooking an alpine village. Drag to look around and use Shift + scroll or pinch to zoom. Tap the window to let in outdoor sounds, the mug for fresh coffee, the tree to water it, or the cat to pet it. Tap the candle, lamp, fairy lights and tabletop fireplace to switch them on or off.
  - **Rain** controls the window effect. The cabin opens with silent rain unless a synced city or saved Space sets different weather. Tap the speaker to hear the rain or use the mixer to adjust its volume. Under **Room → Rainfall**, choose Drizzle, Steady or Downpour to change the drops on the glass and the balance of close taps and distant rain. Opening the window lets more sound through. Turning rain on closes the window and replaces snow. To return to city conditions, select Room → Resume live weather.
  - **Vinyl** opens the record player. Paste a Spotify track, album or playlist link, or a YouTube or YouTube Music video or playlist link. Choose Load. YouTube will try to start playback. Press Play if prompted or when using Spotify. Saved links stay in this browser. Use the external link if the provider restricts playback.
  - Playback controls are built into the turntable lid. Select Vinyl to bring it back into view. The mixer controls ambient sound, including vinyl crackle. Close the lid, leave Cabin or let the sleep timer expire to stop playback.
  - **Journal** opens from the notebook or books. Notes and the reading list stay in this browser.
  - **Room** lets you customize the lights, cat name and postcard, switch on snowfall, and control the fireplace and outdoor sounds. Try thunder for distant lightning. Reduced motion disables flashes.
- **Midnight Train** — Open Journey to choose city lights from Tokyo to Kyoto, an alpine valley from Matsumoto to Nagano, or the coast from Kamakura to Enoshima. The scenery is imagined and the trip lasts as long as your focus session.
  - Choose a duration and depart, or join an active focus session. Duration changes apply to the shared focus timer. Pause and resume with `T`. Switching scenes keeps the trip running. Finish to collect a dated ticket under Journey → Tickets.
  - Tap the window to lower the blind, the lamp to dim the compartment, the cup for fresh coffee or the notebook to write. The train starts at night and remembers its own lighting setting.
- **Garden** — Drag to rake the sand or tap to leave small tooth marks. The scrape changes with stroke speed and direction. Tap Rake to cycle widths `×3` / `×5` / `×7`. Choose Stylus to tap for rings or hold for a bloom. Use Smooth to level the sand. Tap Add stone to drop a pebble on open sand. Drag it into place or flick it to throw. Undo reverses the last change, including adding or moving a stone. Choose a sand texture in the bottom left menu.
## Features

- **Focus timer** — Set a session from 1 to 120 minutes in Settings → Focus → Timer settings. It defaults to 25 minutes with automatic breaks off. The browser tab shows the countdown. An optional chime plays independently of ambient sound.
- **Focus** — Keep a task list and review completed sessions by day. Finished focus minutes grow a seasonal bonsai. Display it in Cabin, Garden, both or the Focus preview alone.
- **Sound mixer** — Use the waveform button to blend rain, water, birds, wind and distant thunder. Cabin also has vinyl crackle. In Garden, the Sand slider controls raking, drawing, smoothing and stone landings. It starts at 50% and remembers your setting. Tap a sound name to toggle it, or use the speaker to mute the whole mix. Schedule an automatic stop with the sleep timer.
- **Lighting** — Use the bottom left selector to follow the local clock or choose morning, afternoon, golden hour or night. This menu also has seasons, water clarity and scene-specific options. Settings includes animation speed.
- **Live weather** — Search for a city in Settings to match outdoor conditions and automatic lighting. Sound remains manual. Automatic seasons use the northern hemisphere unless the selected city is in the southern hemisphere.
- **Spaces** — Open Settings → Spaces for three presets or save your current scene, lighting and mix in this browser.
- **Quiet & fullscreen modes** — Controls fade after five seconds of inactivity. Disable fading in Settings. Press `H` to hide the interface until you tap the scene or press `H` again.
- **Desktop app** — In browsers that offer installation, choose Install Open Window in Settings. Use HTTPS or localhost.

### Frame rate and memory

Choose **Settings → General → Display → Scene frame rate** or use the new-tab clock settings. **Auto** keeps each scene's default behavior, including slowing down Cabin when idle in the extension. Choose **Native** to follow the display refresh rate, **60 FPS** for smooth motion, **30 FPS** for balanced performance or **20 FPS** to save battery. **24 FPS** and **15 FPS** are also available. Actual frame rates depend on the display and device. Animation speed and reduced motion are separate settings.

Scenes stop animating when hidden. After about two minutes in the background, the app releases scene graphics and cached audio, then rebuilds the scene when you return. Active audio, the timer, garden edits and camera settings can stay in memory. Transient effects such as pond ripples restart.

### Keyboard shortcuts

Press `H` to hide controls, `M` for sound, `T` for the focus timer, `C` for the clock screensaver, `F` for fullscreen or `N` for the next scene. Reassign the keys in Settings. Tap the clock or press Escape to close it.

### Storage and weather

Tasks, focus history, koi names, train tickets, travel notes, city selection and preferences are saved in this browser. Clearing site data removes them. Live weather is optional. City searches and selected coordinates go to [Open-Meteo](https://open-meteo.com/). The app refreshes conditions every 15 minutes while open. The free API is for non-commercial use. Review the [provider terms](https://open-meteo.com/en/terms) before a commercial deployment.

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

### Chrome new-tab extension

Use the same checkout and dependencies for the web app and the extension. With Node 22.12+ installed, run:

```bash
npm run build:extension
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the **dist-extension** folder.
3. Open a new tab. If Chrome asks about the new tab change, choose **Keep it**.

The new tab shows a still illustration, the local clock and the shared focus timer. Choose a scene at the bottom to enter the interactive app. To open your last scene automatically, turn on **Open the last scene on every new tab** in the clock settings. You can turn it off or return to the clock under **Settings → General** inside a scene.

The countdown and session history are shared across extension tabs. If you navigate away or close all Open Window tabs, the deadline stays saved and the next tab reconciles the session. A chime requires an open page with audio enabled by a user gesture. The extension and website have separate browser storage.

The clock page loads local assets. Optional city search and weather in the interactive app use Open-Meteo. Visible windows share a 15-minute forecast cache. Spotify uses its embedded player, while YouTube opens in a separate tab so the extension runs only packaged scripts.

After editing, rebuild and click **Reload** on the extension in Chrome. The build also creates **open-window-extension.zip** with the manifest at its root. The regular `npm run build` writes the web app to **dist** independently.

### Midnight Train artwork

The [carriage preview](docs/midnight-train-preview.jpg) shows the Tokyo route from a passenger seat. The scene selects a wide, square or portrait interior based on the screen's aspect ratio. Each route has its own moving nighttime panorama. See the [artwork and generation prompts](docs/train-artwork.md) for asset paths and layout notes.

## Tech stack

- [React](https://react.dev/) 19 & [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) 8
- [Three.js](https://threejs.org/) (Cabin)
- HTML5 Canvas 2D (Koi Pond, Midnight Train and Garden)
- Web Audio API (procedural sound & ambient playback)
- [Lucide](https://lucide.dev/) icons

The garden rake uses edited excerpts of [DigPro120's recording of sand and gravel](https://freesound.org/people/DigPro120/sounds/811939/) (CC0). The excerpts are filtered, leveled and crossfaded into a local loop in `public/rake.wav`.

## Project structure

```text
├── public/
│   ├── logo.svg         # Brand mark
│   ├── favicon.svg      # Browser tab icon
│   └── *.mp3            # Ambient audio loops
├── src/
│   ├── main.tsx         # App shell, scene switching, dock & focus timer
│   ├── CanvasWorld.tsx  # Canvas scenes, seasonal effects and bonsai
│   ├── Focus.tsx        # Tasks, bonsai, session settings and history
│   ├── Weather.tsx      # Optional city search and live weather
│   ├── LivingRoom.tsx   # Host wrapper for Koi Pond, Cabin & River
│   ├── Logo.tsx         # Inline brand mark component
│   ├── audio.ts         # Ambient playback & procedural Web Audio synthesis
│   ├── pond*.ts         # Koi Pond rendering, koi AI, shoals & sky variant
│   ├── room.ts          # 3D Cabin study scene
│   ├── Train.tsx        # Compartment controls, journal and tickets
│   ├── train.css        # Responsive carriage, lighting and route sign
│   ├── journey.ts       # Routes and ticket storage helpers
│   ├── trainView.ts     # Passing landscape and arrival platform
│   ├── river.ts         # Retained 3D River scene, hidden from the picker
│   └── garden*.ts       # Interactive Zen sand garden
└── index.html
```
