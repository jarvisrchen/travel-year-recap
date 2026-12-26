// Draws the recap at any time t. render.mjs calls window.renderFrame(t) once per frame.
// places.js, trips/ and assets/ come from the user's recap folder, everything else from this folder.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { PLACES } from './places.js';
import { angle, flightMiles as miles } from './distance.js';
import * as TRIP from 'trip-data'; // trips/<name>.js, mapped in index.html
const { LEGS, TITLE } = TRIP, SUBTITLE = TRIP.SUBTITLE ?? 'OUR YEAR IN TRAVEL';
const flightMiles = (leg) => miles(leg, PLACES);

const W = 1080, H = 1920;
const FONT = '"Avenir Next", system-ui, sans-serif';
const INTRO = 2.6, HOLD = 1.55, TOUCH = 0.12, OUTRO = 5.6;
const D_STOP = 0.2, D_FAR = 3.6;
const BLUE = '#2f8bff';
const RAD = Math.PI / 180;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const backOut = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

const toVec = (lat, lon, r = 1) => new THREE.Vector3(
  Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)).multiplyScalar(r);
const slerp = (a, b, t) => {
  const w = a.angleTo(b);
  return a.clone().multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(b, Math.sin(t * w) / Math.sin(w));
};
const loadImage = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`missing ${src}`)); i.src = src; });
const json = async (src) => (await fetch(src)).json();

// ---------- stage ----------
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
gl.setSize(W, H, false);
const canvas = document.getElementById('out');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a1f45');
const camera = new THREE.PerspectiveCamera(45, W / H, 0.001, 40);
scene.add(new THREE.HemisphereLight('#ffffff', '#8fb4e8', 2.2));
const sun = new THREE.DirectionalLight('#fff4e0', 2.6);
scene.add(sun, sun.target);

// ---------- globe ----------
const mapShader = (map, feather) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, feather: { value: feather } },
  transparent: feather > 0, depthWrite: feather === 0,
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){ vUv=uv; vN=normalize(position); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `uniform sampler2D map; uniform float feather; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      vec3 c=texture2D(map,vUv).rgb;
      float ocean=smoothstep(.0,.045,c.b-max(c.r,c.g)*1.02);
      c=pow(c,vec3(.68))*1.1;
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.3);
      c=mix(c,mix(vec3(.05,.27,.56),c*vec3(.7,1.15,1.2),.42),ocean);
      float rim=1.-max(dot(normalize(cameraPosition-vP),normalize(vN)),0.);
      c=mix(c,vec3(.42,.70,1.),pow(rim,3.2)*.85);
      float a=1.;
      if(feather>0.){ vec2 e=min(vUv,1.-vUv)/feather; a=smoothstep(0.,1.,min(e.x,e.y)); }
      gl_FragColor=vec4(c,a);
    }`,
});
async function texture(src) {
  const t = await new THREE.TextureLoader().loadAsync(src);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  return t;
}
// Sphere piece covering a lat/lon box. SphereGeometry's phi 0 sits at -x, so longitude L starts at phi L + 90 in this frame.
function tile(map, [w, e, s, n], r, feather) {
  const g = new THREE.SphereGeometry(r, 128, 128, (w + 90) * RAD, (e - w) * RAD, (90 - n) * RAD, (n - s) * RAD);
  return new THREE.Mesh(g, mapShader(map, feather));
}

function borders(geo, color, opacity) {
  const p = [];
  for (const f of geo.features) {
    if (!f.geometry) continue;
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines) for (let i = 1; i < line.length; i++) for (const [lo, la] of [line[i - 1], line[i]]) p.push(...toVec(la, lo, 1.0004));
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function atmosphere() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){
      vec3 d=normalize(vP-cameraPosition);
      float miss=length(cross(cameraPosition,d));
      float g=clamp(1.-(miss-1.)/.16,0.,1.);
      gl_FragColor=vec4(vec3(.32,.62,1.)*pow(g,2.6)*1.15,1.);
    }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1.17, 96, 96), m);
}

