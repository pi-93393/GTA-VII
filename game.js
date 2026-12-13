import * as THREE from 'three';

/* ============================================================
   GTA VII - PARIS
   Monde ouvert 3D dans le navigateur : conduite, missions,
   police, PNJ, minimap + carte interactive, cycle jour/nuit.
   ============================================================ */

// ---------- Constantes du monde ----------
const CELL = 76;
const N = 11;
const RW = 16;
const HALF = (N - 1) * CELL / 2;
const rp = i => i * CELL - HALF;

const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

const RIVER_Z1 = rp(5) + RW / 2;
const RIVER_Z2 = rp(6) - RW / 2;

// ---------- Rendu ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5e0);
scene.fog = new THREE.Fog(0x87b5e0, 80, 460);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);

const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x53442e, 0.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.0);
sun.position.set(200, 300, 100);
scene.add(sun);

const headlight = new THREE.SpotLight(0xfff3cc, 0, 60, 0.5, 0.5, 1);
headlight.visible = false;
scene.add(headlight, headlight.target);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Collisions ----------
const colliders = [];
function addCollider(x1, z1, x2, z2) { colliders.push({ x1, z1, x2, z2 }); }
function addBoxCollider(x, z, w, d) { addCollider(x - w / 2, z - d / 2, x + w / 2, z + d / 2); }

function collideCircle(p, r) {
  let hit = false;
  for (const c of colliders) {
    if (p.x > c.x1 - r && p.x < c.x2 + r && p.z > c.z1 - r && p.z < c.z2 + r) {
      const dx1 = p.x - (c.x1 - r), dx2 = (c.x2 + r) - p.x;
      const dz1 = p.z - (c.z1 - r), dz2 = (c.z2 + r) - p.z;
      const m = Math.min(dx1, dx2, dz1, dz2);
      if (m === dx1) p.x = c.x1 - r;
      else if (m === dx2) p.x = c.x2 + r;
      else if (m === dz1) p.z = c.z1 - r;
      else p.z = c.z2 + r;
      hit = true;
    }
  }
  return hit;
}

// ---------- Sol ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(3000, 3000),
  new THREE.MeshLambertMaterial({ color: 0x2c3326 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
scene.add(ground);

const asphalt = new THREE.Mesh(
  new THREE.PlaneGeometry((N - 1) * CELL + RW, (N - 1) * CELL + RW),
  new THREE.MeshLambertMaterial({ color: 0x3a3e45 })
);
asphalt.rotation.x = -Math.PI / 2;
scene.add(asphalt);

const water = new THREE.Mesh(
  new THREE.PlaneGeometry((N - 1) * CELL + RW, RIVER_Z2 - RIVER_Z1 + 10),
  new THREE.MeshLambertMaterial({ color: 0x1d4e6b })
);
water.rotation.x = -Math.PI / 2;
water.position.set(0, -1.4, (RIVER_Z1 + RIVER_Z2) / 2);
scene.add(water);

// ---------- Trottoirs ----------
const blockPlates = [];
const parkBlocks = new Set(['2,8', '8,7', '1,3', '7,4']);
const landmarkBlocks = {
  '2,8': 'eiffel', '7,2': 'arc', '4,5': 'notredame', '6,7': 'louvre',
  '3,0': 'sacre', '4,0': 'moulin', '5,8': 'montparnasse'
};
for (let bx = 0; bx < N - 1; bx++) {
  for (let bz = 0; bz < N - 1; bz++) {
    if (bz === 5 && bx !== 4) continue;
    const cx = rp(bx) + CELL / 2, cz = rp(bz) + CELL / 2;
    let color = 0x8f8a80;
    if (parkBlocks.has(bx + ',' + bz)) color = 0x4a6b3a;
    blockPlates.push({ x: cx, z: cz, color });
  }
}
{
  const geo = new THREE.BoxGeometry(CELL - RW, 0.3, CELL - RW);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), blockPlates.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  blockPlates.forEach((b, i) => {
    m4.makeTranslation(b.x, 0.15, b.z);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.set(b.color));
  });
  scene.add(mesh);
}

// ---------- Batiments ----------
{
  const walls = [], roofs = [];
  const palette = [0xd8cfc0, 0xcfc4b2, 0xe2d9ca, 0xc9beb0, 0xd4c8b5];
  for (let bx = 0; bx < N - 1; bx++) {
    for (let bz = 0; bz < N - 1; bz++) {
      const key = bx + ',' + bz;
      if (bz === 5 || parkBlocks.has(key) || landmarkBlocks[key]) continue;
      const cx = rp(bx) + CELL / 2, cz = rp(bz) + CELL / 2;
      const centerBonus = 1 - Math.abs(bx - 4.5) / 6 - Math.abs(bz - 4.5) / 6;
      for (const ox of [-13, 13]) {
        for (const oz of [-13, 13]) {
          if (Math.random() < 0.12) continue;
          const w = rand(15, 22), d = rand(15, 22);
          const modern = Math.random() < 0.08;
          const h = modern ? rand(40, 70) : rand(11, 22) + Math.max(0, centerBonus) * 14;
          const x = cx + ox, z = cz + oz;
          walls.push({
            x, z, w, d, h,
            color: modern ? 0x6f7d8c : palette[irand(0, palette.length - 1)],
            modern
          });
          roofs.push({ x, z, w: w * 0.94, d: d * 0.94, h: modern ? 1.5 : 3, y: h, color: modern ? 0x46505a : 0x585d63 });
          addBoxCollider(x, z, w, d);
        }
      }
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const wallMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), walls.length);
  walls.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
    wallMesh.setMatrixAt(i, m4);
    wallMesh.setColorAt(i, col.set(b.color));
  });
  scene.add(wallMesh);
  const roofMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), roofs.length);
  roofs.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, b.y + b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
    roofMesh.setMatrixAt(i, m4);
    roofMesh.setColorAt(i, col.set(b.color));
  });
  scene.add(roofMesh);
}

// ---------- Arbres ----------
{
  const trunks = [], leaves = [];
  for (const key of parkBlocks) {
    const [bx, bz] = key.split(',').map(Number);
    const cx = rp(bx) + CELL / 2, cz = rp(bz) + CELL / 2;
    for (let t = 0; t < 10; t++) {
      const x = cx + rand(-24, 24), z = cz + rand(-24, 24), h = rand(4, 7);
      trunks.push({ x, z, h });
      leaves.push({ x, z, y: h + 2.5, r: rand(2.2, 3.4) });
    }
  }
  const m4 = new THREE.Matrix4();
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.3, 0.4, 1, 6),
    new THREE.MeshLambertMaterial({ color: 0x6b4a2f }), trunks.length);
  trunks.forEach((t, i) => {
    m4.compose(new THREE.Vector3(t.x, t.h / 2, t.z), new THREE.Quaternion(), new THREE.Vector3(1, t.h, 1));
    trunkMesh.setMatrixAt(i, m4);
  });
  scene.add(trunkMesh);
  const leafMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 6),
    new THREE.MeshLambertMaterial({ color: 0x3f7032 }), leaves.length);
  leaves.forEach((l, i) => {
    m4.compose(new THREE.Vector3(l.x, l.y, l.z), new THREE.Quaternion(), new THREE.Vector3(l.r, l.r * 0.9, l.r));
    leafMesh.setMatrixAt(i, m4);
  });
  scene.add(leafMesh);
}

