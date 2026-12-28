type Brush = CanvasRenderingContext2D;

export function plaid(c: Brush) {
  c.fillStyle = "#af5040";
  c.fillRect(0, 0, 512, 352);
  // Wrap the two sets of woven stripes around the cushion's rounded edges.
  for (const vertical of [true, false]) {
    c.save();
    if (vertical) c.transform(0, 1, 1, 0, 0, 0);
    for (let x = -48; x < 512; x += 86) {
      c.fillStyle = "#4926416b";
      c.fillRect(x, 0, 32, 512);
      c.fillStyle = "#ffd589a8";
      c.fillRect(x + 15, 0, 2, 512);
      c.fillRect(x + 52, 0, 4, 512);
      c.fillRect(x + 61, 0, 1, 512);
    }
    c.fillStyle = "#ffddd428";
    for (let x = 0; x < 512; x += 3) c.fillRect(x, 0, 1, 512);
    c.restore();
  }
}

export function journalPage(
  c: Brush,
  left: boolean,
  rand: (n: number) => number,
) {
  const page = c.createLinearGradient(0, 0, 512, 0);
  page.addColorStop(0, left ? "#faf0cc" : "#c29e76");
  page.addColorStop(0.12, "#fff4cd");
  page.addColorStop(0.86, "#fff2d6");
  page.addColorStop(1, left ? "#c29e75" : "#f9edc9");
  c.fillStyle = page;
  c.fillRect(0, 0, 512, 688);
  c.lineWidth = 1.4;
  c.strokeStyle = "#b2bbb6";
  for (let y = 95; y < 640; y += 36) {
    c.beginPath();
    c.moveTo(42, y);
    c.lineTo(467, y);
    c.stroke();
  }
  c.lineWidth = 2.6;
  c.strokeStyle = "#625243";
  c.lineCap = "round";
  // Pen strokes grouped into short lines of cursive.
  for (let i = 0; i < (left ? 6 : 13); i++) {
    const y = 128 + i * 36;
    let x = 64;
    while (x < 367 - rand(68 + i) * 75) {
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 4 + rand(i + x) * 6; j++) {
        const rise = 5 + rand(i + j + x) ** 3 * 21;
        c.bezierCurveTo(x + 6, y - rise, x + 12, y - rise, x + 10, y);
        x += 10;
      }
      c.stroke();
      x += 18;
    }
  }
  if (!left) return;
  c.save();
  c.translate(183, 608);
  c.rotate(0.25);
  c.strokeStyle = "#3b6647";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(40, -93, 6, -236);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const sign = i % 2 ? 1 : -1;
    c.fillStyle = i % 2 ? "#638359" : "#7f9659";
    c.beginPath();
    c.ellipse(
      20 + sign * 34,
      -64 - i * 20,
      43,
      16,
      sign * -0.6,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  for (let i = 0; i < 8; i++) {
    c.fillStyle = "#c76845";
    c.beginPath();
    c.ellipse(
      9 + 27 * Math.cos(i * 0.785),
      -243 + 27 * Math.sin(i * 0.785),
      23,
      13,
      i * 0.785,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.fillStyle = "#94573a";
  c.beginPath();
  c.arc(9, -243, 17, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function clockDial(c: Brush) {
  const face = c.createRadialGradient(256, 256, 40, 256, 256, 254);
  face.addColorStop(0, "#ffefd0");
  face.addColorStop(0.89, "#f4d8af");
  face.addColorStop(1, "#b08d66");
  c.fillStyle = face;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.fillStyle = "#462c28";
  c.font = "bold 48px Georgia";
  c.textBaseline = "middle";
  c.textAlign = "center";
  for (let j = 1; j <= 60; j++) {
    const angle = (j * Math.PI) / 30;
    c.save();
    c.rotate(angle);
    c.fillRect(-1.5, -231, j % 5 ? 3 : 6, j % 5 ? 8 : 18);
    c.restore();
    if (j % 5 === 0)
      c.fillText(String(j / 5), Math.sin(angle) * 177, -Math.cos(angle) * 177);
  }
  c.lineWidth = 2;
  c.strokeStyle = "#986538";
  c.beginPath();
  c.arc(0, 0, 134, 0, Math.PI * 2);
  c.stroke();
}

export function mugGlaze(c: Brush, rand: (n: number) => number) {
  c.fillStyle = "#fff4d4";
  c.fillRect(0, 0, 768, 256);
  c.fillStyle = "#37796e";
  c.fillRect(0, 180, 768, 76);
  for (let i = 0; i < 19; i++) {
    const x = i * 42,
      y = 87 + rand(i) * 52;
    c.fillStyle = i % 2 ? "#568373" : "#37796e";
    for (let j = 0; j < 3; j++) {
      const tip = y + j * 16,
        spread = 9 + j * 6;
      c.beginPath();
      c.moveTo(x, tip);
      c.lineTo(x - spread, tip + 33);
      c.lineTo(x + spread, tip + 33);
      c.fill();
    }
    c.fillRect(x - 2, y + 57, 5, 40);
  }
  c.fillStyle = "#ab7646";
  c.fillRect(0, 9, 768, 4);
  c.fillRect(0, 231, 768, 4);
  for (let i = 0; i < 940; i++)
    c.fillRect(rand(i) * 768, rand(i + 83) * 256, 1.5, 1.5);
}

export function postcard(
  c: Brush,
  variant: number,
  rand: (n: number) => number,
) {
  c.fillStyle = "#fff4da";
  c.fillRect(0, 0, 360, 394);
  c.fillStyle = variant ? "#6a97ac" : "#df9b78";
  c.fillRect(15, 15, 330, 310);
  c.fillStyle = "#ffdf8c";
  c.beginPath();
  c.arc(variant ? 124 : 233, 105, 46, 0, 2 * Math.PI);
  c.fill();
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ["#767287", "#486473", "#2c464a"][i];
    c.beginPath();
    c.moveTo(15, 326);
    for (let x = 15; x <= 345; x += 5)
      c.lineTo(
        x,
        168 + i * 46 + Math.sin(x * 0.025 + i * 8 + variant) * 35 + rand(x) * 7,
      );
    c.lineTo(345, 326);
    c.fill();
  }
}