function stars() {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const p = [];
  for (let i = 0; i < 1500; i++) p.push(...toVec(Math.asin(2 * rnd() - 1) / RAD, rnd() * 360, 20));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfe2ff', size: 1.9, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
}

// ---------- vehicles: length 1 along +z, up +y ----------
const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 });
function part(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
function flat(points, depth) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  return g.rotateX(Math.PI / 2); // shape y becomes +z, thickness hangs below y = 0
}
function plane() {
  const g = new THREE.Group(), white = paint('#ffffff'), blue = paint(BLUE), dark = paint('#26364d');
  const body = new THREE.CapsuleGeometry(0.058, 0.8, 12, 28).rotateX(Math.PI / 2);
  g.add(part(body, white, 0, 0, 0));
  g.add(part(new THREE.SphereGeometry(0.045, 20, 14).scale(0.95, 0.55, 1), dark, 0, 0.034, 0.4));
  for (const s of [1, -1]) {
    g.add(part(flat([[0, 0.17], [s * 0.5, -0.16], [s * 0.5, -0.22], [0, -0.06]], 0.012), white, 0, -0.012, 0));
    g.add(part(flat([[0, -0.33], [s * 0.19, -0.44], [s * 0.19, -0.48], [0, -0.43]], 0.008), white, 0, 0.02, 0));
    g.add(part(new THREE.CapsuleGeometry(0.026, 0.09, 8, 16).rotateX(Math.PI / 2), blue, s * 0.18, -0.048, 0.08));
    const tip = part(new THREE.BoxGeometry(0.008, 0.055, 0.05), blue, s * 0.5, 0.018, -0.19);
    g.add(tip);
  }
  const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.28, 0], [-0.44, 0.2], [-0.5, 0.2], [-0.45, 0]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.014, bevelEnabled: false });
  g.add(part(fin.rotateY(-Math.PI / 2), blue, 0.007, 0.035, 0));
  return g;
}
function car() {
  const g = new THREE.Group(), body = paint('#2f6b4f'), glass = paint('#152230'), tire = paint('#15181c'), lamp = paint('#ffffff');
  g.add(part(new THREE.BoxGeometry(0.44, 0.17, 1), body, 0, 0.17, 0));
  g.add(part(new THREE.BoxGeometry(0.39, 0.15, 0.66), glass, 0, 0.32, -0.12));
  g.add(part(new THREE.BoxGeometry(0.41, 0.035, 0.66), body, 0, 0.41, -0.13));
  g.add(part(new THREE.BoxGeometry(0.4, 0.03, 0.02), lamp, 0, 0.21, 0.505));
  for (const x of [0.2, -0.2]) for (const z of [0.31, -0.31]) g.add(part(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 20).rotateZ(Math.PI / 2), tire, x, 0.09, z));
  return g;
}
function train() {
  const g = new THREE.Group(), white = paint('#ffffff'), blue = paint(BLUE), dark = paint('#1c2b40');
  for (const [z, l] of [[0.32, 0.36], [-0.05, 0.34], [-0.41, 0.34]]) {
    g.add(part(new THREE.BoxGeometry(0.17, 0.15, l), white, 0, 0.12, z));
    g.add(part(new THREE.BoxGeometry(0.175, 0.04, l * 0.9), dark, 0, 0.15, z));
    g.add(part(new THREE.BoxGeometry(0.175, 0.03, l), blue, 0, 0.065, z));
  }
  g.add(part(new THREE.SphereGeometry(0.085, 20, 14).scale(1, 0.86, 1.6), white, 0, 0.12, 0.5));
  return g;
}
function ship() {
  const g = new THREE.Group(), white = paint('#ffffff'), blue = paint(BLUE), dark = paint('#1c2b40');
  const hull = [[0, 0.5], [0.12, 0.28], [0.14, -0.4], [0.11, -0.48], [-0.11, -0.48], [-0.14, -0.4], [-0.12, 0.28]];
  g.add(part(flat(hull, 0.12), white, 0, 0.12, 0));
  g.add(part(flat(hull.map(([x, z]) => [x * 1.04, z * 0.99]), 0.03), blue, 0, 0.05, 0));
  for (const [y, w, l, z] of [[0.165, 0.21, 0.62, -0.06], [0.235, 0.18, 0.48, -0.09], [0.295, 0.14, 0.3, -0.1]]) {
    g.add(part(new THREE.BoxGeometry(w, 0.06, l), white, 0, y, z));
    g.add(part(new THREE.BoxGeometry(w + 0.004, 0.016, l * 0.94), dark, 0, y + 0.006, z));
  }
  g.add(part(new THREE.CylinderGeometry(0.04, 0.046, 0.12, 20), blue, 0, 0.37, -0.25));
  g.add(part(new THREE.CylinderGeometry(0.041, 0.041, 0.025, 20), dark, 0, 0.435, -0.25));
  return g;
}
const VEHICLES = { plane: plane(), car: car(), train: train(), ship: ship() };
const VEHICLE_SIZE = { plane: 0.082, car: 0.062, train: 0.1, ship: 0.11 }; // fraction of camera distance
const shadow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,10,30,.55)'); g.addColorStop(1, 'rgba(0,10,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
})();