// ---------- Marquages au sol ----------
{
  const dashes = [];
  for (let i = 0; i < N; i++) {
    for (let p = -HALF + 6; p < HALF - 4; p += 9) {
      dashes.push({ x: rp(i), z: p, w: 0.35, d: 4 });
      dashes.push({ x: p, z: rp(i), w: 4, d: 0.35 });
    }
  }
  const m4 = new THREE.Matrix4();
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xdad7c9 }), dashes.length);
  dashes.forEach((d, i) => {
    m4.compose(new THREE.Vector3(d.x, 0.04, d.z), new THREE.Quaternion(), new THREE.Vector3(d.w, 0.06, d.d));
    mesh.setMatrixAt(i, m4);
  });
  scene.add(mesh);
}

// ---------- Ponts et berges ----------
{
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x565b63 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0x8b8378 });
  const riverLen = RIVER_Z2 - RIVER_Z1 + 8;
  for (let i = 0; i < N; i++) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(RW + 6, 0.4, riverLen), deckMat);
    deck.position.set(rp(i), -0.1, (RIVER_Z1 + RIVER_Z2) / 2);
    scene.add(deck);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, riverLen), railMat);
      rail.position.set(rp(i) + s * (RW / 2 + 2.5), 0.6, (RIVER_Z1 + RIVER_Z2) / 2);
      scene.add(rail);
      addBoxCollider(rail.position.x, rail.position.z, 0.6, riverLen);
    }
  }
  const gaps = [];
  for (let i = 0; i < N; i++) gaps.push([rp(i) - RW / 2 - 3, rp(i) + RW / 2 + 3]);
  const bankMat = new THREE.MeshLambertMaterial({ color: 0x9a927f });
  for (const bz of [RIVER_Z1 - 2, RIVER_Z2 + 2]) {
    let segStart = -HALF - 10;
    for (const [g1, g2] of gaps) {
      if (g1 > segStart) {
        const w = g1 - segStart;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, 3), bankMat);
        wall.position.set((segStart + g1) / 2, 0.4, bz);
        scene.add(wall);
        addBoxCollider(wall.position.x, bz, w, 3);
      }
      segStart = g2;
    }
    if (segStart < HALF + 10) {
      const w = HALF + 10 - segStart;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, 3), bankMat);
      wall.position.set((segStart + HALF + 10) / 2, 0.4, bz);
      scene.add(wall);
      addBoxCollider(wall.position.x, bz, w, 3);
    }
  }
}

// ---------- Monuments ----------
const animated = [];
function mat(c, e) { return new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 }); }
function box(g, x, y, z, w, h, d, m) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  g.add(b);
  return b;
}

function buildEiffel(cx, cz) {
  const g = new THREE.Group();
  const iron = mat(0x7a5c44);
  box(g, cx, 9, cz, 16, 18, 16, iron);
  box(g, cx, 26, cz, 10, 16, 10, iron);
  box(g, cx, 41, cz, 6, 10, 6, iron);
  box(g, cx, 52, cz, 2.5, 14, 2.5, iron);
  box(g, cx, 61, cz, 0.8, 8, 0.8, mat(0xbfc7cf, 0x552200));
  scene.add(g);
  addBoxCollider(cx, cz, 18, 18);
}
function buildArc(cx, cz) {
  const g = new THREE.Group();
  const stone = mat(0xd9cfc0);
  box(g, cx - 8, 12.5, cz, 6, 25, 22, stone);
  box(g, cx + 8, 12.5, cz, 6, 25, 22, stone);
  box(g, cx, 27.5, cz, 22, 5, 22, stone);
  scene.add(g);
  addBoxCollider(cx - 8, cz, 6, 22);
  addBoxCollider(cx + 8, cz, 6, 22);
}
function buildNotreDame(cx, cz) {
  const g = new THREE.Group();
  const stone = mat(0xc8bfae), roofM = mat(0x5a6b74);
  box(g, cx, 7, cz, 22, 14, 44, stone);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 8, 44, 4), roofM);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(cx, 17.5, cz);
  g.add(roof);
  box(g, cx - 8, 15, cz - 22, 7, 30, 7, stone);
  box(g, cx + 8, 15, cz - 22, 7, 30, 7, stone);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3, 14, 8), roofM);
  spire.position.set(cx, 28, cz + 4);
  g.add(spire);
  scene.add(g);
  addBoxCollider(cx, cz, 24, 46);
}
function buildLouvre(cx, cz) {
  const g = new THREE.Group();
  const stone = mat(0xd6cbb8);
  box(g, cx - 18, 9, cz, 14, 18, 40, stone);
  box(g, cx + 18, 9, cz, 14, 18, 40, stone);
  box(g, cx, 9, cz + 20, 22, 18, 12, stone);
  const pyr = new THREE.Mesh(
    new THREE.ConeGeometry(11, 10, 4),
    new THREE.MeshPhongMaterial({ color: 0x9fd4e8, transparent: true, opacity: 0.65, shininess: 90 })
  );
  pyr.position.set(cx, 5, cz - 4);
  pyr.rotation.y = Math.PI / 4;
  g.add(pyr);
  scene.add(g);
  addBoxCollider(cx - 18, cz, 14, 40);
  addBoxCollider(cx + 18, cz, 14, 40);
  addBoxCollider(cx, cz + 20, 22, 12);
}
function buildSacreCoeur(cx, cz) {
  const g = new THREE.Group();
  const white = mat(0xeae7dd);
  box(g, cx, 3, cz, 46, 6, 40, mat(0xb9b2a2));
  box(g, cx, 14, cz - 8, 20, 16, 16, white);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 10), white);
  dome.position.set(cx, 22, cz - 8);
  g.add(dome);
  box(g, cx, 12, cz - 18, 10, 18, 8, white);
  const campanile = new THREE.Mesh(new THREE.SphereGeometry(4.5, 10, 8), white);
  campanile.position.set(cx, 25, cz - 18);
  g.add(campanile);
  scene.add(g);
  addBoxCollider(cx, cz, 30, 34);
}
function buildMoulinRouge(cx, cz) {
  const g = new THREE.Group();
  box(g, cx, 6, cz, 22, 12, 14, mat(0xa3222b));
  box(g, cx, 13, cz, 24, 2, 16, mat(0xe8e2d2));
  const hub = new THREE.Group();
  hub.position.set(cx, 12, cz - 7.4);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.2), mat(0xe8e2d2));
    blade.position.y = 3.5;
    const arm = new THREE.Group();
    arm.add(blade);
    arm.rotation.z = b * Math.PI / 2;
    hub.add(arm);
  }
  g.add(hub);
  scene.add(g);
  animated.push({ mesh: hub, fn: (m, dt) => { m.rotation.z += dt * 0.8; } });
  addBoxCollider(cx, cz, 22, 14);
}
function buildMontparnasse(cx, cz) {
  const g = new THREE.Group();
  box(g, cx, 40, cz, 24, 80, 24, mat(0x3a4148));
  scene.add(g);
  addBoxCollider(cx, cz, 24, 24);
}
const landmarkBuilders = { eiffel: buildEiffel, arc: buildArc, notredame: buildNotreDame, louvre: buildLouvre, sacre: buildSacreCoeur, moulin: buildMoulinRouge, montparnasse: buildMontparnasse };
for (const [key, type] of Object.entries(landmarkBlocks)) {
  const [bx, bz] = key.split(',').map(Number);
  landmarkBuilders[type](rp(bx) + CELL / 2, rp(bz) + CELL / 2);
}

