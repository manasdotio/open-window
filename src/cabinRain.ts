import * as T from "three";

// A height field fixed to the glass. One texel is about half a screen pixel
// in the initial view. Only the moving drops search for collisions.
const width = 1100,
  height = 800;
function wetGlass(rand: (n: number) => number) {
  // Red stores the curved surface, green the clear path left in the mist.
  const field = new Uint8Array(width * height * 2);
  const texture = new T.DataTexture(field, width, height, T.RGFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  let seed = 364;
  const random = () => rand(seed++);
  function bead(initial: boolean) {
    const r = random();
    // Large impacts run off quickly. The beads already on the pane at
    // startup skew smaller than the fresh drops that replenish them.
    const target = 0.8 + 3.6 * r ** 3 + 3.9 * r ** (initial ? 48 : 19);
    return {
      x: random() * width,
      y: random() * height,
      radius: initial ? target : 0,
      target,
      spread: 0.86 + random() * 0.28,
      lean: (random() - 0.5) * 0.38,
      speed: 0,
      phase: random() * 60,
      life: (initial ? 0 : 5) + random() * 28,
    };
  }
  const drops: ReturnType<typeof bead>[] = [];
  // Buckets are wider than two fully grown beads. A falling bead only
  // needs to check its column and the two neighbors.
  const columns = Array.from(
    { length: Math.ceil(width / 24) },
    () => [] as typeof drops,
  );
  const column = (x: number) =>
    Math.min(columns.length - 1, Math.max(0, Math.floor(x / 24)));
  // Leave a narrowing ribbon behind each sliding bead. Its height fades
  // independently, so a stopped drop still has a short-lived wet trail.
  const trails = Array.from({ length: 7600 }, () => ({
    x: 0,
    y: 0,
    r: 0,
    life: 0,
  }));
  let next = 0;
  function stamp(
    x: number,
    y: number,
    rx: number,
    ry: number,
    strength: number,
    lean = 0,
    taper = 0,
    cleared = 0,
  ) {
    const endY = Math.min(height - 1, Math.floor(y + ry));
    for (let j = Math.max(0, Math.ceil(y - ry)); j <= endY; j++) {
      const v = (j - y) / ry;
      const cap = 1 - v * v;
      const center = x + lean * rx * v;
      const half = rx * (1 - v * taper);
      const startX = Math.max(0, Math.ceil(center - half));
      const endX = Math.min(width - 1, Math.floor(center + half));
      for (let i = startX; i <= endX; i++) {
        const z = cap - ((i - center) / half) ** 2;
        if (z <= 0) continue;
        const index = (j * width + i) * 2;
        field[index] = Math.max(field[index], strength * z * (1.25 - 0.25 * z));
        if (cleared) field[index + 1] = Math.max(field[index + 1], cleared * z);
      }
    }
  }
  function step(dt: number) {
    for (const bucket of columns) bucket.length = 0;
    for (const d of drops) columns[column(d.x)].push(d);
    for (const d of drops) {
      d.life -= dt;
      d.radius = Math.min(d.target, d.radius + dt * 15);
      if (d.life < 0 && d.speed < 1) {
        d.target = Math.max(0, d.radius - dt * 2);
        if (d.target === 0) Object.assign(d, bead(false));
        continue;
      }
      // Surface tension pins small beads. Larger ones lurch, picking up
      // water along the way and losing a little of it to the trail.
      const grip =
        4.78 +
        0.86 * Math.sin(d.phase + d.y * 0.067) +
        0.36 * Math.sin(d.life * 2.2);
      const terminal = Math.min(290, Math.max(0, d.radius - grip) ** 1.6 * 36);
      d.speed += (terminal - d.speed) * (1 - Math.exp(-dt * 6));
      if (d.speed < 1) continue;
      const dy = dt * d.speed;
      const dx =
        dy *
        (0.14 * Math.sin(d.phase + d.y * 0.084) +
          0.067 * Math.sin(d.y * 0.31) +
          0.3 * d.lean);
      const count = Math.ceil(dy / 1.6);
      for (let k = 0; k < count; k++) {
        const mark = trails[next];
        next = (next + 1) % trails.length;
        mark.x = d.x + (dx * k) / count;
        mark.y = d.y - (dy * k) / count;
        mark.r = d.radius * (0.34 + 0.065 * Math.sin(mark.y * 0.42));
        mark.life = 1;
      }
      d.x += dx;
      d.y -= dy;
      d.target -= dy * 0.006;
      d.radius = Math.min(d.radius, d.target);
      if (d.y < -10) {
        Object.assign(d, bead(false));
        continue;
      }
      const bin = column(d.x);
      for (
        let i = Math.max(0, bin - 1);
        i <= Math.min(columns.length - 1, bin + 1);
        i++
      )
        for (const b of columns[i]) {
          if (b === d || b.radius <= 0) continue;
          const reach = d.radius + b.radius;
          if (Math.abs(b.x - d.x) > reach || Math.abs(b.y - d.y) > reach)
            continue;
          if ((b.x - d.x) ** 2 + (b.y - d.y) ** 2 > reach ** 2) continue;
          const volume = d.radius ** 3 + b.radius ** 3;
          d.x += ((b.x - d.x) * b.radius ** 3) / volume;
          d.radius = d.target = Math.min(10, Math.cbrt(volume));
          Object.assign(b, bead(false));
        }
    }
    for (const t of trails) t.life = Math.max(0, t.life - dt * 0.31);
  }
  function update(dt: number, intensity: number) {
    const count = [740, 1450, 2150][intensity];
    const initial = !drops.length;
    if (count === drops.length && !dt) return;
    if (drops.length > count) drops.length = count;
    while (drops.length < count) drops.push(bead(initial || !dt));
    if (initial) {
      for (let i = 0; i < 45; i++) step(1 / 60);
    }
    dt *= [0.72, 1, 1.18][intensity];
    // Bound travel per step so fast drops cannot skip over smaller ones.
    for (let left = dt; left > 0; left -= 1 / 60) step(Math.min(left, 1 / 60));
    field.fill(0);
    for (const t of trails) {
      if (t.life <= 0) continue;
      stamp(t.x, t.y, t.r * 2.8, 4, 0, 0, 0, 245 * t.life);
      // As the film drains it breaks up into tiny beads along the track.
      const residual = Math.max(0, Math.sin(t.y * 0.47 + t.x) * 0.48);
      stamp(
        t.x,
        t.y,
        t.r * (0.27 + 0.68 * t.life),
        2.7,
        110 * t.life * (t.life + residual),
      );
    }
    for (const d of drops) {
      const stretch = Math.min(0.63, d.speed / 340);
      const r = d.radius * 1.42;
      if (r < 0.5) continue;
      stamp(
        d.x,
        d.y,
        r * (1 - 0.18 * stretch) * d.spread,
        r * (1.07 + stretch),
        Math.min(250, 22 + r * 33),
        d.lean,
        0.1 + stretch * 0.65,
      );
    }
    texture.needsUpdate = true;
  }
  return { texture, update };
}

const fragmentShader = `
  uniform sampler2D viewMap,water;
  uniform vec2 resolution;
  uniform float time,wet,sash,night,rainfall;
  varying vec2 glassUV;

  float hash(vec2 v){
    vec3 p=fract(v.xyx*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  // Two depths of windblown rain in the air beyond the glass.
  float streaks(vec2 p,float speed){
    p.x-=p.y*.72;
    float col=floor(p.x);
    p.y+=hash(vec2(col,9.))+time*speed*(.8+.4*hash(vec2(col,4.)));
    vec2 id=floor(p),q=fract(p);
    float x=hash(id)*.8+.1;
    float line=1.-smoothstep(.0,.145,abs(q.x-x));
    return line*max(0.,1.-abs(q.y-.5)*(2.7+hash(id+12.)*3.))*smoothstep(.5,.98,hash(id+91.));
  }
  void main(){
    vec2 screen=gl_FragCoord.xy/resolution;
    vec2 p=glassUV;
    vec2 world=p*vec2(4.4,3.2)+vec2(-2.2,.39);
    bool middle=abs(world.x)<.86&&world.y<2.56;
    bool openPane=middle&&world.y<sash;
    if(middle)p.y-=(sash-.48)/3.2;
    vec2 texel=1./vec2(textureSize(water,0));
    vec2 film=texture2D(water,p).rg;
    float h=film.r;
    vec2 slope=vec2(
      texture2D(water,p+vec2(texel.x,0)).r-texture2D(water,p-vec2(texel.x,0)).r,
      texture2D(water,p+vec2(0,texel.y)).r-texture2D(water,p-vec2(0,texel.y)).r);
    float drops=smoothstep(.025,.22,h);
    float edge=min(min(abs(abs(world.x)-.86),abs(world.y-2.56)),min(2.15-abs(world.x),min(world.y-.44,3.54-world.y)));
    float fog=(.056+.19*exp(-max(edge,0.)*9.))*(1.-film.g)*(.45+.55*rainfall);
    vec3 clearView=texture2D(viewMap,screen).rgb;
    vec3 mist=textureLod(viewMap,screen,1.65+fog*4.-film.g*1.2).rgb;
    vec3 base=mix(mist,vec3(.38,.5,.61)*(1.-.68*night),fog);
    // The lens bends the sky into the bottom of the drop. The upper lip
    // reflects the darker ground, with a point of warm light from the room.
    vec2 scale=vec2(resolution.y/resolution.x,1.);
    vec3 normal=normalize(vec3(-slope*3.35,1.));
    vec3 lens=textureLod(viewMap,screen-normal.xy*scale*.17,.8).rgb;
    // Broad sky reflection below, tiny highlights toward the light strand.
    // Damping shallow normals keeps fine spray from glittering like snow.
    vec3 light=normalize(vec3((.46-p.x)*1.7,.79-p.y,.64));
    float glint=pow(max(0.,dot(normal,light)),46.)*smoothstep(.16,.63,h);
    float rim=smoothstep(.36,.88,-normal.y)*smoothstep(.04,.42,h);
    lens*=.86-.56*normal.y;
    lens+=vec3(.52,.68,.84)*(.43*rim+.02*h)+vec3(1.,.8,.49)*glint*.61;
    vec3 color=openPane?clearView:mix(base,lens,drops*.91);
    float rain=streaks(glassUV*vec2(74.,8.),4.6)+.55*streaks(glassUV*vec2(119.,13.),7.5);
    color+=vec3(.09,.125,.15)*rain*rainfall*(1.-.49*night);
    gl_FragColor=vec4(mix(clearView,color,wet),1.);
    #include <colorspace_fragment>
  }
`;

export function createCabinRain(
  scene: T.Scene,
  outside: T.Scene,
  rand: (n: number) => number,
) {
  const beads = wetGlass(rand);
  const view = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    colorSpace: T.SRGBColorSpace,
  });
  const uniforms = {
    viewMap: { value: view.texture },
    water: { value: beads.texture },
    resolution: { value: new T.Vector2() },
    wet: { value: 0 },
    rainfall: { value: 1 },
    sash: { value: 0 },
    time: { value: 0 },
    night: { value: 0 },
  };
  const pane = new T.Mesh(
    new T.PlaneGeometry(4.4, 3.2),
    new T.ShaderMaterial({
      uniforms,
      fragmentShader,
      vertexShader: `varying vec2 glassUV;
      void main(){glassUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    }),
  );
  pane.position.set(0, 1.99, -1.45);
  scene.add(pane);
  return {
    update(
      renderer: T.WebGLRenderer,
      camera: T.Camera,
      time: number,
      dt: number,
      wet: number,
      sash: number,
      night: boolean,
      intensity: number,
    ) {
      pane.visible = wet > 0;
      outside.visible = true;
      if (!pane.visible) return;
      beads.update(dt, intensity);
      uniforms.rainfall.value = [0.38, 1, 1.55][intensity];
      uniforms.wet.value = wet;
      uniforms.sash.value = sash;
      uniforms.night.value = Number(night);
      uniforms.time.value = time;
      const size = renderer.getDrawingBufferSize(uniforms.resolution.value);
      // Only the distant landscape is sampled through the misted glass.
      // Keep screen coordinates and the droplets at the full render size.
      const scale = import.meta.env.MODE === "extension" ? 0.75 : 1;
      view.setSize(
        Math.max(1, Math.round(size.x * scale)),
        Math.max(1, Math.round(size.y * scale)),
      );
      // Render only the valley into the refraction map. Everything inside
      // the cabin stays sharp and occludes the pane via the depth buffer.
      const shadows = renderer.shadowMap.needsUpdate;
      renderer.setRenderTarget(view);
      renderer.render(outside, camera);
      renderer.setRenderTarget(null);
      renderer.shadowMap.needsUpdate = shadows;
      outside.visible = false;
    },
    dispose() {
      view.dispose();
      beads.texture.dispose();
    },
  };
}