// ---------- timeline ----------
const legs = [];
let roads;
function path(leg) {
  const a = PLACES[leg.from].at, b = PLACES[leg.to].at;
  if (!leg.road) {
    const va = toVec(...a), vb = toVec(...b), theta = va.angleTo(vb), lift = Math.min(0.17, theta * 0.16);
    return { theta, ground: (f) => slerp(va, vb, f), height: (f) => 0.0012 + lift * (4 * f * (1 - f)) ** 0.8 };
  }
  // Roads run city center to city center, so pin both ends to the place markers.
  const pts = [toVec(...a), ...roads[leg.road].points.map(([lo, la]) => toVec(la, lo)), toVec(...b)];
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = at.at(-1);
  const ground = (f) => {
    const s = clamp(f) * total;
    let i = 1;
    while (i < pts.length - 1 && at[i] < s) i++;
    return pts[i - 1].clone().lerp(pts[i], (s - at[i - 1]) / (at[i] - at[i - 1] || 1)).normalize();
  };
  return { theta: angle(a, b), ground, height: () => 0.0009 };
}
function trail(p, r) {
  const n = 260, xyz = [];
  for (let i = 0; i <= n; i++) xyz.push(...p.ground(i / n).multiplyScalar(1 + p.height(i / n)));
  const g = new LineGeometry(); g.setPositions(xyz);
  const mk = (color, width, opacity) => {
    const l = new Line2(g, new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false }));
    l.material.resolution.set(W, H); l.renderOrder = r; scene.add(l); return l;
  };
  return { n, g, glow: mk(BLUE, 13, 0.38), core: mk('#ffffff', 4.6, 1) };
}
function buildTimeline() {
  let t = INTRO, miles = 0, flights = 0;
  LEGS.forEach((leg, i) => {
    const p = path(leg), hold = leg.photo ? HOLD : TOUCH;
    const reach = Math.max(D_STOP * 1.12, p.theta * 1.75); // far enough that both ends fit the narrow frame
    const m = flightMiles(leg);
    legs.push({ photoDate: leg.date, ...leg, ...p, trail: trail(p, 10 + i), t0: t, t1: t + leg.secs, t2: t + leg.secs + hold, reach, miles0: miles, miles: m, flight0: flights });
    miles += m; flights += leg.by === 'plane' ? 1 : 0;
    t += leg.secs + hold;
  });
  return { end: t, total: t + OUTRO, miles, flights };
}

