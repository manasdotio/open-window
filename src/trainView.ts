import {
  grain,
  haze,
  layer,
  oval,
  seeded,
  stroke,
  tau,
  wash,
  type Brush,
} from "./landscape";
import { routes } from "./journey";

// One tile is wider than the window. Distant ridges, towns and trackside
// vegetation repeat independently so they rarely align in the same way.
const W = 2400,
  H = 540,
  shore = 366;
// Initial landmark position and travel speed in the 540px-high view.
const nightViews = [
  { image: "/train/tokyo.webp", landmark: 456, speed: 15 },
  { image: "/train/alpine.webp", landmark: 793, speed: 8 },
  { image: "/train/coast.webp", landmark: 890, speed: 6 },
];
const palettes = {
  night: [
    "#060f23",
    "#1b3b60",
    "#bd8783",
    "#354766",
    "#15263e",
    "#0d192b",
    "#050b15",
  ],
  dusk: [
    "#3e4170",
    "#bf777e",
    "#ffbb78",
    "#8d5964",
    "#593f57",
    "#332e43",
    "#18192a",
  ],
  dawn: [
    "#5279a1",
    "#e2afb2",
    "#ffe4b0",
    "#9590a6",
    "#555e7c",
    "#3b4d60",
    "#182c34",
  ],
  day: [
    "#326a9f",
    "#86b6d9",
    "#ffddad",
    "#738daa",
    "#526e8a",
    "#364f62",
    "#152d38",
  ],
};
type Paint = typeof palettes.night;
function pine(
  c: Brush,
  x: number,
  y: number,
  size: number,
  color: string,
  rand: () => number,
) {
  c.fillStyle = color;
  const layers = size > 120 ? 46 : 16;
  c.beginPath();
  c.moveTo(x, y - size);
  for (const side of [-1, 1]) {
    for (let j = 1; j <= layers; j++) {
      const u = (side === -1 ? j : layers + 1 - j) / layers;
      const radius = size * side * Math.pow(u, 0.76) * (0.08 + rand() * 0.115);
      const branch = y - size * (1 - u);
      c.lineTo(x + radius * 0.47, branch - size * 0.05);
      for (let k = 0; k < 4; k++)
        c.lineTo(
          x + radius * (0.6 + 0.4 * rand()),
          branch - size * rand() * 0.055,
        );
      c.lineTo(x + radius, branch);
    }
    c.lineTo(x, side === -1 ? y : y - size);
  }
  c.fill();
}
function sky(p: Paint, rain: boolean) {
  const c = layer(W, H),
    rand = seeded(56),
    night = p === palettes.night;
  wash(c, W, shore, p[0], p[1], p[2]);
  if (night)
    for (let i = 0; i < 1300; i++) {
      const x = rand() * W,
        y = rand() * 300;
      c.globalAlpha = rand() * (1 - y / 300);
      oval(c, x, y, rand() * 1.4, 0.9, "#f4f7ff");
      if (i % 15 === 0) haze(c, x, y, 7, "#9cd5ff85");
    }
  c.globalAlpha = 1;
  const x = 877,
    y = night ? 114 : 165;
  haze(c, x, y, night ? 182 : 382, night ? "#a2caff79" : "#ffe89eec");
  oval(
    c,
    x,
    y,
    night ? 16 : 30,
    night ? 16 : 30,
    night ? "#f6fcff" : "#ffface",
  );
  if (night)
    for (let i = 0; i < 26; i++) {
      const a = rand() * tau,
        r = rand() * 12;
      oval(
        c,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        rand() * 3,
        rand() * 3,
        "#8cb5cf26",
      );
    }
  for (let j = 0; j < 30; j++) {
    const X = rand() * W,
      Y = rand() * 244;
    for (let i = 0; i < 85; i++) {
      const u = rand() - 0.5;
      oval(
        c,
        X + u * 380,
        Y - rand() * 40 * (1 - Math.abs(u) * 2),
        rand() * 70,
        rand() * 11,
        night ? "#171d4017" : "#ffefe616",
      );
    }
  }
  if (rain) {
    c.fillStyle = "#36496552";
    c.fillRect(0, 0, W, H);
  }
  washWater(c, p);
  grain(c, W, H, 7);
  return c.canvas;
}
function washWater(c: Brush, p: Paint) {
  c.save();
  c.translate(0, shore - 1);
  wash(c, W, H - shore + 1, p[4], p[3], p[5]);
  const rand = seeded(897);
  for (let i = 0; i < 6800; i++) {
    c.fillStyle = i % 2 ? "#ecded623" : "#172c492e";
    c.fillRect(rand() * W, rand() * 180, 1 + rand() * 22, rand() * 1.8);
  }
  c.restore();
}
function ridge(p: Paint, route: number, near: boolean, season: number) {
  const c = layer(W, H),
    rand = seeded(near ? 932 : 73);
  const color = p[near ? 4 : 3];
  const mountain = route === 1;
  const start = near ? 304 : 251;
  // Periodic roughness keeps the seam level at either edge of the tile.
  const peaks = Array.from({ length: 8 }, (_, i) => ({
    phase: rand() * tau,
    freq: 2 ** i,
    height: 74 * 0.55 ** i,
  }));
  const altitude = (x: number) =>
    start +
    (mountain ? -70 : route === 2 ? 36 : 49) +
    peaks.reduce(
      (v, a) =>
        v +
        Math.sin((x / W) * tau * a.freq + a.phase) *
          a.height *
          (mountain ? 1 : 0.52),
      0,
    );
  c.save();
  c.beginPath();
  c.moveTo(0, shore);
  for (let x = 0; x <= W; x += 2)
    c.lineTo(x, Math.min(shore, altitude(x) - rand() * 3));
  c.lineTo(W, shore);
  c.clip();
  wash(c, W, shore, color, color, near ? p[5] : p[4]);
  for (let i = 0; i < 3000; i++) {
    const x = rand() * W,
      y = altitude(x);
    const slope = altitude(x + 18) > y ? 1 : -1;
    const depth = rand() * (mountain ? 44 : 17);
    stroke(
      c,
      x,
      y,
      x + slope * depth * 0.35,
      y + depth,
      rand() * 6,
      slope > 0 ? "#0a132913" : "#bacff20e",
    );
    if (mountain && !near && y < (season === 3 ? 188 : 135))
      stroke(c, x, y, x + slope * rand() * 13, y + rand() * 19, 2, "#d0e6ff40");
  }
  c.restore();
  if (near && mountain)
    for (let i = 0; i < 1400; i++) {
      const x = rand() * W;
      pine(c, x, altitude(x) + 18, 15 + rand() * 39, color, rand);
    }
  return c.canvas;
}

