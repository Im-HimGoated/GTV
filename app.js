import * as THREE from './vendor/three.module.js';

const canvas = document.querySelector('#game');
const garage = document.querySelector('#garage');
const carGrid = document.querySelector('#car-grid');
const startButton = document.querySelector('#start-game');
const speedText = document.querySelector('#speed');
const areaText = document.querySelector('#area');
const fpsText = document.querySelector('#fps');
const timeText = document.querySelector('#time');
const playerDot = document.querySelector('#player-dot');

const cars = [
  { name: 'Comet', note: 'Balanced street coupe', color: 0xf04438, accent: 0xffffff, accel: 34, max: 52, grip: 3.2, turn: 2.15, shape: 'muscle' },
  { name: 'Vector', note: 'Fast highway wedge', color: 0xf7f7f2, accent: 0x191f24, accel: 28, max: 64, grip: 2.8, turn: 1.85, shape: 'wedge' },
  { name: 'Rally', note: 'Quick dirt drifter', color: 0x79f24a, accent: 0x18221a, accel: 38, max: 46, grip: 3.8, turn: 2.35, shape: 'rally' }
];

let selectedIndex = 0;
let started = false;

for (const [index, car] of cars.entries()) {
  const card = document.createElement('button');
  card.className = 'car-card';
  card.type = 'button';
  card.setAttribute('aria-pressed', String(index === selectedIndex));
  card.style.setProperty('--car-color', `#${car.color.toString(16).padStart(6, '0')}`);
  card.style.setProperty('--accent-color', `#${car.accent.toString(16).padStart(6, '0')}`);
  card.innerHTML = `
    <div class="mini-car ${car.shape}" aria-hidden="true">
      <span class="mini-shadow"></span>
      <span class="mini-body"></span>
      <span class="mini-hood"></span>
      <span class="mini-cabin"></span>
      <span class="mini-stripe"></span>
      <span class="mini-spoiler"></span>
      <span class="mini-wheel front"></span>
      <span class="mini-wheel rear"></span>
    </div>
    <strong>${car.name}</strong>
    <span>${car.note}</span>
  `;
  card.addEventListener('click', () => {
    selectedIndex = index;
    document.querySelectorAll('.car-card').forEach((item, itemIndex) => {
      item.setAttribute('aria-pressed', String(itemIndex === selectedIndex));
    });
    applyCarSkin();
  });
  carGrid.append(card);
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance'
});
let renderScale = Math.min(window.devicePixelRatio || 1, 1.35);
renderer.setPixelRatio(renderScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8bd7ea);
scene.fog = new THREE.Fog(0x8bd7ea, 130, 360);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 650);
camera.position.set(0, 13, 20);

const hemi = new THREE.HemisphereLight(0xf5fbff, 0x68765f, 2.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0c4, 2.1);
sun.position.set(-90, 130, 40);
scene.add(sun);

const sunDisc = new THREE.Mesh(
  new THREE.IcosahedronGeometry(12, 1),
  new THREE.MeshBasicMaterial({ color: 0xffe07a })
);
scene.add(sunDisc);
const moonDisc = new THREE.Mesh(
  new THREE.IcosahedronGeometry(8, 1),
  new THREE.MeshBasicMaterial({ color: 0xd7e7ff })
);
scene.add(moonDisc);

const materials = {
  grass: new THREE.MeshLambertMaterial({ color: 0x6cad5b }),
  forestFloor: new THREE.MeshLambertMaterial({ color: 0x4f8650 }),
  plaza: new THREE.MeshLambertMaterial({ color: 0x4b555b }),
  parking: new THREE.MeshLambertMaterial({ color: 0x30383d }),
  desert: new THREE.MeshLambertMaterial({ color: 0xf3cc73 }),
  desertEdge: new THREE.MeshLambertMaterial({ color: 0xd5ad62 }),
  asphalt: new THREE.MeshLambertMaterial({ color: 0x20262c }),
  lane: new THREE.MeshBasicMaterial({ color: 0xffe36f }),
  white: new THREE.MeshBasicMaterial({ color: 0xf5f7ef }),
  curb: new THREE.MeshLambertMaterial({ color: 0xd54c4c }),
  water: new THREE.MeshLambertMaterial({ color: 0x4aa2bf }),
  glass: new THREE.MeshLambertMaterial({ color: 0x16262f }),
  tire: new THREE.MeshLambertMaterial({ color: 0x14171a }),
  metal: new THREE.MeshLambertMaterial({ color: 0xa8a18f }),
  roof: new THREE.MeshLambertMaterial({ color: 0x20272d }),
  sidewalk: new THREE.MeshLambertMaterial({ color: 0xb9b7aa }),
  door: new THREE.MeshLambertMaterial({ color: 0x10171b }),
  neonPink: new THREE.MeshBasicMaterial({ color: 0xff4fd8 }),
  neonBlue: new THREE.MeshBasicMaterial({ color: 0x3ee7ff }),
  neonGreen: new THREE.MeshBasicMaterial({ color: 0x76ff72 }),
  lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff0a6, transparent: true, opacity: 0.0 }),
  headlightGlow: new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.0 }),
  skid: new THREE.MeshBasicMaterial({ color: 0x0d1114, transparent: true, opacity: 0.26 }),
  dust: new THREE.MeshBasicMaterial({ color: 0xd8b36b, transparent: true, opacity: 0.0 }),
  mountain: new THREE.MeshLambertMaterial({ color: 0xd8875d }),
  tree: new THREE.MeshLambertMaterial({ color: 0x2f8a52 }),
  trunk: new THREE.MeshLambertMaterial({ color: 0x8f5b35 })
};