// ---------- 2D overlay ----------
const photos = {};
let totals;
function text(s, x, y, size, weight = 700, color = '#fff', align = 'center', spacing = '0px') {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.letterSpacing = spacing;
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function glowText(...a) { ctx.save(); ctx.shadowColor = 'rgba(0,12,40,.75)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 3; text(...a); ctx.restore(); }
function pill(x, y, label, alpha, scale = 1) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.font = `700 36px ${FONT}`; ctx.letterSpacing = '0px';
  const w = ctx.measureText(label).width + 52;
  ctx.shadowColor = 'rgba(0,10,30,.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-w / 2, -33, w, 66, 33); ctx.fill();
  ctx.shadowColor = 'transparent';
  text(label, 0, 2, 36, 700, '#12233d');
  ctx.restore();
}
function dot(x, y, alpha, r = 11) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = BLUE; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
}
function project(v) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (0.5 - p.y * 0.5) * H, front: v.clone().sub(camera.position).dot(v) < 0 };
}
function polaroid(leg, i, now, pin) {
  const inn = clamp((now - (leg.t1 - 0.12)) / 0.42), out = smooth(leg.t2 - 0.3, leg.t2 + 0.04, now);
  if (inn <= 0 || out >= 1) return;
  const img = photos[leg.photo], ar = img.width / img.height;
  const iw = ar > 1 ? 850 : 640, ih = ar > 1 ? iw / ar : 780, pad = 28, foot = 118, cw = iw + pad * 2, ch = ih + pad + foot;
  const s = backOut(inn) * (1 - out), tilt = (i % 2 ? 1 : -1) * 0.045 * (1 + (1 - inn) * 3), drift = (now - leg.t1) * 0.012;
  const cx = lerp(W / 2, pin.x, out), cy = lerp(ar > 1 ? 700 : 712, pin.y, Math.max(out, (1 - inn) * 0.6));
  ctx.save(); ctx.globalAlpha = clamp(inn * 3) * (1 - out * 0.5); ctx.translate(cx, cy); ctx.rotate(tilt); ctx.scale(s * (1 + drift), s * (1 + drift));
  ctx.shadowColor = 'rgba(0,8,30,.55)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#fdfcf8'; ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 10); ctx.fill(); ctx.shadowColor = 'transparent';
  // Cover-fit into the window, zoomed toward the people when the leg gives a crop of [centerX, centerY, zoom].
  const [fx, fy, zoom] = leg.crop ?? [0.5, 0.6, 1], win = iw / ih;
  const sw = (ar > win ? img.height * win : img.width) / zoom, sh = (ar > win ? img.height : img.width / win) / zoom;
  ctx.drawImage(img, clamp(fx * img.width - sw / 2, 0, img.width - sw), clamp(fy * img.height - sh / 2, 0, img.height - sh), sw, sh, -iw / 2, -ch / 2 + pad, iw, ih);
  const place = PLACES[leg.to];
  ctx.font = '700 46px "Bradley Hand", "Noteworthy", cursive'; ctx.letterSpacing = '0px'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#26303f'; ctx.textAlign = 'left'; ctx.fillText(place.name, -iw / 2 + 6, ch / 2 - foot / 2 + 2);
  ctx.textAlign = 'right'; ctx.fillStyle = '#6b7687'; ctx.fillText(leg.photoDate, iw / 2 - 6, ch / 2 - foot / 2 + 2);
  ctx.restore();
}

// ---------- frame ----------
const up = new THREE.Vector3(), north = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
function aim(target, d, pinY) {
  up.copy(target).normalize();
  north.copy(Y).addScaledVector(up, -Y.dot(up)).normalize();
  const tilt = lerp(34, 0, smooth(0.25, 2.2, d)) * RAD;
  camera.position.copy(up).multiplyScalar(1 + d * Math.cos(tilt)).addScaledVector(north, -d * Math.sin(tilt));
  camera.up.copy(north); camera.lookAt(up);
  camera.setViewOffset(W, H, 0, -(pinY - 0.5) * H, W, H);
  camera.near = d * 0.02; camera.far = 30; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const east = new THREE.Vector3().crossVectors(north, up);
  sun.target.position.copy(up);
  sun.position.copy(up).multiplyScalar(3).addScaledVector(east, -1.2).addScaledVector(north, 0.8);
}
const PIN_NEAR = 0.715;
const pinY = (d) => lerp(PIN_NEAR, 0.52, smooth(0.35, 2.4, d));