function town(p: Paint, route: number) {
  const c = layer(W, H),
    rand = seeded(51 + route);
  const glass = seeded(84);
  const bright = p === palettes.night || p === palettes.dusk;
  const lights = ["#ffd284", "#ffaf65", "#ffe5ba", "#b2e2ff", "#fff4dc"];
  for (let row = 0; row < 3; row++) {
    for (let x = 0; x < W;) {
      const width = 12 + rand() * 40;
      const high = route === 0;
      const density = 0.55 + 0.45 * Math.sin(x * 0.008 + row);
      const height = high
        ? 12 + rand() * (2.65 - row) * density * 78
        : 12 + rand() * 25;
      const top = shore - height;
      if (high || density > (route === 1 ? 0.34 : 0.75)) {
        c.fillStyle = p[4 + row];
        c.fillRect(x, top, width, height);
        c.fillRect(x + width * 0.35, top - 5, 9, 6);
        c.fillStyle = "#0002";
        c.fillRect(x, top, width * 0.25, height);
        if (high && height > 77) {
          stroke(c, x + 10, top, x + 10, top - 17, 1, p[4 + row]);
          if (bright) haze(c, x + 10, top - 17, 8, "#ff3c236e");
          oval(c, x + 10, top - 17, 1.1, 1.1, "#ff716a");
        } else if (!high) {
          c.fillStyle = p[6];
          c.beginPath();
          c.moveTo(x - 4, top + 3);
          c.lineTo(x + width / 2, top - 11);
          c.lineTo(x + width + 4, top + 3);
          c.fill();
        }
        const glow = lights[Math.floor(rand() * lights.length)];
        for (let y = top + 5; y < shore - 4; y += high ? 5 : 8) {
          const office = high && glass() < 0.21;
          if (office && bright) {
            c.fillStyle = glow + "28";
            c.fillRect(x + 2, y - 1, width - 4, 3);
          }
          for (let j = x + 3; j < x + width - 3; j += high ? 4 : 7) {
            c.globalAlpha = rand() * (bright ? 0.95 : 0.42);
            if (rand() < (office ? 0.17 : 0.54)) continue;
            c.fillStyle = glow;
            c.fillRect(j, y, rand() * (high ? 2 : 4) + 1, high ? 1.8 : 3);
            if (bright && glass() < 0.14) haze(c, j + 1, y, 6, glow + "72");
          }
        }
        c.globalAlpha = 1;
        if (row === 2 && bright) {
          haze(c, x, shore - 6, 17, glow + "66");
          oval(c, x, shore - 6, 2, 1.7, glow);
          for (let i = 0; i < 58; i++) {
            c.fillStyle = glow + (i < 18 ? "66" : "28");
            c.fillRect(
              x - 4 + rand() * 5,
              shore + i * 1.7,
              1 + rand() * 7,
              1.1,
            );
          }
        }
      }
      x += width + rand() * 4;
    }
  }
  if (route === 2) {
    // Headland and a coastal beacon.
    oval(c, 365, shore, 118, 16, p[6]);
    c.fillStyle = bright ? "#c6b8a1" : "#f7e9cb";
    c.beginPath();
    c.moveTo(343, shore - 7);
    c.lineTo(352, 260);
    c.lineTo(374, 260);
    c.lineTo(383, shore - 7);
    c.fill();
    c.fillStyle = "#993e35";
    c.fillRect(350, 279, 26, 16);
    c.fillRect(347, 314, 32, 16);
    c.fillStyle = p[5];
    c.fillRect(342, 257, 42, 7);
    c.fillRect(351, 233, 24, 25);
    c.fillStyle = "#ffda80";
    c.fillRect(354, 238, 18, 14);
    if (bright) {
      haze(c, 363, 246, 82, "#fff39bb0");
      const light = c.createLinearGradient(370, 0, 904, 0);
      light.addColorStop(0, "#fff5c366");
      light.addColorStop(1, "#fff5c300");
      c.fillStyle = light;
      c.beginPath();
      c.moveTo(368, 242);
      c.lineTo(917, 156);
      c.lineTo(917, 258);
      c.lineTo(368, 246);
      c.fill();
    }
    for (const x of [675, 1240, 1950]) {
      stroke(c, x, shore + 28, x + 47, shore + 28, 8, p[6]);
      c.fillStyle = p[5];
      c.fillRect(x + 14, shore + 13, 21, 13);
      stroke(c, x + 31, shore + 17, x + 31, shore - 14, 2, p[6]);
      oval(c, x + 31, shore - 13, 2, 2, "#ff986b");
      haze(c, x + 31, shore - 13, 13, "#ffae7955");
    }
  }
  if (route === 0) {
    // Illuminated lattice tower.
    c.translate(366, shore - 13);
    c.scale(0.84, 0.87);
    const hue = bright ? "#ff7a31" : "#aa4934";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 43, 0);
      c.quadraticCurveTo(side * 8, -85, side * 4, -204);
      c.strokeStyle = hue;
      c.lineWidth = 3;
      c.stroke();
      for (let i = 0; i < 24; i++) {
        const y = i * 8.5,
          r = 4 + 39 * (1 - i / 24) ** 2;
        stroke(c, r * side, -y, 0, -y - 8.5, 1.2, hue);
        stroke(c, r * side, -y - 8.5, 0, -y, 0.82, hue);
        stroke(c, r * side, -y, 0, -y, 1, hue);
        if (bright && !(i % 3)) haze(c, r * side, -y, 15, "#ff602e8c");
      }
    }
    for (const y of [-125, -194]) {
      c.fillStyle = p[5];
      const span = y === -125 ? 20 : 10;
      c.fillRect(-span, y, span * 2, 11);
      stroke(c, -span, y, span, y, 3, hue);
      stroke(c, -span, y + 8, span, y + 8, 2, "#ffd8a3");
    }
    stroke(c, 0, -192, 0, -263, 3, hue);
    if (bright) {
      haze(c, 0, -155, 82, "#ff732b55");
      haze(c, 0, -48, 90, "#ff5b153c");
      for (let i = 0; i < 124; i++) {
        const x = (glass() - 0.5) * (12 + i * 0.26);
        stroke(c, x, 16 + i, x + glass() * 12, 16 + i, 0.9, "#ff9d4d70");
      }
      haze(c, 0, -263, 18, "#ff1f1388");
      oval(c, 0, -263, 2, 2, "#ff7f68");
    }
  }
  return c.canvas;
}
function trackside(p: Paint, route: number) {
  const c = layer(W, H),
    rand = seeded(380);
  const night = p === palettes.night;
  for (let i = 0; i < 620; i++) {
    const x = rand() * W;
    const height = night ? 31 : route === 2 ? 35 : route === 1 ? 87 : 48;
    pine(c, x, H + 8, 20 + rand() * height, p[6], rand);
  }
  for (let j = 0; j < (route === 1 && !night ? 13 : 4); j++) {
    const x = rand() * W;
    for (let i = 0; i < 7; i++)
      pine(
        c,
        x + rand() * 130,
        H + 34,
        night ? 74 + rand() * 118 : 132 + rand() * 248,
        p[6],
        rand,
      );
  }
  if (night) {
    const blurred = layer(W, H);
    blurred.filter = "blur(4px)";
    blurred.drawImage(c.canvas, 0, 0);
    return blurred.canvas;
  }
  return c.canvas;
}
function platform(p: Paint, route: number) {
  const c = layer(1500, H);
  c.fillStyle = p[5];
  c.fillRect(0, 419, 1500, 125);
  c.fillRect(0, 22, 1500, 78);
  c.fillStyle = "#e5af56";
  c.fillRect(0, 441, 1500, 7);
  for (let i = 0; i < 7; i++) {
    const x = 120 + i * 210;
    c.fillStyle = p[6];
    c.fillRect(x - 8, 96, 16, 323);
    stroke(c, x, 156, x - 65, 95, 9, p[6]);
    stroke(c, x, 156, x + 65, 95, 9, p[6]);
    stroke(c, x + 35, 107, x + 168, 107, 6, "#fff3c7");
    haze(c, x + 95, 118, 120, "#ffcb698c");
  }
  c.fillStyle = "#faf1d8";
  c.fillRect(553, 147, 394, 178);
  c.strokeStyle = "#1e3036";
  c.lineWidth = 7;
  c.strokeRect(553, 147, 394, 178);
  c.fillStyle = "#225a55";
  c.fillRect(554, 270, 392, 24);
  c.fillStyle = "#15272c";
  c.textAlign = "center";
  c.font = "bold 48px sans-serif";
  c.fillText(routes[route].kanji, 750, 208);
  c.font = "bold 29px sans-serif";
  c.fillText(routes[route].to.toUpperCase(), 750, 252);
  return c.canvas;
}

