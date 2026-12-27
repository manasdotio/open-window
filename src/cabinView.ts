import * as T from "three";

const skyFragment = `
 varying vec3 ray;
 uniform vec3 horizon;
 uniform vec3 top;
 uniform float time;
 uniform float night;
 uniform float rain;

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
   float fade=smoothstep(-.09,.19,altitude);
   vec3 color=mix(horizon,top,fade);
   vec2 uv=view.xy*vec2(5.2,28.)+vec2(time*.012,4.2);
   float n=clouds(uv);
   vec3 edge=mix(vec3(1.,.83,.64),vec3(.98,.44,.34),night);
   vec3 cloud=mix(edge,mix(top,horizon,.22),smoothstep(.535,.66,n));
   color=mix(color,cloud,smoothstep(.51,.56,n)*(.59-.25*fade));
   float haze=noise(view.xy*vec2(7.,69.)+time*.007);
   color+=horizon*.11*haze;
   float d=distance(view,normalize(vec3(-.076,.031,-1.)));
   color+=vec3(1.,.66,.33)*(.4*exp(-d*10.)+1.8*exp(-d*68.))*(1.-rain);
   color=mix(color,vec3(1.,.935,.724),(1.-smoothstep(.028,.029,d))*(1.-rain));
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`;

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
      const width = side * (1 - y) * (0.12 + random() * 0.235);
      const drop = 0.018 + Math.abs(width) * 0.31;
      const tip = y - drop;
      triangle(0, y + 0.031, width, tip, 0, tip - 0.034);
      for (let j = 1; j <= 6; j++) {
        const f = j / 7;
        const x = width * f,
          h = y - drop * f;
        triangle(
          x,
          h + 0.008,
          x + width * 0.24,
          h - 0.015 - 0.04 * random(),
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

export function createCabinView(scene: T.Scene, rand: (n: number) => number) {
  const uniforms = {
    top: { value: new T.Color() },
    horizon: { value: new T.Color() },
    time: { value: 0 },
    night: { value: 0 },
    rain: { value: 0 },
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
  const starPositions = [];
  for (let i = 0; i < 770; i++)
    starPositions.push((rand(i) - 0.5) * 44, rand(i + 23) * 10, -30);
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(starPositions, 3),
    ),
    new T.PointsMaterial({ color: "#fff0c7", size: 0.045, transparent: true }),
  );
  scene.add(stars);
  const palette = Array.from(
    { length: 6 },
    () => new T.MeshBasicMaterial({ side: T.DoubleSide }),
  );
  for (let layer = 0; layer < 3; layer++) {
    const ridge = new T.Shape();
    ridge.moveTo(-42, -20);
    for (let i = 0; i <= 420; i++) {
      const x = i * 0.2 - 42;
      const peak =
        Math.sin(x * 0.44 + layer * 3.6) +
        0.59 * Math.sin(x * 0.82 + layer) +
        0.14 * Math.sin(x * 2.21) +
        0.12 * rand(i + layer);
      ridge.lineTo(x, 0.14 - layer * 0.58 + peak * 0.75 + Math.abs(x) * 0.085);
    }
    ridge.lineTo(42, -20);
    const mountain = new T.Mesh(new T.ShapeGeometry(ridge), palette[layer]);
    mountain.position.z = -24 + layer * 4;
    scene.add(mountain);
  }
  const dummy = new T.Object3D();
  const trees: T.InstancedMesh[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [87, 52, 25][layer];
    const forest = new T.InstancedMesh(
      pines(174 + layer),
      palette[3 + layer],
      count,
    );
    for (let i = 0; i < count; i++) {
      const x = (i - count * 0.5) * (0.32 + 0.22 * layer) + rand(i + 64) * 0.31;
      const z = -13 + layer * 4.14 + rand(i) * 1.2;
      const y =
        -1.29 +
        Math.min(2.14, Math.abs(x) * 0.48) +
        rand(i + layer * 45) * 1.59 -
        layer * 0.29;
      const height = 3.44 + rand(i + 4) * 0.92;
      dummy.position.set(x, y - height, z);
      dummy.scale.set(height * (0.62 + rand(i) * 0.49), height, 1);
      dummy.rotation.z = (rand(i + 37) - 0.5) * 0.081;
      dummy.updateMatrix();
      forest.setMatrixAt(i, dummy.matrix);
    }
    scene.add(forest);
    trees.push(forest);
  }
  let last = "";
  const stormSky = new T.Color("#293b64"),
    stormHorizon = new T.Color("#96a7ba");
  return (time: number, period: string, wet: number) => {
    uniforms.time.value = time;
    stars.material.opacity = (1 - wet) * (0.81 + 0.13 * Math.sin(time * 1.21));
    trees.forEach((m, i) => (m.rotation.z = 0.004 * Math.sin(time * 0.52 + i)));
    if (last === period + wet) return;
    last = period + wet;
    const night = period === "Cozy night",
      gold = period === "Golden hour";
    uniforms.top.value
      .set(night ? "#102561" : gold ? "#74619d" : "#4895d3")
      .lerp(stormSky, wet);
    uniforms.horizon.value
      .set(night ? "#f29182" : gold ? "#ffb15f" : "#ffdfbc")
      .lerp(stormHorizon, wet);
    uniforms.night.value = Number(night);
    uniforms.rain.value = Number(wet);
    stars.visible = night && wet < 1;
    const shades = night
      ? ["#76658b", "#5b527a", "#42496b", "#303957", "#202d47", "#141f33"]
      : ["#aaa7b5", "#83919f", "#697f8a", "#527473", "#34615c", "#22413f"];
    palette.forEach((mat, i) => mat.color.set(shades[i]));
  };
}