function pose(now) {
  const home = toVec(...PLACES[LEGS[0].from].at);
  if (now < INTRO) {
    const f = ease(clamp((now - 0.5) / (INTRO - 0.5)));
    const start = toVec(28, PLACES[LEGS[0].from].at[1] + 70);
    return { leg: legs[0], f: 0, target: slerp(start, home, f), d: Math.exp(lerp(Math.log(D_FAR), Math.log(D_STOP), ease(clamp((now - 0.7) / (INTRO - 0.7))))) };
  }
  const last = legs.at(-1);
  if (now >= last.t2) {
    const k = (now - last.t2) / OUTRO, f = ease(clamp(k / 0.42));
    const from = last.ground(1), turn = smooth(0.1, 1, k);
    const c = TRIP.FINALE ? toVec(TRIP.FINALE[0], TRIP.FINALE[1] + 24 * (1 - turn)) : toVec(30, PLACES[last.to].at[1] + 34 * turn);
    return { leg: last, f: 1, outro: k, target: slerp(from, c, f), d: Math.exp(lerp(Math.log(D_STOP * 0.94), Math.log(D_FAR * 1.1), f)) };
  }
  const leg = legs.find((l) => now < l.t2);
  const i = legs.indexOf(leg), startD = i && legs[i - 1].photo ? D_STOP * 0.94 : D_STOP;
  if (now >= leg.t1) {
    const k = (now - leg.t1) / (leg.t2 - leg.t1);
    return { leg, f: 1, target: leg.ground(1), d: leg.photo ? D_STOP * lerp(1, 0.94, k) : D_STOP };
  }
  const k = (now - leg.t0) / leg.secs, f = ease(clamp((k - 0.04) / 0.96));
  const bump = smooth(0, 0.45, k) * (1 - smooth(0.52, 1, k));
  return { leg, f, target: leg.ground(f), d: Math.exp(lerp(Math.log(lerp(startD, D_STOP, k)), Math.log(Math.max(leg.reach, D_STOP)), bump)) };
}

function renderFrame(now) {
  const p = pose(now), { leg, f, d } = p;
  aim(p.target, d, pinY(d));

  // Routes: done legs fade back, the current one grows with the vehicle, later ones wait.
  for (const l of legs) {
    const done = now >= l.t1, on = now >= l.t0;
    const age = clamp((now - l.t2) / 1.2);
    const n = done ? l.trail.n : Math.max(1, Math.floor(f * l.trail.n));
    l.trail.g.instanceCount = l === leg || done ? n : 0;
    const k = p.outro !== undefined ? 0.9 : done && l !== leg ? lerp(1, 0.42, age) : 1;
    for (const m of [l.trail.glow, l.trail.core]) m.visible = on;
    l.trail.core.material.opacity = k; l.trail.glow.material.opacity = 0.38 * k;
    l.trail.core.material.linewidth = lerp(4.6, 3, smooth(0.6, 2.5, d)); l.trail.glow.material.linewidth = lerp(13, 8, smooth(0.6, 2.5, d));
  }

  // Vehicle
  for (const v of Object.values(VEHICLES)) v.visible = false;
  const show = now < INTRO ? smooth(INTRO - 0.7, INTRO - 0.2, now) : p.outro !== undefined ? 1 - smooth(0, 0.12, p.outro) : 1;
  const v = VEHICLES[leg.by], size = VEHICLE_SIZE[leg.by] * d * show * (leg.by === 'plane' ? lerp(1.15, 0.92, smooth(0.3, 2, d)) : 1);
  shadow.visible = show > 0;
  if (show > 0) {
    const e = 0.004, a = clamp(f - e), b = clamp(f + e);
    const at = (x) => leg.ground(x).multiplyScalar(1 + leg.height(x));
    const pos = at(f), normal = pos.clone().normalize(), dir = at(b).sub(at(a)).normalize();
    dir.addScaledVector(normal, -0.7 * dir.dot(normal)).normalize(); // soften the climb so the plane never stands on its tail
    if (leg.road) { const wide = leg.ground(clamp(f + 0.02)).sub(leg.ground(clamp(f - 0.02))); dir.copy(wide.addScaledVector(normal, -wide.dot(normal)).normalize()); }
    const right = new THREE.Vector3().crossVectors(normal, dir).normalize(), top = new THREE.Vector3().crossVectors(dir, right);
    v.visible = true;
    v.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, top, dir));
    v.position.copy(pos).addScaledVector(normal, leg.by === 'plane' ? size * 0.12 : 0);
    v.scale.setScalar(Math.max(size, 1e-6));
    shadow.position.copy(normal).multiplyScalar(1.0007);
    shadow.quaternion.setFromUnitVectors(Y, normal);
    shadow.scale.setScalar(Math.max(size * 1.25, 1e-6));
    shadow.material.opacity = leg.by === 'plane' ? 0.75 : 0.6;
  }
  gl.render(scene, camera);

  ctx.drawImage(gl.domElement, 0, 0);
  drawOverlay(now, p);
}

