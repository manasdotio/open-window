// Each impulse is (x, y, age in seconds, strength) in the surface's own plane.
const capacity = 20;
export class WaterTouch {
  readonly waves = new Float32Array(capacity * 4);
  count = 0;
  private x = 0;
  private y = 0;
  private last = -1;

  touch(x: number, y: number, time: number, start: boolean, force = 1) {
    const distance = Math.hypot(x - this.x, y - this.y);
    if (this.last < 0) start = true;
    if (!start && (distance < 6 || (distance < 16 && time - this.last < 0.043)))
      return;
    const steps = start ? 1 : Math.min(6, Math.ceil(distance / 20));
    for (let step = 1; step <= steps; step++) {
      if (this.count === capacity) {
        this.waves.copyWithin(0, 4);
        this.count--;
      }
      const k = 4 * this.count++;
      this.waves[k] = this.x + ((x - this.x) * step) / steps;
      this.waves[k + 1] = this.y + ((y - this.y) * step) / steps;
      this.waves[k + 2] = 0;
      this.waves[k + 3] = start ? force : force * 0.42;
    }
    this.x = x;
    this.y = y;
    this.last = time;
  }
  clear() {
    this.count = 0;
    this.last = -1;
  }
  advance(dt: number) {
    for (let i = 2; i < this.count * 4; i += 4) this.waves[i] += dt;
    let expired = 0;
    while (expired < this.count && this.waves[4 * expired + 2] > 2.3) expired++;
    if (expired) {
      this.waves.copyWithin(0, expired * 4);
      this.count -= expired;
    }
  }
}

// Longer waves spread ahead of the finer trailing ripples. Add slopes before
// refracting so crossing wakes can reinforce or cancel each other.
export const waveShader = `
 uniform vec4 impacts[${capacity}];
 uniform int impactCount;
 vec2 waveSlope(vec2 position){
   if(impactCount==0)return vec2(0.);
   vec2 drift=sin(position.yx*.055+position.xy*.018);
   vec2 slope=vec2(0.);
   for(int i=0;i<${capacity};i++){
     if(i>=impactCount)break;
     vec4 hit=impacts[i];
     float age=hit.z;
     vec2 delta=position-hit.xy;
     float d=length(delta);
     // The initial depression rebounds before the travelling crest clears it.
     vec2 radial=delta/max(d,1.);
     if(age<.42 && d<38.){
       float u=d/(8.+age*17.);
       float rebound=cos(23.*age)*exp(-age*6.)*(1.-smoothstep(.28,.42,age));
       slope-=radial*u*exp(-u*u*.65)*rebound*hit.w*2.2;
     }
     float crest=4.+age*122.;
     float spread=11.+age*29.;
     float q=d-crest+dot(drift,delta/max(d,1.))*min(1.6,age*2.);
     if(q>spread*1.7||q< -spread*2.4)continue;
     float envelope=exp(-q*q/(spread*spread)*1.22);
     float phase=q*(.313-.078*q/spread);
     float shape=cos(phase)*.84+.16*cos(phase*2.-.45);
     float attenuation=smoothstep(0.,.075,age)*(1.-smoothstep(.85,2.3,age))/(1.+age*1.65);
     slope+=delta/max(d,5.)*shape*envelope*attenuation*hit.w;
     // A weaker, delayed wave follows the water falling back into the cavity.
     float tail=(q+18.)/(8.+age*9.);
     slope-=radial*tail*exp(-tail*tail)*smoothstep(.12,.24,age)*attenuation*hit.w;
   }
   return slope;
 }
`;