addCollider(-HALF - 20, -HALF - 20, HALF + 20, -HALF - 8);
addCollider(-HALF - 20, HALF + 8, HALF + 20, HALF + 20);
addCollider(-HALF - 20, -HALF - 20, -HALF - 8, HALF + 20);
addCollider(HALF + 8, -HALF - 20, HALF + 20, HALF + 20);

// ---------- Image de la carte ----------
const mapCanvas = document.createElement('canvas');
mapCanvas.width = mapCanvas.height = 760;
{
  const c = mapCanvas.getContext('2d');
  c.fillStyle = '#262a30';
  c.fillRect(0, 0, 760, 760);
  c.fillStyle = '#1d4e6b';
  c.fillRect(0, RIVER_Z1 + 380, 760, RIVER_Z2 - RIVER_Z1);
  c.fillStyle = '#3f444c';
  for (let i = 0; i < N; i++) {
    c.fillRect(rp(i) + 380 - RW / 2, 0, RW, 760);
    c.fillRect(0, rp(i) + 380 - RW / 2, 760, RW);
  }
  for (let bx = 0; bx < N - 1; bx++) {
    for (let bz = 0; bz < N - 1; bz++) {
      const key = bx + ',' + bz;
      if (bz === 5) continue;
      c.fillStyle = parkBlocks.has(key) ? '#2c4a2e' : '#33383f';
      c.fillRect(rp(bx) + RW / 2 + 380, rp(bz) + RW / 2 + 380, CELL - RW, CELL - RW);
    }
  }
  const lmColors = { eiffel: '#8a6d4f', arc: '#c9bfa8', notredame: '#7d8894', louvre: '#b59d6a', sacre: '#e8e4d8', moulin: '#a3222b', montparnasse: '#3a4148' };
  for (const [key, t] of Object.entries(landmarkBlocks)) {
    const [bx, bz] = key.split(',').map(Number);
    c.fillStyle = lmColors[t];
    c.fillRect(rp(bx) + 12 + 380, rp(bz) + 12 + 380, CELL - 24, CELL - 24);
  }
}

// ---------- Vehicules ----------
function makeCarMesh(color, police) {
  const g = new THREE.Group();
  box(g, 0, 0.7, 0, 2, 0.8, 4.3, mat(color));
  box(g, 0, 1.35, -0.2, 1.7, 0.65, 2.2, mat(police ? 0x202838 : 0x1d2733));
  const wheelG = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 10);
  const wheelM = mat(0x14161a);
  for (const [wx, wz] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) {
    const w = new THREE.Mesh(wheelG, wheelM);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    g.add(w);
  }
  box(g, -0.6, 0.75, 2.16, 0.45, 0.25, 0.06, mat(0xfff6c8, 0x888800));
  box(g, 0.6, 0.75, 2.16, 0.45, 0.25, 0.06, mat(0xfff6c8, 0x888800));
  box(g, -0.6, 0.75, -2.16, 0.45, 0.25, 0.06, mat(0xff3333, 0x660000));
  box(g, 0.6, 0.75, -2.16, 0.45, 0.25, 0.06, mat(0xff3333, 0x660000));
  if (police) {
    g.userData.lamp1 = box(g, -0.35, 1.78, -0.2, 0.5, 0.22, 0.5, mat(0x2244ff, 0x2244ff));
    g.userData.lamp2 = box(g, 0.35, 1.78, -0.2, 0.5, 0.22, 0.5, mat(0xff2222, 0xff2222));
  }
  scene.add(g);
  return g;
}

const carColors = [0xc23b2e, 0x2e5fc3, 0x2ea34f, 0xd8d3c8, 0x1c1e24, 0xc9a13b, 0x7a4ec3, 0xd97b2e];
const cars = [];
function spawnCar(x, z, heading, type) {
  const c = {
    mesh: makeCarMesh(type === 'police' ? 0xe8e8ee : carColors[irand(0, carColors.length - 1)], type === 'police'),
    x, z, heading, speed: 0, type, hp: 100, hitCd: 0, playerDriven: false, dead: false
  };
  cars.push(c);
  return c;
}

for (let i = 0; i < 18; i++) {
  const vertical = Math.random() < 0.5;
  const line = irand(0, N - 1);
  const dir = Math.random() < 0.5 ? 1 : -1;
  if (vertical) spawnCar(rp(line) + 4 * dir, rand(-360, 360), dir > 0 ? 0 : Math.PI, 'traffic');
  else spawnCar(rand(-360, 360), rp(line) - 4 * dir, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 'traffic');
}
spawnCar(rp(5) + 4, rp(7) - 14, 0, 'parked');

// ---------- Pietons ----------
const peds = [];
{
  const skinTones = [0xe8bd98, 0xc98e5f, 0x8a5a3a, 0xf0d0b0];
  const clothes = [0x3a5a8c, 0x8c3a3a, 0x3a8c50, 0x777d88, 0xc9c1ae, 0x5a3a8c];
  for (let i = 0; i < 40; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.32), mat(clothes[irand(0, 5)]));
    body.position.y = 1.0;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), mat(skinTones[irand(0, 3)]));
    head.position.y = 1.75;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.3), mat(0x2a2d33));
    legs.position.y = 0.28;
    g.add(body, head, legs);
    scene.add(g);
    peds.push({
      mesh: g, dead: false, deadT: 0, phase: rand(0, 6),
      vertical: Math.random() < 0.5, line: irand(0, N - 1),
      side: Math.random() < 0.5 ? 1 : -1,
      p: rand(-370, 370), dir: Math.random() < 0.5 ? 1 : -1, speed: rand(1.2, 2.2)
    });
  }
}

// ---------- Joueur ----------
const player = {
  x: rp(5) + 10, z: rp(7) + 14, heading: 0,
  health: 100, money: 350, inCar: null,
  heat: 0, lastCrime: -99, bustedT: 0, freeze: 0
};
const playerMesh = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.35), mat(0x23262e));
  body.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat(0xd9a577));
  head.position.y = 1.85;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.46), mat(0xb03030));
  cap.position.y = 2.0;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.32), mat(0x3d4c66));
  legs.position.y = 0.3;
  playerMesh.add(body, head, cap, legs);
  scene.add(playerMesh);
}

// ---------- Entrees ----------
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'KeyM') toggleMap();
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });

let camYaw = 0, camPitch = 0.22;
let playing = false, mapOpen = false;
let locked = false;
const startScreen = document.getElementById('startScreen');
const pauseScreen = document.getElementById('pauseScreen');
const stateScreen = document.getElementById('stateScreen');
const bigmapWrap = document.getElementById('bigmapWrap');
const bigmapCanvas = document.getElementById('bigmap');