function drawOverlay(now, p) {
  const { leg, f, d } = p, i = legs.indexOf(leg);
  const live = now >= INTRO - 0.4 && p.outro === undefined;
  // Soft top and bottom shade so the text reads over bright land.
  const shade = live ? smooth(INTRO - 0.4, INTRO, now) : 0;
  if (shade) {
    const g = ctx.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, `rgba(3,14,38,${0.62 * shade})`); g.addColorStop(1, 'rgba(3,14,38,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 380);
    const b = ctx.createLinearGradient(0, H - 420, 0, H); b.addColorStop(0, 'rgba(3,14,38,0)'); b.addColorStop(1, `rgba(3,14,38,${0.66 * shade})`);
    ctx.fillStyle = b; ctx.fillRect(0, H - 420, W, 420);
  }

  // City labels for the two ends of the current leg.
  if (now >= INTRO - 0.5 && p.outro === undefined) {
    const ends = [[leg.from, 1 - smooth(0.25, 0.5, f)], [leg.to, now < INTRO ? 0 : smooth(0.35, 0.6, f), leg.road ? smooth(0.86, 0.98, f) : 1]];
    for (const [key, a, named = 1] of ends) {
      const q = project(toVec(...PLACES[key].at));
      if (!q.front || a <= 0) continue;
      const alpha = a * (1 - smooth(H - 420, H - 360, q.y)) * smooth(-40, 60, q.x) * (1 - smooth(W - 60, W + 40, q.x)) * smooth(INTRO - 0.5, INTRO - 0.1, now);
      dot(q.x, q.y, alpha);
      const half = 40 + PLACES[key].name.length * 12;
      pill(clamp(q.x, half + 30, W - half - 30), Math.min(q.y + 92, H - 330), `${PLACES[key].flag} ${PLACES[key].name}`, alpha * named);
    }
  }
  if (leg.photo && p.outro === undefined) polaroid(leg, i, now, project(leg.ground(1)));
  const prev = legs[i - 1];
  if (prev?.photo && now < prev.t2 + 0.1) polaroid(prev, i - 1, now, project(prev.ground(1)));

  if (now < INTRO) {
    const a = smooth(0, 0.35, now) * (1 - smooth(INTRO - 1.1, INTRO - 0.7, now));
    ctx.save(); ctx.globalAlpha = a;
    glowText(SUBTITLE, W / 2, 330, 46, 600, '#cfe3ff', 'center', '9px');
    glowText(TITLE, W / 2, 480, 230, 800, '#fff', 'center', '2px');
    ctx.restore();
  }
  if (live) {
    ctx.save(); ctx.globalAlpha = shade;
    glowText(leg.photo && now > leg.t1 ? leg.photoDate : leg.date, W / 2, 158, 62, 800);
    const miles = leg.miles0 + leg.miles * f;
    glowText(Math.round(miles).toLocaleString('en-US'), W / 2, H - 236, 92, 800, '#fff', 'center', '1px');
    glowText('MILES FLOWN', W / 2, H - 166, 30, 600, '#bcd8ff', 'center', '7px');
    ctx.restore();
  }
  if (p.outro !== undefined) statsCard(p.outro * OUTRO);
}