// A single offscreen pass is shared by the two Canvas scenes. Only the
// submerged artwork is sampled. The banks and on-screen labels stay still.
function createLens() {
  const canvas =
    typeof document === "undefined"
      ? new OffscreenCanvas(1, 1)
      : document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  }) as WebGL2RenderingContext | null;
  if (!gl) return null;
  const program = gl.createProgram()!;
  function compile(type: number, code: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, "#version 300 es\n" + code);
    gl!.compileShader(shader);
    gl!.attachShader(program, shader);
    gl!.deleteShader(shader);
  }
  compile(
    gl.VERTEX_SHADER,
    `
   void main(){
      vec2 corner=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(corner,0.,1.);
   }`,
  );
  compile(
    gl.FRAGMENT_SHADER,
    `
   precision highp float;
   uniform sampler2D scene;
   uniform vec2 size;
   uniform vec2 extent;
   out vec4 result;
   ${waveShader}
   void main(){
     vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
     vec2 p=uv*extent;
     vec2 slope=waveSlope(p);
     float steep=length(slope);
     vec2 bend=slope*7.2/(1.+steep*1.12);
     vec3 color=texture(scene,uv+bend/extent).rgb;
     float light=dot(slope,vec2(-.47,-.88));
     float gleam=smoothstep(.27,.52,light)*(1.-smoothstep(.54,.94,light));
     color*=1.+min(light,0.)*.68;
     color=mix(color,vec3(.83,.966,1.),clamp(steep*.07+max(light,0.)*.32+gleam*.52,0.,.86));
     result=vec4(color,1.);
   }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const impacts = loc("impacts[0]"),
    count = loc("impactCount"),
    size = loc("size"),
    extent = loc("extent");
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
  for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
  gl.disable(gl.DITHER);
  canvas.addEventListener("webglcontextlost", () => {
    lens = null;
  });
  return (
    c: CanvasRenderingContext2D,
    touch: WaterTouch,
    w: number,
    h: number,
    scale: number,
  ) => {
    const source = c.canvas;
    if (canvas.width !== source.width || canvas.height !== source.height) {
      canvas.width = source.width;
      canvas.height = source.height;
    }
    // Bound the fragment pass and the copy back to the leading wave fronts.
    const sx = (canvas.width * scale) / w,
      sy = (canvas.height * scale) / h;
    let left = canvas.width,
      top = canvas.height,
      right = 0,
      bottom = 0;
    for (let k = 0; k < touch.count * 4; k += 4) {
      const x = touch.waves[k],
        y = touch.waves[k + 1],
        age = touch.waves[k + 2];
      const radius = 30 + 174 * age;
      left = Math.min(left, Math.floor((x - radius) * sx));
      right = Math.max(right, Math.ceil((x + radius) * sx));
      top = Math.min(top, Math.floor((y - radius) * sy));
      bottom = Math.max(bottom, Math.ceil((y + radius) * sy));
    }
    left = Math.max(0, left);
    top = Math.max(0, top);
    right = Math.min(canvas.width, right);
    bottom = Math.min(canvas.height, bottom);
    const width = right - left,
      height = bottom - top;
    if (width <= 0 || height <= 0) return;
    gl.viewport(left, canvas.height - bottom, width, height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(extent, w / scale, h / scale);
    gl.uniform1i(count, touch.count);
    gl.uniform4fv(impacts, touch.waves);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.save();
    c.resetTransform();
    c.globalAlpha = 1;
    c.drawImage(canvas, left, top, width, height, left, top, width, height);
    c.restore();
  };
}
let lens: ReturnType<typeof createLens> | undefined;
// Project a few beads above the surface, then let each landing leave a ring.
function drawDroplets(c: CanvasRenderingContext2D, touch: WaterTouch, scale: number) {
  c.save();
  c.scale(scale, scale);
  const { waves } = touch;
  for (let i = 0; i < touch.count * 4; i += 4) {
    const age = waves[i + 2];
    if (waves[i + 3] < 0.9 || age > 0.72) continue;
    const angle = waves[i] * 0.37 + waves[i + 1] * 0.21;
    for (let j = 0; j < 4; j++) {
      const a = angle + j * 2.4;
      const flight = 0.24 + j * 0.055;
      const t = Math.min(1, age / flight);
      const radius = (18 + 4 * j) * t;
      const x = waves[i] + Math.cos(a) * radius;
      const y = waves[i + 1] + Math.sin(a) * radius;
      const height = 480 * flight * flight * t * (1 - t);
      if (t < 1) {
        c.globalAlpha = 0.8;
        c.fillStyle = "#12485c";
        c.beginPath();
        c.arc(x, y - height, 1.7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#edffff";
        c.beginPath();
        c.arc(x - 0.4, y - height - 0.6, 1.1, 0, Math.PI * 2);
        c.fill();
      } else if (age - flight < 0.3) {
        const fade = (age - flight) / 0.3;
        c.globalAlpha = 0.48 * (1 - fade);
        c.strokeStyle = "#dcffff";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, 1 + 13 * fade, 0, Math.PI * 2);
        c.stroke();
      }
    }
  }
  c.restore();
}

export function refract(
  c: CanvasRenderingContext2D,
  touch: WaterTouch,
  w: number,
  h: number,
  scale: number,
) {
  if (!touch.count) return;
  if (lens === undefined) lens = createLens();
  if (lens) {
    lens(c, touch, w, h, scale);
    drawDroplets(c, touch, scale);
    return;
  }
  // Keep a shaded, dispersing wake on devices without WebGL.
  c.save();
  c.scale(scale, scale);
  for (let i = 0; i < touch.count * 4; i += 4) {
    const { waves } = touch,
      age = waves[i + 2];
    c.globalAlpha = waves[i + 3] * Math.exp(-age * 1.75);
    const r = 8 + age * 122;
    const g = c.createRadialGradient(
      waves[i],
      waves[i + 1],
      Math.max(0, r - 36),
      waves[i],
      waves[i + 1],
      r + 7,
    );
    for (const [offset, color] of [
      [0, "#ffffff00"],
      [0.23, "#c9faff47"],
      [0.37, "#072a4340"],
      [0.61, "#ffffff00"],
      [0.74, "#09293980"],
      [0.84, "#ecffffbd"],
      [1, "#ffffff00"],
    ] as const)
      g.addColorStop(offset, color);
    c.fillStyle = g;
    c.fillRect(waves[i] - r - 7, waves[i + 1] - r - 7, 2 * r + 14, 2 * r + 14);
  }
  c.restore();
  drawDroplets(c, touch, scale);
}