export type ViewState = {
  route: number;
  period: string;
  season: number;
  rain: boolean;
  snow: boolean;
  lamp: boolean;
  paused: boolean;
  speed: number;
  seconds: number;
};
export function scenery(
  v: Pick<ViewState, "period" | "rain" | "season" | "route">,
  invalidate: () => void,
) {
  const p =
    v.period === "Cozy night"
      ? palettes.night
      : v.period === "Golden hour"
        ? palettes.dusk
        : v.period === "Morning light"
          ? palettes.dawn
          : palettes.day;
  const station = platform(p, v.route);
  const layers: [HTMLCanvasElement, number][] = [];
  function buildLandscape() {
    layers.push(
      [sky(p, v.rain), 0],
      [ridge(p, v.route, false, v.season), 2],
      [ridge(p, v.route, true, v.season), 7],
      [town(p, v.route), 21],
    );
  }
  const night = p === palettes.night;
  const nightView = nightViews[v.route];
  const trees = !night || v.route === 1 ? trackside(p, v.route) : null;
  const photo = new Image();
  let panorama: HTMLCanvasElement | undefined;
  if (night) {
    photo.onload = () => {
      // Feather the two ends once, so the skyline loops without a hard seam.
      const w = Math.round((photo.naturalWidth * H) / photo.naturalHeight);
      const overlap = 58;
      const tile = layer(w - overlap, H);
      tile.drawImage(photo, 0, 0, w, H);
      const fade = tile.createLinearGradient(0, 0, overlap, 0);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(1, "black");
      tile.globalCompositeOperation = "destination-in";
      tile.fillStyle = fade;
      tile.fillRect(0, 0, w, H);
      tile.globalCompositeOperation = "destination-over";
      tile.drawImage(photo, overlap - w, 0, w, H);
      panorama = tile.canvas;
      invalidate();
    };
    photo.onerror = () => {
      buildLandscape();
      invalidate();
    };
    photo.src = nightView.image;
  } else buildLandscape();
  const rand = seeded(13);
  const drops = Array.from({ length: 630 }, () => ({
    x: rand() * 1500,
    y: rand() * H,
    r: rand() * 3 + 0.6,
    v: rand(),
  }));
  function paint(c: Brush, state: ViewState, t: number, distance: number) {
    const width = (c.canvas.width * H) / c.canvas.height;
    c.save();
    c.scale(c.canvas.height / H, c.canvas.height / H);
    function scroll(pic: HTMLCanvasElement, rate: number, offset = 0) {
      for (
        let x = -((offset + distance * rate) % pic.width);
        x < width;
        x += pic.width
      )
        c.drawImage(pic, x, 0);
    }
    if (panorama) {
      scroll(
        panorama,
        nightView.speed,
        Math.max(0, nightView.landmark - width * 0.45),
      );
      c.fillStyle = state.rain || state.snow ? "#14243747" : "#030f221f";
      c.fillRect(0, 0, width, H);
    } else {
      c.fillStyle = p[0];
      c.fillRect(0, 0, width, H);
      for (const [pic, rate] of layers)
        scroll(
          pic,
          rate,
          rate ? 0 : Math.max(0, 877 - width * (width < 700 ? 0.32 : 0.65)),
        );
    }
    const arrival = Math.max(0, 1 - state.seconds / 8);
    if (arrival < 0.15) {
      c.save();
      c.globalAlpha = 1 - arrival / 0.15;
      if (trees) scroll(trees, 182);
      // Near posts sweep past much faster than the skyline. Feather their
      // edges in the direction of travel to mimic a longer exposure.
      function post(x: number, y: number, radius: number) {
        const edge = c.createLinearGradient(x - radius, 0, x + radius, 0);
        edge.addColorStop(0, "transparent");
        edge.addColorStop(0.4, p[6] + "ec");
        edge.addColorStop(0.6, p[6] + "ec");
        edge.addColorStop(1, "transparent");
        c.fillStyle = edge;
        c.fillRect(x - radius, y, radius * 2, H - y);
      }
      const travel = distance * 625;
      const pole = width + 90 - (travel % (width + 1060));
      if (pole > -50 && pole < width + 50) post(pole, 0, 23);
      for (let x = -(travel % 320); x < width + 15; x += 320)
        post(x, 482 - (33 * x) / width, 15);
      for (let i = 0; i < 2; i++)
        stroke(c, 0, 482 + i * 37, width, 449 + i * 34, 8, p[6] + "ca");
      const cycle = distance % 84;
      if (cycle > 65 && cycle < 72) {
        c.globalAlpha *= Math.min(1, (cycle - 65) * 2, (72 - cycle) * 2);
        c.fillStyle = "#0a0f19";
        c.fillRect(0, 0, width, H);
        for (let j = 0; j < 4; j++) {
          const lamp = j * 610 - ((distance * 575) % 610);
          haze(c, lamp, 164, 129, "#ffb54e61");
          stroke(c, lamp - 23, 164, lamp + 23, 164, 5, "#ffd796");
        }
      }
      c.restore();
    }
    if (arrival > 0) {
      const length = Math.max(1500, width);
      c.drawImage(
        station,
        (width - length) / 2 + ((width + length) / 2) * (1 - arrival) ** 2,
        0,
        length,
        H,
      );
    }
    if (state.lamp) haze(c, width * 0.91, 165, 225, "#ffc27321");
    if (state.rain || state.snow) {
      for (const d of drops) {
        const x =
          ((d.x / 1500) * width + width - ((distance * d.v * 6) % width)) %
          width;
        const y = (d.y + t * (state.snow ? 68 : d.v > 0.75 ? 64 : 2) * d.v) % H;
        if (state.snow) {
          oval(c, x, y, d.r, d.r, "#fffaffaa");
          continue;
        }
        if (d.v > 0.75)
          stroke(c, x, y, x + 4, y - d.r * 7, d.r * 0.86, "#d3eaff34");
        oval(c, x, y, d.r, d.r * 1.32, "#06162e8c");
        oval(c, x, y + d.r * 0.57, d.r * 0.79, d.r * 0.58, "#d4e8ff75");
        oval(
          c,
          x - d.r * 0.35,
          y - d.r * 0.65,
          d.r * 0.39,
          d.r * 0.34,
          "#fff9eec5",
        );
      }
    }
    c.restore();
  }
  return {
    paint,
    dispose() {
      photo.onload = photo.onerror = null;
      for (const pic of [
        station,
        trees,
        panorama,
        ...layers.map(([pic]) => pic),
      ])
        if (pic) pic.width = pic.height = 0;
    },
  };
}
