import * as T from "three";

const skyFragment = `
 varying vec3 ray;
 uniform vec3 horizon;
 uniform vec3 top;
 uniform float time;
 uniform float night;
 uniform vec2 sun;
 uniform vec3 cloudLight;
 uniform float rain;
 uniform float flash;

 float hash(vec2 p){
   vec3 q=fract(p.xyx*.1031);
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 float clouds(vec2 p){
   return .52*noise(p)+.25*noise(p*2.1)+.14*noise(p*4.3)+.06*noise(p*9.)+.03*noise(p*18.);
 }
 void main(){
   vec3 view=normalize(ray);
   float altitude=view.y;
   float fade=smoothstep(-.09,.155,altitude);
   vec3 color=mix(horizon,top,fade);
   vec2 sky=view.xy;
   float clear=1.-rain;
   float d=distance(view,normalize(vec3(sun,-1.)));
   if(night>.5){
     // Scatter stars in sky coordinates so they stay put when the camera moves.
     vec2 cell=sky*92.;
     vec2 id=floor(cell);
     float seed=hash(id);
     vec2 offset=.15+.7*vec2(hash(id+21.),hash(id-19.));
     float r=length(fract(cell)-offset);
     float sparkle=.72+.28*sin(time*(.6+seed)+seed*110.);
     float star=1.-smoothstep(0.,.07+.13*pow(seed,18.),r);
     color+=vec3(.86,.92,1.)*star*step(.77,seed)*sparkle*clear;
     color+=vec3(.18,.32,.72)*(.22*exp(-d*14.)+.27*exp(-d*48.))*clear;
     float crescent=(1.-smoothstep(.031,.0325,d))*
       smoothstep(.027,.029,distance(view,normalize(vec3(sun+vec2(.013,.011),-1.))));
     color=mix(color,vec3(1.,.95,.76),crescent*clear);
   }else{
     color+=vec3(1.,.57,.21)*(.48*exp(-d*12.)+1.1*exp(-d*61.))*clear;
     color=mix(color,vec3(1.,.976,.84),(1.-smoothstep(.027,.0285,d))*clear);
   }
   vec2 uv=sky*vec2(5.2,24.)+vec2(time*.012,4.2);
   float n=clouds(uv);
   vec3 edge=mix(cloudLight,horizon,rain);
   vec3 cloud=mix(edge,mix(top,horizon,.28),smoothstep(.55,.72,n));
   float cover=smoothstep(.51,.61,n+.14*rain);
   color=mix(color,cloud,cover*(.64-.28*night+.3*rain));
   if(night>.5){
     float age=mod(time+22.,37.);
     vec2 trail=sky-vec2(-.24+.29*age,.112-.09*age);
     float streak=length(vec2(trail.x,trail.y+.31*trail.x)*vec2(11.,770.));
     color+=vec3(.75,.86,1.)*clear*max(0.,1.-streak)*smoothstep(0.,.18,age)*(1.-smoothstep(.76,1.16,age));
   }
   color+=flash*vec3(.35,.42,.62);
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`;

