import { createValley } from "./valley";
import * as T from "three";
import { frameLimiter } from "./frameRate";

export type RiverKey = "rain" | "lanterns" | "stream";
export interface RiverState {
  climate: import("./preferences").Climate;
  period: string;
  rain: boolean;
  lanterns: boolean;
  onToggle: (key: RiverKey) => void;
}

const waterLevel = -1.4;
const { clamp, lerp, smoothstep } = T.MathUtils;
function petalGeometry() {
  const geometry = new T.PlaneGeometry(1, 1, 5, 6);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i);
    const w = Math.sqrt(Math.max(0.001, 1 - 4 * y * y));
    positions.setXYZ(
      i,
      x * w * (0.68 + 0.4 * y),
      y + 0.1 * w * x * x,
      0.29 * x * x + 0.24 * y * y,
    );
  }
  return geometry;
}

function glowTexture() {
  const texture = document.createElement("canvas");
  texture.width = texture.height = 64;
  const c = texture.getContext("2d")!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "white");
  g.addColorStop(0.14, "#fffec6");
  g.addColorStop(0.28, "#ffea7260");
  g.addColorStop(1, "#ffab2200");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(texture);
}

export function buildRiver(host: HTMLElement, read: () => RiverState) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, 0.06, 154);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
    alpha: true,
  });
  const canvas = renderer.domElement;
  host.prepend(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const valley = createValley(scene);
  // Petals tumble in the air, then float along the surface after landing.
  const petals = new T.InstancedMesh(
    petalGeometry(),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    68,
  );
  const dummy = new T.Object3D();
  const pink = new T.Color();
  for (let i = 0; i < petals.count; i++)
    petals.setColorAt(
      i,
      pink.set(i % 3 === 0 ? "#ffc9e4" : i % 3 === 1 ? "#ff9dc7" : "#ffe2ef"),
    );
  petals.frustumCulled = false;
  scene.add(petals);
  // A few swallows cross the valley behind the bridge.
  const wing = new T.BufferGeometry();
  wing.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.156, 0.065, -0.015, 0.32, 0.06, 0.035, 0, 0, 0, 0.12, 0.016,
        0.045, 0.156, 0.065, -0.015,
      ],
      3,
    ),
  );
  const birdMaterial = new T.MeshBasicMaterial({
    color: "#49374a",
    side: T.DoubleSide,
  });
  const birds = Array.from({ length: 4 }, () => {
    const bird = new T.Group();
    const left = new T.Mesh(wing, birdMaterial),
      right = new T.Mesh(wing, birdMaterial);
    left.scale.x = -1;
    bird.add(left, right);
    scene.add(bird);
    return { bird, left, right };
  });
  const fireTexture = glowTexture();
  // The flame lights the centre of each paper panel through thin bamboo ribs.
  const panel = document.createElement("canvas");
  panel.width = 96;
  panel.height = 128;
  const ink = panel.getContext("2d")!;
  const flame = ink.createRadialGradient(48, 81, 3, 48, 81, 87);
  flame.addColorStop(0, "#fffbd0");
  flame.addColorStop(0.43, "#ffd379");
  flame.addColorStop(1, "#df5c22");
  ink.fillStyle = flame;
  ink.fillRect(0, 0, 96, 128);
  ink.fillStyle = "#86280740";
  for (let y = 8; y < 128; y += 7) ink.fillRect(0, y, 96, 1);
  ink.fillStyle = "#6d2c13";
  for (const x of [0, 92]) ink.fillRect(x, 0, 4, 128);
  for (const y of [0, 121]) ink.fillRect(0, y, 96, 7);
  const paperMap = new T.CanvasTexture(panel);
  paperMap.colorSpace = T.SRGBColorSpace;
  const flotilla = Array.from({ length: 6 }, () => {
    const raft = new T.Group();
    const base = new T.Mesh(
      new T.BoxGeometry(0.31, 0.034, 0.31),
      new T.MeshStandardMaterial({ color: "#6f3021" }),
    );
    raft.add(base);
    const paper = new T.Mesh(
      new T.BoxGeometry(0.213, 0.26, 0.213),
      new T.MeshBasicMaterial({ map: paperMap }),
    );
    paper.position.y = 0.15;
    raft.add(paper);
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: fireTexture,
        color: "#ff8743",
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.setScalar(1.05);
    halo.position.y = 0.16;
    raft.add(halo);
    scene.add(raft);
    return { raft, halo };
  });
  const flies = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(new Float32Array(38 * 3), 3),
    ),
    new T.PointsMaterial({
      map: fireTexture,
      color: "#ffdf68",
      size: 0.184,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  flies.frustumCulled = false;
  scene.add(flies);
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(new Float32Array(900 * 6), 3),
    ),
    new T.LineBasicMaterial({
      color: "#e0f3ff",
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  rain.frustumCulled = false;
  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.945, 1, 24),
    new T.MeshBasicMaterial({
      color: "#d3efff",
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    84,
  );
  rings.frustumCulled = false;
  scene.add(rain, rings);

  function particles(time: number) {
    birds.forEach(({ bird, left, right }, index) => {
      bird.visible = !rain.visible && read().period !== "Cozy night";
      if (!bird.visible) return;
      const cycle = (time + 8) % 35;
      const phase = time * 4.72 + index * 1.81;
      bird.position.set(
        -14 + cycle * 1.01 + index * 1.08,
        5.11 + index * 0.49 + Math.sin(phase * 0.2) * 0.38,
        -29.4 + index * 0.82,
      );
      const flap =
        Math.sin(phase) *
        0.49 *
        smoothstep(Math.cos(phase * 0.19), -0.84, 0.12);
      left.rotation.z = -flap;
      right.rotation.z = flap;
    });
    if (flies.visible) {
      const points = flies.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        points.setXYZ(
          i,
          Math.sin(i * 43.81) * 4.1 + 0.32 * Math.sin(i + time * 0.66),
          -0.64 + 0.62 * Math.sin(i * 3.7 + time * 0.48),
          -6 + 2.13 * Math.cos(i * 543) + 0.43 * Math.cos(i + time * 0.41),
        );
      }
      points.needsUpdate = true;
    }
    if (petals.visible) {
      for (let i = 0; i < petals.count; i++) {
        const age = (time * (0.05 + 0.012 * Math.cos(i)) + i * 0.618) % 1;
        const airborne = Math.min(1, age / 0.68);
        const drift = Math.max(0, age - 0.68);
        const distance = 4.35 + 2.53 * (1 + Math.cos(i * 21.78));
        const height = lerp(0.54 * distance, waterLevel + 0.023, airborne);
        const wind = Math.sin(time * 0.87 + i * 1.8) * 0.23;
        dummy.position.set(
          distance * (-0.55 + 0.32 * Math.sin(i * 3.87) + 0.62 * age) + wind,
          height,
          -distance + drift * 4 + 0.13 * Math.sin(time * 0.64 + i),
        );
        if (drift > 0) dummy.rotation.set(-Math.PI / 2, 0, i + time * 0.27);
        else
          dummy.rotation.set(
            i + time * 1.52,
            i * 5 + time * 0.89,
            wind * 4 + time,
          );
        dummy.scale.setScalar(
          (0.036 + 0.019 * (1 + Math.sin(i * 43))) *
            smoothstep(1 - age, 0, 0.07),
        );
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    }
    if (!rain.visible) return;
    const positions = rain.geometry.attributes.position;
    for (let i = 0; i < positions.count / 2; i++) {
      const x = Math.sin(i * 73.49) * 7,
        z = -2.4 - ((i * 1.42) % 8.82),
        y = 5.1 - ((i * 2.938 + time * 4.8) % 6.5);
      positions.setXYZ(i * 2, x, y, z);
      positions.setXYZ(i * 2 + 1, x + 0.024, y + 0.16, z);
    }
    positions.needsUpdate = true;
    for (let i = 0; i < rings.count; i++) {
      dummy.position.set(
        3.34 * Math.sin(i * 35.05),
        waterLevel + 0.014,
        -6 + Math.sin(i * 43.2) * 3.22,
      );
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(0.113 * ((time * 1.21 + i * 0.42) % 1));
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
    }
    rings.instanceMatrix.needsUpdate = true;
  }
  const anchors: Record<RiverKey, T.Vector3> = {
    rain: new T.Vector3(4, 6.42, -26),
    lanterns: new T.Vector3(-2.4, 0.75, -13.25),
    stream: new T.Vector3(0.59, -1.4, -6.91),
  };
  const pins = (Object.keys(anchors) as RiverKey[]).map((key) => ({
    point: anchors[key],
    button: host.querySelector<HTMLElement>('[data-pin="' + key + '"]')!,
  }));
  const projected = new T.Vector3();
  const pan = new T.Vector2(),
    goal = new T.Vector2();
  let zoom = 1,
    targetZoom = zoom;
  function reset() {
    goal.set(0, 0);
    targetZoom = 1;
  }
  host.addEventListener("center", reset);
  let active = !document.hidden;
  let previousStill = "";
  const viewport = new T.Vector2();
  function resize() {
    if (!active) return;
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.65, 2210 / w);
    if (
      viewport.x === w &&
      viewport.y === h &&
      renderer.getPixelRatio() === ratio
    )
      return;
    viewport.set(w, h);
    renderer.setDrawingBufferSize(w, h, ratio);
    previousStill = "";
    camera.aspect = w / h;
    valley.water.getRenderTarget().setSize(Math.min(1024, w), Math.min(720, h));
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function view(ease: number) {
    zoom = lerp(zoom, targetZoom, ease);

    goal.x = clamp(goal.x, -1.45, 1.45);
    goal.y = clamp(goal.y, -0.43, 1.24);
    pan.lerp(goal, ease);
    camera.position.set(pan.x, pan.y, (1 - zoom) * 2.17);
    camera.fov = (camera.aspect < 1 ? 62 : 48) / Math.sqrt(zoom);
    camera.lookAt(-pan.x * 0.81, 0.23 + pan.y * 0.16, -14);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const { point, button } of pins) {
      projected.copy(point).project(camera);
      button.style.left = (projected.x + 1) * 50 + "%";
      button.style.top = (1 - projected.y) * 50 + "%";
    }
  }
  const touches = new Map<number, T.Vector2>();
  const start = new T.Vector2();
  let moved = false;
  const ray = new T.Raycaster();
  let stirring = false;
  function pick(e: PointerEvent) {
    const ndc = new T.Vector2(
      (e.clientX / host.clientWidth) * 2 - 1,
      1 - (e.clientY / host.clientHeight) * 2,
    );
    ray.setFromCamera(ndc, camera);

    const { bridgeHit, water, land, train } = valley;
    return ray.intersectObjects(
      [bridgeHit, water, ...(train.visible ? [train] : []), ...land],
      true,
    )[0];
  }
  function select(e: PointerEvent) {
    const hit = pick(e);
    const { bridgeHit, train } = valley;
    if (!hit) read().onToggle("rain");
    else if (hit.object === bridgeHit || hit.object.parent === train)
      read().onToggle("lanterns");
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    moved = touches.size > 1;
    const hit = moved || reduced.matches ? undefined : pick(e);
    stirring = hit?.object === valley.water;
    if (hit && stirring) valley.disturb(hit.point, true);
    start.set(e.clientX, e.clientY);
    canvas.style.cursor = stirring ? "pointer" : "grabbing";
  };
  canvas.onpointermove = (e) => {
    const last = touches.get(e.pointerId);
    if (!last) return;
    const current = new T.Vector2(e.clientX, e.clientY);
    if (current.distanceTo(start) > 5) moved = true;
    const other = [...touches.values()].find((p) => p !== last);
    if (other) {
      targetZoom = clamp(
        (targetZoom * current.distanceTo(other)) /
          Math.max(1, last.distanceTo(other)),
        0.71,
        1.86,
      );
    } else if (moved && stirring) {
      const hit = pick(e);
      if (hit?.object === valley.water && !reduced.matches)
        valley.disturb(hit.point, false);
    } else if (moved) {
      goal.x -= ((current.x - last.x) * 4.2) / host.clientWidth;
      goal.y += ((current.y - last.y) * 2.4) / host.clientHeight;
    }
    last.copy(current);
  };
  canvas.onpointerup = (e) => {
    if (!touches.delete(e.pointerId)) return;
    if (!moved && !stirring) select(e);
    if (!touches.size) canvas.style.cursor = "grab";
  };
  canvas.onpointercancel = () => {
    touches.clear();
    canvas.style.cursor = "grab";
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    targetZoom = clamp(targetZoom * Math.exp(-e.deltaY * 0.00085), 0.71, 1.86);
  };
  let weather = Number(read().rain);
  let time = 0,
    last = -100,
    frame = 0;
  const due = frameLimiter();
  function render(now: number) {
    if (!active) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(render);
    if (!due(now, read().climate.fps || (touches.size ? 60 : 30))) return;
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    const { climate, period, rain: wet, lanterns } = read();
    if (reduced.matches) {
      const key = [
        goal.x,
        goal.y,
        targetZoom,
        period,
        wet,
        lanterns,
        climate.season,
        climate.clarity,
      ].join(":");
      if (key === previousStill) return;
      previousStill = key;
    } else {
      previousStill = "";
      time += dt * climate.speed;
    }
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
    weather = reduced.matches
      ? Number(wet)
      : T.MathUtils.clamp(weather + dt * (wet ? 0.48 : -0.31), 0, 1);
    valley.update(
      time,
      period,
      weather,
      lanterns,
      ease,
      climate.season,
      climate.clarity,
    );
    petals.visible = climate.season !== 3;
    petals.material.color.set(
      ["#ffffff", "#c6ec87", "#ff9943", "#effaff"][climate.season],
    );
    flotilla.forEach(({ raft, halo }, i) => {
      raft.visible =
        lanterns && (period === "Cozy night" || period === "Golden hour");
      if (!raft.visible) return;
      const f = (time * 0.021 + i * 0.618) % 1;
      raft.position.set(
        1.92 * Math.sin(i * 32) + 0.18 * Math.sin(time * 0.38 + i),
        waterLevel + 0.035 + 0.018 * Math.sin(i * 3 + time * 1.55),
        -14 + f * 12.3,
      );
      raft.rotation.set(
        0.043 * Math.sin(time + i),
        i + time * 0.09,
        0.036 * Math.cos(time * 1.6 + i),
      );
      raft.scale.setScalar(Math.min(1, f * 16, (1 - f) * 17));
      halo.material.opacity = 0.49 + 0.06 * Math.sin(time * 4 + i);
    });
    flies.visible =
      lanterns &&
      weather < 1 &&
      (period === "Golden hour" || period === "Cozy night") &&
      climate.season !== 3;
    flies.material.opacity =
      (1 - weather) * (0.72 + 0.22 * Math.sin(time * 1.5));
    rain.visible = rings.visible = weather > 0;
    rain.material.opacity = 0.42 * weather;
    rings.material.opacity = 0.54 * weather;
    view(ease);
    valley.advanceWater(reduced.matches ? 0 : dt * climate.speed);
    particles(time);
    renderer.render(scene, camera);
  }
  render(performance.now());
  return {
    setActive(next: boolean) {
      if (next === active) return;
      active = next;
      if (!active) {
        cancelAnimationFrame(frame);
        frame = 0;
        touches.clear();
        valley.advanceWater(0);
        return;
      }
      last = performance.now() - 32;
      resize();
      if (!frame) frame = requestAnimationFrame(render);
    },
    dispose() {
      active = false;
      cancelAnimationFrame(frame);
      host.removeEventListener("center", reset);
      observer.disconnect();

      valley.dispose();
      scene.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Sprite ||
          obj instanceof T.Points ||
          obj instanceof T.LineSegments
        ) {
          obj.material.dispose();
          obj.geometry.dispose();
        }
        if (obj instanceof T.InstancedMesh) obj.dispose();
      });
      paperMap.dispose();
      fireTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
