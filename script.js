import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- settings ---------- */
const MODEL = 'kairo.glb';
const MODEL_BYTES = 2831776;   // for the loading percentage
const HOLD = 4;                // seconds per move
const FADE = 0.4;              // crossfade between moves
const MOVES = [
  // turn = which way he faces, once = play one time, then settle into Idle
  { name: 'Wave', color: '#ff86b8', turn: 0, once: true },
  { name: 'Walk', color: '#4a8dff', turn: 0.75 },
  { name: 'Idle', color: '#ff6426', turn: -0.25 },
];
const TALL = 1.6;              // his height in the file
const WIDE = 1.12;             // room he needs between A and R

const $ = id => document.getElementById(id);
const hero = $('hero'), stage = $('stage'), canvas = $('view'), load = $('load');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- move buttons: each one carries a smile that fills up ---------- */
const smile = 'M6 8Q66 34 126 8M34 11v12M66 15v12M98 11v12';
$('moves').innerHTML = MOVES.map(m => `<button type="button" aria-pressed="false">${m.name}
  <svg viewBox="0 0 132 32" aria-hidden="true"><path class="rest" d="${smile}"/>
  <clipPath id="c-${m.name}"><rect width="0" height="32"/></clipPath>
  <path d="${smile}" clip-path="url(#c-${m.name})"/></svg></button>`).join('');
const buttons = [...$('moves').children];
const fills = buttons.map(b => b.querySelector('rect'));

