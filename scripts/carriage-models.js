// Render the train's desk props in a browser via scripts/render-carriage.mjs.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

let seed = 3627;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function surface(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  draw(c, w, h);
  return canvas;
}
function paint(w, h, draw) {
  const map = new T.CanvasTexture(surface(w, h, draw));
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function grain(c, w, h, amt) {
  const pixels = c.getImageData(0, 0, w, h);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const k = (rand() + rand() - 1) * amt;
    for (let j = 0; j < 3; j++) data[i + j] += k;
  }
  c.putImageData(pixels, 0, 0);
}
const scene = new T.Scene();
function material(color, roughness = 0.6, metalness = 0, extra = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}
function obj(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function box(group, x, y, z, w, h, d, m, r = 0.015) {
  return obj(group, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
}
function lathe(g, points, mat) {
  return obj(
    g,
    new T.LatheGeometry(
      points.map((a) => new T.Vector2(...a)),
      128,
    ),
    mat,
  );
}
const brass = material(0xd2974e, 0.26, 0.8);
const paper = material(0xffedc5, 0.84);
const dark = material(0x1c2531, 0.34);
function coffee(g) {
  const porcelain = material(0xf9e6c8, 0.17);
  const rim = material(0xc99545, 0.22, 0.7);
  lathe(
    g,
    [
      [0, 0.04],
      [0.4, 0.04],
      [0.52, 0.03],
      [0.69, 0.07],
      [0.81, 0.14],
      [0.835, 0.169],
      [0.834, 0.184],
      [0.816, 0.193],
      [0.785, 0.19],
      [0.71, 0.157],
      [0.62, 0.119],
      [0.48, 0.098],
      [0, 0.095],
    ],
    porcelain,
  );
  lathe(
    g,
    [
      [0.793, 0.19],
      [0.81, 0.193],
      [0.822, 0.193],
    ],
    rim,
  );
  const cup = material(0xf9e7c5, 0.15);
  lathe(
    g,
    [
      [0, 0.098],
      [0.298, 0.098],
      [0.309, 0.102],
      [0.31, 0.14],
      [0.334, 0.15],
      [0.374, 0.18],
      [0.42, 0.24],
      [0.46, 0.33],
      [0.49, 0.45],
      [0.505, 0.64],
      [0.515, 0.855],
      [0.521, 0.879],
      [0.515, 0.89],
      [0.505, 0.894],
      [0.493, 0.891],
      [0.483, 0.88],
      [0.471, 0.64],
      [0, 0.62],
    ],
    cup,
  );
  lathe(
    g,
    [
      [0.518, 0.866],
      [0.522, 0.878],
      [0.52, 0.885],
    ],
    rim,
  );
  for (const [y, r] of [
    [0.36, 0.471],
    [0.385, 0.478],
  ])
    lathe(
      g,
      [
        [r, y],
        [r + 0.0025, y + 0.009],
      ],
      rim,
    );
  const pts = [
    [0.465, 0.745, 0],
    [0.63, 0.765, 0],
    [0.743, 0.721, 0],
    [0.75, 0.58, 0],
    [0.657, 0.466, 0],
    [0.533, 0.385, 0],
    [0.462, 0.365, 0],
  ].map((a) => new T.Vector3(...a));
  obj(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(pts), 64, 0.056, 18, false),
    porcelain,
  );
  const liquid = material(0x180800, 0.23, 0.03, { envMapIntensity: 0.24 });
  lathe(
    g,
    [
      [0.487, 0.813],
      [0.478, 0.802],
      [0.466, 0.795],
      [0.432, 0.795],
      [0.42, 0.793],
      [0, 0.793],
    ],
    liquid,
  );
  const froth = material(0x905023, 0.27);
  for (let i = 0; i < 130; i++) {
    const a = rand() * 6.28,
      r = 0.46 - rand() ** 2 * 0.018;
    obj(
      g,
      new T.SphereGeometry(0.003 + rand() ** 4 * 0.011, 8, 5),
      froth,
      r * Math.cos(a),
      0.794,
      r * Math.sin(a),
    );
  }
  g.rotation.y = -0.28;
}
function pageMap(left) {
  return paint(640, 890, (c, w, h) => {
    c.fillStyle = "#ffefcd";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#af7f5a60";
    for (let y = 109; y < h - 34; y += 29) c.fillRect(0, y, w, 1.4);
    c.fillStyle = "#90533588";
    c.fillRect(left ? 61 : w - 65, 0, 1, h);
    c.font = "italic 24px Georgia";
    c.fillStyle = "#70442d";
    if (left) {
      c.fillText("Travel notes", 64, 68);
      // Cursive marks in short runs, with a circular station stamp at the bottom.
      for (let j = 0; j < 17; j++) {
        if (j === 5 || j === 13) continue;
        const max = j === 4 || j === 12 ? 300 : 534 + rand() * 62;
        for (let x = 70; x < max - 28; x += 12 + rand() * 12) {
          c.beginPath();
          const y = 135 + j * 29;
          c.moveTo(x, y);
          for (let i = 2 + rand() * 6; i > 0; i--) {
            const s = 3 + rand() ** 3 * 22;
            c.bezierCurveTo(x + 4, y + rand() * 4, x + 10, y - s, x + 7, y - 4);
            c.lineTo(x + 10, y - rand() * 5);
            x += 10;
          }
          c.strokeStyle = "#44352f";
          c.lineWidth = 1.3 + rand() * 1.7;
          c.stroke();
        }
      }
      c.translate(395, 715);
      c.rotate(-0.21);
      c.strokeStyle = c.fillStyle = "#b64e2fbb";
      c.lineWidth = 4;
      for (const r of [96, 86]) {
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-72, 6);
      c.lineTo(-23, -29);
      c.lineTo(-12, -22);
      c.lineTo(20, -55);
      c.lineTo(72, 6);
      c.closePath();
      c.stroke();
      c.font = "bold 16px Georgia";
      c.textAlign = "center";
      c.fillText("MIDNIGHT", 0, 34);
      c.fillText("EXPRESS", 0, 57);
    }
    grain(c, w, h, 18);
  });
}
function journal(g) {
  const cover = material(0x43372c, 0.49);
  box(g, 0, 0.04, 0, 3.38, 0.065, 2.27, cover, 0.032);
  for (const side of [-1, 1]) {
    const pages = material(0xf5d3a4, 0.93);
    for (let i = 0; i < 16; i++) {
      box(
        g,
        side * (0.82 + rand() * 0.009),
        0.075 + 0.007 * i,
        0,
        1.612,
        0.007,
        2.187 + rand() * 0.013,
        pages,
        0.003,
      );
    }
    const sheet = material(0xffffff, 0.88, 0, {
      map: pageMap(side === -1),
      side: T.DoubleSide,
    });
    const geo = new T.PlaneGeometry(1.638, 2.21, 48, 2);
    geo.rotateX(-Math.PI / 2);
    for (const [k, height] of [
      [0, 0.176],
      [1, 0.182],
      [2, 0.19],
    ]) {
      const page = geo.clone();
      const p = page.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = 0.5 + (side * p.getX(i)) / 1.638;
        p.setY(
          i,
          height +
            (0.046 + k * 0.023) *
              Math.sin(u * Math.PI * 0.88) *
              Math.exp(-u * 1.2) +
            0.039 * (1 - Math.exp(-u * 24)),
        );
      }
      page.computeVertexNormals();
      obj(g, page, k === 2 ? sheet : paper, side * 0.819, 0, 0);
    }
  }
  box(
    g,
    0.045,
    0.112,
    1.17,
    0.091,
    0.008,
    0.37,
    material(0x912811),
  ).rotation.y = 0.28;
  const pen = new T.Group();
  g.add(pen);
  pen.position.set(0.83, 0.305, -0.03);
  pen.rotation.y = 1.09;
  pen.scale.set(0.95, 0.69, 0.69);
  const lacquer = material(0x142427, 0.16, 0.27);
  for (const [x, w, r, m] of [
    [0, 1.5, 0.068, lacquer],
    [0.49, 0.59, 0.08, lacquer],
    [-0.665, 0.019, 0.071, brass],
    [0.19, 0.038, 0.082, brass],
    [0.244, 0.014, 0.082, brass],
    [0.75, 0.045, 0.082, brass],
  ]) {
    const b = obj(pen, new T.CylinderGeometry(r, r, w, 32), m, x, 0, 0);
    b.rotation.z = Math.PI / 2;
  }
  box(pen, 0.52, 0.087, 0, 0.49, 0.024, 0.04, brass);
  g.rotation.y = 0.095;
}
function books(g) {
  for (const i of [0, 1]) {
    const vol = new T.Group();
    g.add(vol);
    vol.position.set(i * 0.06, i * 0.425, 0);
    vol.rotation.y = i ? 0.195 : -0.19;
    const w = i ? 1.77 : 1.91;
    const cloth = material(i ? 0x812f1c : 0x1b4748, 0.68);
    for (const y of [0.032, 0.395])
      box(vol, 0, y, 0, w, 0.06, 1.28, cloth, 0.025);
    box(vol, 0, 0.215, 0, w - 0.06, 0.33, 1.186, paper);
    for (let j = 0; j < 42; j++)
      box(
        vol,
        0,
        0.066 + j * 0.0078,
        0,
        w - 0.059 + rand() * 0.009,
        0.005,
        1.186,
        paper,
        0.002,
      );
    box(vol, 0, 0.216, 0.575, w, 0.409, 0.173, cloth, 0.077);
    for (const side of [-1, 1]) {
      for (const dx of [0.125, 0.168])
        box(vol, side * (w / 2 - dx), 0.216, 0.661, 0.012, 0.255, 0.004, brass);
    }
    const label = paint(768, 160, (c, w, h) => {
      c.fillStyle = "#e0b97a";
      c.font = "54px Georgia";
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.fillText(i ? "鉄 道 の 旅" : "ATLAS OF JAPAN", w / 2, h / 2);
    });
    obj(
      vol,
      new T.PlaneGeometry(1.12, 0.235),
      material(0xfff6d9, 0.41, 0.32, { map: label, transparent: true }),
      0,
      0.216,
      0.665,
    );
  }
  const ticket = paint(800, 350, (c, w, h) => {
    c.fillStyle = "#ffdfab";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#2d5857";
    c.fillRect(0, 18, w, 50);
    c.font = "bold 30px monospace";
    c.fillStyle = "#fff1d1";
    c.fillText("MIDNIGHT  EXPRESS", 32, 52);
    c.fillStyle = "#312d24";
    c.font = "bold 50px Georgia";
    c.fillText("Boarding pass", 31, 155);
    c.font = "30px monospace";
    c.fillText("CAR 03       SEAT 12A", 35, 221);
    for (let i = 0; i < 104; i++) c.fillRect(37 + i * 4, 249, rand() * 3, 64);
    for (let j = 0; j < 350; j += 9) c.fillRect(610, j, 3, 6);
    c.strokeStyle = "#ad372a";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(580, 171, 100, 0, Math.PI * 2);
    c.stroke();
    grain(c, w, h, 17);
  });
  const pass = obj(
    g,
    new T.PlaneGeometry(1.36, 0.59),
    material(0xffffff, 0.82, 0, { map: ticket }),
    -0.1,
    0.86,
    0.09,
  );
  pass.rotation.order = "YXZ";
  pass.rotation.x = -Math.PI / 2;
  pass.rotation.y = -0.18;
}