const world = new THREE.Group();
scene.add(world);
const colliders = [];
const nightObjects = [];
const animatedSigns = [];

function flatRect(width, depth, material, x, z, rot = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = -rot;
  mesh.position.set(x, 0.014, z);
  world.add(mesh);
  return mesh;
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520, 1, 1), materials.grass);
ground.rotation.x = -Math.PI / 2;
world.add(ground);

flatRect(128, 128, materials.plaza, 0, 0);
flatRect(150, 118, materials.forestFloor, -132, -98);
flatRect(126, 96, materials.parking, 158, -102, -0.18);
flatRect(132, 102, materials.desertEdge, -146, 132, 0.22);

const desert = new THREE.Mesh(new THREE.PlaneGeometry(210, 190), materials.desert);
desert.rotation.x = -Math.PI / 2;
desert.position.set(-130, 0.012, 120);
world.add(desert);

const water = new THREE.Mesh(new THREE.PlaneGeometry(190, 170), materials.water);
water.rotation.x = -Math.PI / 2;
water.position.set(142, 0.008, -120);
world.add(water);

function box(width, height, depth, material, x, y, z, rot = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rot;
  world.add(mesh);
  return mesh;
}

function addCollider(x, z, width, depth) {
  colliders.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2
  });
}

function road(width, depth, x, z, rot = 0) {
  const base = box(width, 0.12, depth, materials.asphalt, x, 0.06, z, rot);
  const laneWidth = rot ? depth : width;
  for (let offset = -laneWidth / 2 + 16; offset < laneWidth / 2; offset += 32) {
    const stripe = box(6, 0.14, 0.42, materials.lane, x + Math.cos(rot) * offset, 0.14, z - Math.sin(rot) * offset, rot);
    stripe.scale.z = rot ? 18 : 1;
  }
  return base;
}

function roadBetween(a, b, width = 14) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  return road(width, length, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, angle);
}

function roadPath(points, width = 14, loop = false) {
  const count = loop ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    roadBetween(points[i], points[(i + 1) % points.length], width);
  }
}

for (let i = -2; i <= 2; i++) {
  road(170, 10, 0, i * 28);
  road(10, 170, i * 28, 0);
}

road(16, 240, -72, 20, -0.48);
road(18, 220, 76, -72, 0.78);
road(150, 16, 9, 86, 0);

roadPath([
  [-188, -156], [-88, -190], [34, -182], [160, -168], [218, -90],
  [212, 42], [154, 146], [40, 196], [-90, 188], [-196, 124], [-220, -22]
], 14, true);

roadPath([
  [-178, -94], [-142, -136], [-78, -132], [-38, -82], [-74, -34], [-148, -42]
], 12, true);
roadBetween([-74, -34], [-56, -56], 12);
roadBetween([-142, -136], [-88, -190], 12);

roadPath([
  [-206, 100], [-168, 64], [-112, 78], [-86, 132], [-134, 172], [-194, 154]
], 12, true);
roadBetween([-86, 132], [9, 86], 12);

roadBetween([154, -146], [160, -168], 12);
roadBetween([186, -62], [212, 42], 12);

function raceTrack() {
  const points = [
    [104, -140], [168, -146], [198, -112], [186, -62], [132, -54],
    [105, -82], [124, -112], [164, -108], [164, -88], [126, -88]
  ];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    road(18, length, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, angle);
    box(4, 0.22, length + 2, materials.curb, (a[0] + b[0]) / 2 + Math.cos(angle) * 11, 0.18, (a[1] + b[1]) / 2 - Math.sin(angle) * 11, angle);
  }
  box(10, 0.18, 4, materials.white, 126, 0.18, -139, Math.PI / 2);
  box(10, 0.18, 4, materials.asphalt, 136, 0.19, -139, Math.PI / 2);
  box(10, 0.18, 4, materials.white, 146, 0.18, -139, Math.PI / 2);
}
raceTrack();

function addBuilding(x, z, w, d, h, color) {
  const mat = new THREE.MeshLambertMaterial({ color });
  const trim = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.72) });
  const windowMat = new THREE.MeshBasicMaterial({ color: h > 18 ? 0xffd77a : 0x9ed7ee });
  const b = box(w, h, d, mat, x, h / 2, z);
  box(w + 4.2, 0.18, d + 4.2, materials.sidewalk, x, 0.11, z);
  box(w + 0.8, 0.72, d + 0.8, trim, x, 0.52, z);
  box(w + 1.4, 0.9, d + 1.4, materials.roof, x, h + 0.45, z);
  if (h > 20) {
    box(w * 0.48, 3.8, d * 0.46, trim, x, h + 2.2, z);
  }
  box(2.8, 3.3, 0.28, materials.door, x, 1.82, z + d / 2 + 0.18);

  const columns = Math.max(2, Math.floor(w / 3));
  for (let y = 5; y < h - 2; y += 4.8) {
    for (let i = 0; i < columns; i++) {
      const xOffset = -w / 2 + 2 + i * ((w - 4) / Math.max(1, columns - 1));
      box(1.15, 1.35, 0.2, windowMat, x + xOffset, y, z + d / 2 + 0.11);
      box(1.15, 1.05, 0.2, windowMat, x + xOffset, y, z - d / 2 - 0.11);
    }
    const sideRows = Math.max(1, Math.floor(d / 5));
    for (let i = 0; i < sideRows; i++) {
      const zOffset = -d / 2 + 2.4 + i * ((d - 4.8) / Math.max(1, sideRows - 1));
      box(0.2, 1.1, 1.1, windowMat, x + w / 2 + 0.11, y, z + zOffset);
      box(0.2, 1.1, 1.1, windowMat, x - w / 2 - 0.11, y, z + zOffset);
    }
  }
  if ((Math.round(x + z) % 3) === 0) {
    const signMat = [materials.neonPink, materials.neonBlue, materials.neonGreen][Math.abs(Math.round(x)) % 3];
    const sign = box(w * 0.7, 1.6, 0.24, signMat, x, 3.5, z + d / 2 + 0.26);
    animatedSigns.push(sign);
  }
  if (h > 16) {
    box(0.32, 5.4, 0.32, materials.metal, x + w * 0.25, h + 3.1, z - d * 0.2);
    box(3.2, 0.22, 0.22, materials.metal, x + w * 0.25, h + 5.7, z - d * 0.2, Math.PI / 2);
  }
  addCollider(x, z, w + 2.8, d + 2.8);
  return b;
}

