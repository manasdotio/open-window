import { layer, oval, haze, seeded } from "./pondArt";
import type { Climate } from "./preferences";
export { layer, oval, haze, seeded };
export type Brush = CanvasRenderingContext2D;
export type Options = Climate & {
  period: string;
  rain: boolean;
  notify: (s: string) => void;
};
export type World = {
  draw: (t: number, dt: number) => void;
  touch?: (x: number, y: number, start: boolean) => void;
  action?: (key: string) => void;
};
export type Factory = (
  c: Brush,
  w: number,
  h: number,
  options: Options,
) => World;
export const tau = Math.PI * 2;
export function wash(c: Brush, w: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
export function grain(c: Brush, w: number, h: number, amount: number) {
  const image = c.getImageData(0, 0, w, h),
    data = image.data,
    rand = seeded(614);
  for (let i = 0; i < data.length; i += 4) {
    const tone = amount * (rand() + rand() - 1);
    for (let channel = 0; channel < 3; channel++) data[i + channel] += tone;
  }
  c.putImageData(image, 0, 0);
}
export function stroke(
  c: Brush,
  x: number,
  y: number,
  xx: number,
  yy: number,
  size: number,
  color: string,
) {
  c.strokeStyle = color;
  c.lineWidth = size;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.stroke();
}
export function cut(
  c: Brush,
  x: number,
  y: number,
  xx: number,
  yy: number,
  size: number,
) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  stroke(c, x, y, xx, yy, size, "black");
  c.restore();
}
export const palette = ["#f5baba", "#86b66f", "#df773c", "#dededd"];