// Swept growth rings and narrow pores follow the same grain direction.
function materials() {
  const wood = surface(1536, 512, (c, w, h) => {
    const image = c.createImageData(w, h);
    const bands = Array.from({ length: 1800 }, () => rand() - 0.5);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v =
          y +
          4 * Math.sin(x * 0.007 + y * 0.08) +
          1.8 * Math.cos(x * 0.021 + y * 0.036) +
          0.44 * Math.sin(x * 0.05 + y * 0.26);
        const rings = Math.sin(
          v * 0.42 + Math.sin(v * 0.12) * 1.6 + Math.sin(x * 0.007) * 1.5,
        );
        const fine = bands[Math.floor(24 + v * 3)];
        const tone =
          129 +
          13 * rings +
          12 * Math.sin(v * 0.076) +
          23 * fine +
          15 * (rand() - 0.5);
        const i = 4 * (y * w + x);
        image.data.set([tone * 1.09, tone * 0.62, tone * 0.38, 255], i);
      }
    c.putImageData(image, 0, 0);
    for (let i = 0; i < 20000; i++) {
      c.fillStyle = rand() < 0.36 ? "#ffdb9021" : "#19070626";
      c.fillRect(
        rand() * w,
        rand() * h,
        1 + rand() ** 4 * 47,
        0.5 + rand() * 0.8,
      );
    }
  });
  const fabric = surface(360, 1040, (c, w, h) => {
    const image = c.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = y / h,
          u = x / w;
        const fold =
          u / (0.29 + Math.pow(Math.abs(v - 0.625) * 1.73, 1.55) * 0.74);
        const phase =
          fold * 31 + 1.8 * Math.sin(fold * 8.2 + v * 2.8) + v * 2.2;
        const relief =
          0.5 +
          0.28 * Math.sin(phase) +
          0.14 * Math.sin(2 * phase) +
          0.08 * Math.sin(3 * phase);
        const light =
          21 +
          102 * relief +
          10 * (rand() - 0.5) +
          3 * Math.cos(x * 3) +
          3 * Math.cos(y * 3);
        image.data.set(
          [light, light * 0.418, light * 0.287 + 9, 255],
          4 * (y * w + x),
        );
      }
    c.putImageData(image, 0, 0);
  });
  const patina = surface(220, 220, (c, w, h) => {
    c.fillStyle = "#888";
    c.fillRect(0, 0, w, h);
    grain(c, w, h, 139);
  });
  return {
    wood: wood.toDataURL("image/webp", 0.88),
    fabric: fabric.toDataURL("image/webp", 0.91),
    patina: patina.toDataURL("image/webp", 0.81),
  };
}
export function render() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const env = paint(1024, 512, (c, w, h) => {
    c.fillStyle = "#161c2b";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffdda1";
    c.fillRect(167, 96, 90, 190);
    c.fillStyle = "#acbccc";
    c.fillRect(410, 128, 290, 136);
    c.fillStyle = "#ffe6bf";
    c.fillRect(50, 29, 720, 30);
    c.fillRect(895, 208, 18, 150);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.87;
  const light = new T.DirectionalLight(0xffdaa8, 3.1);
  light.position.set(-4, 4, 1.5);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    top: 3,
    bottom: -3,
    left: -3,
    right: 3,
    near: 0.1,
    far: 15,
  });
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.003;
  light.shadow.bias = -0.00012;
  scene.add(light);
  const fill = new T.DirectionalLight(0xbbd9ff, 1.25);
  fill.position.set(0.7, 2, -3);
  scene.add(fill);
  scene.add(new T.HemisphereLight(0xffeed0, 0x9e6148, 0.9));
  const result = {};
  for (const [name, build, w, h, width, angle, height] of [
    ["coffee", coffee, 630, 444, 1.93, 0.33, 0.41],
    ["journal", journal, 1150, 438, 3.85, 0.418, 0.143],
    ["books", books, 780, 450, 2.52, 0.314, 0.42],
  ]) {
    const group = new T.Group();
    build(group);
    scene.add(group);
    const camera = new T.PerspectiveCamera(
      (2 * Math.atan((width * h) / w / 20) * 180) / Math.PI,
      w / h,
      0.1,
      30,
    );
    camera.position.set(0, height + 10 * Math.sin(angle), 10 * Math.cos(angle));
    camera.lookAt(0, height, 0);
    renderer.setSize(w, h);
    renderer.render(scene, camera);
    result[name] = renderer.domElement.toDataURL("image/webp", 0.96);
    scene.remove(group);
  }
  renderer.dispose();
  return { ...result, ...materials() };
}