const buildingColors = [0x324a59, 0x455d6b, 0x68747b, 0x3d5360, 0x786b5a];
for (let x = -56; x <= 56; x += 28) {
  for (let z = -56; z <= 56; z += 28) {
    if (Math.abs(x) < 12 || Math.abs(z) < 12) continue;
    const h = 9 + ((x * x + z * z) % 25);
    addBuilding(x + 9, z + 8, 12, 13, h, buildingColors[Math.abs(x + z) % buildingColors.length]);
  }
}

function tree(x, z) {
  box(1.3, 5, 1.3, materials.trunk, x, 2.5, z);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(4.4, 9, 5), materials.tree);
  crown.position.set(x, 9.4, z);
  world.add(crown);
}

function sign(x, z, labelColor = 0xffe36f, rot = 0) {
  box(0.35, 5.2, 0.35, materials.metal, x, 2.6, z, rot);
  box(5.4, 2.2, 0.32, new THREE.MeshLambertMaterial({ color: labelColor }), x, 5.7, z, rot);
}

function streetLight(x, z, rot = 0) {
  box(0.28, 8, 0.28, materials.metal, x, 4, z, rot);
  box(0.32, 0.32, 3.2, materials.metal, x + Math.sin(rot) * 1.4, 8, z + Math.cos(rot) * 1.4, rot);
  box(1.1, 0.42, 0.8, materials.white, x + Math.sin(rot) * 2.8, 7.72, z + Math.cos(rot) * 2.8, rot);
  const glow = box(3.2, 0.16, 3.2, materials.lampGlow, x + Math.sin(rot) * 2.8, 7.45, z + Math.cos(rot) * 2.8, rot);
  nightObjects.push(glow);
}

function rail(x, z, length, rot = 0) {
  box(0.42, 0.78, length, materials.metal, x, 0.78, z, rot);
}

function crosswalk(x, z, rot = 0) {
  for (let i = -2; i <= 2; i++) {
    const offset = i * 1.25;
    box(7.4, 0.08, 0.55, materials.white, x + Math.sin(rot) * offset, 0.19, z + Math.cos(rot) * offset, rot);
  }
}

function trafficLight(x, z, rot = 0) {
  box(0.26, 6.5, 0.26, materials.metal, x, 3.25, z, rot);
  const housing = box(1.0, 2.1, 0.42, materials.door, x + Math.sin(rot) * 0.68, 6.1, z + Math.cos(rot) * 0.68, rot);
  const red = box(0.44, 0.36, 0.14, new THREE.MeshBasicMaterial({ color: 0xff3b30 }), housing.position.x, 6.65, housing.position.z + Math.cos(rot) * 0.23, rot);
  const amber = box(0.44, 0.36, 0.14, new THREE.MeshBasicMaterial({ color: 0xffcc00 }), housing.position.x, 6.1, housing.position.z + Math.cos(rot) * 0.23, rot);
  const green = box(0.44, 0.36, 0.14, new THREE.MeshBasicMaterial({ color: 0x30d158 }), housing.position.x, 5.55, housing.position.z + Math.cos(rot) * 0.23, rot);
  animatedSigns.push(red, amber, green);
}

function billboard(x, z, color, rot = 0) {
  box(0.5, 8, 0.5, materials.metal, x - Math.cos(rot) * 3, 4, z + Math.sin(rot) * 3, rot);
  box(0.5, 8, 0.5, materials.metal, x + Math.cos(rot) * 3, 4, z - Math.sin(rot) * 3, rot);
  const face = box(10, 4.8, 0.42, new THREE.MeshBasicMaterial({ color }), x, 8.4, z, rot);
  animatedSigns.push(face);
}

function gasStation(x, z, rot = 0) {
  box(22, 0.2, 17, materials.sidewalk, x, 0.14, z, rot);
  box(18, 1.1, 13, materials.neonBlue, x, 5.9, z, rot);
  for (const px of [-6, 6]) {
    for (const pz of [-4, 4]) {
      box(0.55, 5.8, 0.55, materials.metal, x + Math.cos(rot) * px + Math.sin(rot) * pz, 2.9, z - Math.sin(rot) * px + Math.cos(rot) * pz, rot);
    }
  }
  for (const px of [-4, 4]) {
    box(2.2, 2.4, 1.2, materials.neonPink, x + Math.cos(rot) * px, 1.35, z - Math.sin(rot) * px, rot);
  }
  sign(x + Math.cos(rot) * 13, z - Math.sin(rot) * 13, 0x3ee7ff, rot);
}