// Facets descend from the skyline at a slant, with broken snow along the peaks.
function alpineRidge(rand: (n: number) => number) {
  const vertices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i <= 600; i++) {
    const x = i * 0.14 - 42;
    const y =
      0.18 +
      Math.min(Math.abs(x + 2) * 0.23, 1.7) +
      0.56 * Math.sin(x * 0.9) +
      0.31 * Math.cos(x * 1.8) +
      0.14 * Math.sin(x * 4.6) +
      rand(i) * 0.16;
    const snow = Math.max(0, y - 0.95) * (0.18 + 0.55 * rand(i + 79));
    const shade = 0.78 + 0.065 * Math.sin(x * 3.2) + 0.16 * rand(i + 21);
    for (const [drop, light] of [
      [0, 1.65],
      [snow, 1.56],
      [snow, 1],
      [2, 0.98],
      [22, 0.8],
    ]) {
      vertices.push(x + drop * 0.38, y - drop, 0);
      const tint = drop >= 2 ? light : light * shade;
      colors.push(tint, tint, tint);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < 600; i++) {
    for (const j of [0, 2, 3]) {
      const a = i * 5 + j;
      indices.push(a, a + 1, a + 5, a + 5, a + 1, a + 6);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

// One irregular silhouette per tree, with all the branches batched into one mesh per ridge.
function pines(seed: number) {
  const vertices: number[] = [];
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function triangle(
    x: number,
    y: number,
    u: number,
    v: number,
    a: number,
    b: number,
  ) {
    vertices.push(x, y, 0, u, v, 0, a, b, 0);
  }
  triangle(-0.018, 0, 0.018, 0, 0, 1);
  for (let i = 0; i < 38; i++) {
    const y = 0.96 - i * 0.021;
    for (const side of [-1, 1]) {
      const width = side * (1 - y) * (0.105 + random() * 0.204);
      const drop = 0.018 + Math.abs(width) * 0.58;
      const tip = y - drop;
      triangle(0, y + 0.031, width, tip, 0, tip - 0.034);
      for (let j = 1; j <= 6; j++) {
        const f = j / 7;
        const x = width * f,
          h = y - drop * f;
        triangle(
          x,
          h + 0.008,
          x + width * 0.19,
          h - 0.015 - 0.059 * random(),
          x - width * 0.17,
          h - 0.03,
        );
      }
    }
  }
  return new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(vertices, 3),
  );
}

// Build the village in two batches so all lit panes can fade together at dusk.
function village(scene: T.Scene, softSpot: T.Texture) {
  const timber: T.Matrix4[] = [],
    tints: T.Color[] = [],
    windows: T.Matrix4[] = [];
  const roofs: number[] = [];
  const glow = new T.SpriteMaterial({
    map: softSpot,
    color: "#ff9b40",
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const smoke = new T.SpriteMaterial({
    map: softSpot,
    color: "#ecddcd",
    transparent: true,
    depthWrite: false,
  });
  const plumes: T.Sprite[][] = [];
  for (const [x, y, z, scale, yaw] of [
    [-5.2, -0.25, -7, 1.1, 0.32],
    [-2.25, -0.88, -8.6, 0.73, 0.32],
    [0.04, -0.6, -7.6, 0.86, -0.53],
    [2.41, -0.89, -9, 0.67, -0.34],
    [4.2, -0.27, -7.6, 1, 0.61],
  ]) {
    const house = new T.Group();
    house.position.set(x, y, z);
    house.rotation.y = yaw;
    house.scale.setScalar(scale);
    scene.add(house);
    house.updateMatrix();
    const part = new T.Object3D();
    function block(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      angle = 0,
    ) {
      part.position.set(x, y, z);
      part.scale.set(w, h, d);
      part.rotation.z = angle;
      part.updateMatrix();
      const matrix = part.matrix.clone().premultiply(house.matrix);
      if (color === "glass") windows.push(matrix);
      else {
        timber.push(matrix);
        tints.push(new T.Color(color));
      }
    }
    const beam = "#252437";
    block(0, -0.56, 0, 1.1, 1.65, 1.36, "#54404a");
    block(0, 0.26, 0, 0.778, 0.778, 1.357, "#65434a", Math.PI / 4);
    block(0, 0.256, 0.69, 1.13, 0.055, 0.04, beam);
    for (const side of [-1, 1]) {
      const angle = (-side * Math.PI) / 4;
      block(side * 0.34, 0.47, 0, 1, 0.096, 1.65, beam, angle);
      roofs.push(timber.length);
      block(
        side * 0.355,
        0.52,
        0,
        1,
        0.061,
        1.68,
        side === 1 ? "#51516a" : "#7c7483",
        angle,
      );
      block(side * 0.51, -0.31, 0.68, 0.068, 1.12, 0.04, beam);
      for (const depth of [-0.36, 0.29]) {
        block(side * 0.556, -0.04, depth, 0.025, 0.27, 0.22, "glass");
        block(side * 0.575, -0.04, depth, 0.02, 0.29, 0.026, beam);
      }
    }
    for (const [u, v, r] of [
      [-0.26, -0.046, 0.225],
      [0.26, -0.046, 0.225],
      [0, 0.467, 0.157],
    ]) {
      block(u, v, 0.69, r + 0.058, r * 1.29 + 0.056, 0.036, beam);
      block(u, v, 0.716, r, r * 1.29, 0.018, "glass");
      block(u, v, 0.735, r, 0.021, 0.017, beam);
      block(u, v, 0.735, 0.019, r * 1.29, 0.017, beam);
      const halo = new T.Sprite(glow);
      halo.position.set(u, v, 0.767);
      halo.scale.setScalar(r * 3.9);
      house.add(halo);
    }
    block(0.34, 0.673, -0.27, 0.142, 0.67, 0.17, "#3d3544");
    block(0.34, 1, -0.27, 0.19, 0.061, 0.21, beam);
    const chimney = new T.Group();
    chimney.position.set(0.34, 1, -0.27);
    house.add(chimney);
    plumes.push(
      Array.from({ length: 6 }, () => {
        const puff = new T.Sprite(smoke);
        chimney.add(puff);
        return puff;
      }),
    );
  }
  const cube = new T.BoxGeometry();
  function batch(matrices: T.Matrix4[]) {
    const mesh = new T.InstancedMesh(
      cube,
      new T.MeshBasicMaterial(),
      matrices.length,
    );
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    scene.add(mesh);
    return mesh;
  }
  const walls = batch(timber),
    lights = batch(windows);
  tints.forEach((color, i) => walls.setColorAt(i, color));
  let capped = false;
  const snowColor = new T.Color("#eff6ff");
  return (
    time: number,
    night: boolean,
    dusk: boolean,
    wet: number,
    snowy: boolean,
  ) => {
    if (snowy !== capped) {
      capped = snowy;
      roofs.forEach((i) => walls.setColorAt(i, capped ? snowColor : tints[i]));
      walls.instanceColor!.needsUpdate = true;
    }
    walls.material.color.set(night ? "#939bca" : dusk ? "#ffc6aa" : "#f3eef4");
    lights.material.color.set(night || dusk ? "#ffdb86" : "#e7b581");
    glow.opacity = night ? 0.69 : dusk ? 0.52 : 0.19;
    smoke.opacity = (night ? 0.13 : 0.24) * (1 - wet * 0.74);
    plumes.forEach((plume, i) =>
      plume.forEach((puff, j) => {
        const f = (time * 0.17 + i * 0.32 + j / plume.length) % 1;
        puff.position.set(
          f * f * 0.46 + 0.048 * Math.sin(10 * f + i - time),
          f * 0.94,
          0,
        );
        puff.scale.setScalar((0.17 + 0.52 * f) * Math.sin(Math.PI * f) ** 0.36);
      }),
    );
  };
}

function outdoorMotion(
  scene: T.Scene,
  rand: (n: number) => number,
  softSpot: T.Texture,
) {
  const positions = new T.BufferAttribute(new Float32Array(720 * 3), 3);
  const snow = new T.Points(
    new T.BufferGeometry().setAttribute("position", positions),
    new T.PointsMaterial({
      size: 0.085,
      map: softSpot,
      color: "#eef6ff",
      transparent: true,
      depthWrite: false,
    }),
  );
  snow.frustumCulled = false;
  scene.add(snow);
  const flock = new T.Group();
  const wing = new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.12, 0.04, 0, 0.32, -0.01, 0, 0.12, 0.04, 0, 0, 0, 0, 0.1,
        -0.03, 0,
      ],
      3,
    ),
  );
  const plumage = new T.MeshBasicMaterial({
    color: "#343547",
    side: T.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const bird = new T.Group();
    for (const side of [-1, 1]) {
      const feather = new T.Mesh(wing, plumage);
      feather.scale.x = side;
      bird.add(feather);
    }
    bird.position.set(-i * 0.63, (i % 2 ? 1 : -1) * i * 0.19, rand(i) * 1.6);
    flock.add(bird);
  }
  scene.add(flock);
  return (time: number, snowy: boolean, birds: boolean, still: boolean) => {
    snow.visible = snowy;
    if (snowy) {
      for (let i = 0; i < positions.count; i++) {
        const t = still ? 0 : time;
        positions.setXYZ(
          i,
          (rand(i) - 0.5) * 9 + 0.27 * Math.sin(t + i),
          4.4 - ((rand(i + 133) * 6 + t * (0.38 + rand(i + 61) * 0.62)) % 6),
          -1.9 - rand(i + 73) * 8,
        );
      }
      positions.needsUpdate = true;
    }
    const pass = (time + 35) % 44;
    flock.visible = birds && !still && pass < 14;
    if (!flock.visible) return;
    flock.position.set(
      -11 + pass * 1.65,
      1.59 + 0.26 * Math.sin(pass * 0.75),
      -15,
    );
    flock.children.forEach((bird, i) =>
      bird.children.forEach((wing) => {
        wing.rotation.z = wing.scale.x * (0.27 + 0.53 * Math.sin(time * 7 + i));
      }),
    );
  };
}

export function createCabinView(
  scene: T.Scene,
  rand: (n: number) => number,
  softSpot: T.Texture,
) {
  const updateVillage = village(scene, softSpot);
  const motion = outdoorMotion(scene, rand, softSpot);
  const uniforms = {
    sun: { value: new T.Vector2() },
    cloudLight: { value: new T.Color() },
    top: { value: new T.Color() },
    horizon: { value: new T.Color() },
    time: { value: 0 },
    night: { value: 0 },
    rain: { value: 0 },
    flash: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(56, 40, 32),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: skyFragment,
    }),
  );
  scene.add(sky);
  const palette = Array.from(
    { length: 6 },
    () => new T.MeshBasicMaterial({ side: T.DoubleSide }),
  );
  palette[0].vertexColors = true;
  const peaks = new T.Mesh(alpineRidge(rand), palette[0]);
  peaks.position.z = -24;
  scene.add(peaks);
  // High camera angles can see the valley floor below the window.
  const ground = new T.Mesh(new T.PlaneGeometry(84, 24, 1, 3), palette[4]);
  const terrain = ground.geometry.attributes.position;
  for (let i = 0; i < terrain.count; i++) {
    // Slope away beyond the houses to keep the distant ridges visible.
    terrain.setZ(i, Math.min(0, -4 - terrain.getY(i)) * 0.35);
  }
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -1.38, -13.7);
  scene.add(ground);
  for (let layer = 1; layer < 3; layer++) {
    const ridge = new T.Shape();
    ridge.moveTo(-42, -20);
    for (let i = 0; i <= 420; i++) {
      const x = i * 0.2 - 42;
      const peak =
        Math.sin(x * 0.44 + layer * 3.6) +
        0.59 * Math.sin(x * 0.82 + layer) +
        0.14 * Math.sin(x * 2.21) +
        0.12 * rand(i + layer);
      ridge.lineTo(x, 0.22 - layer * 0.68 + peak * 0.62 + Math.abs(x) * 0.085);
    }
    ridge.lineTo(42, -20);
    const mountain = new T.Mesh(new T.ShapeGeometry(ridge), palette[layer]);
    mountain.position.z = -24 + layer * 4;
    scene.add(mountain);
  }
  const dummy = new T.Object3D();
  const trees: T.InstancedMesh[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [87, 52, 41][layer];
    const spacing = [0.32, 0.54, 0.43][layer];
    const forest = new T.InstancedMesh(
      pines(174 + layer),
      palette[3 + layer],
      count,
    );
    for (let i = 0; i < count; i++) {
      const x = (i - count * 0.5) * spacing + rand(i + 64) * 0.31;
      const z = -13 + layer * 4.14 + rand(i) * 1.2;
      const y =
        -1.15 +
        Math.min(2.65, Math.abs(x + 0.5) * 0.53) +
        rand(i + layer * 45) * 1.08 -
        layer * 0.49 +
        (layer === 2 && Math.abs(x) > 0.87 ? 0.65 : 0);
      const height = (layer === 2 ? 1.65 : 3.44) + rand(i + 4) * 0.92;
      dummy.position.set(x, y - height, z);
      dummy.scale.set(height * (0.62 + rand(i) * 0.49), height, 1);
      dummy.rotation.z = (rand(i + 37) - 0.5) * 0.081;
      dummy.updateMatrix();
      forest.setMatrixAt(i, dummy.matrix);
      forest.setColorAt(i, new T.Color().setScalar(0.76 + rand(i + 31) * 0.42));
    }
    scene.add(forest);
    trees.push(forest);
  }
  let last = "";
  const stormSky = new T.Color(),
    stormHorizon = new T.Color();
  return (
    time: number,
    period: string,
    wet: number,
    season: number,
    snowy: boolean,
    flash: number,
    still: boolean,
  ) => {
    uniforms.flash.value = flash;
    uniforms.time.value = time;
    trees.forEach((m, i) => (m.rotation.z = 0.004 * Math.sin(time * 0.52 + i)));

    const night = period === "Cozy night",
      gold = period === "Golden hour",
      morning = period === "Morning light";
    updateVillage(time, night, gold, wet, snowy);
    motion(time, snowy, !night && wet < 0.4, still);
    const key = [period, wet, season, snowy].join(":");
    if (last === key) return;
    last = key;
    stormSky.set(night ? "#080f24" : "#394968");
    stormHorizon.set(night ? "#394773" : "#9baebc");
    uniforms.sun.value.set(
      morning ? -0.11 : -0.067,
      gold ? -0.008 : morning ? 0.023 : 0.038,
    );
    uniforms.top.value
      .set(
        night ? "#091537" : gold ? "#7656a2" : morning ? "#68abd5" : "#3986cc",
      )
      .lerp(stormSky, wet);
    uniforms.horizon.value
      .set(
        night ? "#6575ac" : gold ? "#ff9753" : morning ? "#ffd2aa" : "#ffefce",
      )
      .lerp(stormHorizon, wet);
    uniforms.cloudLight.value.set(
      night ? "#6982be" : gold ? "#ffb488" : "#fff3df",
    );
    uniforms.night.value = Number(night);
    uniforms.rain.value = wet;
    const shades = night
      ? ["#535d92", "#384779", "#283760", "#21335a", "#162746", "#0d1931"]
      : gold
        ? ["#d58982", "#ae747e", "#896278", "#634e67", "#433c52", "#282a40"]
        : ["#9caebe", "#8299ab", "#628698", "#477572", "#27565a", "#143939"];
    const seasonal = snowy
      ? ["#c2d8ef", "#9ab1cd", "#718fab"]
      : [
          ["#759972", "#446f57", "#244437"],
          ["#477572", "#27565a", "#143939"],
          ["#b77953", "#975439", "#64362f"],
          ["#64839b", "#455d71", "#24394a"],
        ][season];
    const tint = new T.Color();
    for (let i = 0; i < 3; i++)
      palette[i + 3].color
        .set(shades[i + 3])
        .lerp(
          tint.set(seasonal[i]).multiplyScalar(night ? 0.17 : gold ? 0.55 : 1),
          night || gold ? 0.54 : 1,
        )
        .lerp(stormHorizon, wet * (0.23 - i * 0.06));
    palette
      .slice(0, 3)
      .forEach((mat, i) =>
        mat.color.set(shades[i]).lerp(stormHorizon, wet * (0.42 - i * 0.06)),
      );
  };
}