document.getElementById('playBtn').addEventListener('click', () => {
  startScreen.style.display = 'none';
  playing = true;
  initAudio();
  renderer.domElement.requestPointerLock();
});
pauseScreen.addEventListener('click', () => { if (playing) renderer.domElement.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  pauseScreen.style.display = (playing && !locked && !mapOpen) ? 'flex' : 'none';
});
addEventListener('mousemove', e => {
  if (!locked) return;
  camYaw += e.movementX * 0.0026;
  camPitch = clamp(camPitch + e.movementY * 0.0022, -0.1, 1.15);
});

let waypoint = null;
function toggleMap() {
  if (!playing) return;
  mapOpen = !mapOpen;
  bigmapWrap.style.display = mapOpen ? 'block' : 'none';
  if (mapOpen) drawBigMap();
  else if (playing && !locked) renderer.domElement.requestPointerLock();
}
bigmapWrap.addEventListener('click', e => {
  if (e.target.id !== 'bigmap') return;
  const r = bigmapCanvas.getBoundingClientRect();
  const k = 680 / 760;
  const wx = (e.clientX - r.left) / k - 380;
  const wz = (e.clientY - r.top) / k - 380;
  waypoint = { x: clamp(wx, -HALF, HALF), z: clamp(wz, -HALF, HALF) };
  toast('GPS place', 1200);
  toggleMap();
});

// ---------- Audio ----------
let actx = null, engOsc = null, engGain = null, sirOsc = null, sirGain = null, sirT = 0;
function initAudio() {
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    engOsc = actx.createOscillator(); engOsc.type = 'sawtooth';
    engGain = actx.createGain(); engGain.gain.value = 0;
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
    engOsc.connect(lp); lp.connect(engGain); engGain.connect(actx.destination); engOsc.start();
    sirOsc = actx.createOscillator(); sirOsc.type = 'triangle';
    sirGain = actx.createGain(); sirGain.gain.value = 0;
    sirOsc.connect(sirGain); sirGain.connect(actx.destination); sirOsc.start();
  } catch (err) { actx = null; }
}
function beep(f, t, dur) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'square'; o.frequency.value = f;
  g.gain.setValueAtTime(0.08, actx.currentTime + t);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(actx.currentTime + t); o.stop(actx.currentTime + t + dur);
}
function jingle() { beep(660, 0, 0.15); beep(880, 0.15, 0.2); beep(1100, 0.35, 0.3); }
function failBuzz() { beep(220, 0, 0.2); beep(160, 0.2, 0.35); }

// ---------- HUD ----------
const elMoney = document.getElementById('money');
const elStars = document.getElementById('stars');
const elHealth = document.getElementById('health');
const elClock = document.getElementById('clock');
const elSpeedo = document.getElementById('speedo');
const elMission = document.getElementById('missionText');
const elToast = document.getElementById('toast');
const elHint = document.getElementById('hint');
let toastT = 0;
function toast(msg, dur) {
  elToast.textContent = msg;
  elToast.style.opacity = 1;
  toastT = (dur || 2600) / 1000;
}
function updateHUD() {
  elMoney.textContent = 'EUR ' + player.money;
  let s = '';
  for (let i = 0; i < 5; i++) s += '<span class="' + (i < Math.floor(player.heat) ? 'on' : 'off') + '">*</span>';
  elStars.innerHTML = s;
  elHealth.style.width = Math.max(0, player.health) + '%';
  const h = Math.floor(dayT * 24), mn = Math.floor((dayT * 24 - h) * 60);
  elClock.textContent = String(h).padStart(2, '0') + ':' + String(mn).padStart(2, '0');
  const spd = player.inCar ? Math.abs(player.inCar.speed) * 3.6 : 0;
  elSpeedo.style.display = player.inCar ? 'block' : 'none';
  elSpeedo.textContent = Math.round(spd) + ' km/h';
}

// ---------- Marqueurs ----------
const markerGeo = new THREE.CylinderGeometry(2.2, 2.2, 1.4, 20, 1, true);
function makeMarker(color) {
  const m = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  m.position.y = 0.9;
  scene.add(m);
  return m;
}
const objMarker = makeMarker(0xff8c1a);
objMarker.visible = false;

// ---------- Missions ----------
let activeMission = null;
const completed = new Set();

const missions = [
  {
    name: 'Premiere Livraison',
    start: [rp(5) + 11, rp(7) + 11],
    reward: 500,
    setup(m) {
      m.text = 'Livre le colis au point orange (un vehicule tattend a cote)';
      m.x = rp(8) + 11; m.z = rp(2) + 11;
      if (!player.inCar) spawnCar(player.x + 6, player.z, Math.PI / 2, 'parked');
    },
    update(m) {
      if (dist2d(player.x, player.z, m.x, m.z) < 7) return 'done';
      return null;
    }
  },
  {
    name: 'Livraison Chrono',
    start: [rp(2) + 11, rp(8) + 11],
    reward: 800,
    setup(m) {
      m.t = 75;
      m.x = rp(3) + 11; m.z = rp(0) + 16;
    },
    update(m, dt) {
      m.t -= dt;
      m.text = 'Vite ! Livre le colis au Sacre-Coeur : ' + Math.ceil(Math.max(0, m.t)) + ' s';
      if (m.t <= 0) return 'fail';
      if (dist2d(player.x, player.z, m.x, m.z) < 7) return 'done';
      return null;
    }
  },
  {
    name: 'Course-Poursuite',
    start: [rp(7) + 11, rp(4) + 11],
    reward: 1200,
    setup(m) {
      m.hits = 0; m.cd = 0;
      const t = spawnCar(rp(7) + 4, rp(4), 0, 'target');
      t.speed = 14;
      m.target = t;
    },
    update(m, dt) {
      const t = m.target;
      m.cd -= dt;
      if (t.dead) return 'fail';
      if (dist2d(player.x, player.z, t.x, t.z) > 340) return 'fail';
      if (m.cd <= 0 && player.inCar && dist2d(player.inCar.x, player.inCar.z, t.x, t.z) < 5.5) {
        m.hits++; m.cd = 1.2;
        t.hp -= 30;
        if (t.hp <= 0) t.dead = true;
        toast('Touchee ! (' + m.hits + '/4)', 900);
        beep(300, 0, 0.1);
        if (m.hits >= 4) return 'done';
      }
      m.text = 'Course-poursuite : percute la voiture fuyarde (' + m.hits + '/4)';
      return null;
    },
    cleanup(m) { if (m.target && !m.target.dead) m.target.type = 'traffic'; }
  },
  {
    name: 'Taxi Parisien',
    start: [rp(3) + 11, rp(6) + 16],
    reward: 1000,
    setup(m) {
      m.stops = [
        { x: rp(8) + 11, z: rp(3) + 11, pick: true },
        { x: rp(1) + 11, z: rp(7) + 11, pick: false },
        { x: rp(6) + 11, z: rp(1) + 11, pick: true },
        { x: rp(9) + 11, z: rp(8) + 11, pick: false },
        { x: rp(2) + 11, z: rp(3) + 11, pick: true },
        { x: rp(4) + 11, z: rp(0) + 11, pick: false }
      ];
      m.idx = 0; m.t = 240;
    },
    update(m, dt) {
      m.t -= dt;
      if (m.t <= 0) return 'fail';
      const s = m.stops[m.idx];
      m.x = s.x; m.z = s.z;
      if (dist2d(player.x, player.z, s.x, s.z) < 6) {
        m.idx++;
        if (s.pick) { beep(700, 0, 0.1); toast('Client a bord !', 1000); }
        else { player.money += 80; beep(900, 0, 0.12); toast('Course payee : +80 EUR', 1200); }
        if (m.idx >= m.stops.length) return 'done';
      }
      const ns = m.stops[Math.min(m.idx, m.stops.length - 1)];
      m.text = (ns.pick ? 'Recupere le client' : 'Depose le client') + ' (' + (m.idx + 1) + '/6) — ' + Math.ceil(m.t) + ' s';
      return null;
    }
  },
  {
    name: 'Contrebande sur Seine',
    start: [rp(1) + 11, rp(3) + 11],
    reward: 2000,
    setup(m) {
      m.packages = [];
      m.got = 0;
      const spots = [
        [rp(0) + 11, rp(9) + 11], [rp(9) + 11, rp(9) + 11], [rp(5) + 11, rp(7) + 11],
        [rp(9) + 11, rp(2) + 11], [rp(0) + 11, rp(1) + 11]
      ];
      for (const [x, z] of spots) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat(0xd8a020, 0x664400));
        mesh.position.set(x, 1, z);
        scene.add(mesh);
        m.packages.push({ x, z, mesh });
      }
      player.heat = Math.max(player.heat, 2);
      player.lastCrime = elapsed;
      m.x = spots[0][0]; m.z = spots[0][1];
    },
    update(m, dt) {
      for (const p of m.packages) {
        if (!p.mesh.visible) continue;
        p.mesh.rotation.y += dt * 2;
        if (dist2d(player.x, player.z, p.x, p.z) < 5) {
          p.mesh.visible = false;
          m.got++;
          beep(600 + m.got * 100, 0, 0.12);
          if (m.got >= 5) {
            m.x = rp(1) + 11; m.z = rp(3) + 11;
            m.text = 'Colis recupere ! Reviens au point orange pour toucher la paie.';
            toast('Tous les colis recuperes !', 1600);
          } else {
            toast('Colis ' + m.got + '/5', 900);
            const next = m.packages.find(q => q.mesh.visible);
            m.x = next.x; m.z = next.z;
          }
        }
      }
      if (m.got < 5) m.text = 'Recupere les colis (' + m.got + '/5) — la police est sur le coup !';
      if (m.got >= 5 && dist2d(player.x, player.z, m.x, m.z) < 7) return 'done';
      return null;
    },
    cleanup(m) { for (const p of m.packages) scene.remove(p.mesh); }
  }
];