function palm(x, z) {
  const trunk = box(1.0, 10, 1.0, materials.trunk, x, 5, z, 0.25);
  trunk.rotation.z = 0.12;
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 4), materials.tree);
    leaf.position.set(x, 10.8, z);
    leaf.rotation.z = Math.PI / 2;
    leaf.rotation.y = i * Math.PI * 0.4;
    world.add(leaf);
  }
}

function lowWall(x, z, length, rot = 0, color = 0xb9b7aa) {
  box(1.0, 1.4, length, new THREE.MeshLambertMaterial({ color }), x, 0.72, z, rot);
}

function entryGate(x, z, color, rot = 0) {
  box(1.2, 8.5, 1.2, materials.metal, x - Math.cos(rot) * 5, 4.25, z + Math.sin(rot) * 5, rot);
  box(1.2, 8.5, 1.2, materials.metal, x + Math.cos(rot) * 5, 4.25, z - Math.sin(rot) * 5, rot);
  const top = box(11.8, 1.4, 1.0, new THREE.MeshBasicMaterial({ color }), x, 8.8, z, rot);
  animatedSigns.push(top);
}

function parkingLines(x, z, rows, cols, rot = 0) {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      box(0.45, 0.12, 8, materials.white, x + col * 8 * Math.cos(rot) + row * 12 * Math.sin(rot), 0.19, z - col * 8 * Math.sin(rot) + row * 12 * Math.cos(rot), rot);
    }
  }
}

function grandstand(x, z, rot = 0) {
  for (let i = 0; i < 4; i++) {
    box(34, 1.1, 4.2, new THREE.MeshLambertMaterial({ color: 0x6b7074 }), x, 1 + i * 1.05, z + i * 3.8, rot);
  }
  box(36, 0.5, 1.2, materials.neonPink, x, 5.1, z - 3, rot);
}

function forestCabin(x, z, rot = 0) {
  const wood = new THREE.MeshLambertMaterial({ color: 0x8b5e3c });
  box(12, 5.2, 10, wood, x, 2.6, z, rot);
  box(14, 1.4, 12, materials.roof, x, 5.8, z, rot);
  box(2.5, 2.8, 0.22, materials.door, x, 1.55, z + 5.12, rot);
  addCollider(x, z, 14, 12);
}

function parkedCar(x, z, color, rot = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rot;
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const main = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 5.2), bodyMat);
  main.position.y = 0.9;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.85, 2.2), materials.glass);
  cab.position.set(0, 1.55, -0.15);
  group.add(main, cab);
  const smallWheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 10);
  smallWheelGeo.rotateZ(Math.PI / 2);
  for (const xSide of [-1.75, 1.75]) {
    for (const zSide of [-1.75, 1.8]) {
      const wheel = new THREE.Mesh(smallWheelGeo, materials.tire);
      wheel.position.set(xSide, 0.48, zSide);
      group.add(wheel);
    }
  }
  world.add(group);
  addCollider(x, z, 5.8, 5.8);
}

for (let i = 0; i < 90; i++) {
  const angle = i * 2.399;
  const radius = 70 + (i % 19) * 7;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  if (Math.abs(x) < 88 && Math.abs(z) < 88) continue;
  if (x > 70 && z < -45) continue;
  tree(x, z);
}

for (const x of [-42, -14, 14, 42]) {
  streetLight(x, -14, Math.PI / 2);
  streetLight(x, 42, Math.PI / 2);
}
for (const z of [-42, -14, 14, 42]) {
  streetLight(-14, z, 0);
  streetLight(42, z, 0);
}

for (const point of [[0, -7], [0, 35], [0, -35]]) {
  crosswalk(point[0], point[1], 0);
}
for (const point of [[-7, 0], [35, 0], [-35, 0]]) {
  crosswalk(point[0], point[1], Math.PI / 2);
}

for (const light of [[18, 18, 0], [-18, 18, Math.PI], [18, -18, 0], [-18, -18, Math.PI]]) {
  trafficLight(light[0], light[1], light[2]);
}

billboard(-92, -84, 0xff4fd8, -0.48);
billboard(88, 28, 0x3ee7ff, 0.78);
gasStation(-102, 102, -0.35);

for (let i = 0; i < 12; i++) {
  palm(-194 + i * 13, 64 + Math.sin(i * 1.8) * 12);
}

sign(16, 78, 0x65d2ff, Math.PI / 2);
sign(-92, -54, 0x76ff72, -0.48);
sign(-96, 94, 0xffca3a, Math.PI / 2);
sign(150, -160, 0xff595e, Math.PI / 2);

forestCabin(-135, -94, 0.45);
parkingLines(132, -82, 3, 5, Math.PI / 2);
grandstand(178, -126, -0.3);

lowWall(86, 42, 22, 0, 0x9da3a2);
lowWall(86, -42, 22, 0, 0x9da3a2);
lowWall(-86, 42, 22, 0, 0x9da3a2);
lowWall(-86, -42, 22, 0, 0x9da3a2);
lowWall(42, 86, 22, Math.PI / 2, 0x9da3a2);
lowWall(-42, 86, 22, Math.PI / 2, 0x9da3a2);
lowWall(42, -86, 22, Math.PI / 2, 0x9da3a2);
lowWall(-42, -86, 22, Math.PI / 2, 0x9da3a2);
lowWall(-212, -96, 92, 0, 0x5b6f53);
lowWall(-70, -154, 82, Math.PI / 2, 0x5b6f53);
lowWall(-206, 184, 88, Math.PI / 2, 0xd0aa65);
lowWall(-74, 158, 74, 0, 0xd0aa65);