function statsCard(s) {
  const a = smooth(1.5, 2.1, s);
  if (a <= 0) return;
  const countries = new Set(LEGS.flatMap((l) => [l.from, l.to]).filter((p) => !TRIP.CONNECTIONS?.includes(p)).map((p) => PLACES[p].flag));
  const roadMiles = LEGS.filter((l) => l.by === 'car').reduce((n, l) => n + roads[l.road].miles, 0);
  const count = (n) => Math.round(n * ease(clamp((s - 1.7) / 1.3))).toLocaleString('en-US');
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 50);
  glowText(`OUR ${TITLE}`, W / 2, 300, 104, 800, '#fff', 'center', '6px');
  const y = 1310, h = 400;
  ctx.shadowColor = 'rgba(0,8,30,.5)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 16;
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.beginPath(); ctx.roundRect(70, y, W - 140, h, 44); ctx.fill(); ctx.shadowColor = 'transparent';
  const cells = [[count(totals.miles), 'MILES FLOWN'], [count(totals.flights), totals.flights === 1 ? 'FLIGHT' : 'FLIGHTS'], [count(Math.floor(roadMiles / 100) * 100) + '+', 'ROAD MILES'], [count(countries.size), countries.size === 1 ? 'COUNTRY' : 'COUNTRIES']];
  cells.forEach(([n, l], k) => {
    const x = 70 + (W - 140) * (k % 2 ? 0.73 : 0.27), cy = y + 76 + Math.floor(k / 2) * 142;
    text(n, x, cy, 78, 800, '#12233d'); text(l, x, cy + 54, 25, 700, '#6a7c95', 'center', '3px');
  });
  text([...countries].join('  '), W / 2, y + h - 52, 46, 400, '#000');
  ctx.restore();
}

// ---------- boot ----------
window.ready = (async () => {
  roads = await json('assets/geo/roads.json');
  await document.fonts.ready;
  const [west, east, land, states] = await Promise.all([
    texture('assets/map/west.jpg'), texture('assets/map/east.jpg'), json('assets/geo/ne_50m_admin_0_boundary_lines_land.geojson'),
    json('assets/geo/ne_50m_admin_1_states_provinces_lines.geojson')]);
  scene.add(stars(), tile(west, [-180, 0, -90, 90], 1, 0), tile(east, [0, 180, -90, 90], 1, 0), atmosphere());
  await Promise.all(Object.entries(await json('assets/geo/patches.json')).map(async ([name, box]) => {
    const m = tile(await texture(`assets/map/patch-${name}.jpg`), box, 1.0002, 0.09); m.renderOrder = 1; scene.add(m);
  }));
  const b1 = borders(land, '#ffffff', 0.42), b2 = borders(states, '#ffffff', 0.2); b1.renderOrder = b2.renderOrder = 2; scene.add(b1, b2);
  shadow.renderOrder = 3; scene.add(shadow, ...Object.values(VEHICLES));
  Object.values(VEHICLES).forEach((v) => v.traverse((o) => { o.renderOrder = 60; }));
  await Promise.all(LEGS.filter((l) => l.photo).map(async (l) => { photos[l.photo] = await loadImage(`assets/photos/${l.photo}.jpg`); }));
  totals = buildTimeline();
  renderFrame(0);
  return { duration: totals.total, miles: totals.miles, flights: totals.flights, holds: legs.map((l) => ({ to: l.to, t0: l.t0, t1: l.t1, t2: l.t2, photo: l.photo })) };
})();
window.renderFrame = renderFrame;
window.pose = pose;
window.frame = (t, q = 0.95) => { renderFrame(t); return new Promise((ok) => canvas.toBlob((b) => ok(b), 'image/jpeg', q)); };