for (const def of missions) {
  const mk = makeMarker(0xffd94d);
  mk.position.set(def.start[0], 0.9, def.start[1]);
  def.marker = mk;
}

function tryInteract() {
  if (!playing || player.freeze > 0) return;
  if (player.inCar) { exitCar(); return; }
  for (let i = 0; i < missions.length; i++) {
    const def = missions[i];
    if (completed.has(i)) continue;
    if (dist2d(player.x, player.z, def.start[0], def.start[1]) < 5) {
      if (activeMission) { toast("Termine d'abord ta mission en cours !", 1600); return; }
      startMission(i);
      return;
    }
  }
  let best = null, bd = 4;
  for (const c of cars) {
    if (c.playerDriven || c.dead) continue;
    const d = dist2d(player.x, player.z, c.x, c.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) enterCar(best);
}

function startMission(i) {
  const def = missions[i];
  activeMission = { def, t: 0 };
  def.setup(activeMission);
  def.marker.visible = false;
  toast('Mission : ' + def.name, 2200);
  jingle();
}
function endMission(result) {
  const def = activeMission.def;
  if (def.cleanup) def.cleanup(activeMission);
  activeMission = null;
  objMarker.visible = false;
  elMission.style.display = 'none';
  if (result === 'done') {
    completed.add(missions.indexOf(def));
    player.money += def.reward;
    toast('Mission reussie : ' + def.name + ' (+ ' + def.reward + ' EUR)', 3200);
    jingle();
    if (completed.size === missions.length) setTimeout(() => toast('PARIS 100% — Tu maitrises la ville !', 5000), 3400);
  } else {
    def.marker.visible = true;
    toast('Mission echouee : ' + def.name, 2600);
    failBuzz();
  }
}

// ---------- Police ----------
const cops = [];
function spawnCop() {
  for (let t = 0; t < 25; t++) {
    const vertical = Math.random() < 0.5;
    const line = irand(0, N - 1);
    const x = vertical ? rp(line) + 4 : rand(-360, 360);
    const z = vertical ? rand(-360, 360) : rp(line) - 4;
    const d = dist2d(x, z, player.x, player.z);
    if (d > 90 && d < 200) {
      const c = spawnCar(x, z, Math.atan2(player.x - x, player.z - z), 'police');
      c.speed = 12;
      cops.push(c);
      return;
    }
  }
}
function crime(amount) {
  player.heat = clamp(player.heat + amount, 0, 5);
  player.lastCrime = elapsed;
}

// ---------- Entrer / sortir ----------
function enterCar(c) {
  if (c.type === 'traffic') crime(0.4);
  if (c.type === 'police') crime(1.5);
  c.playerDriven = true;
  const ix = cops.indexOf(c);
  if (ix >= 0) cops.splice(ix, 1);
  player.inCar = c;
  playerMesh.visible = false;
}
function exitCar() {
  const c = player.inCar;
  c.playerDriven = false;
  c.type = 'parked';
  c.speed = 0;
  const sides = [
    [Math.cos(c.heading) * 2.6, -Math.sin(c.heading) * 2.6],
    [-Math.cos(c.heading) * 2.6, Math.sin(c.heading) * 2.6]
  ];
  for (const [ox, oz] of sides) {
    const p = { x: c.x + ox, z: c.z + oz };
    if (!collideCircle(p, 0.5)) { player.x = p.x; player.z = p.z; player.inCar = null; playerMesh.visible = true; return; }
  }
  player.x = c.x; player.z = c.z;
  player.inCar = null;
  playerMesh.visible = true;
}

function damagePlayer(amount, reason) {
  if (player.freeze > 0) return;
  player.health -= amount;
  if (player.health <= 0) wasted();
  else if (reason) toast(reason, 1400);
}

function wasted() {
  player.health = 0;
  player.freeze = 3;
  failBuzz();
  stateScreen.innerHTML = '<h1 style="color:#e04141">PLAQUE !</h1><p>Lo hopital te facture 200 EUR...</p>';
  stateScreen.style.display = 'flex';
  player.money = Math.max(0, player.money - 200);
  if (activeMission) endMission('fail');
  setTimeout(() => { stateScreen.style.display = 'none'; respawn(); }, 2600);
}
function busted() {
  player.freeze = 3;
  failBuzz();
  stateScreen.innerHTML = '<h1 style="color:#4d8cff">ARRETE !</h1><p>Caution : 300 EUR...</p>';
  stateScreen.style.display = 'flex';
  player.money = Math.max(0, player.money - 300);
  if (activeMission) endMission('fail');
  setTimeout(() => { stateScreen.style.display = 'none'; respawn(); }, 2600);
}
function respawn() {
  player.health = 100;
  player.heat = 0;
  player.freeze = 0;
  player.bustedT = 0;
  if (player.inCar) { player.inCar.playerDriven = false; player.inCar = null; }
  playerMesh.visible = true;
  player.x = rp(5) + 10; player.z = rp(7) + 14;
  for (const c of cops) scene.remove(c.mesh);
  cops.length = 0;
  camYaw = 0;
}

// ---------- Minimap & grande carte ----------
const minimapCanvas = document.getElementById('minimap');
const mmCtx = minimapCanvas.getContext('2d');
const bmCtx = bigmapCanvas.getContext('2d');

function worldToMini(wx, wz, px, pz, rot, s, size) {
  const dx = wx - px, dz = wz - pz;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return [(cos * dx - sin * dz) * s + size / 2, (sin * dx + cos * dz) * s + size / 2];
}

function drawMinimap() {
  const S = 220, s = 0.42, rot = camYaw + Math.PI;
  mmCtx.save();
  mmCtx.clearRect(0, 0, S, S);
  mmCtx.beginPath();
  mmCtx.arc(S / 2, S / 2, S / 2 - 3, 0, Math.PI * 2);
  mmCtx.clip();
  mmCtx.fillStyle = '#10131a';
  mmCtx.fillRect(0, 0, S, S);
  mmCtx.translate(S / 2, S / 2);
  mmCtx.rotate(rot);
  mmCtx.scale(s, s);
  mmCtx.translate(-(player.x + 380), -(player.z + 380));
  mmCtx.drawImage(mapCanvas, 0, 0);
  mmCtx.restore();

  const px = player.x, pz = player.z;
  const dots = [];
  for (let i = 0; i < missions.length; i++) {
    if (!completed.has(i) && (!activeMission || activeMission.def !== missions[i])) dots.push([missions[i].start[0], missions[i].start[1], '#ffd94d']);
  }
  if (activeMission) dots.push([activeMission.x, activeMission.z, '#ff8c1a']);
  if (waypoint) dots.push([waypoint.x, waypoint.z, '#b06cff']);
  for (const c of cops) dots.push([c.x, c.z, '#4d8cff']);
  for (const [wx, wz, col] of dots) {
    let pt = worldToMini(wx, wz, px, pz, rot, s, S);
    let sx = pt[0], sy = pt[1];
    const dx = sx - S / 2, dy = sy - S / 2, dd = Math.hypot(dx, dy);
    const maxR = S / 2 - 12;
    if (dd > maxR) { sx = S / 2 + dx / dd * maxR; sy = S / 2 + dy / dd * maxR; }
    mmCtx.fillStyle = col;
    mmCtx.beginPath();
    mmCtx.arc(sx, sy, 5, 0, Math.PI * 2);
    mmCtx.fill();
  }
  mmCtx.save();
  mmCtx.translate(S / 2, S / 2);
  mmCtx.fillStyle = '#ffffff';
  mmCtx.strokeStyle = '#000';
  mmCtx.lineWidth = 1.5;
  mmCtx.beginPath();
  mmCtx.moveTo(0, -9);
  mmCtx.lineTo(6, 7);
  mmCtx.lineTo(0, 3);
  mmCtx.lineTo(-6, 7);
  mmCtx.closePath();
  mmCtx.fill();
  mmCtx.stroke();
  mmCtx.restore();
}

const landmarkLabels = {
  eiffel: 'Tour Eiffel', arc: 'Arc de Triomphe', notredame: 'Notre-Dame',
  louvre: 'Le Louvre', sacre: 'Sacre-Coeur', moulin: 'Moulin Rouge', montparnasse: 'Montparnasse'
};
function drawBigMap() {
  const S = 680, k = S / 760;
  bmCtx.clearRect(0, 0, S, S);
  bmCtx.drawImage(mapCanvas, 0, 0, S, S);
  bmCtx.font = 'bold 13px Segoe UI, Arial';
  bmCtx.textAlign = 'center';
  for (const key in landmarkLabels) {
    const name = landmarkLabels[key];
    const parts = key.split(',').map(Number);
    const x = (rp(parts[0]) + CELL / 2 + 380) * k, y = (rp(parts[1]) + CELL / 2 + 380) * k;
    bmCtx.fillStyle = 'rgba(0,0,0,.6)';
    bmCtx.fillRect(x - 62, y - 30, 124, 18);
    bmCtx.fillStyle = '#fff';
    bmCtx.fillText(name, x, y - 17);
  }
  for (let i = 0; i < missions.length; i++) {
    if (completed.has(i)) continue;
    const x = (missions[i].start[0] + 380) * k, y = (missions[i].start[1] + 380) * k;
    bmCtx.fillStyle = '#ffd94d';
    bmCtx.beginPath(); bmCtx.arc(x, y, 8 + Math.sin(elapsed * 4) * 2, 0, Math.PI * 2); bmCtx.fill();
    bmCtx.fillStyle = '#000';
    bmCtx.font = 'bold 11px Arial';
    bmCtx.fillText(String(i + 1), x, y + 4);
    bmCtx.font = 'bold 13px Segoe UI, Arial';
  }
  if (activeMission) {
    const x = (activeMission.x + 380) * k, y = (activeMission.z + 380) * k;
    bmCtx.fillStyle = '#ff8c1a';
    bmCtx.beginPath(); bmCtx.arc(x, y, 8, 0, Math.PI * 2); bmCtx.fill();
  }
  if (waypoint) {
    const x = (waypoint.x + 380) * k, y = (waypoint.z + 380) * k;
    bmCtx.strokeStyle = '#b06cff';
    bmCtx.lineWidth = 3;
    bmCtx.beginPath(); bmCtx.arc(x, y, 10, 0, Math.PI * 2); bmCtx.stroke();
  }
  const px = (player.x + 380) * k, py = (player.z + 380) * k;
  const hd = player.inCar ? player.inCar.heading : player.heading;
  bmCtx.save();
  bmCtx.translate(px, py);
  bmCtx.rotate(Math.PI - hd);
  bmCtx.fillStyle = '#fff';
  bmCtx.strokeStyle = '#000';
  bmCtx.beginPath();
  bmCtx.moveTo(0, -10);
  bmCtx.lineTo(7, 8);
  bmCtx.lineTo(0, 4);
  bmCtx.lineTo(-7, 8);
  bmCtx.closePath();
  bmCtx.fill();
  bmCtx.restore();
}

// ---------- Jour / nuit ----------
let dayT = 8 / 24;
const skyDay = new THREE.Color(0x87b5e0), skyNight = new THREE.Color(0x0b1026), skyDawn = new THREE.Color(0xe08b5a);
const skyNow = new THREE.Color();

function updateDayNight(dt) {
  dayT = (dayT + dt / 240) % 1;
  const ang = (dayT - 0.25) * Math.PI * 2;
  const e = Math.sin(ang);
  sun.position.set(Math.cos(ang) * 300, Math.max(30, e * 300 + 40), 120);
  const dayAmt = clamp(e * 1.6 + 0.25, 0, 1);
  sun.intensity = dayAmt * 1.15;
  hemi.intensity = 0.25 + dayAmt * 0.55;
  if (e > 0.15) skyNow.copy(skyDay);
  else if (e > -0.1) skyNow.copy(skyDawn).lerp(skyDay, clamp((e + 0.1) / 0.25, 0, 1));
  else skyNow.copy(skyNight).lerp(skyDawn, clamp((e + 0.35) / 0.25, 0, 1));
  scene.background = skyNow;
  scene.fog.color = skyNow;
}

function onFootInRiver() {
  if (!(player.z > RIVER_Z1 && player.z < RIVER_Z2)) return false;
  for (let i = 0; i < N; i++) if (Math.abs(player.x - rp(i)) < RW / 2 + 2.5) return false;
  return true;
}

function updatePlayerFoot(dt) {
  const sprint = keys['ShiftLeft'] || keys['ShiftRight'];
  const speed = sprint ? 8.5 : 4.5;
  const f = { x: Math.sin(camYaw), z: Math.cos(camYaw) };
  const r = { x: f.z, z: -f.x };
  const fwd = ((keys['KeyW'] || keys['ArrowUp']) ? 1 : 0) - ((keys['KeyS'] || keys['ArrowDown']) ? 1 : 0);
  const strafe = ((keys['KeyD'] || keys['ArrowRight']) ? 1 : 0) - ((keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft']) ? 1 : 0);
  let mx = f.x * fwd + r.x * strafe;
  let mz = f.z * fwd + r.z * strafe;
  const len = Math.hypot(mx, mz);
  if (len > 0) {
    mx /= len; mz /= len;
    player.x += mx * speed * dt;
    player.z += mz * speed * dt;
    player.heading = Math.atan2(mx, mz);
  }
  collideCircle(player, 0.5);
  player.x = clamp(player.x, -HALF - 6, HALF + 6);
  player.z = clamp(player.z, -HALF - 6, HALF + 6);
  if (onFootInRiver()) {
    damagePlayer(15, 'Tu ne sais pas nager !');
    player.z = RIVER_Z1 - 4;
  }
  playerMesh.position.set(player.x, 0, player.z);
  playerMesh.rotation.y = player.heading;
}

function drivePlayerCar(c, dt) {
  const throttle = ((keys['KeyW'] || keys['ArrowUp']) ? 1 : 0) - ((keys['KeyS'] || keys['ArrowDown']) ? 1 : 0);
  const steer = ((keys['KeyD'] || keys['ArrowRight']) ? 1 : 0) - ((keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft']) ? 1 : 0);
  const hb = keys['Space'];
  const maxSp = c.hp > 25 ? 30 : 12;
  if (throttle > 0) c.speed += 14 * dt;
  else if (throttle < 0) c.speed -= 18 * dt;
  else c.speed *= (1 - 0.5 * dt);
  if (hb) c.speed *= (1 - 2.6 * dt);
  c.speed = clamp(c.speed, -12, maxSp);
  const sf = clamp(Math.abs(c.speed) / 9, 0, 1) * (hb ? 1.9 : 1) * Math.sign(c.speed || 1);
  c.heading += steer * 1.7 * sf * dt;
  const p = { x: c.x + Math.sin(c.heading) * c.speed * dt, z: c.z + Math.cos(c.heading) * c.speed * dt };
  if (collideCircle(p, 1.7)) {
    if (Math.abs(c.speed) > 8) {
      c.hp -= Math.abs(c.speed) * 0.6;
      damagePlayer(Math.abs(c.speed) * 0.3);
      beep(140, 0, 0.12);
    }
    c.speed *= -0.25;
  }
  c.x = p.x; c.z = p.z;
  c.x = clamp(c.x, -HALF - 6, HALF + 6);
  c.z = clamp(c.z, -HALF - 6, HALF + 6);
  for (const o of cars) {
    if (o === c) continue;
    const d = dist2d(c.x, c.z, o.x, o.z);
    if (d < 4.2 && d > 0.01) {
      const push = (4.2 - d) / 2;
      const ux = (c.x - o.x) / d, uz = (c.z - o.z) / d;
      c.x += ux * push; c.z += uz * push;
      o.x -= ux * push; o.z -= uz * push;
      if (Math.abs(c.speed) > 6) {
        if (o.type === 'police') crime(0.5);
        else if (o.type === 'traffic') crime(0.25);
        c.hp -= 3; o.hp -= 6;
        o.speed += c.speed * 0.4;
        c.speed *= 0.75;
        beep(150, 0, 0.08);
      }
    }
  }
  if (Math.abs(c.speed) > 6) {
    for (const pd of peds) {
      if (pd.dead) continue;
      if (dist2d(c.x, c.z, pd.mesh.position.x, pd.mesh.position.z) < 2.2) {
        pd.dead = true; pd.deadT = 8;
        pd.mesh.rotation.x = Math.PI / 2;
        crime(0.7);
        toast('La police a ete alertee !', 1400);
      }
    }
  }
}

function updateTraffic(c, dt) {
  const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
  let blocked = false;
  for (const o of cars) {
    if (o === c) continue;
    const dx = o.x - c.x, dz = o.z - c.z;
    const ahead = dx * fx + dz * fz;
    const side = Math.abs(dx * fz - dz * fx);
    if (ahead > 0 && ahead < 11 && side < 3.2) blocked = true;
  }
  const pdx = player.x - c.x, pdz = player.z - c.z;
  const pAhead = pdx * fx + pdz * fz;
  const pSide = Math.abs(pdx * fz - pdz * fx);
  if (!player.inCar && pAhead > 0 && pAhead < 10 && pSide < 2.5) blocked = true;
  const target = blocked ? 0 : 10;
  c.speed += clamp(target - c.speed, -20 * dt, 6 * dt);
  c.x += fx * c.speed * dt;
  c.z += fz * c.speed * dt;
  if (c.x > HALF + 6) c.x = -HALF - 6;
  if (c.x < -HALF - 6) c.x = HALF + 6;
  if (c.z > HALF + 6) c.z = -HALF - 6;
  if (c.z < -HALF - 6) c.z = HALF + 6;
}

function updateTargetCar(c, dt) {
  if (c.dead) return;
  const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
  c.speed = Math.min(c.speed + 8 * dt, 22);
  const p = { x: c.x + fx * c.speed * dt, z: c.z + fz * c.speed * dt };
  if (collideCircle(p, 1.7)) {
    c.heading += 1.2;
    c.speed = 8;
  }
  c.x = p.x; c.z = p.z;
  if (c.x > HALF) c.x = -HALF + 8;
  if (c.x < -HALF) c.x = HALF - 8;
  if (c.z > HALF) c.z = -HALF + 8;
  if (c.z < -HALF) c.z = HALF - 8;
}

function updateCop(c, dt) {
  const tx = player.x + (player.inCar ? Math.sin(player.inCar.heading) * player.inCar.speed * 0.5 : 0);
  const tz = player.z + (player.inCar ? Math.cos(player.inCar.heading) * player.inCar.speed * 0.5 : 0);
  const want = Math.atan2(tx - c.x, tz - c.z);
  let diff = want - c.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  c.heading += clamp(diff, -2 * dt, 2 * dt);
  const d = dist2d(c.x, c.z, player.x, player.z);
  const target = d > 60 ? 27 : 24;
  c.speed += clamp(target - c.speed, -24 * dt, 10 * dt);
  const p = { x: c.x + Math.sin(c.heading) * c.speed * dt, z: c.z + Math.cos(c.heading) * c.speed * dt };
  if (collideCircle(p, 1.7)) c.speed *= 0.4;
  c.x = p.x; c.z = p.z;
  if (d < 4.5 && c.speed > 5 && !player.inCar) {
    damagePlayer(20);
    c.speed *= 0.3;
  }
}

function updatePeds(dt) {
  for (const pd of peds) {
    if (pd.dead) {
      pd.deadT -= dt;
      if (pd.deadT <= 0) { pd.dead = false; pd.mesh.rotation.x = 0; }
      continue;
    }
    if (Math.random() < 0.003) pd.dir *= -1;
    const off = (RW / 2 + 2.5) * pd.side;
    pd.p += pd.speed * pd.dir * dt;
    if (pd.vertical) {
      pd.mesh.position.set(rp(pd.line) + off, 0, pd.p);
      pd.mesh.rotation.y = pd.dir > 0 ? Math.PI : 0;
    } else {
      pd.mesh.position.set(pd.p, 0, rp(pd.line) + off);
      pd.mesh.rotation.y = pd.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    pd.mesh.rotation.z = Math.sin(elapsed * 8 + pd.phase) * 0.05;
    if (pd.p > 370 || pd.p < -370) pd.dir *= -1;
    for (const c of cars) {
      if (c.type === 'traffic' && Math.abs(c.speed) > 6 && dist2d(c.x, c.z, pd.mesh.position.x, pd.mesh.position.z) < 2) {
        pd.dead = true; pd.deadT = 6;
        pd.mesh.rotation.x = Math.PI / 2;
      }
    }
  }
}

function updateWanted(dt) {
  const stars = Math.floor(player.heat);
  const want = Math.min(stars + 1, 5);
  while (cops.length < want && stars > 0) spawnCop();
  if (stars === 0) {
    for (const c of cops) scene.remove(c.mesh);
    cops.length = 0;
  }
  if (elapsed - player.lastCrime > 9) {
    let near = 999;
    for (const c of cops) near = Math.min(near, dist2d(c.x, c.z, player.x, player.z));
    if (near > 70) player.heat = Math.max(0, player.heat - dt * 0.22);
  }
  if (stars > 0 && !player.inCar) {
    let touching = false;
    for (const c of cops) {
      if (c.speed < 3 && dist2d(c.x, c.z, player.x, player.z) < 5.5) touching = true;
    }
    player.bustedT = touching ? player.bustedT + dt : 0;
    if (player.bustedT > 1.6) busted();
  } else player.bustedT = 0;
  if (sirGain) {
    let near = 999;
    for (const c of cops) near = Math.min(near, dist2d(c.x, c.z, player.x, player.z));
    if (cops.length && near < 120) {
      sirT += dt;
      sirOsc.frequency.value = (Math.floor(sirT * 2.4) % 2) ? 660 : 880;
      sirGain.gain.value = 0.035 * (1 - near / 120);
    } else sirGain.gain.value = 0;
  }
  for (const c of cops) {
    if (c.mesh.userData.lamp1) {
      const on = Math.floor(elapsed * 6) % 2 === 0;
      c.mesh.userData.lamp1.material.emissive.setHex(on ? 0x2244ff : 0x000000);
      c.mesh.userData.lamp2.material.emissive.setHex(on ? 0x000000 : 0xff2222);
    }
  }
}

function updateMission(dt) {
  if (!activeMission) {
    elMission.style.display = 'none';
    return;
  }
  const m = activeMission;
  const res = m.def.update(m, dt);
  if (res) { endMission(res); return; }
  objMarker.visible = true;
  objMarker.position.set(m.x, 0.9, m.z);
  elMission.style.display = 'block';
  const d = dist2d(player.x, player.z, m.x, m.z);
  elMission.textContent = (m.text || m.def.name) + ' — ' + Math.round(d) + ' m';
}

function updateCamera() {
  const t = player.inCar ? player.inCar : player;
  const d = player.inCar ? 10.5 : 6.5;
  const f = { x: Math.sin(camYaw), z: Math.cos(camYaw) };
  const cx = t.x - f.x * d * Math.cos(camPitch);
  const cz = t.z - f.z * d * Math.cos(camPitch);
  const cy = (player.inCar ? 1.2 : 1.5) + d * Math.sin(camPitch) + 1.2;
  camera.position.set(cx, Math.max(0.8, cy), cz);
  camera.lookAt(t.x, player.inCar ? 1.4 : 1.8, t.z);
}

function updateHint() {
  let h = null;
  if (player.inCar) h = 'E — Sortir du vehicule';
  else {
    for (let i = 0; i < missions.length; i++) {
      if (completed.has(i)) continue;
      if (dist2d(player.x, player.z, missions[i].start[0], missions[i].start[1]) < 5) {
        h = 'E — Mission : ' + missions[i].name;
        break;
      }
    }
    if (!h) {
      for (const c of cars) {
        if (c.playerDriven || c.dead) continue;
        if (dist2d(player.x, player.z, c.x, c.z) < 4) { h = 'E — Monter dans le vehicule'; break; }
      }
    }
  }
  if (h) { elHint.textContent = h; elHint.style.display = 'block'; }
  else elHint.style.display = 'none';
}

// ---------- Boucle ----------
let elapsed = 0;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  if (toastT > 0) { toastT -= dt; if (toastT <= 0) elToast.style.opacity = 0; }
  for (const a of animated) a.fn(a.mesh, dt);

  if (playing && !mapOpen && player.freeze <= 0) {
    if (player.inCar) drivePlayerCar(player.inCar, dt);
    else updatePlayerFoot(dt);

    for (const c of cars) {
      if (c.playerDriven) continue;
      if (c.type === 'traffic') updateTraffic(c, dt);
      else if (c.type === 'target') updateTargetCar(c, dt);
      else if (c.type === 'police') updateCop(c, dt);
      if (c.hitCd > 0) c.hitCd -= dt;
      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.y = c.heading;
    }
    updatePeds(dt);
    updateWanted(dt);
    updateMission(dt);
    updateHint();
  }

  if (playing) {
    updateDayNight(dt);
    updateCamera();
    if (player.inCar) {
      headlight.visible = dayT < 0.22 || dayT > 0.8;
      headlight.position.set(player.inCar.x, 1.4, player.inCar.z);
      headlight.target.position.set(
        player.inCar.x + Math.sin(player.inCar.heading) * 20, 0,
        player.inCar.z + Math.cos(player.inCar.heading) * 20
      );
      headlight.intensity = headlight.visible ? 2.2 : 0;
    } else headlight.visible = false;
    if (engGain) {
      if (player.inCar) {
        const sp = Math.abs(player.inCar.speed);
        engOsc.frequency.value = 55 + sp * 4.2;
        engGain.gain.value = 0.028 + sp * 0.0012;
      } else engGain.gain.value = 0;
    }
    updateHUD();
    drawMinimap();
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