for (let i = 0; i < 8; i++) {
  rail(126 + i * 9, -154, 7, Math.PI / 2);
  rail(208, -96 + i * 9, 7, 0);
}

sign(-42, 96, 0x65d2ff, Math.PI / 2);
sign(116, -38, 0xff595e, 0.35);
sign(-118, 62, 0xffca3a, -0.7);

parkedCar(70, 42, 0x2f80ed, Math.PI * 0.5);
parkedCar(-42, -70, 0xffca3a, -0.08);
parkedCar(92, 70, 0xe4572e, Math.PI * 0.5);
parkedCar(-154, 116, 0x6c63ff, -0.62);
parkedCar(-70, 42, 0x33d17a, Math.PI * 0.5);
parkedCar(70, -42, 0xff5c8a, Math.PI);
parkedCar(118, -104, 0xffffff, -0.8);
parkedCar(178, -72, 0x2f80ed, 0.4);

for (let i = 0; i < 24; i++) {
  const x = -210 + i * 10 + (i % 3) * 9;
  const z = 152 + Math.sin(i) * 28;
  const cactus = box(1.5, 8 + (i % 4), 1.5, materials.tree, x, 4, z);
  cactus.scale.x = 0.8;
}

for (let i = 0; i < 14; i++) {
  const hill = new THREE.Mesh(new THREE.ConeGeometry(22 + i * 2, 22 + (i % 5) * 7, 5), materials.mountain);
  hill.position.set(-220 + i * 33, 11, 205 + Math.sin(i * 1.7) * 20);
  hill.rotation.y = i;
  world.add(hill);
}

const car = new THREE.Group();
scene.add(car);
const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 7), new THREE.MeshLambertMaterial({ color: cars[0].color }));
body.position.y = 1.15;
car.add(body);
const hood = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 2.4), body.material);
hood.position.set(0, 1.55, -2.1);
car.add(hood);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 2.4), materials.glass);
cabin.position.set(0, 2.05, 0.55);
car.add(cabin);
const spoiler = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.28, 0.4), new THREE.MeshLambertMaterial({ color: cars[0].accent }));
spoiler.position.set(0, 2.05, 3.25);
car.add(spoiler);
const stripeMat = new THREE.MeshBasicMaterial({ color: cars[0].accent });
const centerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 6.8), stripeMat);
centerStripe.position.set(0, 1.81, -0.04);
car.add(centerStripe);
const leftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 6.2), stripeMat);
leftStripe.position.set(-1.15, 1.82, -0.18);
car.add(leftStripe);
const rightStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 6.2), stripeMat);
rightStripe.position.set(1.15, 1.82, -0.18);
car.add(rightStripe);
const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 1.05), materials.metal);
hoodScoop.position.set(0, 1.86, -2.2);
car.add(hoodScoop);
const splitter = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.22, 0.46), materials.metal);
splitter.position.set(0, 0.62, -3.7);
car.add(splitter);
const rearLightMat = new THREE.MeshBasicMaterial({ color: 0xff3636 });
const rearLightLeft = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 0.16), rearLightMat);
rearLightLeft.position.set(-1.25, 1.05, 3.58);
car.add(rearLightLeft);
const rearLightRight = rearLightLeft.clone();
rearLightRight.position.x = 1.25;
car.add(rearLightRight);
const sidePanelLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 2.2), stripeMat);
sidePanelLeft.position.set(-2.26, 1.24, 0.6);
car.add(sidePanelLeft);
const sidePanelRight = sidePanelLeft.clone();
sidePanelRight.position.x = 2.26;
car.add(sidePanelRight);
const wheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.52, 12);
wheelGeo.rotateZ(Math.PI / 2);
const carWheels = [];
for (const x of [-2.25, 2.25]) {
  for (const z of [-2.35, 2.45]) {
    const wheel = new THREE.Mesh(wheelGeo, materials.tire);
    wheel.position.set(x, 0.65, z);
    car.add(wheel);
    carWheels.push(wheel);
  }
}
const lights = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.22), materials.white);
lights.position.set(0, 1.2, -3.58);
car.add(lights);
const headlightBeamLeft = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 12), materials.headlightGlow);
headlightBeamLeft.position.set(-1.0, 0.2, -9.2);
headlightBeamLeft.rotation.x = -Math.PI / 2;
car.add(headlightBeamLeft);
const headlightBeamRight = headlightBeamLeft.clone();
headlightBeamRight.position.x = 1.0;
car.add(headlightBeamRight);
const grille = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.16), materials.metal);
grille.position.set(0, 0.95, -3.64);
car.add(grille);
car.position.set(0, 0, 0);

const skidMarks = [];
const dustPuffs = [];
let skidIndex = 0;
let dustIndex = 0;
for (let i = 0; i < 42; i++) {
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.8), materials.skid.clone());
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.22;
  mark.visible = false;
  world.add(mark);
  skidMarks.push(mark);
}
for (let i = 0; i < 28; i++) {
  const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), materials.dust.clone());
  puff.position.y = 1.1;
  puff.visible = false;
  world.add(puff);
  dustPuffs.push({ mesh: puff, life: 0 });
}