/* ---------- the name: K A [Kairo] R O, as tall as he is ---------- */
const GLYPHS = {
  K: (w, h, i) => `M${i} 0V${h}M${w - i} ${-i * .4}L${i} ${h * .58}M${i + (w - 2 * i) * .3} ${h * .42}L${w - i} ${h + i * .4}`,
  A: (w, h, i) => `M${i} ${h}V${w / 2}A${w / 2 - i} ${w / 2 - i} 0 0 1 ${w - i} ${w / 2}V${h}M${i} ${h * .64}H${w - i}`,
  R: (w, h, i) => {
    const r = Math.min(w / 2 - i, h * .27 - i / 2), m = i + 2 * r > h * .56 ? i + 2 * r : h * .56;
    return `M${i} ${h}V${i}H${w - i - r}A${r} ${r} 0 0 1 ${w - i} ${i + r}V${m - r}A${r} ${r} 0 0 1 ${w - i - r} ${m}H${i}M${w * .5} ${m}L${w - i} ${h + i * .4}`;
  },
  O: (w, h, i) => {
    const r = Math.min(w, h) / 2 - i;
    return `M${i} ${h / 2}V${i + r}A${r} ${r} 0 0 1 ${i + 2 * r} ${i + r}V${h - i - r}A${r} ${r} 0 0 1 ${i} ${h - i - r}Z`;
  },
};
const letter = (c, x, y, w, h) => {
  const s = Math.min(w * .32, h * .2);
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="hidden"><path stroke-width="${s}" d="${GLYPHS[c](w, h, s / 2)}"/></svg>`;
};

function drawName(W, top, tall) {
  const pad = Math.min(40, Math.max(14, W * .03));
  const room = (W - WIDE * tall / TALL) / 2 - pad;
  const gap = Math.max(8, tall * .025);
  let out;
  if (room > tall * .42) {                       // wide screen: one line
    const w = Math.min((room - gap) / 2, tall * .62), x = W / 2 + WIDE * tall / TALL / 2;
    out = letter('K', W - x - 2 * w - gap, top, w, tall) + letter('A', W - x - w, top, w, tall)
        + letter('R', x, top, w, tall) + letter('O', x + w + gap, top, w, tall);
  } else {                                       // phone: two letters on each side
    const w = Math.max(room, 44), h = (tall - gap) / 2, x = W - pad - w;
    out = letter('K', pad, top, w, h) + letter('A', pad, top + h + gap, w, h)
        + letter('R', x, top, w, h) + letter('O', x, top + h + gap, w, h);
  }
  $('name').innerHTML = out;
}

/* ---------- scene ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  load.textContent = 'Kairo needs WebGL. Turn on hardware acceleration in your browser and reload.';
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(20, 1, .1, 60);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
scene.environmentIntensity = .75;
const lamp = (power, x, y, z) => {
  const l = new THREE.DirectionalLight('#fff', power);
  l.position.set(x, y, z);
  scene.add(l);
};
lamp(2.4, 2, 3, 3.5);
lamp(3, -3, 2.5, -2.5);
lamp(2, 3, 2, -3);

// soft shadow under the boots
const c = document.createElement('canvas');
c.width = c.height = 128;
const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, 'rgba(0,0,0,.6)');
grad.addColorStop(.5, 'rgba(0,0,0,.28)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
g.fillStyle = grad;
g.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .95),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = .002;
scene.add(shadow);

const pivot = new THREE.Group();
scene.add(pivot);

const at = new THREE.Vector3();
const screenY = (y, H) => (1 - at.set(0, y, 0).project(camera).y) / 2 * H;
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight;
  if (W < 100 || H < 100) return;
  const tall = Math.min(H * .9, W * 1.12);       // how many pixels tall he is
  const dist = (TALL * H / tall) / (2 * Math.tan(camera.fov * Math.PI / 360));
  camera.aspect = W / H;
  camera.position.set(0, .95, dist);
  camera.lookAt(0, .8, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W, H, false);
  const top = screenY(TALL, H), ground = screenY(0, H);
  $('floor').style.top = ground + 'px';
  drawName(W, top, ground - top);
}
const sizeWatch = new ResizeObserver(fit);
sizeWatch.observe(stage);

/* ---------- switching ---------- */
let mixer, actions = {}, head, playing, now = -1, time = 0, settled = false;
let paused = calm, turn = 0, spin = 0, drag = null, walk = 0, ground = 0;
const headPose = new THREE.Quaternion();
const look = { x: 0, y: 0, tx: 0, ty: 0 };

function fadeTo(name) {
  const next = actions[name];
  if (next === playing) { next.reset().play(); return; }
  next.reset().play();
  if (playing) next.crossFadeFrom(playing, FADE);
  playing = next;
}

function paint(color) {
  const w = $('wipe');
  if (calm || !w.animate) { hero.style.background = color; return; }
  const y = $('floor').offsetTop + stage.offsetTop;
  if (w.style.background) hero.style.background = w.style.background;
  w.style.background = color;
  w.animate({ clipPath: [`circle(0 at 50% ${y}px)`, `circle(150vmax at 50% ${y}px)`] },
    { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
}

function show(i) {
  now = i;
  time = 0;
  settled = false;
  spin = 0;
  fadeTo(MOVES[i].name);
  paint(MOVES[i].color);
  buttons.forEach((b, k) => {
    b.setAttribute('aria-pressed', k === i);
    fills[k].setAttribute('width', 0);
  });
}

function setPaused(p) {
  paused = p;
  $('pause').textContent = p ? 'Play' : 'Pause';
}
setPaused(paused);
$('pause').onclick = () => setPaused(!paused);
buttons.forEach((b, i) => b.onclick = () => mixer && show(i));

/* drag turns him, the pointer moves his head */
canvas.addEventListener('pointerdown', e => {
  drag = { x: e.clientX, spin };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => { if (drag) spin = drag.spin + (e.clientX - drag.x) * .01; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => drag = null);
hero.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const r = stage.getBoundingClientRect();
  look.tx = ((e.clientX - r.left) / r.width - .5) * 2;
  look.ty = ((e.clientY - r.top) / r.height - .3) * 2;
});
hero.addEventListener('pointerleave', () => look.tx = look.ty = 0);

/* ---------- loop ---------- */
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), .5), ease = k => 1 - Math.exp(-k * dt);
  if (mixer) {
    const m = MOVES[now];
    if (!paused) {
      time += dt;
      if (time >= HOLD) show((now + 1) % MOVES.length);
      else if (m.once && !settled && time > actions[m.name].getClip().duration - FADE) {   // wave once, then stand
        settled = true;
        fadeTo('Idle');
      }
    } else if (m.once && !settled && !playing.isRunning()) {
      settled = true;                            // paused on Wave: wave once, then stand
      fadeTo('Idle');
    }
    fills[now].setAttribute('width', time / HOLD * 132);

    head.quaternion.copy(headPose);              // undo last frame's look, or it adds up
    mixer.update(dt);
    headPose.copy(head.quaternion);
    turn += (MOVES[now].turn + spin - turn) * ease(7);
    pivot.rotation.y = turn;
    look.x += (look.tx - look.x) * ease(6);
    look.y += (look.ty - look.y) * ease(6);
    // only follow the pointer while he is facing the viewer
    const facing = Math.max(0, Math.cos(turn));
    head.rotateY(look.x * .4 * facing);
    head.rotateX(look.y * .14 * facing);

    walk += ((MOVES[now].name === 'Walk' ? 1 : 0) - walk) * ease(8);
    if (walk > .01) {
      ground = (ground - walk * dt * canvas.clientHeight * .28 * Math.sign(Math.sin(turn) || 1)) % 64;
      $('floor').style.setProperty('--x', ground + 'px');
    }
  }
  renderer.render(scene, camera);
}

/* ---------- load ---------- */
const loader = new GLTFLoader();
loader.register(parser => {                      // plain <img> textures work under any page policy
  parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
  return { name: 'image-textures' };
});
loader.load(MODEL, gltf => {
  const kairo = gltf.scene;
  kairo.traverse(o => {
    if (o.isMesh) {
      o.frustumCulled = false;
      for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) if (t) t.anisotropy = 8;
    }
    if (o.isBone && /Head$/.test(o.name)) head = o;
  });
  pivot.add(kairo);
  mixer = new THREE.AnimationMixer(kairo);
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  actions.Wave.setLoop(THREE.LoopOnce);
  actions.Wave.clampWhenFinished = true;
  headPose.copy(head.quaternion);
  load.textContent = '';
  if (calm) setPaused(true);
  clock.getDelta();
  show(0);
}, e => {
  load.textContent = `Loading Kairo ${Math.min(99, Math.round(e.loaded / MODEL_BYTES * 100))}%`;
}, e => {
  console.error(e);
  load.textContent = `Kairo did not load. Check that ${MODEL} is next to index.html, then reload.`;
});

// render only while the hero is on screen
const seen = new IntersectionObserver(([e]) => {
  clock.getDelta();
  renderer.setAnimationLoop(e.isIntersecting ? frame : null);
});
seen.observe(hero);

/* ---------- copy ---------- */
$('copy').onclick = async e => {
  const b = e.currentTarget;
  try {
    await navigator.clipboard.writeText($('src').textContent);
    b.textContent = 'Copied';
  } catch {
    getSelection().selectAllChildren($('src'));
    b.textContent = 'Selected, press Ctrl or Cmd + C';
  }
  setTimeout(() => b.textContent = 'Copy', 2500);
};
