import * as T from "three";
import { WaterTouch, waveShader } from "./waterTouch";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

const waterUnits = 78;
const surface = {
  name: "Current",
  uniforms: {
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    color: { value: null },
    time: { value: 0 },
    storm: { value: 0 },
    clarity: { value: 0.85 },
    nightfall: { value: 0 },
    warmth: { value: 0 },
    lamps: { value: 0 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 reflection;
    varying vec3 world;
    void main(){
      reflection=textureMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time,storm,clarity,nightfall,warmth,lamps;
    ${waveShader}
    varying vec4 reflection;
    varying vec3 world;
    float hash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      // Match the meandering bank and the two inner piers of the bridge.
      float bank=2.97+.129*abs(world.z)+.56*sin(world.z*.74+sign(world.x));
      float channel=smoothstep(.1,1.75,bank-abs(world.x));
      vec2 pier=vec2(abs(world.x)-2.4,world.z+14.);
      float wakeWidth=.22+max(pier.y,0.)*.13;
      float eddy=exp(-abs(pier.x)/wakeWidth-max(pier.y,0.)*.28)*smoothstep(-.45,.55,pier.y);
      vec2 flow=world.xz-vec2(.025,.34)*time;
      flow.x+=.105*sin(world.z*1.8-time*.55)+eddy*sin(pier.y*6.-time*3.)*.3;
      flow.y+=.12*sin(world.x*3.2+world.z*.4-time*.32);
      float swell=noise(flow*vec2(1.45,4.2)+.13*time);
      float wave=noise(flow*vec2(3.,14.)+swell*1.35);
      float ripple=noise(flow*vec2(6.,23.)-wave*.89);
      float chop=(.76+.24*channel+.65*eddy)*(1.-.78*smoothstep(.42,2.,fwidth(world.z)*14.));
      float nearView=clamp(6./distance(world,cameraPosition),.2,1.);
      vec2 offset=vec2((swell-.5)*.023,(swell-.5)*.029+(wave-.5)*.054+(ripple-.5)*.024);
      vec2 slope=waveSlope(world.xz*${waterUnits.toFixed(1)});
      offset*=chop;
      offset+=vec2(.038,-.074)*slope;
      vec2 uv=reflection.xy/reflection.w+nearView*offset*(1.+.45*storm);
      vec3 mirror=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
      float depth=smoothstep(.13,.66,normalize(cameraPosition-world).y);
      // Shallow water picks up the bed colour. Shadows soften away from the bridge.
      vec3 bed=mix(vec3(.009,.069,.093),vec3(.014,.23,.219),depth);
      bed*=1.-nightfall*.81;
      vec3 col=mix(mirror*vec3(.85,.94,.98),bed,.16+depth*.58);
      col=mix(bed,col,.22+clarity*.78);
      float bridge=1.-smoothstep(.45,2.1,abs(pier.y-.38));
      col*= (.63+.37*channel)*(1.-.45*bridge)*(1.-.22*eddy);
      vec3 sight=normalize(world-cameraPosition);
      float beam=exp(-abs(sight.x+.149)*15.);
      float glitter=smoothstep(.59,.86,wave*.6+ripple*.4)*chop;
      vec3 rays=mix(vec3(1.,.93,.68),vec3(1.,.49,.16),warmth);
      col+=rays*beam*(.038+glitter*1.32)*(1.-storm)*channel*(1.-.92*nightfall);
      col+=vec3(.25,.42,.44)*glitter*(.12+.48*eddy)*nearView;
      // Broken copper trails below the bridge lamps in evening light.
      float lampX=13.26*sight.x/max(.1,-sight.z)+.24*(swell-.5);
      float stripe=abs(mod(lampX+1.2,2.4)-1.2);
      float pool=exp(-stripe*5.-abs(world.z+8.)*.41);
      col+=vec3(.91,.37,.078)*pool*lamps*(.09+glitter*1.65)*(nightfall+warmth*.5);
      float sunward=dot(slope,vec2(-.37,-.93));
      col*=1.+min(sunward,0.)*.62;
      col+=vec3(.57,.76,.77)*(length(slope)*.12+max(sunward,0.)*.48+smoothstep(.2,.66,sunward)*.6);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
};

type Vec = [number, number, number];
const tau = Math.PI * 2;
export function createValley(scene: T.Scene) {
  let seed = 5867;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const pick = (colors: string[]) =>
    colors[Math.floor(random() * colors.length)];
  const time = { value: 0 },
    light = { value: 1 },
    storm = { value: 0 };
  const sun = { value: new T.Color() },
    horizon = { value: new T.Color() },
    zenith = { value: new T.Color() };
  // Two thin layers of low mist catch the light at different distances.
  const dawn = { value: 0 };
  const wisps = [-10, -18].map((z, index) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(14, 1.6),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time, dawn, horizon, phase: { value: index * 8.5 } },
        vertexShader: `varying vec2 p;
        void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 p;
        uniform float time,dawn,phase;
        uniform vec3 horizon;
        void main(){
          float x=p.x*12.+phase-time*.08;
          float drift=.09*sin(x)+.046*sin(x*2.8+time*.17);
          float height=(p.y-.35-drift)*5.;
          float fade=smoothstep(0.,.25,p.x)*smoothstep(0.,.25,1.-p.x);
          float density=.24+.09*sin(x*1.6)+.05*cos(x*3.7+p.y*3.);
          gl_FragColor=vec4(mix(horizon,vec3(1.),.32),dawn*fade*density*exp(-height*height));
          #include <colorspace_fragment>
        }`,
      }),
    );
    mesh.position.set(0, -0.55, z);
    scene.add(mesh);
    return mesh;
  });
  const sky = new T.Mesh(
    new T.SphereGeometry(83, 56, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time, storm, horizon, zenith, sun },
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
     varying vec3 v;
     uniform vec3 horizon,zenith,sun;
     uniform float storm,time;
     float hash(vec2 p){return fract(sin(dot(p,vec2(48.3,228.1)))*14537.84);}
     float noise(vec2 p){
       vec2 i=floor(p),f=fract(p);
       f=f*f*(3.-2.*f);
       return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
     }
     float clouds(vec2 p){
       return .55*noise(p)+.26*noise(p*2.1)+.124*noise(p*4.3)+.06*noise(p*9.1)+.035*noise(p*18.4);
     }
     void main(){
       vec3 ray=normalize(v);
       float altitude=max(0.,ray.y);
       vec3 color=mix(horizon,zenith,smoothstep(.028,.46,altitude));
       vec2 p=ray.xy*vec2(4.,10.)+vec2(.013*time,1.7);
       float cloud=clouds(p)+.03*noise(p*33.)-.26*altitude;
       float edge=clouds(p+vec2(.017,.062));
       vec3 shade=mix(horizon,zenith,.53);
       vec3 rim=mix(horizon,vec3(1.,.88,.63),.43);
       vec3 cloudColor=mix(rim,shade,smoothstep(.53,.605,edge));
       color=mix(color,cloudColor,smoothstep(.505,.515,cloud)*.78);
       float d=distance(ray,normalize(vec3(-.149,.238,-1.)));
       color+=sun*(.32*exp(-d*7.)+.42*exp(-d*25.));
       color=mix(color,vec3(1.,.944,.769),(1.-smoothstep(.041,.0425,d))*(1.-storm));
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
     }`,
    }),
  );
  scene.add(sky);
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 540 }, () => [
          (random() - 0.5) * 130,
          random() * 39,
          -58,
        ]).flat(),
        3,
      ),
    ),
    new T.PointsMaterial({ color: "#fff7da", size: 0.072, fog: false }),
  );
  scene.add(stars);
  const fog = new T.FogExp2("#d5a1ae", 0.023);
  scene.fog = fog;
  const water = new Reflector(new T.PlaneGeometry(70, 82), {
    textureWidth: 1000,
    textureHeight: 640,
    shader: surface,
    multisample: 0,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -1.4, -23);
  scene.add(water);
  const waterState = (water.material as T.ShaderMaterial).uniforms;
  const wake = new WaterTouch();
  waterState.impacts = { value: wake.waves };
  waterState.impactCount = { value: 0 };
  const dummy = new T.Object3D();
  const stone = new T.DodecahedronGeometry(1),
    beam = new T.BoxGeometry(),
    branch = new T.CylinderGeometry(0.66, 1, 1, 8);
  const blade = new T.ConeGeometry(1, 1, 4),
    flower = new T.IcosahedronGeometry(1);
  const leaf = new T.PlaneGeometry(),
    blossom = new T.PlaneGeometry(),
    lamp = new T.CylinderGeometry(1, 1, 1, 12);
  type Batch = { transform: T.Matrix4; color: T.Color };
  const batches = new Map<T.BufferGeometry, Batch[]>();
  function place(
    shape: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    tilt = 0,
    roll = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(tilt, angle, roll);
    if (!batches.has(shape)) batches.set(shape, []);
    dummy.updateMatrix();
    batches
      .get(shape)!
      .push({ transform: dummy.matrix.clone(), color: new T.Color(color) });
  }
  function twig(from: Vec, to: Vec, radius: number) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    dummy.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    const { x, y, z } = dummy.rotation;
    place(
      branch,
      "#432941",
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
      radius,
      a.distanceTo(b) * 1.16,
      radius,
      y,
      x,
      z,
    );
  }
  // Build a non-repeating edge of hand-sized leaves for each swaying crown.
  function foliageMask(pink: boolean) {
    const texture = document.createElement("canvas");
    texture.width = texture.height = 256;
    const ctx = texture.getContext("2d")!;
    for (let i = 0; i < 1350; i++) {
      const a = random() * tau,
        r =
          Math.sqrt(random()) *
          (95 + 13 * Math.sin(a * 5) + 8 * Math.sin(a * 9));
      const x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r;
      const highlight = y + 0.3 * x + random() * 55;
      ctx.fillStyle =
        highlight < 146
          ? "white"
          : highlight < 205
            ? "#dbdbea"
            : highlight < 268
              ? "#aaa5c8"
              : "#7778a5";
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        3 + random() * 6,
        pink ? 4.7 : 2.8,
        random() * 3,
        0,
        tau,
      );
      ctx.fill();
    }
    const map = new T.CanvasTexture(texture);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const leaves = foliageMask(false),
    flowers = foliageMask(true);
  function canopy(x: number, y: number, z: number, r: number, pink = false) {
    const colors = pink
      ? ["#ffa2bb", "#f38da9", "#ffd0cd", "#ffb9bf"]
      : ["#489883", "#57a77e", "#388b7a", "#84b067"];
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      const size = r * (0.75 + random() * 0.63);
      place(
        pink ? blossom : leaf,
        pick(colors),
        x + Math.cos(a) * r * 0.53,
        y + Math.sin(a) * r * 0.29,
        z + random() * 0.73 * r,
        size * 1.46,
        size,
        1,
        random() * 0.55 - 0.27,
        0,
        random() * 0.63 - 0.315,
      );
    }
  }
  // Irregular ridgelines recede into the haze behind the crossing.
  for (let j = 0; j < 4; j++) {
    const pts: number[] = [];
    function ridge(x: number) {
      return (
        1.67 -
        j * 0.79 +
        Math.abs(x) * 0.237 +
        Math.sin(x * 0.27 + j * 2.62) * 1.36 +
        Math.sin(x * 0.74 + j) * 0.38 +
        random() * 0.24
      );
    }
    let y = ridge(-74);
    for (let i = -148; i < 148; i++) {
      const x = i * 0.5,
        n = ridge(x + 0.5);
      pts.push(
        x,
        -6,
        0,
        x,
        y,
        0,
        x + 0.5,
        n,
        0,
        x,
        -6,
        0,
        x + 0.5,
        n,
        0,
        x + 0.5,
        -6,
        0,
      );
      y = n;
    }
    const ridgeMesh = new T.Mesh(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(pts, 3),
      ),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        color: ["#806993", "#5b6289", "#425c7f", "#2b5263"][j],
      }),
    );
    ridgeMesh.position.z = -54 + j * 9;
    scene.add(ridgeMesh);
  }
  const stones = ["#52617b", "#36445b", "#69717d", "#52697c"];
  const grasses = ["#a6bf61", "#597c59", "#57936a", "#9cb860"];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 69; i++) {
      const z = -1.2 - i * 0.49;
      const edge =
        side * (2.97 + 0.129 * Math.abs(z) + 0.56 * Math.sin(z * 0.74 + side));
      const nearBridge = Math.abs(z + 14) < 1.26;
      place(stone, "#3e6a53", edge + side * 3.9, -1.84, z, 4.21, 1.82, 1.5);
      for (let j = 0; j < 4; j++) {
        const x = edge + side * (random() - 0.64),
          sz = 0.13 + 0.51 * random();
        place(
          stone,
          pick(stones),
          x,
          -1.36,
          z + random() * 0.5,
          sz,
          sz * 0.78,
          sz * 0.84,
          random() * tau,
        );
        place(
          stone,
          pick(grasses),
          x,
          -1.36 + sz * 0.41,
          z + random() * 0.034,
          sz * 0.83,
          sz * 0.44,
          sz * 0.72,
          random(),
        );
      }
      if (z > -17) {
        for (let k = 0; k < 32; k++) {
          const x = edge + side * (random() * 0.91 - 0.1),
            h = 0.14 + random() * 0.56;
          place(
            blade,
            pick(grasses),
            x,
            -1.04 + h * 0.21,
            z + random() * 0.37,
            0.036,
            h,
            0.044,
            random() * tau,
            0,
            random() - 0.5,
          );
          if (k % 5 === 0)
            place(
              flower,
              pick(["#ffe98c", "#ffb2a2", "#fffcdc", "#caaaff"]),
              x,
              -1.04 + h * 0.67,
              z,
              0.043,
              0.05,
              0.048,
            );
        }
      }
      if (i % 2 === 0 && !nearBridge) {
        const x = edge + side * (random() * 2.25 + 0.86);
        const size = 1 + random() * 1.32;
        const high = 1.22 + random() * 3.12;
        twig([x, -1.1, z], [x + 0.13, high, z], 0.142);
        canopy(x, high, z, size);
        canopy(edge + side * 0.95, -0.04, z, 1.02);
      }
    }
  }
  // A large flowering cherry leans over the near bank.
  const fork: Vec = [-3.18, 1.11, -4.78];
  twig([-3.8, -1.48, -5.14], [-3.65, 0.18, -4.85], 0.364);
  twig([-3.65, 0.18, -4.85], fork, 0.272);
  for (let i = 0; i < 8; i++) {
    const end: Vec = [
      -3.92 + i * 0.362,
      1.52 + random() * 0.94,
      -4.82 + random() * 0.78,
    ];
    const mid: Vec = [(fork[0] + end[0]) * 0.5, 1.16 + random() * 0.37, -4.67];
    twig(fork, mid, 0.087);
    twig(mid, end, 0.059);
    for (let j = 0; j < 4; j++) {
      const tip: Vec = [
        end[0] + random() * 0.95 - 0.47,
        end[1] + random() * 0.78 - 0.39,
        end[2] + random() * 0.59,
      ];
      twig(end, tip, 0.028);
      canopy(...tip, 0.38 + random() * 0.41, true);
    }
  }
  canopy(-3.25, 0.74, -5.3, 0.76, true);
  canopy(5.7, 2.52, -9.9, 1.77, true);
  // Layered stepped shading, with fine dark contours on the hard surfaces.
  const pad = new T.CylinderGeometry(1, 1, 1, 24, 1, false, 0, tau - 0.39);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 19; i++) {
      const z = -3.25 - random() * 1.92;
      const x = (1.29 + random() * 1.62) * side;
      const r = 0.068 + random() * 0.158;
      place(
        pad,
        pick(["#559781", "#6ba889", "#4b9388"]),
        x,
        -1.384 + i * 0.0005,
        z,
        r,
        0.012,
        r,
        random() * tau,
      );
      if (i % 6 === 0) {
        for (let j = 0; j < 9; j++) {
          const a = (j * tau) / 9;
          place(
            flower,
            j % 2 ? "#ffb1b7" : "#fff2e3",
            x + 0.066 * Math.sin(a),
            -1.33,
            z + 0.066 * Math.cos(a),
            0.037,
            0.031,
            0.089,
            a,
            -0.5,
          );
        }
        place(flower, "#ffcd65", x, -1.303, z, 0.056, 0.032, 0.056);
      }
    }
  }
  const toon = new T.MeshLambertMaterial({ flatShading: true });
  const direct = new T.DirectionalLight("#ffdd98", 2.15);
  direct.position.set(-5, 8, 1);
  const ambient = new T.HemisphereLight("#e9efff", "#a79ab7", 1.4);
  scene.add(direct, ambient);
  toon.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
     float lightBand=dot(normal,normalize(vec3(-.59,.84,.14)));
     float bands=lightBand>.52?1.14:lightBand>.03?.91:.8;
     outgoingLight*=bands;
     if(abs(normal.z)<.19) outgoingLight*=.38;
     #include <opaque_fragment>
   `,
    );
  };
  const ink = "#282638";
  // Iron girder bridge, narrow handrails and warm paper lanterns.
  const bridgeZ = -14;
  for (const z of [bridgeZ - 0.68, bridgeZ + 0.68]) {
    place(beam, ink, 0, -0.47, z, 15, 0.41, 0.16);
    place(beam, "#a74636", 0, -0.275, z, 15, 0.105, 0.22);
    place(beam, "#c05c3f", 0, 0.165, z, 15, 0.069, 0.075);
    place(beam, ink, 0, 0.209, z, 15, 0.024, 0.086);
    place(beam, "#a34438", 0, -0.02, z, 15, 0.04, 0.05);
    for (let i = -24; i <= 24; i++) {
      const x = i * 0.29;
      place(beam, "#9b4236", x, -0.048, z, 0.043, 0.46, 0.048);
      place(beam, "#47354a", x, -0.49, z + 0.095, 0.048, 0.32, 0.035);
    }
  }
  place(beam, "#625165", 0, -0.36, bridgeZ, 15, 0.19, 1.39);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const bloom = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  bloom.addColorStop(0, "white");
  bloom.addColorStop(0.21, "#ffba6388");
  bloom.addColorStop(1, "#ff984000");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 96, 96);
  const glowMap = new T.CanvasTexture(canvas);
  const glow = new T.SpriteMaterial({
    color: "#ffb559",
    map: glowMap,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) {
    if (x !== 0) place(beam, "#4e4654", x, -1.2, bridgeZ, 0.34, 1.25, 1.1);
    place(beam, ink, x, 0.015, -13.26, 0.097, 0.67, 0.098);
    place(lamp, "#ffcb76", x, 0.485, -13.26, 0.131, 0.294, 0.131);
    for (const y of [0.323, 0.64])
      place(beam, ink, x, y, -13.26, 0.267, 0.046, 0.267);
    const halo = new T.Sprite(glow);
    halo.position.set(x, 0.479, -13.105);
    halo.scale.setScalar(1.05);
    scene.add(halo);
  }
  // Utility poles and slack overhead lines.
  for (let i = -4; i <= 3; i++) {
    const x = i * 6.4 + 3.67;
    place(beam, ink, x, 0.83, -14.81, 0.078, 3.05, 0.08);
    place(beam, ink, x, 2.14, -14.46, 0.055, 0.06, 1.22);
    place(beam, ink, x, 1.89, -14, 0.025, 0.52, 0.025);
    place(beam, ink, x + 3.2, 1.64, -14, 6.42, 0.018, 0.018);
    for (const z of [-14.9, -14.17]) {
      const path = new T.QuadraticBezierCurve3(
        new T.Vector3(x, 2.25, z),
        new T.Vector3(x + 3.2, 1.83, z),
        new T.Vector3(x + 6.4, 2.25, z),
      );
      scene.add(
        new T.Mesh(
          new T.TubeGeometry(path, 18, 0.009, 4),
          new T.MeshBasicMaterial({ color: ink }),
        ),
      );
    }
  }
  const lampMaterial = new T.MeshBasicMaterial();
  const foliage: T.MeshBasicMaterial[] = [];
  const land: T.InstancedMesh[] = [];
  function instances(
    geometry: T.BufferGeometry,
    material: T.Material,
    batch: Batch[],
  ) {
    const mesh = new T.InstancedMesh(geometry, material, batch.length);
    batch.forEach(({ transform, color }, i) => {
      mesh.setMatrixAt(i, transform);
      mesh.setColorAt(i, color);
    });
    return mesh;
  }
  for (const [geometry, batch] of batches) {
    let material: T.Material = toon;
    if (geometry === lamp) material = lampMaterial;
    if (geometry === leaf || geometry === blossom) {
      const crown = new T.MeshBasicMaterial({
        map: geometry === leaf ? leaves : flowers,
        alphaTest: 0.48,
        side: T.DoubleSide,
      });
      crown.onBeforeCompile = (shader) => {
        shader.uniforms.time = time;
        shader.vertexShader =
          "uniform float time;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `
         #include <begin_vertex>
         vec3 origin=instanceMatrix[3].xyz;
         transformed.x+=.021*sin(time*1.36+origin.z+origin.x*1.73)*uv.y;
         transformed.y+=.014*sin(time*1.6+origin.x+uv.x*2.);
       `,
          );
      };
      foliage.push(crown);
      material = crown;
    }
    const mesh = instances(geometry, material, batch);
    if (geometry === leaf || geometry === blossom || geometry === stone)
      land.push(mesh);
    scene.add(mesh);
  }
  batches.clear();

  const train = new T.Group();
  scene.add(train);
  const windowMaterial = new T.MeshBasicMaterial({ color: "#ffe0a1" });
  const carriage: Batch[] = [],
    windows: Batch[] = [];
  function carriagePart(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: string | typeof windowMaterial,
    roll = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, 0, roll);
    dummy.updateMatrix();
    const batch = typeof paint === "string" ? carriage : windows;
    batch.push({
      transform: dummy.matrix.clone(),
      color: new T.Color(typeof paint === "string" ? paint : "white"),
    });
  }
  for (const x of [-1.85, 1.85]) {
    for (let i = 0; i < 2; i++) {
      carriagePart(
        x - 0.18,
        1.31 + i * 0.32,
        0,
        0.045,
        0.5,
        0.045,
        ink,
        i === 0 ? 0.86 : -0.86,
      );
    }
    carriagePart(x, 1.64, 0, 0.33, 0.045, 0.36, ink);
  }
  const red = "#ba473b";
  carriagePart(0, 0.395, 0, 4.91, 1.07, 0.99, ink);
  carriagePart(0, 0.409, 0, 4.86, 1.034, 1.01, "#ffe1ad");
  carriagePart(0, 0.115, 0, 4.865, 0.492, 1.022, red);
  carriagePart(0, 0.944, 0, 4.91, 0.088, 1.047, ink);
  carriagePart(0, 0.851, 0.524, 4.72, 0.045, 0.021, red);
  carriagePart(0, 1, 0, 4.73, 0.08, 0.94, "#626274");
  for (const x of [-2.286, 2.286]) {
    carriagePart(x, 0.526, 0.549, 0.188, 0.811, 0.018, ink);
    carriagePart(x, 0.523, 0.569, 0.141, 0.775, 0.017, red);
    carriagePart(x, 0.645, 0.58, 0.099, 0.382, 0.018, windowMaterial);
    carriagePart(x, 0.256, 0.59, 0.093, 0.071, 0.022, "#ffe3a7");
  }
  carriagePart(0, 0.323, 0, 4.88, 0.043, 1.036, "#ffbd6e");
  for (const x of [-1.56, 1.56]) {
    carriagePart(x, 1.071, 0, 0.74, 0.082, 0.57, "#454156");
    carriagePart(x, -0.141, 0, 0.82, 0.17, 0.87, ink);
  }
  for (let i = -4; i <= 4; i++) {
    const x = 0.474 * i;
    if (Math.abs(i) === 3) {
      carriagePart(x, 0.384, 0.529, 0.395, 0.993, 0.028, ink);
      carriagePart(x, 0.384, 0.549, 0.362, 0.953, 0.023, "#953935");
    }
    carriagePart(x, 0.62, 0.569, 0.343, 0.441, 0.028, ink);
    carriagePart(x, 0.62, 0.59, 0.295, 0.388, 0.019, windowMaterial);
    carriagePart(x, 0.715, 0.609, 0.297, 0.021, 0.013, "#7c4b3c");
    if (i === 0 || Math.abs(i) === 4) {
      carriagePart(x, 0.489, 0.612, 0.093, 0.141, 0.012, "#5f4147");
      const passenger = new T.Mesh(
        new T.SphereGeometry(0.061, 12, 8),
        new T.MeshBasicMaterial({ color: "#5f4147" }),
      );
      passenger.position.set(x, 0.59, 0.617);
      train.add(passenger);
    }
  }
  // Keep the lit windows independent of the carriage paint.
  train.add(
    instances(beam, new T.MeshBasicMaterial(), carriage),
    instances(beam, windowMaterial, windows),
  );
  const bridgeHit = new T.Mesh(
    new T.BoxGeometry(12, 1.72, 1.6),
    new T.MeshBasicMaterial({ visible: false }),
  );
  bridgeHit.position.set(0, -0.044, bridgeZ);
  scene.add(bridgeHit);
  const palette: Record<string, string[]> = {
    "Cozy night": ["#101832", "#776997", "#474970", "#d7edff"],
    "Golden hour": ["#605caa", "#ffac7c", "#e4a49a", "#ffd381"],
    "Morning light": ["#629fd9", "#ffe5be", "#a2c5cc", "#ffd588"],
    "Afternoon light": ["#3182c1", "#f6eee2", "#9fc5d2", "#ffdf96"],
  };
  let previous = "";
  const stormColors = [
    "#314267",
    "#a8bbc5",
    "#98a2b9",
    "#5b697e",
    "#adb3c6",
  ].map((color) => new T.Color(color));
  function update(
    seconds: number,
    period: string,
    wet: number,
    on: boolean,
    ease: number,
    season: number,
    clarity: number,
  ) {
    waterState.clarity.value = clarity;
    const next = period + wet + ":" + season;
    const night = period === "Cozy night";
    waterState.nightfall.value = Number(night);
    waterState.warmth.value =
      period === "Golden hour" ? 1 : period === "Morning light" ? 0.4 : 0;
    waterState.lamps.value = Number(on);
    dawn.value = period === "Morning light" ? 1 : wet * 0.42;
    for (const layer of wisps) layer.visible = dawn.value > 0.01;
    if (next !== previous) {
      previous = next;
      const [top, bottom, haze, disc] = palette[period];
      zenith.value.set(top).lerp(stormColors[0], wet);
      horizon.value.set(bottom).lerp(stormColors[1], wet);
      fog.color.set(haze).lerp(stormColors[2], wet);
      sun.value.set(disc).lerp(stormColors[3], wet);
      fog.density = 0.023 + wet * 0.016;
      stars.visible = night && wet < 0.45;
      direct.intensity = T.MathUtils.lerp(night ? 0.78 : 2.08, 0.71, wet);
      ambient.intensity = night ? 0.64 : 1.68;
      direct.color.set(night ? "#a6bbff" : "#ffdfb0");
      foliage.forEach((mat) =>
        mat.color
          .set(["#ffd7e4", "#d6ffd3", "#ff9956", "#d6ecff"][season])
          .multiplyScalar(night ? 0.7 : 1)
          .lerp(stormColors[4], wet),
      );
    }
    const mist =
      period === "Morning light" ? 0.015 + 0.003 * Math.sin(seconds * 0.21) : 0;
    fog.density = 0.023 + mist + wet * 0.016;
    const crossing = (seconds + 8) % 78;
    train.visible = crossing < 33;
    train.position.set(-21 + crossing * 1.33, 0, bridgeZ);
    time.value = waterState.time.value = seconds;
    storm.value = waterState.storm.value = T.MathUtils.lerp(
      storm.value,
      Number(wet),
      ease,
    );
    light.value = T.MathUtils.lerp(light.value, Number(on), ease);
    lampMaterial.color.setScalar(0.092 + light.value * 1.54);
    glow.opacity = light.value * (0.96 + 0.04 * Math.sin(seconds * 3));
    windowMaterial.color.set(on ? "#ffdb91" : "#8d797d");
  }
  return {
    water,
    disturb(point: T.Vector3, start: boolean) {
      wake.touch(point.x * waterUnits, point.z * waterUnits, time.value, start);
    },
    advanceWater(dt: number) {
      if (dt > 0) wake.advance(dt);
      else wake.clear();
      waterState.impactCount.value = wake.count;
    },
    bridgeHit,
    train,
    land,
    update,
    dispose() {
      water.dispose();
      glowMap.dispose();
      leaves.dispose();
      flowers.dispose();
    },
  };
}