function applyCarSkin() {
  const active = cars[selectedIndex];
  body.material.color.setHex(active.color);
  hood.material.color.setHex(active.color);
  spoiler.material.color.setHex(active.accent);
  stripeMat.color.setHex(active.accent);

  body.scale.set(1, 1, 1);
  hood.scale.set(1, 1, 1);
  cabin.scale.set(1, 1, 1);
  spoiler.visible = true;
  hoodScoop.visible = true;
  centerStripe.visible = true;
  leftStripe.visible = active.shape !== 'wedge';
  rightStripe.visible = active.shape !== 'wedge';

  if (active.shape === 'wedge') {
    body.scale.set(1.08, 0.78, 1.12);
    hood.scale.set(1.12, 0.62, 1.35);
    cabin.scale.set(0.82, 0.72, 0.88);
    cabin.position.set(0, 1.72, 0.85);
    spoiler.position.set(0, 1.58, 3.36);
    hoodScoop.visible = false;
    splitter.scale.set(1.14, 1, 1);
  } else if (active.shape === 'rally') {
    body.scale.set(0.94, 1.08, 0.96);
    hood.scale.set(0.96, 1, 0.92);
    cabin.scale.set(0.95, 1.05, 1);
    cabin.position.set(0, 2.12, 0.42);
    spoiler.position.set(0, 2.18, 3.15);
    splitter.scale.set(0.9, 1, 1);
  } else {
    cabin.position.set(0, 2.05, 0.55);
    spoiler.position.set(0, 2.05, 3.25);
    splitter.scale.set(1, 1, 1);
  }
}

const keys = new Set();
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === 'n') worldTime = (worldTime + 0.25) % 1;
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

let dragging = false;
let lastPointer = { x: 0, y: 0 };
let cameraYaw = Math.PI;
let cameraPitch = 0.34;
let cameraDistance = 18;

canvas.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastPointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  cameraYaw -= (event.clientX - lastPointer.x) * 0.006;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + (event.clientY - lastPointer.y) * 0.004, 0.1, 0.9);
  lastPointer = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointerup', () => {
  dragging = false;
});
canvas.addEventListener('wheel', (event) => {
  cameraDistance = THREE.MathUtils.clamp(cameraDistance + event.deltaY * 0.018, 9, 35);
}, { passive: true });

startButton.addEventListener('click', () => {
  started = true;
  garage.classList.add('hidden');
  areaText.textContent = 'Downtown';
});

const state = {
  velocity: 0,
  yaw: 0,
  steer: 0,
  slide: 0,
  suspension: 0,
  braking: false,
  surface: 'Road'
};

const clock = new THREE.Clock();
let worldTime = 0.19;
let fpsTimer = 0;
let fpsFrames = 0;
const carRadius = 3.15;
const dayColors = {
  sky: new THREE.Color(0x8bd7ea),
  fog: new THREE.Color(0x8bd7ea),
  ground: new THREE.Color(0x6cad5b),
  desert: new THREE.Color(0xf3cc73),
  water: new THREE.Color(0x4aa2bf)
};
const nightColors = {
  sky: new THREE.Color(0x101a33),
  fog: new THREE.Color(0x18223a),
  ground: new THREE.Color(0x314d3d),
  desert: new THREE.Color(0x6d5a45),
  water: new THREE.Color(0x153a56)
};

function resolveCollisions(previousPosition) {
  let hit = false;
  for (const collider of colliders) {
    const closestX = THREE.MathUtils.clamp(car.position.x, collider.minX, collider.maxX);
    const closestZ = THREE.MathUtils.clamp(car.position.z, collider.minZ, collider.maxZ);
    let dx = car.position.x - closestX;
    let dz = car.position.z - closestZ;
    let distSq = dx * dx + dz * dz;

    if (distSq >= carRadius * carRadius) continue;

    if (distSq < 0.0001) {
      const fromLeft = Math.abs(previousPosition.x - collider.minX);
      const fromRight = Math.abs(previousPosition.x - collider.maxX);
      const fromTop = Math.abs(previousPosition.z - collider.minZ);
      const fromBottom = Math.abs(previousPosition.z - collider.maxZ);
      const side = Math.min(fromLeft, fromRight, fromTop, fromBottom);
      if (side === fromLeft) dx = -1;
      else if (side === fromRight) dx = 1;
      else if (side === fromTop) dz = -1;
      else dz = 1;
      distSq = 1;
    }

    const dist = Math.sqrt(distSq);
    const push = carRadius - dist + 0.04;
    car.position.x += (dx / dist) * push;
    car.position.z += (dz / dist) * push;
    hit = true;
  }

  if (hit) {
    state.velocity *= -0.18;
    return true;
  }
  return false;
}

function surfaceAt(x, z) {
  const downtownRoad = Math.abs(x) < 86 && Math.abs(z) < 86 && (Math.abs(x % 28) < 6 || Math.abs(z % 28) < 6);
  const highway = Math.abs(x + 72 + z * 0.5) < 11 || Math.abs(x - 76 - z * 0.8) < 12 || Math.abs(z - 86) < 10;
  const track = x > 86 && z < -46;
  const desertZone = x < -62 && z > 64;
  const forestZone = x < -76 && z < -34;
  if (downtownRoad || highway || track) return { name: track ? 'Track' : 'Road', grip: track ? 1.15 : 1.0, dust: false };
  if (desertZone) return { name: 'Sand', grip: 0.62, dust: true };
  if (forestZone) return { name: 'Dirt', grip: 0.72, dust: true };
  return { name: 'Grass', grip: 0.78, dust: true };
}

