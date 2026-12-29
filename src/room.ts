import { createCabinRain } from "./cabinRain";
import { frameLimiter } from "./frameRate";
import { createCabinView } from "./cabinView";
import { clockDial, journalPage, mugGlaze, plaid, postcard } from "./cabinArt";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { CabinObjects, CabinAction } from "./Cabin";

export type Key = "rain" | "lamp" | "vinyl" | "timer";
export type RoomState = {
  cabin?: CabinObjects;
  climate: import("./preferences").Climate;
  rain: boolean;
  lamp: boolean;
  vinyl: boolean;
  period: string;
  onToggle: (key: Key) => void;
};
type Paint = string | T.Material;
type Point = [number, number, number];
const tau = Math.PI * 2;
const rand = (n: number) => {
  const a = Math.sin(n * 144.68 + 32) * 43189;
  return a - Math.floor(a);
};

function paintTexture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function buildRoom(host: HTMLElement, read: () => RoomState) {
  const scene = new T.Scene();
  const interactions = new Map<T.Object3D, CabinAction>();
  const camera = new T.PerspectiveCamera(45, 1, 0.06, 85);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  host.prepend(canvas);
  const materials = new Map<string, T.MeshStandardMaterial>();
  function matte(color: Paint) {
    if (typeof color !== "string") return color;
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.79 }),
      );
    return materials.get(color)!;
  }
  function flat(color: string) {
    return new T.MeshBasicMaterial({ color });
  }
  function add<P extends T.Object3D>(
    root: T.Object3D,
    item: P,
    x = 0,
    y = 0,
    z = 0,
  ) {
    root.add(item);
    item.position.set(x, y, z);
    return item;
  }
  function group(root: T.Object3D, x = 0, y = 0, z = 0) {
    return add(root, new T.Group(), x, y, z);
  }
  function mesh(
    root: T.Object3D,
    geometry: T.BufferGeometry,
    paint: Paint,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const item = add(root, new T.Mesh(geometry, matte(paint)), x, y, z);
    item.castShadow = item.receiveShadow = !item.material.transparent;
    return item;
  }
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 24, 16),
    rodShape = new T.CylinderGeometry(1, 1, 1, 10);
  // These parts have fixed transforms relative to their parent. Keep moving
  // parents (such as the vines) separate so each can still sway independently.
  function instances(
    root: T.Object3D,
    geometry: T.BufferGeometry,
    paint: Paint,
    count: number,
    place: (part: T.Object3D, index: number) => string | void,
  ) {
    const batch = new T.InstancedMesh(geometry, matte(paint), count);
    batch.castShadow = batch.receiveShadow = true;
    const part = new T.Object3D();
    const color = new T.Color();
    for (let i = 0; i < count; i++) {
      const tint = place(part, i);
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
      if (tint) batch.setColorAt(i, color.set(tint));
    }
    root.add(batch);
    return batch;
  }
  function box(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: Paint,
    r = 0,
  ) {
    const item = mesh(
      root,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : cube,
      paint,
      x,
      y,
      z,
    );
    if (!r) item.scale.set(w, h, d);
    return item;
  }
  function ball(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: Paint,
  ) {
    const item = mesh(root, sphere, paint, x, y, z);
    item.scale.set(w, h, d);
    return item;
  }
  function cylinder(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    paint: Paint,
    bottom = r,
    segments = 40,
  ) {
    return mesh(
      root,
      new T.CylinderGeometry(r, bottom, h, segments),
      paint,
      x,
      y,
      z,
    );
  }
  function positionRod(item: T.Object3D, start: Point, end: Point, r: number) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    item.position.lerpVectors(a, b, 0.5);
    item.scale.set(r, a.distanceTo(b), r);
    item.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.sub(a).normalize(),
    );
  }
  function rod(
    root: T.Object3D,
    start: Point,
    end: Point,
    r: number,
    paint: Paint,
  ) {
    const item = mesh(root, rodShape, paint);
    positionRod(item, start, end, r);
    return item;
  }
  function curve(root: T.Object3D, points: Point[], r: number, paint: Paint) {
    const path = new T.CatmullRomCurve3(
      points.map((pt) => new T.Vector3(...pt)),
    );
    return mesh(root, new T.TubeGeometry(path, 32, r, 8, false), paint);
  }
  const gradient = paintTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(0.25, "#ffffff90");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  function glow(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    size: number,
    opacity: number,
  ) {
    const item = add(
      root,
      new T.Sprite(
        new T.SpriteMaterial({
          map: gradient,
          color: "#ffad48",
          blending: T.AdditiveBlending,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
    );
    item.scale.setScalar(size);
    return item;
  }
  function shadow(
    root: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
  ) {
    const item = mesh(
      root,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: gradient,
        color: "#250f08",
        opacity: 0.74,
        transparent: true,
        depthWrite: false,
      }),
      x,
      y + 0.004,
      z,
    );
    item.rotation.x = -Math.PI / 2;
  }
  const woodMap = paintTexture(1024, 256, (ctx) => {
    ctx.fillStyle = "#e7cfb8";
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 500; i++) {
      const x = rand(i) * 1200 - 200,
        y = rand(i + 90) * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + 160,
        y - 4,
        x + 240,
        y + 6,
        x + rand(i + 20) * 600,
        y,
      );
      ctx.strokeStyle = i % 2 ? "#63322224" : "#ffeac148";
      ctx.lineWidth = rand(i + 51) * 2;
      ctx.stroke();
    }
  });
  const wood = (color: string) =>
    new T.MeshStandardMaterial({ map: woodMap, color, roughness: 0.64 });
  const walnut = wood("#8f5336"),
    honey = wood("#ca8a55"),
    dark = wood("#59372e");
  const brass = new T.MeshStandardMaterial({
    color: "#e2a95a",
    metalness: 0.28,
    roughness: 0.37,
  });
  const jade = new T.MeshStandardMaterial({
    color: "#296558",
    roughness: 0.34,
  });
  const cream = "#f6deae",
    ink = "#302530";
  const wall = wood("#795548");
  const artMaps: T.CanvasTexture[] = [];
  function artwork(
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const map = paintTexture(w, h, draw);
    artMaps.push(map);
    return new T.MeshStandardMaterial({ map, roughness: 0.86 });
  }
  const hemisphere = add(
    scene,
    new T.HemisphereLight("#ffe6d2", "#ca8b76", 1.1),
  );
  const sunlight = add(scene, new T.DirectionalLight("#ffd897", 2), 2.8, 4, -4);
  sunlight.castShadow = true;
  Object.assign(sunlight.shadow.camera, {
    left: -5,
    right: 5,
    bottom: -4,
    top: 4,
    near: 0.1,
    far: 15,
  });
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.normalBias = 0.012;
  const fill = add(
    scene,
    new T.PointLight("#ffb365", 5, 8, 1.6),
    2.65,
    2.2,
    1.1,
  );
  const shelfLight = add(
    scene,
    new T.PointLight("#ffad60", 4.6, 6, 1.5),
    -2.75,
    2.72,
    0.24,
  );
  const lampLight = add(
    scene,
    new T.SpotLight("#ffb44e", 5, 5, 1.02, 0.72, 1.65),
    -1.49,
    1.08,
    0.16,
  );
  lampLight.target = add(scene, new T.Object3D(), -1.15, 0, 0.79);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(512, 512);
  lampLight.shadow.bias = -0.0003;
  lampLight.shadow.normalBias = 0.006;
  const outside = new T.Scene();
  scene.add(outside);
  const updateView = createCabinView(outside, rand, gradient);
  const glass = createCabinRain(scene, outside, rand);
  let weather = Number(read().rain);
  // Walls, deep casings, windowsill and work surface.
  for (const side of [-1, 1]) {
    box(scene, side * 3.32, 1, -1.58, 2.24, 7, 0.25, wall);
    box(scene, side * 4.32, 1, 2.9, 0.26, 7, 9.1, wall);
    box(scene, side * 2.24, 1.96, -1.36, 0.15, 3.38, 0.29, walnut, 0.015);
    box(scene, side * 2.13, 1.96, -1.35, 0.06, 3.26, 0.12, honey);
    box(scene, side * 0.86, 1.96, -1.38, 0.058, 3.28, 0.12, walnut);
    for (let row = 0; row < 12; row++) {
      const y = 0.113 + row * 0.296;
      box(
        scene,
        side * 3.3,
        y,
        -1.43,
        2.08,
        0.289,
        0.066,
        row % 3 === 1 ? walnut : wall,
        0.008,
      );
      box(scene, side * 4.16, y, 1.68, 0.08, 0.289, 6.19, wall, 0.009);
    }
    box(scene, side * 2.33, 1.96, -1.298, 0.054, 3.42, 0.1, honey, 0.012);
    box(scene, side * 3.3, 0.45, -1.36, 2.03, 0.087, 0.14, dark, 0.016);
    box(scene, side * 4.11, 1, -1.31, 0.2, 6, 0.2, dark);
  }
  box(scene, 0, -0.9, -1.58, 4.4, 2.6, 0.25, wall);
  box(scene, 0, 4.34, -1.58, 4.4, 1.5, 0.25, wall);
  box(scene, 0, 3.59, -1.34, 4.66, 0.17, 0.3, walnut);
  box(scene, 0, 2.56, -1.36, 4.39, 0.065, 0.13, walnut);
  const sash = group(scene, 0, 0.48, -1.29);
  box(sash, 0, 0, 0, 1.67, 0.053, 0.063, walnut);
  box(sash, 0, 0.038, 0.042, 0.23, 0.032, 0.055, brass, 0.009);
  interactions.set(sash, "window");
  box(scene, 0, 0.38, -1.23, 4.79, 0.14, 0.62, honey, 0.034);
  box(scene, 0, 0.25, -1.36, 4.55, 0.18, 0.23, walnut);
  box(scene, 0, 4.45, 2.9, 8.5, 0.16, 9.1, dark);
  box(scene, 0, 4.22, -1.24, 8.5, 0.32, 0.38, walnut);
  box(scene, 0, -1.55, 2.95, 8.5, 0.14, 9.1, dark);
  for (let i = 0; i < 6; i++)
    box(
      scene,
      0,
      -0.085,
      -1.095 + i * 0.446,
      7.65,
      0.17,
      0.445,
      i % 2 ? honey : wood("#c58958"),
      0.012,
    );
  box(scene, 0, -0.29, 0.98, 7.39, 0.27, 0.18, walnut);
  for (const x of [-3.48, 3.48])
    box(scene, x, -0.81, 0.97, 0.24, 1.55, 0.24, walnut);
  const strands: Point[] = [
    [-3.95, 3.51, -0.99],
    [-2.25, 2.83, -1.06],
    [-0.94, 2.46, -1.09],
    [1.29, 2.94, -1.07],
    [2.87, 2.47, -0.91],
    [4, 2.88, -0.9],
  ];
  const cord = new T.CatmullRomCurve3(
    strands.map((pt) => new T.Vector3(...pt)),
  );
  mesh(scene, new T.TubeGeometry(cord, 80, 0.011, 7, false), ink);
  const bulbs: T.Sprite[] = [];
  const sockets = Array.from({ length: 26 }, (_, i) =>
    cord.getPointAt((i + 0.5) / 26),
  );
  instances(
    scene,
    new T.CylinderGeometry(0.021, 0.021, 0.08, 40),
    ink,
    sockets.length,
    (part, i) => {
      const p = sockets[i];
      part.position.set(p.x, p.y - 0.04, p.z);
    },
  );
  const bulbGlass = flat("#fff0b1");
  const stringLights = instances(
    scene,
    sphere,
    bulbGlass,
    sockets.length,
    (part, i) => {
      const p = sockets[i];
      part.position.set(p.x, p.y - 0.12, p.z);
      part.scale.set(0.043, 0.064, 0.043);
      bulbs.push(glow(scene, p.x, p.y - 0.12, p.z + 0.035, 0.42, 0.8));
    },
  );
  interactions.set(stringLights, "lights");
  const haloColors = ["#ffad48", "#ff7198", "#67ffcf", "#ae8cff"].map(
    (c) => new T.Color(c),
  );
  const glassColors = ["#fff5be", "#ffd2de", "#beffef", "#eaddff"].map(
    (c) => new T.Color(c),
  );
  function books(x: number, y: number, z: number, count: number) {
    const colors = [
      "#8a4141",
      "#466059",
      "#d29d64",
      "#50657c",
      "#925139",
      "#d9b17d",
    ];
    for (let i = 0; i < count; i++) {
      const w = 0.09 + rand(i + x) * 0.08,
        h = 0.35 + rand(i + 12) * 0.24;
      const book = group(scene, x + w / 2, y, z);
      interactions.set(book, "books");
      if (i === count - 1) book.rotation.z = -0.18;
      box(book, 0, h / 2, 0, w, h, 0.27, colors[i % 6], 0.01);
      for (const ty of [0.06, h - 0.07, h - 0.095])
        box(book, 0, ty, 0.138, w * 0.84, 0.009, 0.008, brass);
      x += w + 0.009;
    }
  }
  for (const y of [0.92, 1.91]) {
    box(scene, 3.23, y, -1.14, 1.72, 0.09, 0.56, walnut, 0.018);
    books(2.62, y + 0.05, -1.12, y > 1 ? 7 : 9);
  }
  box(scene, -3.24, 0.77, -1.16, 1.72, 0.09, 0.52, honey, 0.02);
  books(-4, 0.82, -1.14, 7);
  function plant(x: number, y: number, z: number, s: number) {
    const p = group(scene, x, y, z);
    p.scale.setScalar(s);
    cylinder(p, 0, 0.19, 0, 0.235, 0.38, "#c16b49", 0.164);
    cylinder(p, 0, 0.355, 0, 0.247, 0.074, "#dd8656");
    cylinder(p, 0, 0.397, 0, 0.217, 0.016, "#382d28");
    const tips: Point[] = [];
    instances(p, sphere, "#ffffff", 15, (leaf, i) => {
      const a = i * 2.4,
        r = 0.13 + rand(i) * 0.35,
        h = 0.78 + rand(i + 4) * 0.49;
      leaf.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      tips.push(leaf.position.toArray());
      leaf.scale.set(0.109, 0.24, 0.044);
      leaf.rotation.set(r * 2.6, 1.57 - a, 0, "YXZ");
      return ["#416641", "#728949", "#35614a"][i % 3];
    });
    instances(p, rodShape, "#425830", tips.length, (stem, i) =>
      positionRod(stem, [0, 0.36, 0], tips[i], 0.012),
    );
    shadow(p, 0, 0, 0, 0.76, 0.72);
  }
  plant(1.66, 0.45, -1.14, 0.75);
  plant(-1.78, 0.45, -1.18, 0.56);
  plant(3.48, 0, 0.26, 1.15);
  // A compact cast iron fireplace under the right bookshelf.
  const stove = group(scene, 2.65, 0, -0.61);
  stove.rotation.y = -0.23;
  interactions.set(stove, "stove");
  shadow(stove, 0, 0, 0, 1.26, 0.77);
  box(stove, 0, 0.415, 0, 1, 0.79, 0.46, ink, 0.065);
  box(stove, 0, 0.426, 0.235, 0.87, 0.606, 0.025, brass, 0.021);
  box(stove, 0, 0.426, 0.258, 0.824, 0.566, 0.025, flat("#170e11"), 0.01);
  box(stove, 0, 0.81, 0, 1.08, 0.061, 0.52, dark, 0.019);
  for (const side of [-1, 1])
    rod(
      stove,
      [-0.32, 0.19 + side * 0.045, 0.306],
      [0.32, 0.19 - side * 0.045, 0.306],
      0.049,
      walnut,
    );
  const embers = group(stove);
  const tongue = new T.Shape();
  tongue.moveTo(-0.07, 0);
  tongue.bezierCurveTo(-0.115, 0.4, 0.024, 0.6, -0.016, 1);
  tongue.bezierCurveTo(0.088, 0.6, 0.052, 0.47, 0.074, 0.57);
  tongue.quadraticCurveTo(0.104, 0.25, 0.066, 0);
  const flameShape = new T.ShapeGeometry(tongue);
  const blaze = Array.from({ length: 11 }, (_, i) => {
    const paint = flat(i >= 6 ? "#ffce57" : i % 2 ? "#f47a28" : "#e45319");
    paint.side = T.DoubleSide;
    const f = mesh(
      embers,
      flameShape,
      paint,
      ((i % 6) - 2.5) * 0.117 + (i >= 6 ? 0.06 : 0),
      0.204,
      0.281 + i * 0.003,
    );
    f.castShadow = false;
    f.scale.x = i % 2 ? -1 : 1;
    return f;
  });
  for (const x of [-0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33])
    rod(stove, [x, 0.14, 0.37], [x, 0.257, 0.37], 0.009, ink);
  rod(stove, [-0.37, 0.25, 0.37], [0.37, 0.25, 0.37], 0.014, ink);
  glow(embers, 0, 0.39, 0.37, 1.36, 0.55);
  const firelight = add(
    embers,
    new T.PointLight("#ff882a", 1, 2.6, 1.4),
    0,
    0.53,
    0.52,
  );
  plant(3.74, 1.96, -1.08, 0.56);
  plant(-3.24, 0, 0.3, 1.15);
  // Heart-shaped leaves grow on alternating sides of the stems.
  const heart = new T.Shape();
  heart.moveTo(0, 0);
  heart.bezierCurveTo(-0.35, 0.36, -0.87, -0.08, 0, -1);
  heart.bezierCurveTo(0.87, -0.08, 0.35, 0.36, 0, 0);
  const leafShape = new T.ShapeGeometry(heart, 9);
  const ivyColors = ["#315239", "#65803f", "#829948", "#456b41"];
  const ivyMaterial = new T.MeshStandardMaterial({ side: T.DoubleSide });
  const vines: T.Group[] = [];
  function ivy(x: number, y: number, z: number, length: number) {
    const root = group(scene, x, y, z);
    vines.push(root);
    const path: Point[] = [];
    const count = Math.ceil(length / 0.093);
    instances(root, leafShape, ivyMaterial, count + 1, (leaf, j) => {
      const f = j / count;
      const u = 0.055 * Math.sin(f * 9 + x * 4) + f * 0.07;
      const pos: Point = [u, -f * length, 0.035 * Math.sin(j * 0.62)];
      path.push(pos);
      const sign = j % 2 === 0 ? 1 : -1;
      leaf.position.set(...pos);
      leaf.scale.setScalar((0.19 + rand(x + j + 1) * 0.095) * (1 - 0.48 * f));
      leaf.rotation.set(
        0.27 + 0.34 * rand(j),
        sign * rand(j + 1) * 0.53,
        sign * (0.56 + 0.53 * rand(j + 3)),
      );
      return ivyColors[Math.floor(rand(j + x) * 4)];
    });
    curve(root, path, 0.009, "#46562e");
  }
  ivy(-2.19, 3.29, -1.1, 1.44);
  ivy(-2.06, 3.19, -1.08, 1.05);
  ivy(2.04, 3.34, -1.08, 1.82);
  ivy(2.26, 3.21, -1.04, 1.18);
  ivy(3.69, 2.17, -0.824, 0.95);
  ivy(-3.76, 0.88, -0.884, 0.6);
  const candle = group(scene, 1.06, 0.451, -1.047);
  shadow(candle, 0, 0, 0, 0.52, 0.46);
  cylinder(candle, 0, 0.028, 0, 0.164, 0.042, brass);
  cylinder(candle, 0, 0.16, 0, 0.123, 0.242, "#ffe4bb");
  cylinder(candle, 0, 0.287, 0, 0.009, 0.048, ink);
  const flame = ball(candle, 0, 0.353, 0, 0.026, 0.068, 0.026, flat("#fff5ba"));
  const flameHalo = glow(candle, 0, 0.36, 0.022, 0.67, 0.94);
  const flicker = add(
    candle,
    new T.PointLight("#ff9741", 0.48, 1.76, 1.62),
    0,
    0.397,
    0.14,
  );
  function stackedBook(
    x: number,
    y: number,
    z: number,
    angle: number,
    color: string,
  ) {
    const b = group(scene, x, y, z);
    interactions.set(b, "books");
    b.rotation.y = angle;
    box(b, 0, 0.053, 0, 0.662, 0.085, 0.418, "#e4c39d", 0.006);
    box(b, 0, 0.056, 0.214, 0.691, 0.117, 0.032, color, 0.014);
    for (const height of [0.008, 0.107])
      box(b, 0, height, 0, 0.694, 0.016, 0.454, color, 0.006);
    for (const offset of [-0.275, -0.246, 0.246, 0.275])
      box(b, offset, 0.058, 0.232, 0.009, 0.098, 0.006, brass);
  }
  stackedBook(-1.16, 0.45, -1.15, 0.02, "#673d35");
  stackedBook(-1.15, 0.567, -1.14, 0.12, "#3c6a65");
  stackedBook(-1.18, 0.684, -1.14, -0.08, "#af6f40");
  const pot = group(scene, -0.84, 0, -0.457);
  shadow(pot, 0, 0, 0, 0.55, 0.53);
  cylinder(pot, 0, 0.158, 0, 0.126, 0.31, "#3e6c64", 0.105);
  cylinder(pot, 0, 0.315, 0, 0.131, 0.028, brass);
  cylinder(pot, 0, 0.336, 0, 0.113, 0.014, ink);
  for (let i = 0; i < 6; i++) {
    const x = (rand(i + 5) - 0.5) * 0.36,
      z = (rand(i) - 0.5) * 0.24;
    const h = 0.52 + rand(i) * 0.27;
    const colors = ["#ba7241", "#274146", "#a43126"];
    rod(pot, [0, 0.143, 0], [x, h, z], 0.018, colors[i % 3]);
    rod(pot, [x, h, z], [x * 1.03, h + 0.026, z], 0.019, brass);
  }
  // Small prints on the boards, and a pair of postcards on the side wall.
  const photoMaterial = artwork(360, 394, (c) => postcard(c, 1, rand));
  let currentPhoto = "";
  const image = new Image();
  image.onload = () => {
    if (!currentPhoto) return;
    const ctx = (photoMaterial.map!.image as HTMLCanvasElement).getContext(
      "2d",
    )!;
    ctx.drawImage(image, 0, 0, 360, 394);
    photoMaterial.map!.needsUpdate = true;
    previousStill = "";
  };
  for (const [x, y, z, rot, style] of [
    [-2.54, 1.34, -1.36, 0.09, 1],
    [2.92, 0.595, -1.275, -0.08, 0],
    [-4.095, 1.62, -0.29, 0.04, 0],
    [4.095, 1.62, -0.22, -0.08, 1],
  ]) {
    const print = group(scene, x, y, z);
    interactions.set(print, "photo");
    const size = Math.abs(x) > 4 ? 0.76 : 0.37;
    print.rotation.order = "YXZ";
    print.rotation.y = Math.abs(x) > 4 ? (-Math.sign(x) * Math.PI) / 2 : 0;
    print.rotation.z = rot;
    mesh(
      print,
      new T.PlaneGeometry(size, size * 1.095),
      style === 1
        ? photoMaterial
        : artwork(360, 394, (c) => postcard(c, style, rand)),
    );
    box(
      print,
      0,
      size * 0.54,
      0.009,
      0.142,
      0.048,
      0.01,
      "#d7b889",
    ).rotation.z = -0.1;
  }
  const objects: Record<Key, T.Group> = {
    rain: group(scene, 0, 1.57, -1.43),
    lamp: group(scene, -2.03, 0, -0.05),
    vinyl: group(scene, 2.05, 0, 0.21),
    timer: group(scene, -2.97, 1.94, -1.27),
  };
  box(
    objects.rain,
    0,
    0.4,
    0,
    4.4,
    3.18,
    0.024,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const clock = objects.timer;
  for (const [r, z, paint] of [
    [0.455, 0, dark],
    [0.42, 0.07, brass],
    [0.391, 0.083, cream],
  ] as const) {
    cylinder(clock, 0, 0, z, r, 0.07, paint).rotation.x = Math.PI / 2;
  }
  mesh(
    clock,
    new T.CircleGeometry(0.389, 64),
    artwork(512, 512, clockDial),
    0,
    0,
    0.12,
  );
  mesh(clock, new T.TorusGeometry(0.395, 0.011, 8, 64), brass, 0, 0, 0.116);
  const hands = [0.17, 0.265, 0.31].map((length, i) => {
    const pivot = group(clock, 0, 0, 0.143 + i * 0.01);
    box(
      pivot,
      0,
      length / 2,
      0,
      i === 2 ? 0.008 : 0.022,
      length,
      0.01,
      i === 2 ? "#b44029" : ink,
    );
    return pivot;
  });
  ball(clock, 0, 0, 0.18, 0.028, 0.028, 0.022, brass);
  const lamp = objects.lamp;
  shadow(lamp, 0, 0, 0, 0.95, 0.76);
  cylinder(lamp, 0, 0.043, 0, 0.293, 0.085, jade, 0.338);
  cylinder(lamp, 0, 0.095, 0, 0.236, 0.026, brass);
  for (const x of [-0.044, 0.044]) {
    rod(lamp, [x, 0.11, 0], [x - 0.235, 0.75, 0], 0.023, jade);
    rod(lamp, [x - 0.235, 0.75, 0], [x + 0.438, 1.42, 0.16], 0.024, jade);
  }
  for (const pt of [
    [0, 0.14, 0],
    [-0.235, 0.75, 0],
    [0.438, 1.42, 0.16],
  ] as Point[]) {
    cylinder(lamp, ...pt, 0.07, 0.138, brass).rotation.x = Math.PI / 2;
  }
  const shade = group(lamp, 0.475, 1.339, 0.16);
  shade.rotation.z = 0.33;
  cylinder(shade, 0, 0, 0, 0.132, 0.351, jade, 0.363);
  cylinder(shade, 0, 0.191, 0, 0.092, 0.104, jade);
  cylinder(shade, 0, -0.18, 0, 0.366, 0.022, brass);
  const lit = flat("#ffdd8a");
  cylinder(shade, 0, -0.193, 0, 0.337, 0.009, lit);
  ball(shade, 0, -0.192, 0, 0.112, 0.097, 0.112, lit);
  const warmBulb = new T.Color("#fff5be");
  const pool = glow(shade, 0, -0.272, 0.035, 1.38, 0.6);

  const player = objects.vinyl;
  player.rotation.y = -0.17;
  // Project the two ends of the rear hinge, keeping provider controls at
  // native pixel density while the camera moves around the turntable.
  const leftHinge = new T.Vector3(),
    rightHinge = new T.Vector3();
  function placeDisplay(lid: HTMLDivElement) {
    player.updateWorldMatrix(true, false);
    for (const end of [leftHinge, rightHinge]) {
      end
        .set(end === leftHinge ? -0.735 : 0.735, 0.335, -0.561)
        .applyMatrix4(player.matrixWorld)
        .project(camera);
      end.x = ((1 + end.x) * viewport.x) / 2;
      end.y = ((1 - end.y) * viewport.y) / 2;
    }
    const dx = rightHinge.x - leftHinge.x,
      dy = rightHinge.y - leftHinge.y;
    const width = clamp(
      Math.hypot(dx, dy),
      244,
      Math.min(viewport.x - 22, 480),
    );
    const x = (leftHinge.x + rightHinge.x) / 2;
    const y = (leftHinge.y + rightHinge.y) / 2;
    lid.style.visibility =
      leftHinge.z > 1 || rightHinge.z > 1 ? "hidden" : "visible";
    lid.style.width = Math.round(width) + "px";
    lid.style.transform =
      "translate(" +
      x +
      "px," +
      y +
      "px) translate(-50%,-100%) rotate(" +
      Math.atan2(dy, dx) +
      "rad)";
  }
  shadow(player, 0, 0, 0, 2, 1.65);
  for (const x of [-0.56, 0.56])
    for (const z of [-0.46, 0.46])
      cylinder(player, x, 0.047, z, 0.066, 0.091, ink);
  box(player, 0, 0.164, 0, 1.48, 0.21, 1.23, walnut, 0.05);
  box(player, 0, 0.275, 0, 1.42, 0.045, 1.18, dark, 0.015);
  box(player, 0, 0.155, 0.615, 1.36, 0.13, 0.012, dark, 0.005);
  for (const x of [0.46, 0.58])
    cylinder(player, x, 0.154, 0.641, 0.046, 0.046, brass).rotation.x =
      Math.PI / 2;
  for (let i = 0; i < 16; i++)
    box(
      player,
      -0.54 + i * 0.047,
      0.157,
      0.626,
      0.017,
      0.076,
      0.014,
      ink,
      0.006,
    );
  const indicator = flat("#6d4d37");
  ball(player, 0.324, 0.154, 0.628, 0.018, 0.018, 0.008, indicator);
  const record = group(player, -0.091, 0.317, 0);
  cylinder(record, 0, 0, 0, 0.546, 0.053, "#15121e", 0.546, 72);
  for (let i = 0; i < 8; i++)
    mesh(
      record,
      new T.RingGeometry(0.22 + i * 0.041, 0.224 + i * 0.041, 64),
      "#47414a",
      0,
      0.028,
      0,
    ).rotation.x = -Math.PI / 2;
  cylinder(record, 0, 0.031, 0, 0.167, 0.006, "#cd6039");
  cylinder(record, 0.089, 0.036, 0, 0.041, 0.005, cream);
  cylinder(record, 0, 0.047, 0, 0.019, 0.033, brass);
  cylinder(player, 0.522, 0.332, -0.38, 0.092, 0.106, brass);
  const arm = group(player, 0.522, 0.398, -0.38);
  rod(arm, [0, 0, 0], [0, 0, 0.55], 0.019, brass);
  box(arm, -0.019, 0, 0.6, 0.067, 0.068, 0.142, ink, 0.012);
  cylinder(player, 0.545, 0.351, 0.416, 0.074, 0.119, brass);
  const mug = group(scene, 0.74, 0, 0.39);
  shadow(mug, 0, 0, 0, 0.85, 0.76);
  cylinder(mug, 0, 0.028, 0, 0.268, 0.044, walnut);
  cylinder(
    mug,
    0,
    0.23,
    0,
    0.183,
    0.371,
    artwork(768, 256, (c) => mugGlaze(c, rand)),
    0.147,
  );
  mesh(
    mug,
    new T.TorusGeometry(0.176, 0.011, 8, 48),
    cream,
    0,
    0.415,
    0,
  ).rotation.x = Math.PI / 2;
  const kettle = group(mug, 0, 0.86, 0);
  cylinder(kettle, 0.39, -0.064, 0, 0.129, 0.285, jade, 0.177);
  cylinder(kettle, 0.39, 0.084, 0, 0.14, 0.028, brass);
  ball(kettle, 0.39, 0.118, 0, 0.041, 0.034, 0.041, ink);
  mesh(kettle, new T.TorusGeometry(0.105, 0.018, 8, 28), ink, 0.555, -0.04, 0);
  curve(
    kettle,
    [
      [0.26, -0.135, 0],
      [0.15, -0.118, 0],
      [0.065, -0.016, 0],
      [0, 0, 0],
    ],
    0.026,
    brass,
  );
  kettle.traverse((o) => (o.castShadow = false));
  const pour = rod(mug, [0, 0.42, 0], [0, 0.86, 0], 0.019, "#703b20");
  const coffeeSurface = cylinder(mug, 0, 0.419, 0, 0.162, 0.007, "#472817");
  mesh(mug, new T.TorusGeometry(0.121, 0.032, 10, 30), cream, 0.185, 0.24, 0);
  const steam = [0, 1, 2].map((i) => {
    const mat = new T.MeshBasicMaterial({
      color: "#fff6de",
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    return curve(
      mug,
      [
        [0, 0, 0],
        [0.024, 0.094, 0.01],
        [-0.025, 0.182, 0],
        [0.02, 0.289, 0.011],
      ],
      0.009,
      mat,
    );
  });
  const notebook = group(scene, -0.34, 0.023, 0.569);
  notebook.rotation.y = 0.14;
  shadow(notebook, 0, -0.023, 0, 2.6, 1.63);
  box(notebook, 0, 0, 0, 1.51, 0.037, 1.006, "#3d584e", 0.016);
  for (const sign of [-1, 1]) {
    box(notebook, 0.364 * sign, 0.045, 0, 0.713, 0.075, 0.962, cream, 0.021);
    const paper = new T.PlaneGeometry(0.71, 0.957, 32, 1);
    const positions = paper.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      const f = positions.getX(j) / 0.71 + 0.5;
      positions.setZ(j, 0.039 * Math.sin(f * Math.PI));
    }
    paper.computeVertexNormals();
    mesh(
      notebook,
      paper,
      artwork(512, 688, (c) => journalPage(c, sign < 0, rand)),
      sign * 0.364,
      0.084,
      0,
    ).rotation.x = -Math.PI / 2;
  }
  box(notebook, -0.057, 0.004, 0.522, 0.044, 0.012, 0.183, "#b63828");
  rod(notebook, [0.19, 0.145, 0.32], [0.46, 0.145, -0.21], 0.021, "#234e48");
  rod(notebook, [0.46, 0.145, -0.21], [0.48, 0.145, -0.25], 0.019, brass);
  rod(notebook, [0.48, 0.145, -0.25], [0.494, 0.145, -0.28], 0.009, ink);
  for (const offset of [0, 0.025])
    rod(
      notebook,
      [0.19 + offset * 0.5, 0.145, 0.32 - offset],
      [0.198 + offset * 0.5, 0.145, 0.305 - offset],
      0.022,
      brass,
    );

  const blanket = group(scene, -1.752, 0, 0.683);
  blanket.rotation.y = 0.17;
  shadow(blanket, 0, 0, 0, 2.15, 1.32);
  box(
    blanket,
    0,
    0.059,
    0,
    1.37,
    0.117,
    0.946,
    artwork(512, 352, plaid),
    0.058,
  );
  box(blanket, 0, 0.063, 0, 1.375, 0.012, 0.952, "#edb77a", 0.006);
  instances(blanket, rodShape, "#dda773", 24, (part, i) => {
    const x = -0.605 + 0.052 * i;
    positionRod(
      part,
      [x, 0.059, 0.477],
      [x, 0.029, 0.52 + rand(i) * 0.026],
      0.011,
    );
  });
  // The tree sits between the pencil cup and the mug, rooted on the desk.
  const tree = group(scene, 0.15, 0, -0.67);
  shadow(tree, 0, 0, 0, 0.91, 0.7);
  cylinder(tree, 0, 0.08, 0, 0.245, 0.14, "#295354", 0.19);
  cylinder(tree, 0, 0.15, 0, 0.252, 0.028, "#b58a51");
  ball(tree, 0, 0.16, 0, 0.233, 0.044, 0.233, "#637544");
  const spray = Array.from({ length: 12 }, () =>
    ball(tree, 0, 0, 0, 0.012, 0.026, 0.012, flat("#a4def3")),
  );
  const crown = group(tree, 0, 0.17, 0);
  const stems: Point[] = [
    [0, 0, 0],
    [-0.07, 0.17, 0.01],
    [0, 0.32, -0.02],
    [0.084, 0.45, 0.03],
    [0.02, 0.57, 0],
    [0.06, 0.68, 0],
  ];
  curve(crown, stems, 0.031, "#583020");
  const leaves = new T.MeshStandardMaterial({ roughness: 0.95 });
  const twigs = stems.slice(1).map(([x, y, z], i) => {
    const twig = group(crown, x, y, z);
    const dx = (i % 2 ? -1 : 1) * (0.29 - i * 0.036);
    curve(
      twig,
      [
        [0, 0, 0],
        [dx * 0.44, 0.085, -0.028],
        [dx, 0.11, 0.018],
      ],
      0.019,
      "#744830",
    );
    instances(twig, sphere, leaves, 7, (part, j) => {
      part.position.set(
        dx + 0.14 * Math.cos(j * 2.4),
        0.109 + rand(i * 8 + j) * 0.08,
        0.106 * Math.sin(j * 2.4),
      );
      part.scale.set(0.127, 0.073, 0.127);
    });
    return twig;
  });
  const cat = group(scene, -1.71, 0.09, 0.72);
  cat.rotation.y = 0.24;
  shadow(cat, 0, 0, 0, 1.79, 0.99);
  const fur = "#d58448",
    stripe = "#a65933";
  const belly = ball(cat, -0.084, 0.21, 0, 0.518, 0.246, 0.332, fur);
  ball(cat, 0.244, 0.168, 0.127, 0.16, 0.154, 0.164, fur);
  const head = group(cat, 0.285, 0.201, 0.121);
  head.rotation.z = -0.12;
  const paws: T.Object3D[] = [],
    eyes: T.Group[] = [],
    lids: T.Object3D[] = [];
  ball(head, 0, 0, 0, 0.242, 0.19, 0.212, fur);
  for (const sign of [-1, 1]) {
    cylinder(
      head,
      0.148 * sign,
      0.162,
      0,
      0.006,
      0.187,
      fur,
      0.108,
      4,
    ).rotation.z = -sign * 0.27;
    const innerEar = cylinder(
      head,
      0.148 * sign,
      0.179,
      0.048,
      0.002,
      0.128,
      "#ef9b7b",
      0.065,
      4,
    );
    innerEar.rotation.z = -sign * 0.27;
    for (let j = -1; j <= 1; j++) {
      curve(
        head,
        [
          [0.074 * sign, -0.056, 0.211],
          [sign * 0.155, -0.042 + j * 0.018, 0.218],
          [sign * 0.229, -0.053 + j * 0.026, 0.193],
        ],
        0.0024,
        "#edd3a1",
      );
    }
    ball(head, 0.045 * sign, -0.057, 0.183, 0.063, 0.052, 0.043, cream);
    lids.push(
      curve(
        head,
        [
          [sign * 0.051, 0.011, 0.21],
          [sign * 0.087, -0.005, 0.199],
          [sign * 0.124, 0.016, 0.18],
        ],
        0.009,
        ink,
      ),
    );
    const eye = group(head, 0.089 * sign, 0.014, 0.2);
    ball(eye, 0, 0, 0, 0.036, 0.043, 0.014, "#829138");
    ball(eye, 0, 0, 0.011, 0.016, 0.036, 0.01, ink);
    ball(eye, -0.008, 0.014, 0.02, 0.008, 0.009, 0.005, cream);
    eyes.push(eye);
    paws.push(
      ball(cat, 0.276 + 0.117 * sign, 0.068, 0.264, 0.122, 0.058, 0.103, cream),
    );
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.054;
    curve(
      head,
      [
        [x, 0.176, 0.039],
        [x, 0.148, 0.121],
        [x, 0.108, 0.173],
      ],
      0.009,
      stripe,
    );
  }
  ball(head, 0, -0.04, 0.231, 0.024, 0.016, 0.013, "#713d35");
  for (let i = 0; i < 3; i++) {
    const x = -0.31 + i * 0.132;
    const arc: Point[] = [];
    for (let j = 0; j < 8; j++) {
      const angle = (j - 3) * 0.28,
        r = Math.sqrt(1 - ((x + 0.084) / 0.517) ** 2);
      arc.push([
        x,
        0.21 + 0.246 * r * Math.cos(angle),
        0.332 * r * Math.sin(angle),
      ]);
    }
    curve(cat, arc, 0.016, stripe);
  }
  curve(
    cat,
    [
      [-0.461, 0.178, 0],
      [-0.55, 0.12, 0.19],
      [-0.358, 0.099, 0.31],
      [0.053, 0.099, 0.35],
    ],
    0.083,
    fur,
  );
  ball(cat, 0.064, 0.098, 0.351, 0.102, 0.084, 0.084, cream);

  const dustCount = 78;
  const dustGeometry = new T.BufferGeometry();
  const motes = new T.BufferAttribute(new Float32Array(dustCount * 3), 3);
  dustGeometry.setAttribute("position", motes);
  const dust = new T.Points(
    dustGeometry,
    new T.PointsMaterial({
      map: gradient,
      size: 0.032,
      transparent: true,
      depthWrite: false,
      color: "#ffd698",
      opacity: 0.74,
      blending: T.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const anchors: Record<Key, T.Vector3> = {
    lamp: new T.Vector3(-1.47, 1.45, 0.41),
    rain: new T.Vector3(0, 1.64, -1.2),
    timer: new T.Vector3(-2.65, 2.25, -1.08),
    vinyl: new T.Vector3(2.13, 0.58, 0.36),
  };
  const keys = Object.keys(objects) as Key[];
  const pins = keys.map((key) =>
    host.querySelector<HTMLElement>('[data-pin="' + key + '"]')!,
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const cabin = read().cabin!;
  let { yaw, pitch, radius } = cabin.cameraView.current;
  let startX = 0,
    startY = 0,
    dragging = false,
    moved = false;
  const touches = new Map<number, T.Vector2>();
  let active = !document.hidden;
  const extension = import.meta.env.MODE === "extension";
  let responsiveUntil = 0;
  function interact() {
    responsiveUntil = performance.now() + 3000;
  }
  const inputs = new AbortController();
  if (extension) {
    for (const type of ["pointerdown", "pointerup", "wheel", "keydown"])
      window.addEventListener(type, interact, {
        passive: true,
        capture: true,
        signal: inputs.signal,
      });
  }
  let previousStill = "";
  const viewport = new T.Vector2();
  function layout() {
    if (!active) return;
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    const ratio = Math.min(
      devicePixelRatio,
      1.55,
      1900 / w,
      extension ? Math.sqrt(1500000 / (w * h)) : Infinity,
    );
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
    // Keep the desk in frame on tablets without widening the view on desktop.
    camera.fov = clamp(
      T.MathUtils.radToDeg(2 * Math.atan(0.63 / camera.aspect)),
      46,
      67,
    );
    camera.updateProjectionMatrix();
  }
  const clamp = T.MathUtils.clamp;
  const resize = new ResizeObserver(layout);
  resize.observe(host);
  layout();
  interactions.set(tree, "tree");
  interactions.set(candle, "candle");
  interactions.set(mug, "mug");
  interactions.set(notebook, "note");
  interactions.set(cat, "cat");
  const targets = [...Object.values(objects), ...interactions.keys()];
  function hit(e: PointerEvent) {
    pointer.set(
      (e.clientX / host.clientWidth) * 2 - 1,
      1 - (e.clientY / host.clientHeight) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const first = ray.intersectObjects(targets, true).find(({ object }) => {
      if (
        object instanceof T.Sprite ||
        (object instanceof T.Mesh && object.material.map === gradient)
      )
        return false;
      for (let node: T.Object3D | null = object; node; node = node.parent)
        if (!node.visible) return false;
      return true;
    });
    if (!first) return;
    let node = first.object;
    while (node.parent && node.parent !== scene) node = node.parent;
    const action = interactions.get(node);
    if (action) return action;
    return keys.find((key) => objects[key] === node);
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    dragging = true;
    moved = touches.size > 1;
    startX = e.clientX;
    startY = e.clientY;
    canvas.style.cursor = "grabbing";
  };
  canvas.onpointermove = (e) => {
    if (!dragging) {
      canvas.style.cursor = hit(e) ? "pointer" : "grab";
      return;
    }
    const previous = touches.get(e.pointerId);
    if (!previous) return;
    const dx = e.clientX - previous.x,
      dy = e.clientY - previous.y;
    const other = [...touches.values()].find((v) => v !== previous);
    if (other) {
      const before = previous.distanceTo(other);
      previous.set(e.clientX, e.clientY);
      radius = clamp(
        radius + (before - previous.distanceTo(other)) * 0.01,
        2.65,
        6.05,
      );
    } else {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) moved = true;
      yaw = clamp(yaw - dx * 0.0045, -0.89, 0.89);
      pitch = clamp(pitch + dy * 0.003, 0.02, 0.72);
      previous.set(e.clientX, e.clientY);
    }
  };
  canvas.onpointerup = (e) => {
    if (!touches.delete(e.pointerId)) return;
    dragging = touches.size > 0;
    if (!moved && !dragging) {
      const key = hit(e);
      if (key === "cat") {
        if (reduced.matches) stillAwake = !stillAwake;
        else if (!awake) lastPet = time;
      }
      if (key) {
        if (key === "rain") read().cabin?.act("window");
        else if (key === "timer" || key === "vinyl" || key === "lamp")
          read().onToggle(key);
        else read().cabin?.act(key);
      }
    }
    canvas.style.cursor = "grab";
  };
  canvas.onpointercancel = () => {
    dragging = false;
    touches.clear();
  };
  canvas.onwheel = (e) => {
    if (!e.shiftKey) return;
    e.preventDefault();
    radius = clamp(radius + (e.deltaY || e.deltaX) * 0.0026, 2.65, 6.05);
  };
  const centerObject = (event: Event) => {
    const key = (event as CustomEvent<Key>).detail;
    if (key === "rain") {
      // The turntable close-up can leave the window almost entirely offscreen.
      reset();
      yaw = 0;
      return;
    }
    if (key === "vinyl" && display) {
      focusDeck();
      return;
    }
    if (camera.aspect >= 1 || reduced.matches) return;
    focused = false;
    yaw = { timer: 0.62, vinyl: -0.33, lamp: 0.27 }[key];
    pitch = key === "timer" ? 0.11 : 0.24;
    radius = key === "timer" ? 4.32 : 4.65;
  };
  host.addEventListener("view-object", centerObject);
  const reset = () => {
    focused = false;
    yaw = 0.126;
    pitch = 0.224;
    radius = 5.06;
  };
  host.addEventListener("center", reset);
  let display: HTMLDivElement | null = null,
    focused = false,
    focusAmount = 0;
  const displaySize = new T.Vector2();
  function focusDeck() {
    focused = true;
    yaw = player.rotation.y;
    pitch = 0.245;
    const focalLength =
      viewport.y / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    radius = clamp(
      (focalLength * 1.48) / clamp(viewport.x * 0.27, 276, 425) - 0.55,
      2.65,
      5.06,
    );
    previousStill = "";
  }
  const projected = new T.Vector3();
  let angle = yaw,
    tilt = pitch,
    distance = radius,
    rot = 0,
    time = 0,
    last = -100,
    frame = 0,
    light = read().lamp ? 1 : 0;
  let lastPet = -Infinity,
    awake = false,
    stillAwake = false;
  let previousLight = "";
  let lastCoffee = cabin.coffee,
    lastWater = cabin.water,
    pourTime = -100,
    waterTime = -100,
    flashTime = -100;
  const lightning = () => {
    if (active && !reduced.matches) flashTime = performance.now();
  };
  window.addEventListener("thunder-roll", lightning);
  const due = frameLimiter();
  function animate(now: number) {
    if (!active) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(animate);
    const { period, lamp, vinyl, rain: wet, climate, cabin: o } = read();
    const auto = dragging ? 60 : extension && now > responsiveUntil ? 12 : 30;
    if (!o || !due(now, climate.fps || auto)) return;
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    if (display !== o.display.current || !displaySize.equals(viewport)) {
      displaySize.copy(viewport);
      display = o.display.current;
      if (display) focusDeck();
      else if (focused) reset();
      previousStill = "";
    }
    const snow = o.snow;
    if (o.photo !== currentPhoto) {
      previousStill = "";
      currentPhoto = o.photo;
      if (currentPhoto.startsWith("data:image/jpeg;base64,"))
        image.src = currentPhoto;
      else {
        const ctx = (photoMaterial.map!.image as HTMLCanvasElement).getContext(
          "2d",
        )!;
        ctx.clearRect(0, 0, 360, 394);
        postcard(ctx, 1, rand);
        photoMaterial.map!.needsUpdate = true;
      }
    }
    const date = new Date();
    if (reduced.matches) {
      // The wall clock is the only animation left in reduced motion.
      const key = [
        Math.floor(date.getTime() / 1000),
        yaw,
        pitch,
        radius,
        period,
        lamp,
        vinyl,
        wet,
        climate.growth,
        climate.tree,
        climate.season,
        stillAwake,
        o.open,
        o.candle,
        o.fire,
        o.lights,
        o.tint,
        snow,
        o.thunder,
        o.rainIntensity,
      ].join(":");
      if (key === previousStill) return;
      previousStill = key;
    } else {
      previousStill = "";
      time += dt * climate.speed;
    }
    if (lastCoffee !== o.coffee) {
      lastCoffee = o.coffee;
      pourTime = time;
    }
    if (lastWater !== o.water) {
      lastWater = o.water;
      waterTime = time;
    }
    const pourProgress = reduced.matches
      ? 1
      : Math.min(1, (time - pourTime) / 1.45);
    kettle.visible = pour.visible = pourProgress < 1;
    const pouring = Math.sin(Math.PI * pourProgress);
    kettle.scale.setScalar(Math.min(1, pouring * 3));
    kettle.rotation.z = 0.95 * pouring;
    pour.scale.x = pour.scale.z = 0.019 * Math.sin(Math.PI * pourProgress);
    coffeeSurface.position.y = 0.419 - 0.012 * (1 - pourProgress);
    spray.forEach((drop, i) => {
      const f = (time - waterTime) * 1.35 - i * 0.07;
      drop.visible = !reduced.matches && f >= 0 && f < 1;
      if (drop.visible)
        drop.position.set(
          0.18 * Math.cos(i * 2.4),
          0.81 - 0.62 * f * f,
          0.14 * Math.sin(i * 2.4),
        );
    });
    sash.position.y +=
      ((o.open ? 1.74 : 0.48) - sash.position.y) *
      (reduced.matches ? 1 : 1 - Math.exp(-dt * 6));
    const night = period === "Cozy night",
      evening = night || period === "Golden hour";
    const age = climate.growth / (climate.growth + 450);
    tree.visible = climate.tree;
    crown.scale.setScalar(0.48 + 0.58 * age);
    twigs.forEach((twig, i) =>
      twig.scale.setScalar(0.45 + 0.55 * Math.min(1, age * (1.8 - i * 0.2))),
    );
    leaves.color.set(
      ["#d88790", "#608840", "#df6d2c", "#93aaa0"][climate.season],
    );
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
    angle += (yaw - angle) * ease;
    tilt += (pitch - tilt) * ease;
    distance += (radius - distance) * ease;
    focusAmount += (Number(focused) - focusAmount) * ease;
    const portrait = camera.aspect < 1;
    const compact = viewport.y < 480;
    const deckX =
      compact && !portrait
        ? 1.35
        : clamp(2.08 - Math.max(0, viewport.x - 670) * 0.0023, 0, 2.08);
    const targetX = T.MathUtils.lerp(
      portrait ? clamp(-angle * 6.5, -2.51, 2.51) : 0,
      portrait
        ? clamp(deckX - (angle - player.rotation.y) * 6.5, -2.51, 2.51)
        : deckX,
      focusAmount,
    );
    // Keep the hinge below the player controls, leaving space for the dock.
    const deckHeight = compact
      ? 0.96 + Math.max(0, 390 - viewport.y) * 0.0035
      : viewport.x <= 820
        ? 0.78
        : 0.96;
    const targetY = T.MathUtils.lerp(
      0.94 - (5.06 - distance) * 0.225,
      deckHeight,
      focusAmount,
    );
    const viewDistance = distance + (portrait ? 0.74 * (1 - focusAmount) : 0);
    camera.position.set(
      clamp(
        targetX + Math.sin(angle) * viewDistance * Math.cos(tilt),
        -3.98,
        3.98,
      ),
      Math.min(4.02, targetY + Math.sin(tilt) * viewDistance),
      Math.cos(angle) * viewDistance * Math.cos(tilt),
    );
    camera.lookAt(targetX, targetY, 0);
    camera.updateMatrixWorld();
    if (display) placeDisplay(display);
    keys.forEach((key, i) => {
      projected.copy(anchors[key]).project(camera);
      pins[i].style.left = (projected.x + 1) * 50 + "%";
      pins[i].style.top = (1 - projected.y) * 50 + "%";
      pins[i].style.visibility =
        projected.z > 1 || projected.z < 0 || (key === "vinyl" && display)
          ? "hidden"
          : "";
    });
    light += (Number(lamp) - light) * ease;
    const lighting = [
      period,
      wet,
      lamp,
      o.open,
      climate.growth,
      climate.tree,
    ].join(":");
    if (lighting !== previousLight) {
      renderer.shadowMap.needsUpdate = true;
      previousLight = lighting;
    }
    weather = reduced.matches
      ? Number(wet)
      : T.MathUtils.clamp(weather + dt * (wet ? 2.8 : -1.9), 0, 1);
    const flash =
      o.thunder && !reduced.matches
        ? Math.exp(-Math.max(0, now - flashTime) / 320)
        : 0;
    updateView(
      time,
      period,
      snow ? 0.64 : o.thunder ? Math.max(0.62, weather) : weather,
      climate.season,
      snow,
      flash,
      reduced.matches,
    );
    hemisphere.color.set(night ? "#9fbfff" : evening ? "#ffd3b9" : "#e7f1ff");
    hemisphere.groundColor.set(night ? "#be8486" : "#ca8b76");
    hemisphere.intensity = (night ? 1.32 : 1.79) - light * 0.29;
    const fairy = o.lights / 80;
    shelfLight.intensity = (night ? 2.85 : 3.85) * (0.45 + 0.55 * fairy);
    bulbGlass.color
      .set("#554039")
      .lerp(glassColors[o.tint], Math.min(1, fairy));
    shelfLight.color.copy(haloColors[o.tint]);
    hemisphere.intensity += flash * 0.72;
    embers.visible = o.fire;
    firelight.intensity = 0.94 + 0.12 * Math.sin(time * 8.7);
    blaze.forEach((f, i) => {
      f.scale.y =
        (i < 6 ? 0.31 : 0.18) +
        0.083 * Math.sin(i * 10 + time * 6) +
        0.044 * Math.sin(time * 12 + i);
      f.rotation.z = 0.13 * Math.sin(time * 5 + i);
    });
    sunlight.intensity = T.MathUtils.lerp(
      night ? 1.13 : evening ? 2.56 : 2.32,
      0.42,
      weather,
    );
    sunlight.color.set(night ? "#679dff" : evening ? "#ffab5b" : "#ffedcd");
    fill.intensity = (night ? 2.78 : evening ? 4.6 : 5.7) - light * 0.92;
    lampLight.intensity = light * 3.94;
    pool.material.opacity = 0.04 + light * 0.8;
    lit.color.set("#aa865a").lerp(warmBulb, light);
    bulbs.forEach((bulb, i) => {
      bulb.material.color.copy(haloColors[o.tint]);
      bulb.material.opacity =
        fairy * ((evening ? 0.76 : 0.42) + 0.07 * Math.sin(i + time * 1.8));
    });

    for (let i = 0; i < dustCount; i++) {
      motes.setXYZ(
        i,
        rand(i) * 4.8 - 2.4 + 0.08 * Math.sin(time * 0.62 + i),
        0.17 + ((rand(i + 71) * 2.24 + time * 0.046) % 2.24),
        rand(i + 28) * 2.1 - 0.86,
      );
    }
    motes.needsUpdate = true;
    const flameMotion = Math.sin(time * 6.1) + 0.5 * Math.cos(time * 11.2);
    flame.visible = flameHalo.visible = flicker.visible = o.candle;
    flame.scale.y = 0.066 + flameMotion * 0.008;
    flame.rotation.z = 0.11 * flameMotion;
    flameHalo.material.opacity = 0.86 + 0.077 * flameMotion;
    flicker.intensity = 0.48 + 0.046 * flameMotion;
    vines.forEach(
      (vine, index) => (vine.rotation.z = 0.026 * Math.sin(time * 0.8 + index)),
    );
    const cycle =
      (lastPet === -Infinity ? time + 43 : time - lastPet + 52) % 69;
    const wake = reduced.matches
      ? Number(stillAwake)
      : T.MathUtils.smoothstep(cycle, 52, 53.1) *
        (1 - T.MathUtils.smoothstep(cycle, 62, 67));
    awake = wake > 0;
    const stretch = reduced.matches
      ? 0
      : Math.sin(Math.PI * T.MathUtils.smoothstep(cycle, 54, 60)) ** 2;
    const blink = reduced.matches
      ? 1
      : 1 - Math.max(0, Math.cos(3.1 * time)) ** 36;
    eyes.forEach((eye) => {
      eye.visible = wake * blink > 0.11;
      eye.scale.y = wake * blink;
    });
    lids.forEach((lid) => (lid.visible = wake * blink <= 0.11));
    head.position.y = 0.201 + wake * 0.12 - stretch * 0.041;
    head.position.x = 0.285 + stretch * 0.085;
    const glance = T.MathUtils.smoothstep(time - lastPet, 2, 3.5);
    head.rotation.y =
      wake * T.MathUtils.lerp(angle, 0.46 * Math.sin(time * 1.4), glance);
    cat.rotation.y = 0.24 + 0.14 * Math.sin(time * 0.069);
    paws.forEach((paw, i) => {
      paw.position.z = 0.264 + stretch * (0.18 + 0.07 * i);
      paw.scale.z = 0.103 + stretch * 0.11;
    });
    head.rotation.z = -0.12 + 0.015 * Math.sin(time * 1.65) + wake * 0.14;
    belly.scale.y = 0.246 + Math.sin(time * 1.65) * 0.013;
    steam.forEach((item, i) => {
      const f = (time * 0.34 + i / 3) % 1;
      item.position.set(Math.cos(i + time) * 0.057, 0.424 + f * 0.39, 0);
      item.rotation.y = time + i * 2;
      (item.material as T.Material).opacity =
        Math.sin(f * Math.PI) * (0.31 + 0.38 * (1 - pourProgress));
    });
    if (vinyl && !reduced.matches) rot -= dt * 3.49 * climate.speed;
    record.rotation.y = rot;
    indicator.color.set(vinyl ? "#ffc663" : "#6d4d37");
    arm.rotation.y += ((vinyl ? -0.587 : 0) - arm.rotation.y) * ease;
    hands[0].rotation.z =
      (-tau * (date.getHours() + date.getMinutes() / 60)) / 12;
    hands[1].rotation.z = (-tau * date.getMinutes()) / 60;
    hands[2].rotation.z = (-tau * date.getSeconds()) / 60;
    glass.update(
      renderer,
      camera,
      time,
      reduced.matches ? 0 : dt * climate.speed,
      snow ? 0 : weather,
      sash.position.y,
      night,
      o.rainIntensity,
    );
    renderer.render(scene, camera);
  }
  animate(performance.now());
  return {
    setActive(next: boolean) {
      if (next === active) return;
      active = next;
      if (!active) {
        cancelAnimationFrame(frame);
        frame = 0;
        dragging = false;
        touches.clear();
        return;
      }
      last = performance.now() - 80;
      layout();
      if (!frame) frame = requestAnimationFrame(animate);
    },
    dispose() {
      if (!focused) cabin.cameraView.current = { yaw, pitch, radius };
      active = false;
      cancelAnimationFrame(frame);
      inputs.abort();
      window.removeEventListener("thunder-roll", lightning);
      image.onload = null;
      resize.disconnect();
      host.removeEventListener("center", reset);
      host.removeEventListener("view-object", centerObject);
      scene.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Sprite ||
          obj instanceof T.Points
        ) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
        if (obj instanceof T.InstancedMesh) obj.dispose();
      });
      sunlight.shadow.dispose();
      lampLight.shadow.dispose();
      glass.dispose();
      gradient.dispose();
      woodMap.dispose();
      artMaps.forEach((map) => map.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.width = canvas.height = 0;
      canvas.remove();
    },
  };
}