function emitSkid(position, yaw, intensity) {
  const mark = skidMarks[skidIndex];
  skidIndex = (skidIndex + 1) % skidMarks.length;
  mark.position.set(position.x, 0.23, position.z);
  mark.rotation.z = -yaw;
  mark.scale.setScalar(THREE.MathUtils.clamp(intensity, 0.55, 1.45));
  mark.material.opacity = 0.12 + Math.min(intensity, 1) * 0.24;
  mark.visible = true;
}

function emitDust(position, intensity) {
  const puff = dustPuffs[dustIndex];
  dustIndex = (dustIndex + 1) % dustPuffs.length;
  puff.mesh.position.set(position.x, 0.9, position.z);
  puff.mesh.scale.setScalar(THREE.MathUtils.clamp(intensity, 0.5, 1.9));
  puff.mesh.material.opacity = 0.24;
  puff.mesh.visible = true;
  puff.life = 0.55;
}

function updateEffects(dt) {
  for (const puff of dustPuffs) {
    if (puff.life <= 0) continue;
    puff.life -= dt;
    puff.mesh.position.y += dt * 2.2;
    puff.mesh.scale.multiplyScalar(1 + dt * 1.7);
    puff.mesh.material.opacity = Math.max(0, puff.life * 0.42);
    if (puff.life <= 0) puff.mesh.visible = false;
  }
  for (const mark of skidMarks) {
    if (!mark.visible) continue;
    mark.material.opacity *= Math.max(0, 1 - dt * 0.03);
    if (mark.material.opacity < 0.03) mark.visible = false;
  }
}

function updateCar(dt) {
  const spec = cars[selectedIndex];
  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const brake = keys.has(' ') || keys.has('shift');
  const surface = surfaceAt(car.position.x, car.position.z);
  state.surface = surface.name;
  state.braking = brake || reverse;

  if (started) {
    if (forward) state.velocity += spec.accel * surface.grip * dt;
    if (reverse) state.velocity -= spec.accel * 0.62 * surface.grip * dt;
    if (!forward && !reverse) state.velocity *= Math.max(0, 1 - spec.grip * surface.grip * 0.45 * dt);
    if (brake) {
      state.velocity *= Math.max(0, 1 - (3.5 + surface.grip * 1.3) * dt);
      state.slide += Math.sign(state.steer || 1) * Math.min(Math.abs(state.velocity) / 45, 1) * dt * 1.4;
    }
  }

  const maxSpeed = spec.max * (0.62 + surface.grip * 0.38);
  state.velocity = THREE.MathUtils.clamp(state.velocity, -18, maxSpeed);
  const targetSteer = (left ? 1 : 0) + (right ? -1 : 0);
  state.steer = THREE.MathUtils.lerp(state.steer, targetSteer, 1 - Math.pow(0.001, dt));
  const speedFactor = THREE.MathUtils.clamp(Math.abs(state.velocity) / 28, 0.18, 1);
  const steeringGrip = THREE.MathUtils.lerp(1.15, 0.62, speedFactor) * surface.grip;
  state.slide += state.steer * Math.max(0, speedFactor - 0.55) * (1.05 - surface.grip) * dt * 2.3;
  state.slide = THREE.MathUtils.lerp(state.slide, 0, 1 - Math.pow(0.045 + surface.grip * 0.08, dt));
  state.slide = THREE.MathUtils.clamp(state.slide, -0.65, 0.65);
  state.yaw += (state.steer * spec.turn * speedFactor * steeringGrip + state.slide * 0.72) * Math.sign(state.velocity || 1) * dt;

  const forwardVector = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
  const slideVector = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
  const previousPosition = car.position.clone();
  car.position.addScaledVector(forwardVector, state.velocity * dt);
  car.position.addScaledVector(slideVector, state.slide * Math.abs(state.velocity) * dt * 0.72);
  car.position.x = THREE.MathUtils.clamp(car.position.x, -248, 248);
  car.position.z = THREE.MathUtils.clamp(car.position.z, -248, 248);
  resolveCollisions(previousPosition);
  car.rotation.y = state.yaw;
  state.suspension = THREE.MathUtils.lerp(state.suspension, Math.sin(clock.elapsedTime * 16) * Math.min(Math.abs(state.velocity) / 90, 0.08), 1 - Math.pow(0.08, dt));
  car.position.y = Math.abs(state.velocity) > 2 ? Math.abs(state.suspension) : 0;
  body.rotation.z = -state.steer * 0.07 - state.slide * 0.18;
  body.rotation.x = Math.max(-0.08, Math.min(0.08, state.velocity / spec.max * 0.05));
  cabin.rotation.z = -state.steer * 0.05 - state.slide * 0.12;
  rearLightMat.color.setHex(state.braking ? 0xff1010 : 0xff3636);
  for (const wheel of carWheels) {
    wheel.rotation.x -= state.velocity * dt * 1.7;
  }

  const effectIntensity = Math.abs(state.slide) + (brake && Math.abs(state.velocity) > 8 ? 0.45 : 0);
  if (started && effectIntensity > 0.35 && Math.abs(state.velocity) > 12) {
    emitSkid(car.position, state.yaw, effectIntensity);
  }
  if (started && surface.dust && Math.abs(state.velocity) > 8 && Math.random() < dt * 16) {
    emitDust(car.position, Math.abs(state.velocity) / 36);
  }
}

function updateCamera(dt) {
  if (!dragging) cameraYaw = THREE.MathUtils.lerp(cameraYaw, state.yaw + Math.PI, 1 - Math.pow(0.06, dt));
  const speedPullback = THREE.MathUtils.clamp(Math.abs(state.velocity) / 55, 0, 1) * 5;
  const offset = new THREE.Vector3(
    Math.sin(cameraYaw) * Math.cos(cameraPitch) * (cameraDistance + speedPullback),
    Math.sin(cameraPitch) * (cameraDistance + speedPullback) + 3,
    Math.cos(cameraYaw) * Math.cos(cameraPitch) * (cameraDistance + speedPullback)
  );
  const target = car.position.clone().add(new THREE.Vector3(0, 2, 0));
  const desired = target.clone().add(offset);
  camera.position.lerp(desired, 1 - Math.pow(0.0008, dt));
  camera.lookAt(target);
}

function updateWorldTime(dt) {
  worldTime = (worldTime + dt / 95) % 1;
  const sunAngle = worldTime * Math.PI * 2;
  const sunHeight = Math.sin(sunAngle);
  const daylight = THREE.MathUtils.smoothstep(sunHeight, -0.22, 0.44);
  const night = 1 - daylight;
  const sunset = Math.max(0, 1 - Math.abs(sunHeight) * 4) * 0.65;

  scene.background = dayColors.sky.clone().lerp(nightColors.sky, night).lerp(new THREE.Color(0xff9d6e), sunset);
  scene.fog.color.copy(dayColors.fog.clone().lerp(nightColors.fog, night).lerp(new THREE.Color(0xd47b6a), sunset * 0.55));
  scene.fog.near = 115 - night * 20;
  scene.fog.far = 360 - night * 80;

  ground.material.color.copy(dayColors.ground.clone().lerp(nightColors.ground, night));
  desert.material.color.copy(dayColors.desert.clone().lerp(nightColors.desert, night));
  water.material.color.copy(dayColors.water.clone().lerp(nightColors.water, night));

  hemi.intensity = 0.75 + daylight * 1.65;
  sun.intensity = 0.18 + daylight * 2.2;
  sun.color.setHex(sunset > 0.25 ? 0xffb36a : 0xfff0c4);
  sun.position.set(Math.cos(sunAngle) * 120, Math.max(12, sunHeight * 150), Math.sin(sunAngle) * 90);
  sunDisc.position.copy(sun.position).normalize().multiplyScalar(230);
  moonDisc.position.copy(sun.position).multiplyScalar(-1).normalize().multiplyScalar(210);
  sunDisc.visible = daylight > 0.08;
  moonDisc.visible = night > 0.12;

  materials.lampGlow.opacity = night * 0.54;
  materials.headlightGlow.opacity = night * 0.42;
  for (const object of nightObjects) object.visible = night > 0.12;
  animatedSigns.forEach((sign, index) => {
    sign.visible = daylight > 0.05 || (index + Math.floor(worldTime * 24)) % 3 !== 0;
  });

  const hour = Math.floor((worldTime * 24 + 6) % 24);
  if (hour >= 5 && hour < 11) timeText.textContent = 'Morning';
  else if (hour >= 11 && hour < 17) timeText.textContent = 'Day';
  else if (hour >= 17 && hour < 20) timeText.textContent = 'Dusk';
  else timeText.textContent = 'Night';
}

function areaName() {
  const { x, z } = car.position;
  if (x > 82 && z < -46) return 'Racetrack';
  if (x < -78 && z < -34) return 'Forest';
  if (x < -72 && z > 56 && z < 148) return 'Gas Stop';
  if (x < -60 && z > 70) return 'Desert';
  if (Math.abs(x) < 78 && Math.abs(z) < 78) return 'Downtown';
  if (Math.abs(x + 72 + z * 0.5) < 26 || Math.abs(x - 76 - z * 0.8) < 28) return 'Highway';
  return 'Outskirts';
}

function updateHud(dt) {
  speedText.textContent = Math.round(Math.abs(state.velocity) * 3.2);
  areaText.textContent = started ? `${areaName()} / ${state.surface}` : 'Garage';
  playerDot.style.left = `${THREE.MathUtils.clamp((car.position.x + 260) / 520 * 100, 3, 97)}%`;
  playerDot.style.top = `${THREE.MathUtils.clamp((car.position.z + 260) / 520 * 100, 3, 97)}%`;
  fpsTimer += dt;
  fpsFrames++;
  if (fpsTimer > 0.5) {
    const fps = Math.round(fpsFrames / fpsTimer);
    fpsText.textContent = fps;
    if (fps < 45 && renderScale > 1) {
      renderScale = 1;
      renderer.setPixelRatio(renderScale);
      renderer.setSize(window.innerWidth, window.innerHeight);
    } else if (fps > 58 && renderScale < 1.2 && (window.devicePixelRatio || 1) > 1) {
      renderScale = Math.min(window.devicePixelRatio || 1, 1.2);
      renderer.setPixelRatio(renderScale);
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
    fpsTimer = 0;
    fpsFrames = 0;
  }
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.033);
  updateCar(dt);
  updateCamera(dt);
  updateWorldTime(dt);
  updateEffects(dt);
  updateHud(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderScale = Math.min(renderScale, window.devicePixelRatio || 1, 1.35);
  renderer.setPixelRatio(renderScale);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
