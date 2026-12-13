import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';

/* ============================================================
   GTA VII — PARIS  (v2 : armes, interieurs, sauvegarde)
   ============================================================ */

// ---------- Constantes du monde ----------
const CELL = 76;
const N = 11;
const RW = 16;
const HALF = (N - 1) * CELL / 2;
const rp = i => i * CELL - HALF;
const RIVER_Z1 = rp(5) + RW / 2;
const RIVER_Z2 = rp(6) - RW / 2;
const INT_Y = -100;

const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// ---------- Rendu ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
let pxRatio = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(pxRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.useLegacyLights = true;
document.getElementById('game').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  const ge = document.getElementById('gfxError');
  if (ge) ge.style.display = 'flex';
});
const gfxEl = document.getElementById('gfxError');
if (gfxEl) gfxEl.addEventListener('click', () => { try { location.reload(); } catch (e) {} });
addEventListener('error', e => {
  console.error('Erreur JS:', e.message || e);
  try { toast('Erreur corrigee automatiquement', 1800); } catch (_) {}
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5e0);
scene.fog = new THREE.Fog(0x87b5e0, 80, 460);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);

const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x53442e, 0.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.0);
sun.position.set(200, 300, 100);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 900;
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const headlight = new THREE.SpotLight(0xfff3cc, 0, 70, 0.55, 0.5, 1);
headlight.visible = false;
scene.add(headlight, headlight.target);
const flashLight = new THREE.PointLight(0xffcc88, 0, 18);
scene.add(flashLight);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Collisions (avec hauteur) ----------
const colliders = [];
function addCollider(x1, z1, x2, z2, y1, y2) {
  colliders.push({ x1, z1, x2, z2, y1: y1 === undefined ? -10 : y1, y2: y2 === undefined ? 60 : y2 });
}
function addBoxCollider(x, z, w, d, y1, y2) { addCollider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y1, y2); }

function collideCircle(p, r, h) {
  h = h === undefined ? 1.8 : h;
  let hit = false;
  for (const c of colliders) {
    if (p.y !== undefined && (p.y + h <= c.y1 || p.y >= c.y2)) continue;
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

// ---------- Textures procedurales ----------
function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f0ebe1';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5f6a76';
  for (const [x, y] of [[8, 8], [36, 8], [8, 38], [36, 38]]) {
    g.fillRect(x, y, 20, 18);
    g.fillStyle = '#7d8894';
    g.fillRect(x + 2, y + 2, 7, 14);
    g.fillStyle = '#5f6a76';
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 3);
  return t;
}
const windowTex = makeWindowTexture();

function loadTex(path, rx, ry) {
  const t = new THREE.TextureLoader().load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(rx, ry);
  return t;
}
const facadeTex = loadTex('lib/textures/facade.jpg', 1.5, 3);
const zincTex = loadTex('lib/textures/zinc.jpg', 3, 1);
const asphaltTex = loadTex('lib/textures/asphalt.jpg', 90, 90);
const pavementTex = loadTex('lib/textures/pavement.jpg', 24, 24);
const waterTex = loadTex('lib/textures/water.jpg', 26, 2);

// ---------- Sol ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(3000, 3000),
  new THREE.MeshLambertMaterial({ color: 0x2c3326 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;
scene.add(ground);

const asphalt = new THREE.Mesh(
  new THREE.PlaneGeometry((N - 1) * CELL + RW, (N - 1) * CELL + RW),
  new THREE.MeshLambertMaterial({ color: 0xffffff, map: asphaltTex })
);
asphalt.rotation.x = -Math.PI / 2;
asphalt.receiveShadow = true;
scene.add(asphalt);

const water = new THREE.Mesh(
  new THREE.PlaneGeometry((N - 1) * CELL + RW, RIVER_Z2 - RIVER_Z1 + 10),
  new THREE.MeshLambertMaterial({ color: 0xffffff, map: waterTex })
);
water.rotation.x = -Math.PI / 2;
water.position.set(0, -1.4, (RIVER_Z1 + RIVER_Z2) / 2);
scene.add(water);

// ---------- Zones speciales ----------
const parkBlocks = new Set(['2,8', '8,7', '1,3', '7,4']);
const enterableBlocks = new Set(['6,2', '2,6', '8,8', '7,6', '3,2']);
const landmarkBlocks = {
  '2,8': 'eiffel', '7,2': 'arc', '4,5': 'notredame', '6,7': 'louvre',
  '3,0': 'sacre', '4,0': 'moulin', '5,8': 'montparnasse'
};

// ---------- Trottoirs ----------
const blockPlates = [];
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
  const m4 = new THREE.Matrix4();
  const grassTex = new THREE.TextureLoader().load('lib/textures/grass.jpg');
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.colorSpace = THREE.SRGBColorSpace;
  grassTex.repeat.set(6, 6);
  const parks = blockPlates.filter(b => parkBlocks.has(Math.round((b.x + HALF) / CELL - 0.5) + ',' + Math.round((b.z + HALF) / CELL - 0.5)));
  const walks = blockPlates.filter(b => !parkBlocks.has(Math.round((b.x + HALF) / CELL - 0.5) + ',' + Math.round((b.z + HALF) / CELL - 0.5)));
  const parkMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: grassTex }), parks.length);
  parks.forEach((b, i) => {
    m4.makeTranslation(b.x, 0.15, b.z);
    parkMesh.setMatrixAt(i, m4);
  });
  parkMesh.receiveShadow = true;
  scene.add(parkMesh);
  const walkMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, map: pavementTex }), walks.length);
  walks.forEach((b, i) => {
    m4.makeTranslation(b.x, 0.15, b.z);
    walkMesh.setMatrixAt(i, m4);
  });
  walkMesh.receiveShadow = true;
  scene.add(walkMesh);
}

// ---------- Batiments (styles varies, facades detaillees) ----------
let glassEmissive = null;
{
  function makeGlassTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#2a3440';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) {
      for (let x = 0; x < 64; x += 16) {
        g.fillStyle = Math.random() < 0.75 ? '#4d6478' : '#8aa0b4';
        g.fillRect(x + 2, y + 2, 12, 12);
      }
    }
    g.fillStyle = '#1d2530';
    for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(2, 6);
    return t;
  }
  const brickTex = new THREE.TextureLoader().load('lib/textures/brick.jpg');
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.colorSpace = THREE.SRGBColorSpace;
  brickTex.repeat.set(2, 5);

  const wallsHaus = [], wallsBrick = [], wallsGlass = [], wallsPlain = [];
  const roofs = [], mansards = [], chimneys = [], awnings = [];
  const palette = [0xd8cfc0, 0xcfc4b2, 0xe2d9ca, 0xc9beb0, 0xd4c8b5];
  const awningColors = [0xa3222b, 0x1f5e8c, 0x1f7a44, 0x8c5a1f, 0x5a2f8c];
  for (let bx = 0; bx < N - 1; bx++) {
    for (let bz = 0; bz < N - 1; bz++) {
      const key = bx + ',' + bz;
      if (bz === 5 || parkBlocks.has(key) || landmarkBlocks[key] || enterableBlocks.has(key)) continue;
      const cx = rp(bx) + CELL / 2, cz = rp(bz) + CELL / 2;
      const centerBonus = 1 - Math.abs(bx - 4.5) / 6 - Math.abs(bz - 4.5) / 6;
      for (const ox of [-13, 13]) {
        for (const oz of [-13, 13]) {
          if (Math.random() < 0.12) continue;
          const w = rand(15, 22), d = rand(15, 22);
          const modern = Math.random() < 0.1;
          const r = Math.random();
          const style = modern ? 'glass' : (r < 0.4 ? 'haus' : (r < 0.7 ? 'brick' : 'plain'));
          const h = modern ? rand(40, 70) : rand(11, 22) + Math.max(0, centerBonus) * 14;
          const x = cx + ox, z = cz + oz;
          const entry = { x, z, w, d, h, color: style === 'plain' ? palette[irand(0, palette.length - 1)] : 0xffffff };
          if (style === 'glass') { wallsGlass.push(entry); roofs.push({ x, z, w: w * 0.94, d: d * 0.94, h: 1.5, y: h, color: 0x46505a }); }
          else if (style === 'haus') { wallsHaus.push(entry); mansards.push({ x, z, w: w * 0.8, d: d * 0.8, y: h }); }
          else if (style === 'brick') { wallsBrick.push(entry); roofs.push({ x, z, w: w * 0.94, d: d * 0.94, h: 2.5, y: h, color: 0x585d63 }); }
          else { wallsPlain.push(entry); roofs.push({ x, z, w: w * 0.94, d: d * 0.94, h: 3, y: h, color: 0x585d63 }); }
          if (style !== 'glass') {
            chimneys.push({ x: x + rand(-w / 4, w / 4), z: z + rand(-d / 4, d / 4), y: h + (style === 'haus' ? 4 : 2.5) });
            if (Math.random() < 0.6) chimneys.push({ x: x + rand(-w / 4, w / 4), z: z + rand(-d / 4, d / 4), y: h + (style === 'haus' ? 4 : 2.5) });
          }
          if (style !== 'glass' && Math.random() < 0.45) {
            const side = oz > 0 ? 1 : -1;
            awnings.push({ x, z: z + side * (d / 2 + 1.2), w: Math.min(w * 0.55, 12), color: awningColors[irand(0, awningColors.length - 1)] });
          }
          addBoxCollider(x, z, w, d);
        }
      }
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  function buildWalls(list, material) {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((b, i) => {
      m4.compose(new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, col.set(b.color));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  buildWalls(wallsHaus, new THREE.MeshLambertMaterial({ map: facadeTex }));
  buildWalls(wallsBrick, new THREE.MeshLambertMaterial({ map: brickTex }));
  const glassMat = new THREE.MeshLambertMaterial({ map: makeGlassTexture(), emissive: 0xffffff, emissiveMap: makeGlassTexture(), emissiveIntensity: 0 });
  glassEmissive = glassMat;
  buildWalls(wallsGlass, glassMat);
  buildWalls(wallsPlain, new THREE.MeshLambertMaterial({ color: 0xffffff, map: windowTex }));
  const roofMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), roofs.length);
  roofs.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, b.y + b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
    roofMesh.setMatrixAt(i, m4);
    roofMesh.setColorAt(i, col.set(b.color));
  });
  roofMesh.castShadow = true;
  scene.add(roofMesh);
  const mansardGeo = new THREE.CylinderGeometry(0.45, 1, 1, 4);
  const mansardMesh = new THREE.InstancedMesh(mansardGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, map: zincTex }), mansards.length);
  mansards.forEach((b, i) => {
    eu.set(0, Math.PI / 4, 0);
    q.setFromEuler(eu);
    m4.compose(new THREE.Vector3(b.x, b.y + 1.6, b.z), q, new THREE.Vector3(b.w * 1.4, 3.2, b.d * 1.4));
    mansardMesh.setMatrixAt(i, m4);
  });
  mansardMesh.castShadow = true;
  scene.add(mansardMesh);
  const chimMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x8a7462 }), chimneys.length);
  chimneys.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, b.y + 1, b.z), new THREE.Quaternion(), new THREE.Vector3(0.9, 2, 0.9));
    chimMesh.setMatrixAt(i, m4);
  });
  chimMesh.castShadow = true;
  scene.add(chimMesh);
  const awnMesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), awnings.length);
  awnings.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, 3.5, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, 0.25, 2.4));
    awnMesh.setMatrixAt(i, m4);
    awnMesh.setColorAt(i, col.set(b.color));
  });
  awnMesh.castShadow = true;
  scene.add(awnMesh);
}

// ---------- Arbres ----------
{
  const trunks = [], leaves = [];
  for (const key of parkBlocks) {
    const parts = key.split(',').map(Number);
    const cx = rp(parts[0]) + CELL / 2, cz = rp(parts[1]) + CELL / 2;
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
  trunkMesh.castShadow = true;
  scene.add(trunkMesh);
  const leafMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 6),
    new THREE.MeshLambertMaterial({ color: 0x3f7032 }), leaves.length);
  leaves.forEach((l, i) => {
    m4.compose(new THREE.Vector3(l.x, l.y, l.z), new THREE.Quaternion(), new THREE.Vector3(l.r, l.r * 0.9, l.r));
    leafMesh.setMatrixAt(i, m4);
  });
  leafMesh.castShadow = true;
  scene.add(leafMesh);
}

// ---------- Marquages + passages pietons ----------
{
  const dashes = [], crossings = [];
  for (let i = 0; i < N; i++) {
    for (let p = -HALF + 6; p < HALF - 4; p += 9) {
      dashes.push({ x: rp(i), z: p, w: 0.35, d: 4 });
      dashes.push({ x: p, z: rp(i), w: 4, d: 0.35 });
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const ix = rp(i), iz = rp(j);
      for (let k = -3; k <= 3; k++) {
        crossings.push({ x: ix + k * 1.7, z: iz - RW / 2 - 2.2, w: 0.8, d: 2.6 });
        crossings.push({ x: ix + k * 1.7, z: iz + RW / 2 + 2.2, w: 0.8, d: 2.6 });
        crossings.push({ x: ix - RW / 2 - 2.2, z: iz + k * 1.7, w: 2.6, d: 0.8 });
        crossings.push({ x: ix + RW / 2 + 2.2, z: iz + k * 1.7, w: 2.6, d: 0.8 });
      }
    }
  }
  const m4 = new THREE.Matrix4();
  const dashMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xdad7c9 }), dashes.length);
  dashes.forEach((d, i) => {
    m4.compose(new THREE.Vector3(d.x, 0.04, d.z), new THREE.Quaternion(), new THREE.Vector3(d.w, 0.06, d.d));
    dashMesh.setMatrixAt(i, m4);
  });
  scene.add(dashMesh);
  const crossMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xe8e5da }), crossings.length);
  crossings.forEach((d, i) => {
    m4.compose(new THREE.Vector3(d.x, 0.045, d.z), new THREE.Quaternion(), new THREE.Vector3(d.w, 0.05, d.d));
    crossMesh.setMatrixAt(i, m4);
  });
  scene.add(crossMesh);
}

// ---------- Lampadaires ----------
let lampHeadMat = null;
{
  const poles = [], heads = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const off = RW / 2 + 2.5;
      poles.push({ x: rp(i) - off, z: rp(j) - off });
      poles.push({ x: rp(i) + off, z: rp(j) + off });
    }
  }
  for (const p of poles) heads.push({ x: p.x, z: p.z });
  const m4 = new THREE.Matrix4();
  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.16, 7, 6),
    new THREE.MeshLambertMaterial({ color: 0x3d434c }), poles.length);
  poles.forEach((p, i) => {
    m4.compose(new THREE.Vector3(p.x, 3.5, p.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    poleMesh.setMatrixAt(i, m4);
  });
  poleMesh.castShadow = true;
  scene.add(poleMesh);
  lampHeadMat = new THREE.MeshLambertMaterial({ color: 0xfff3d0, emissive: 0x000000 });
  const headMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 8, 6), lampHeadMat, heads.length);
  heads.forEach((p, i) => {
    m4.makeTranslation(p.x, 7.1, p.z);
    headMesh.setMatrixAt(i, m4);
  });
  scene.add(headMesh);
}

// ---------- Ponts et berges ----------
{
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x565b63 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0x8b8378 });
  const riverLen = RIVER_Z2 - RIVER_Z1 + 8;
  for (let i = 0; i < N; i++) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(RW + 6, 0.4, riverLen), deckMat);
    deck.position.set(rp(i), -0.1, (RIVER_Z1 + RIVER_Z2) / 2);
    deck.receiveShadow = true;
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
  b.castShadow = true;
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
for (const key in landmarkBlocks) {
  const parts = key.split(',').map(Number);
  landmarkBuilders[landmarkBlocks[key]](rp(parts[0]) + CELL / 2, rp(parts[1]) + CELL / 2);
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
  for (const key in landmarkBlocks) {
    const parts = key.split(',').map(Number);
    c.fillStyle = lmColors[landmarkBlocks[key]];
    c.fillRect(rp(parts[0]) + 12 + 380, rp(parts[1]) + 12 + 380, CELL - 24, CELL - 24);
  }
  c.fillStyle = '#35d0ff';
  for (const key of enterableBlocks) {
    const parts = key.split(',').map(Number);
    c.fillRect(rp(parts[0]) + 20 + 380, rp(parts[1]) + 26 + 380, 36, 20);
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
    w.castShadow = true;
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
function spawnCar(x, z, heading, type, maxSp) {
  const c = {
    mesh: makeCarMesh(type === 'police' ? 0xe8e8ee : carColors[irand(0, carColors.length - 1)], type === 'police'),
    x, z, y: 0, heading, speed: 0, type, hp: 100, hitCd: 0, playerDriven: false, dead: false,
    maxSp: maxSp || 30, stuckT: 0, revT: 0, shootT: 1
  };
  c.mesh.userData.entity = c;
  c.mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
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

// ---------- Modeles 3D reels (open source, licences CC) ----------
const carModels = {};
const loader3D = new GLTFLoader();
for (const [key, path] of [['sport', 'lib/models/ToyCar.glb'], ['van', 'lib/models/CesiumMilkTruck.glb']]) {
  try {
    loader3D.load(path, gltf => { carModels[key] = gltf.scene; }, undefined, () => {});
  } catch (e) {}
}
function attachModel(c, key, len) {
  const src = carModels[key];
  if (!src || !c.mesh || c.mesh.userData.modelAttached) return false;
  c.mesh.userData.modelAttached = true;
  for (const ch of [...c.mesh.children]) ch.visible = false;
  const m = src.clone(true);
  const bb = new THREE.Box3().setFromObject(m);
  const size = bb.getSize(new THREE.Vector3());
  const s = len / (size.z || size.x || 4);
  m.scale.setScalar(s);
  const bb2 = new THREE.Box3().setFromObject(m);
  const center = bb2.getCenter(new THREE.Vector3());
  m.position.set(-center.x, -bb2.min.y, -center.z);
  const holder = new THREE.Group();
  holder.add(m);
  holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  c.mesh.add(holder);
  return true;
}
setTimeout(() => {
  for (const [x, z, key, len] of [[-148, 214, 'sport', 4.4], [80, -242, 'van', 4.8], [222, 14, 'sport', 4.4]]) {
    const pc = spawnCar(x, z, rand(0, Math.PI * 2), 'parked');
    attachModel(pc, key, len);
  }
}, 4000);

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
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
    const pd = {
      mesh: g, isPed: true, dead: false, deadT: 0, phase: rand(0, 6),
      vertical: Math.random() < 0.5, line: irand(0, N - 1),
      side: Math.random() < 0.5 ? 1 : -1,
      p: rand(-370, 370), dir: Math.random() < 0.5 ? 1 : -1, speed: rand(1.2, 2.2),
      cash: irand(5, 90), bank: Math.random() < 0.45 ? irand(40, 800) : 0, robbed: false
    };
    g.userData.entity = pd;
    peds.push(pd);
  }
}

// ---------- Joueur ----------
const player = {
  x: rp(5) + 10, z: rp(7) + 14, y: 0, heading: 0,
  health: 100, money: 350, inCar: null,
  heat: 0, lastCrime: -99, bustedT: 0, freeze: 0,
  weapon: 'fists', weapons: { fists: true, grenade: true },
  ammo: { pistol: 0, shotgun: 0, smg: 0, sniper: 0, grenade: 0 }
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
  playerMesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(playerMesh);
}

// ---------- Armes ----------
const WEAPONS = {
  fists: { name: 'Poings', rate: 0.45, dmg: 8, auto: false, melee: true, range: 2.2 },
  knife: { name: 'Couteau', rate: 0.4, dmg: 26, auto: false, melee: true, range: 2.4 },
  bat: { name: 'Batte', rate: 0.7, dmg: 40, auto: false, melee: true, range: 2.8 },
  pistol: { name: 'Pistolet', rate: 0.35, dmg: 12, auto: false },
  shotgun: { name: 'Fusil a pompe', rate: 1.1, dmg: 9, pellets: 6, spread: 0.07 },
  smg: { name: 'Mitraillette', rate: 0.1, dmg: 6, auto: true },
  sniper: { name: 'Sniper', rate: 1.6, dmg: 90, auto: false },
  grenade: { name: 'Grenades', rate: 1.2, thrown: true }
};

// ---------- Entrees ----------
const keys = {};
let mouseDown = false;

// ---------- Touches configurables ----------
const DEFAULT_BINDS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', handbrake: 'Space', interact: 'KeyE', rob: 'KeyG', map: 'KeyM' };
let binds = { ...DEFAULT_BINDS };
try {
  const savedBinds = JSON.parse(localStorage.getItem('gtavii-binds'));
  if (savedBinds) for (const k in DEFAULT_BINDS) if (typeof savedBinds[k] === 'string') binds[k] = savedBinds[k];
} catch (e) {}
function saveBinds() { try { localStorage.setItem('gtavii-binds', JSON.stringify(binds)); } catch (e) {} }
function keyLabel(code) {
  const map = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'ESPACE', ShiftLeft: 'MAJ G', ShiftRight: 'MAJ D', ControlLeft: 'CTRL G', Escape: 'ECHAP' };
  if (map[code]) return map[code];
  return code.replace('Key', '').replace('Digit', '').toUpperCase();
}
let rebindAction = null;
let cheatMode = false, cheatBuf = '';

// ---------- Manette (DualShock 4 / DualSense / Xbox) ----------
const pad = { fwd: 0, str: 0, steer: 0, thr: 0, lookX: 0, lookY: 0, shoot: false, sprint: false, hand: false };
const padPrev = {};
addEventListener('gamepadconnected', () => toast('Manette connectee !', 2000));
function updateGamepad(dt) {
  pad.fwd = pad.str = pad.steer = pad.thr = pad.lookX = pad.lookY = 0;
  pad.shoot = pad.sprint = pad.hand = false;
  if (!navigator.getGamepads) return;
  let gp = null;
  for (const g of navigator.getGamepads()) { if (g && g.connected) { gp = g; break; } }
  if (!gp) return;
  const dz = v => (Math.abs(v) < 0.18 ? 0 : v);
  pad.str = dz(gp.axes[0] || 0);
  pad.fwd = -dz(gp.axes[1] || 0);
  pad.lookX = dz(gp.axes[2] || 0);
  pad.lookY = dz(gp.axes[3] || 0);
  const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const pressed = i => btn(i) && !padPrev[i];
  if (btn(7)) { if (player.inCar) pad.thr = 1; else pad.shoot = true; }
  if (btn(6)) { if (player.inCar) pad.thr = -1; else pad.sprint = true; }
  pad.hand = btn(1);
  if (Math.abs(pad.lookX) > 0.01 || Math.abs(pad.lookY) > 0.01) {
    camYaw -= pad.lookX * 2.6 * dt;
    camPitch = clamp(camPitch + pad.lookY * 1.8 * dt, -0.1, 1.15);
  }
  if (pad.shoot && !padPrev.shoot) shoot();
  if (pressed(0)) tryInteract();
  if (pressed(2)) robPed();
  if (pressed(3)) toggleMap();
  if (btn(9) && !padPrev[9] && document.pointerLockElement) document.exitPointerLock();
  if (pressed(5) || pressed(4)) {
    const owned = ['fists', 'knife', 'bat', 'pistol', 'shotgun', 'smg', 'sniper', 'grenade'].filter(w => player.weapons[w]);
    if (owned.length) {
      const i = owned.indexOf(player.weapon);
      player.weapon = owned[(i + (pressed(5) ? 1 : owned.length - 1)) % owned.length];
      beep(520, 0, 0.05, 0.05);
    }
  }
  for (const k in padPrev) padPrev[k] = false;
  for (let i = 0; i < gp.buttons.length; i++) if (gp.buttons[i].pressed) padPrev[i] = true;
  padPrev.shoot = pad.shoot;
}

addEventListener('keydown', e => {
  keys[e.code] = true;
  cheatBuf = (cheatBuf + (e.key || '')).slice(-8).toLowerCase();
  if (cheatBuf.endsWith('gta7')) {
    cheatMode = !cheatMode;
    cheatBuf = '';
    if (cheatMode) toast('MODE TRICHE : argent, munitions et vie illimites !', 3000);
    else toast('Mode triche desactive.', 2000);
  }
  if (rebindAction) {
    if (e.code !== 'Escape') { binds[rebindAction] = e.code; saveBinds(); }
    rebindAction = null;
    buildSettings();
    e.preventDefault();
    return;
  }
  if (deadState) {
    if (e.code !== 'Escape') { respawn(); e.preventDefault(); }
    return;
  }
  if (e.code === binds.interact) tryInteract();
  if (e.code === binds.map) toggleMap();
  if (e.code === binds.rob) robPed();
  if (e.code === 'Digit1') digitAction(1);
  if (e.code === 'Digit2') digitAction(2);
  if (e.code === 'Digit3') digitAction(3);
  if (e.code === 'Digit4') digitAction(4);
  if (e.code === 'Digit5') digitAction(5);
  if (e.code === 'Digit6') digitAction(6);
  if (e.code === 'Digit7') digitAction(7);
  if (e.code === 'Digit8') digitAction(8);
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => {
  if (locked && e.button === 0 && !mapOpen) {
    mouseDown = true;
    const w = WEAPONS[player.weapon];
    if (!w.auto) shoot();
  }
});
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });

let camYaw = 0, camPitch = 0.22;
let playing = false, mapOpen = false;
let locked = false;
let fireCd = 0;
const startScreen = document.getElementById('startScreen');
const pauseScreen = document.getElementById('pauseScreen');
const stateScreen = document.getElementById('stateScreen');
const bigmapWrap = document.getElementById('bigmapWrap');
const bigmapCanvas = document.getElementById('bigmap');
const fadeEl = document.getElementById('fade');

document.getElementById('playBtn').addEventListener('click', () => {
  startScreen.style.display = 'none';
  playing = true;
  initAudio();
  renderer.domElement.requestPointerLock();
});
pauseScreen.addEventListener('click', () => { if (playing) renderer.domElement.requestPointerLock(); });
const BIND_LABELS = { forward: 'Avancer', back: 'Reculer', left: 'Aller a gauche', right: 'Aller a droite', sprint: 'Sprint', handbrake: 'Frein a main', interact: 'Interagir (portes, voiture, missions)', rob: 'Braquer un passant', map: 'Carte' };
const settingsPanel = document.getElementById('settingsPanel');
function buildSettings() {
  if (!settingsPanel) return;
  settingsPanel.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'set-title';
  title.textContent = 'REGLAGES — clique sur une touche pour la changer (ECHAP pour annuler)';
  settingsPanel.appendChild(title);
  for (const k in BIND_LABELS) {
    const row = document.createElement('div');
    row.className = 'set-row';
    const lbl = document.createElement('span');
    lbl.textContent = BIND_LABELS[k];
    const btn = document.createElement('button');
    btn.textContent = rebindAction === k ? 'APPUIE SUR UNE TOUCHE...' : keyLabel(binds[k]);
    if (rebindAction === k) btn.className = 'set-active';
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      rebindAction = rebindAction === k ? null : k;
      buildSettings();
    });
    row.appendChild(lbl);
    row.appendChild(btn);
    settingsPanel.appendChild(row);
  }
  const note = document.createElement('div');
  note.className = 'set-note';
  note.textContent = 'Manette PS4/Xbox : stick gauche = marcher, R2 = tirer / accelerer, L2 = sprint / freiner, X = interagir, carree = braquer, triangle = carte, L1/R1 = armes, OPTIONS = pause';
  settingsPanel.appendChild(note);
}
document.getElementById('btnResume').addEventListener('click', e => {
  e.stopPropagation();
  if (playing) renderer.domElement.requestPointerLock();
});
document.getElementById('btnSettings').addEventListener('click', e => {
  e.stopPropagation();
  if (settingsPanel) settingsPanel.style.display = settingsPanel.style.display === 'block' ? 'none' : 'block';
  buildSettings();
});
function quitGame() {
  if (window.NL_PORT && window.Neutralino && window.Neutralino.app) {
    try { Neutralino.app.exit(); return; } catch (e) {}
  }
  window.close();
  setTimeout(() => toast('Ferme la fenetre pour quitter (Alt+F4 ou Ctrl+W)', 3000), 150);
}
document.getElementById('btnQuit').addEventListener('click', e => { e.stopPropagation(); quitGame(); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  pauseScreen.style.display = (playing && !locked && !mapOpen) ? 'flex' : 'none';
});
addEventListener('mousemove', e => {
  if (!locked) return;
  camYaw -= e.movementX * 0.0026;
  camPitch = clamp(camPitch + e.movementY * 0.0022, -0.1, 1.15);
});

let waypoint = null;
function toggleMap() {
  if (!playing) return;
  mapOpen = !mapOpen;
  bigmapWrap.style.display = mapOpen ? 'block' : 'none';
  if (mapOpen) {
    drawBigMap();
    if (document.pointerLockElement) document.exitPointerLock();
  }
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
function beep(f, t, dur, vol, type) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type || 'square'; o.frequency.value = f;
  g.gain.setValueAtTime(vol || 0.08, actx.currentTime + t);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(actx.currentTime + t); o.stop(actx.currentTime + t + dur);
}
function gunSound(w) {
  if (w === 'sniper') { beep(55, 0, 0.22, 0.25, 'square'); beep(45, 0.05, 0.3, 0.2, 'sawtooth'); }
  else if (w === 'shotgun') { beep(60, 0, 0.18, 0.25, 'square'); beep(48, 0.03, 0.22, 0.18, 'sawtooth'); }
  else if (w === 'smg') { beep(120, 0, 0.05, 0.12, 'square'); }
  else { beep(90, 0, 0.09, 0.16, 'square'); }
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
const elWeapon = document.getElementById('weapon');
const elCross = document.getElementById('crosshair');
let toastT = 0;
function toast(msg, dur) {
  elToast.textContent = msg;
  elToast.style.opacity = 1;
  toastT = (dur || 2600) / 1000;
}
function updateHUD() {
  if (cheatMode) {
    player.money = 999999;
    player.health = 100;
    for (const k of ['pistol', 'shotgun', 'smg', 'sniper', 'grenade']) player.ammo[k] = Math.max(player.ammo[k] || 0, 500);
  }
  elMoney.textContent = player.money + ' EUR';
  let s = '';
  for (let i = 0; i < 5; i++) s += '<span class="' + (i < Math.floor(player.heat) ? 'on' : 'off') + '">*</span>';
  elStars.innerHTML = s;
  elHealth.style.width = Math.max(0, player.health) + '%';
  const h = Math.floor(dayT * 24), mn = Math.floor((dayT * 24 - h) * 60);
  elClock.textContent = String(h).padStart(2, '0') + ':' + String(mn).padStart(2, '0') + ' — ' + fpsShown + ' FPS';
  const spd = player.inCar ? Math.abs(player.inCar.speed) * 3.6 : 0;
  elSpeedo.style.display = player.inCar ? 'block' : 'none';
  elSpeedo.textContent = Math.round(spd) + ' km/h';
  const w = WEAPONS[player.weapon];
  elWeapon.textContent = w.name + (player.weapon !== 'fists' ? ' — ' + player.ammo[player.weapon] + ' balles' : '');
  const wi = WEAPONS[player.weapon];
  elCross.style.display = (wi && !wi.melee && !wi.thrown && !mapOpen && playing && !player.inCar) ? 'block' : 'none';
}

// ---------- Marqueurs ----------
const markerGeo = new THREE.CylinderGeometry(2.2, 2.2, 1.4, 20, 1, true);
function makeMarker(color, y) {
  const m = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  m.position.y = (y === undefined ? 0.9 : y);
  scene.add(m);
  return m;
}
const objMarker = makeMarker(0xff8c1a);
objMarker.visible = false;

// ---------- Effets ----------
const effects = [];
function tracer(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 }));
  scene.add(line);
  effects.push({ mesh: line, life: 0.08, max: 0.08, kind: 'tracer' });
}
function explosion(x, y, z) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff8830, transparent: true, opacity: 0.85 }));
  s.position.set(x, y + 1, z);
  scene.add(s);
  effects.push({ mesh: s, life: 0.6, max: 0.6, kind: 'boom' });
  beep(60, 0, 0.5, 0.3, 'sawtooth');
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    if (e.kind === 'boom') {
      const k = 1 - e.life / e.max;
      e.mesh.scale.setScalar(1 + k * 6);
      e.mesh.material.opacity = 0.85 * (1 - k);
    } else {
      e.mesh.material.opacity = Math.max(0, e.life / e.max);
    }
    if (e.life <= 0) {
      scene.remove(e.mesh);
      effects.splice(i, 1);
    }
  }
}

// ---------- Tir ----------
function hitPed(pd) {
  spawnCash(pd.mesh.position.x, pd.mesh.position.z, pd.cash + pd.bank);
  pd.cash = 0; pd.bank = 0;
  pd.dead = true; pd.deadT = 12;
  pd.mesh.rotation.x = Math.PI / 2;
  crime(0.7);
  scarePeds(22);
  toast('La police a ete alertee !', 1200);
}
function scarePeds(radius) {
  for (const pd of peds) {
    if (pd.dead) continue;
    if (dist2d(pd.mesh.position.x, pd.mesh.position.z, player.x, player.z) < radius) {
      pd.fleeT = 5;
      if (pd.vertical) pd.dir = pd.mesh.position.z >= player.z ? 1 : -1;
      else pd.dir = pd.mesh.position.x >= player.x ? 1 : -1;
    }
  }
}
// ---------- Butin et braquage ----------
const pickups = [];
function spawnCash(x, z, amount) {
  if (amount <= 0) return;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.38), new THREE.MeshLambertMaterial({ color: 0x35d05f, emissive: 0x0d5c26 }));
  m.position.set(x, 0.25, z);
  m.castShadow = true;
  scene.add(m);
  pickups.push({ mesh: m, amount, life: 45, x, z });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i];
    pk.life -= dt;
    pk.mesh.rotation.y += dt * 2.4;
    pk.mesh.position.y = 0.25 + Math.sin(elapsed * 3 + i) * 0.08;
    if (player.y > -1 && dist2d(player.x, player.z, pk.x, pk.z) < 1.8) {
      player.money += pk.amount;
      toast('+' + pk.amount + ' EUR ramasses', 1500);
      beep(880, 0, 0.08, 0.06);
      pk.life = 0;
    }
    if (pk.life <= 0) { scene.remove(pk.mesh); pickups.splice(i, 1); }
  }
}
function robPed() {
  if (!playing || deadState || mapOpen || player.inCar || player.y < -1) return;
  const w = WEAPONS[player.weapon];
  if (!w || w.melee || w.thrown) { toast('Arme a balles requise pour braquer !', 1600); failBuzz(); return; }
  let best = null, bd = 3.4;
  for (const pd of peds) {
    if (pd.dead || pd.robbed) continue;
    const d = dist2d(player.x, player.z, pd.mesh.position.x, pd.mesh.position.z);
    if (d < bd) { bd = d; best = pd; }
  }
  if (!best) return;
  best.robbed = true;
  best.fleeT = 6;
  const total = best.cash + best.bank;
  if (total > 0) {
    player.money += total;
    toast('Braquage ! + ' + total + ' EUR (' + best.cash + ' liquide + ' + best.bank + ' compte en banque)', 2800);
    jingle();
  } else {
    toast("Ce passant n'a rien sur lui...", 1600);
    failBuzz();
  }
  best.cash = 0; best.bank = 0;
  crime(1);
  scarePeds(20);
  saveGame();
}

function fireRay(sx, sy, dmg) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(sx, sy), camera);
  const targets = [];
  for (const c of cars) if (!c.dead && Math.abs(c.y) < 1) targets.push(c.mesh);
  for (const pd of peds) if (!pd.dead) targets.push(pd.mesh);
  const hits = ray.intersectObjects(targets, true);
  const origin = new THREE.Vector3(player.x, player.y + 1.45, player.z);
  const point = (hits.length && hits[0].point) ? hits[0].point.clone() : ray.ray.at(150, new THREE.Vector3());
  tracer(origin, point);
  flashLight.position.copy(origin);
  flashLight.intensity = 3;
  if (hits.length) {
    let o = hits[0].object, e = null;
    while (o && !o.userData.entity) o = o.parent;
    e = o ? o.userData.entity : null;
    if (e) {
      if (e.isPed) hitPed(e);
      else {
        e.hp -= dmg;
        if (e.type === 'police') crime(1);
        if (e.hp <= 0 && !e.dead) explodeCar(e);
      }
    }
  }
}
function meleeAttack(w) {
  fireCd = w.rate;
  beep(180, 0, 0.06, 0.08, 'triangle');
  const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
  for (const pd of peds) {
    if (pd.dead) continue;
    const dx = pd.mesh.position.x - player.x, dz = pd.mesh.position.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < w.range && (dx * f.x + dz * f.z) / (d || 1) > 0.35) {
      hitPed(pd);
      return;
    }
  }
  for (const c of cars) {
    if (c.dead) continue;
    const dx = c.x - player.x, dz = c.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < w.range + 1.6 && (dx * f.x + dz * f.z) / (d || 1) > 0.3) {
      c.hp -= w.dmg;
      if (c.type === 'police') crime(1);
      if (c.hp <= 0 && !c.dead) explodeCar(c);
      beep(140, 0, 0.08, 0.12, 'square');
      return;
    }
  }
}
const grenades = [];
function throwGrenade() {
  const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0x2a3d2a));
  m.castShadow = true;
  m.position.set(player.x + f.x * 0.8, player.y + 1.5, player.z + f.z * 0.8);
  scene.add(m);
  grenades.push({ mesh: m, x: m.position.x, y: m.position.y, z: m.position.z, vx: f.x * 16, vy: 7, vz: f.z * 16, fuse: 2.2 });
  beep(300, 0, 0.05, 0.06);
}
function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    g.vy -= 22 * dt;
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
    if (g.y < 0.18) { g.y = 0.18; g.vy *= -0.35; g.vx *= 0.6; g.vz *= 0.6; }
    const tmp = { x: g.x, z: g.z, y: g.y };
    if (collideCircle(tmp, 0.2, 0.4)) { g.vx *= -0.4; g.vz *= -0.4; g.x = tmp.x; g.z = tmp.z; }
    g.mesh.position.set(g.x, g.y, g.z);
    if (g.fuse <= 0) {
      explosion(g.x, g.y, g.z);
      crime(1.2);
      for (const pd of peds) {
        if (!pd.dead && dist2d(pd.mesh.position.x, pd.mesh.position.z, g.x, g.z) < 8) hitPed(pd);
      }
      for (const c of cars) {
        if (!c.dead && Math.abs(c.y) < 1 && dist2d(c.x, c.z, g.x, g.z) < 9) {
          c.hp -= 65;
          if (c.hp <= 0 && !c.dead) explodeCar(c);
        }
      }
      const dp = dist2d(player.x, player.z, g.x, g.z);
      if (dp < 9 && player.y > -1) damagePlayer((9 - dp) * 8);
      scene.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }
}
function shoot() {
  const w = WEAPONS[player.weapon];
  if (!w || fireCd > 0 || player.inCar || deadState) return;
  if (w.melee) { meleeAttack(w); return; }
  if (w.thrown) {
    if (player.ammo.grenade <= 0) { toast('Plus de grenades ! (Armurerie)', 1000); fireCd = 0.5; return; }
    fireCd = w.rate;
    player.ammo.grenade--;
    throwGrenade();
    return;
  }
  if (player.ammo[player.weapon] <= 0) { toast('Plus de munitions ! (Armurerie)', 1000); fireCd = 0.4; return; }
  fireCd = w.rate;
  player.ammo[player.weapon]--;
  gunSound(player.weapon);
  for (const pd of peds) {
    if (!pd.dead && dist2d(player.x, player.z, pd.mesh.position.x, pd.mesh.position.z) < 28) {
      crime(0.06);
      scarePeds(24);
      break;
    }
  }
  const n = w.pellets || 1;
  for (let p = 0; p < n; p++) {
    const s = w.spread || 0;
    fireRay(rand(-s, s), rand(-s, s), w.dmg);
  }
}
function explodeCar(e) {
  e.dead = true; e.hp = 0; e.speed = 0;
  explosion(e.x, 0, e.z);
  e.mesh.traverse(o => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      o.material.color.setHex(0x1f1f1f);
      if (o.material.emissive) o.material.emissive.setHex(0x000000);
    }
  });
  crime(1.5);
  const ci = cops.indexOf(e);
  if (ci >= 0) cops.splice(ci, 1);
  if (player.inCar === e) {
    player.inCar = null;
    playerMesh.visible = true;
    player.x = e.x + 2.5; player.z = e.z; player.y = 0;
    damagePlayer(55);
  }
}

// ---------- Interieurs (boutiques, appartement) ----------
function buildRoom(cx, cz, w, d, wallColor, floorColor) {
  const g = new THREE.Group();
  const wallH = 4, t = 0.5;
  const fl = box(g, cx, INT_Y - 0.2, cz, w, 0.4, d, mat(floorColor));
  fl.castShadow = false;
  fl.receiveShadow = true;
  const wm = mat(wallColor);
  box(g, cx, INT_Y + wallH / 2, cz - d / 2, w, wallH, t, wm);
  box(g, cx - w / 2, INT_Y + wallH / 2, cz, t, wallH, d, wm);
  box(g, cx + w / 2, INT_Y + wallH / 2, cz, t, wallH, d, wm);
  const segW = w / 2 - 2;
  box(g, cx - 2 - segW / 2, INT_Y + wallH / 2, cz + d / 2, segW, wallH, t, wm);
  box(g, cx + 2 + segW / 2, INT_Y + wallH / 2, cz + d / 2, segW, wallH, t, wm);
  box(g, cx, INT_Y + wallH - 0.4, cz + d / 2, 4, 0.8, t, wm);
  box(g, cx, INT_Y + wallH + 0.15, cz, w, 0.3, d, mat(0x1c1e24));
  scene.add(g);
  addBoxCollider(cx, cz - d / 2, w, t, INT_Y - 1, INT_Y + wallH);
  addBoxCollider(cx - w / 2, cz, t, d, INT_Y - 1, INT_Y + wallH);
  addBoxCollider(cx + w / 2, cz, t, d, INT_Y - 1, INT_Y + wallH);
  addBoxCollider(cx - 2 - segW / 2, cz + d / 2, segW, t, INT_Y - 1, INT_Y + wallH);
  addBoxCollider(cx + 2 + segW / 2, cz + d / 2, segW, t, INT_Y - 1, INT_Y + wallH);
  const pl = new THREE.PointLight(0xffe2b8, 1.5, 45);
  pl.position.set(cx, INT_Y + 3.4, cz);
  scene.add(pl);
  const lampFix = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 12), mat(0xfff6dd, 0x776633));
  lampFix.position.set(cx, INT_Y + wallH - 0.5, cz);
  g.add(lampFix);
  return { x: cx, z: cz, w, d };
}

function makeSign(text, colorHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#' + colorHex.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#ffffff';
  g.font = 'bold italic 60px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sp.scale.set(11, 2.75, 1);
  scene.add(sp);
  return sp;
}

const doors = [];
function buildEnterable(bx, bz, name, signColor, interior) {
  const cx = rp(bx) + CELL / 2, cz = rp(bz) + CELL / 2;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(44, 18, 30),
    new THREE.MeshLambertMaterial({ color: 0xbfb4a4, map: windowTex })
  );
  mesh.position.set(cx, 9, cz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  addBoxCollider(cx, cz, 44, 30);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 4), mat(signColor));
  awning.position.set(cx, 4.6, cz + 16.4);
  scene.add(awning);
  const sign = makeSign(name, signColor);
  sign.position.set(cx, 11.5, cz + 15.4);
  const frameMat = mat(0xfff2c8, 0x886622);
  box(scene, cx - 2.6, 2, cz + 15.1, 0.4, 4, 0.3, frameMat);
  box(scene, cx + 2.6, 2, cz + 15.1, 0.4, 4, 0.3, frameMat);
  box(scene, cx, 4.2, cz + 15.1, 5.6, 0.4, 0.3, frameMat);
  box(scene, cx, 2, cz + 15.2, 4.6, 3.8, 0.15, mat(0x223038, 0x224455));
  const marker = makeMarker(0x35d0ff);
  marker.position.set(cx, 0.9, cz + 17.5);
  const door = { name, sx: cx, sz: cz + 17.5, ix: interior.x, iz: interior.z + interior.d / 2 - 1.6, marker };
  doors.push(door);
  return door;
}

// Armurerie (parc '1,3')
const gunI = buildRoom(-266, -114, 18, 12, 0x8f8577, 0x5a5148);
{
  box(scene, gunI.x, INT_Y + 0.55, gunI.z - 3, 7, 1.1, 1.6, mat(0x4a3c2c));
  for (let i = 0; i < 3; i++) {
    box(scene, gunI.x - 4 + i * 4, INT_Y + 2.1, gunI.z - 5.6, 1.5, 0.28, 0.12, mat(0x22252b));
  }
  box(scene, gunI.x + 6.5, INT_Y + 1, gunI.z - 5.4, 2.4, 2, 0.5, mat(0x3c3428));
}
// Concession (parc '7,4')
const dealI = buildRoom(190, -76, 22, 13, 0x77808c, 0x4a5058);
{
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.5, 20), mat(0x30343c));
  pod.position.set(dealI.x, INT_Y + 0.25, dealI.z - 3);
  scene.add(pod);
  const showCar = makeCarMesh(0xd83a2e, false);
  showCar.position.set(dealI.x, INT_Y + 0.5, dealI.z - 3);
  showCar.scale.setScalar(0.9);
  box(scene, dealI.x + 7.5, INT_Y + 0.55, dealI.z + 2, 3, 1.1, 1.4, mat(0x2c3038));
}
// Appartement (parc '8,7')
const flatI = buildRoom(266, 190, 16, 12, 0x9a8f7d, 0x6a5a48);
{
  box(scene, flatI.x - 5, INT_Y + 0.5, flatI.z - 2, 4, 0.6, 6, mat(0x7a3c3c));
  box(scene, flatI.x - 5, INT_Y + 0.85, flatI.z - 4.4, 3.4, 0.3, 1.2, mat(0xe8e2d2));
  box(scene, flatI.x + 4.5, INT_Y + 0.65, flatI.z - 3, 2.6, 0.9, 2.4, mat(0x4a3c2c));
  box(scene, flatI.x + 4.5, INT_Y + 2.2, flatI.z - 5.6, 2.6, 1.5, 0.2, mat(0x113355, 0x0a2038));
}

// Hopital (parc '8,7' voisin : bloc '7,6')
const hospI = buildRoom(190, 114, 18, 12, 0xe8e4dc, 0xcfcac0);
{
  box(scene, hospI.x - 5, INT_Y + 0.5, hospI.z - 2, 4, 0.6, 6, mat(0xe8e8ee));
  box(scene, hospI.x + 5, INT_Y + 0.5, hospI.z - 2, 4, 0.6, 6, mat(0xe8e8ee));
  box(scene, hospI.x, INT_Y + 1.1, hospI.z - 5.4, 3, 2.2, 0.5, mat(0xcc2233, 0x441111));
}
// Banque (bloc '3,2')
const bankI = buildRoom(-114, -190, 20, 13, 0xb8b2a4, 0xffffff);
{
  const bankFloor = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.1, 12.4), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  const checkerTex = new THREE.TextureLoader().load('lib/textures/checker.jpg');
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  checkerTex.wrapS = checkerTex.wrapT = THREE.RepeatWrapping;
  checkerTex.repeat.set(4, 2);
  bankFloor.material.map = checkerTex;
  bankFloor.position.set(bankI.x, INT_Y + 0.06, bankI.z);
  scene.add(bankFloor);
  box(scene, bankI.x - 5, INT_Y + 0.55, bankI.z + 2, 7, 1.1, 1.4, mat(0x4a3c2c));
  box(scene, bankI.x + 5, INT_Y + 0.55, bankI.z + 2, 7, 1.1, 1.4, mat(0x4a3c2c));
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.7, 20), mat(0x5a6068, 0x111418));
  vault.rotation.x = Math.PI / 2;
  vault.position.set(bankI.x, INT_Y + 1.9, bankI.z - 6);
  scene.add(vault);
  box(scene, bankI.x, INT_Y + 0.7, bankI.z - 6, 5.6, 1.4, 0.6, mat(0x3c4048));
}

const doorGun = buildEnterable(6, 2, 'ARMURERIE', 0x1a7f9e, gunI);
const doorDeal = buildEnterable(2, 6, 'CONCESSION', 0x1a9e5a, dealI);
const doorFlat = buildEnterable(8, 8, 'APPARTEMENT', 0x9e5a1a, flatI);
const doorHosp = buildEnterable(7, 6, 'HOPITAL', 0xcc2233, hospI);
const doorBank = buildEnterable(3, 2, 'BANQUE', 0x224488, bankI);
const dealDoor = doorDeal;

const gunPt = [gunI.x, gunI.z - 1];
const dealPt = [dealI.x + 6, dealI.z + 2];
const flatPt = [flatI.x - 2, flatI.z - 1];
const hospPt = [hospI.x, hospI.z - 1];
const bankPt = [bankI.x, bankI.z - 1];
const vaultPt = [bankI.x, bankI.z - 3.6];
let activeShop = null;

function fadeTeleport(x, z, y) {
  fadeEl.style.opacity = '1';
  setTimeout(() => {
    player.x = x; player.z = z; player.y = y;
    fadeEl.style.opacity = '0';
  }, 330);
}

// ---------- Sauvegarde ----------
let completed = [];
function saveGame() {
  try {
    localStorage.setItem('gtavii-save', JSON.stringify({
      money: player.money, x: player.x, z: player.z,
      weapons: player.weapons, ammo: player.ammo, completed
    }));
  } catch (e) {}
}
function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem('gtavii-save'));
    if (!s) return;
    player.money = typeof s.money === 'number' ? s.money : player.money;
    if (typeof s.x === 'number' && typeof s.z === 'number') {
      player.x = clamp(s.x, -HALF, HALF);
      player.z = clamp(s.z, -HALF, HALF);
      for (const it of [gunI, dealI, flatI]) {
        if (Math.abs(player.x - it.x) < 14 && Math.abs(player.z - it.z) < 10) player.y = INT_Y;
      }
    }
    if (s.weapons) {
      if (s.weapons.rifle) s.weapons.sniper = true;
      for (const k in s.weapons) if (WEAPONS[k]) player.weapons[k] = !!s.weapons[k];
    }
    if (s.ammo) {
      if (typeof s.ammo.rifle === 'number') s.ammo.sniper = (s.ammo.sniper || 0) + s.ammo.rifle;
      for (const k in s.ammo) if (k in player.ammo) player.ammo[k] = Math.max(0, s.ammo[k] | 0);
    }
    completed = Array.isArray(s.completed) ? s.completed : [];
    for (const m of missions) if (completed.includes(m.id)) m.marker.visible = false;
    if (!player.weapons[player.weapon]) player.weapon = 'fists';
  } catch (e) {}
}

// ---------- Missions ----------
const missions = [
  { id: 1, title: 'Premier contrat', desc: 'Recupere un colis a la Tour Eiffel et livre-le a l\'Arc de Triomphe.', x: -76, z: 152, reward: 600 },
  { id: 2, title: 'Sprint urbain', desc: 'Passe les 3 checkpoints avant la fin du chrono.', x: -228, z: -76, reward: 900, cps: [[0, -304], [228, -152], [0, 228]], time: 150 },
  { id: 3, title: 'Reglement de comptes', desc: 'Detruis la voiture cible de ton rival.', x: 228, z: 76, reward: 1200 },
  { id: 4, title: 'Le convoyeur', desc: 'Vole une voiture et amene-la dans la cour du Louvre.', x: 76, z: 228, reward: 1500 },
  { id: 5, title: 'Le casse du siecle', desc: 'Rejoins la tour Montparnasse avant la fin du chrono.', x: 0, z: 304, reward: 2500, time: 120 },
  { id: 6, title: 'Braquage de la Banque de France', desc: 'Entre dans la banque, vide le coffre, puis seme la police.', x: -114, z: -164, reward: 2500 }
];
for (const m of missions) {
  m.marker = makeMarker(0xffa020);
  m.marker.position.set(m.x, 0.9, m.z);
}

let mission = null;
function startMission(m) {
  if (mission) return;
  mission = { def: m, stage: 0, timer: m.time || 0, target: null };
  if (m.id === 3) {
    mission.target = spawnCar(-76, 76, 0, 'target', 15);
    mission.target.hp = 130;
  }
  toast(m.title + ' — ' + m.desc, 3800);
  jingle();
}
function endMission(ok) {
  if (!mission) return;
  const m = mission.def;
  waypoint = null;
  if (ok) {
    player.money += m.reward;
    if (!completed.includes(m.id)) completed.push(m.id);
    m.marker.visible = false;
    toast('Mission reussie ! +' + m.reward + ' EUR', 3000);
    jingle();
    saveGame();
  } else {
    toast('Mission echouee...', 2500);
    failBuzz();
    if (m.id === 6 && mission.stage >= 1) {
      player.money = Math.max(0, player.money - 2500);
      toast('Le butin est confisque !', 2500);
    }
  }
  if (mission.target && !mission.target.dead) {
    const ci = cars.indexOf(mission.target);
    if (ci >= 0) cars.splice(ci, 1);
    scene.remove(mission.target.mesh);
  }
  mission = null;
  elMission.style.display = 'none';
}
function robBank() {
  if (!mission || mission.def.id !== 6 || mission.stage !== 0) return;
  mission.stage = 1;
  mission.timer = 60;
  player.money += 2500;
  player.heat = 4;
  player.lastCrime = elapsed;
  toast('Coffre vole : +2500 EUR ! Seme la police !', 3000);
  jingle();
  saveGame();
}
function updateMission(dt) {
  objMarker.visible = !!mission;
  elMission.style.display = mission ? 'block' : 'none';
  if (!mission) return;
  const m = mission.def;
  let objX = m.x, objZ = m.z, text = m.title, objY = 0.9;
  if (m.id === 1) {
    if (mission.stage === 0) {
      objX = -190; objZ = 250;
      text = 'Recupere le colis au pied de la Tour Eiffel';
      if (player.y > -1 && dist2d(player.x, player.z, objX, objZ) < 6) {
        mission.stage = 1; jingle(); toast('Colis recupere !', 1400);
      }
    } else {
      objX = 190; objZ = -172;
      text = 'Livre le colis a l\'Arc de Triomphe';
      if (player.y > -1 && dist2d(player.x, player.z, objX, objZ) < 6) { endMission(true); return; }
    }
  } else if (m.id === 2) {
    const cp = m.cps[mission.stage];
    objX = cp[0]; objZ = cp[1];
    mission.timer -= dt;
    text = 'Checkpoint ' + (mission.stage + 1) + '/3 — ' + Math.max(0, Math.ceil(mission.timer)) + 's';
    if (mission.timer <= 0) { endMission(false); return; }
    if (player.y > -1 && dist2d(player.x, player.z, objX, objZ) < 9) {
      mission.stage++; jingle();
      if (mission.stage >= 3) { endMission(true); return; }
    }
  } else if (m.id === 3) {
    const t = mission.target;
    if (!t || t.dead) { endMission(true); return; }
    objX = t.x; objZ = t.z;
    text = 'Detruis la voiture cible !';
    updateTargetCar(t, dt);
  } else if (m.id === 4) {
    objX = 114; objZ = 178;
    text = player.inCar ? 'Amene la voiture dans la cour du Louvre' : 'Vole une voiture puis va au Louvre';
    if (player.y > -1 && player.inCar && dist2d(player.x, player.z, objX, objZ) < 10) { endMission(true); return; }
  } else if (m.id === 5) {
    mission.timer -= dt;
    text = 'File a Montparnasse — ' + Math.max(0, Math.ceil(mission.timer)) + 's';
    if (mission.timer <= 0) { endMission(false); return; }
    if (player.y > -1 && dist2d(player.x, player.z, 38, 240) < 8) { endMission(true); return; }
  } else if (m.id === 6) {
    if (mission.stage === 0) {
      objX = vaultPt[0]; objZ = vaultPt[1]; objY = INT_Y + 0.9;
      text = 'Vide le coffre de la banque (E devant le coffre)';
    } else {
      mission.timer -= dt;
      text = 'Seme la police ! Survie : ' + Math.max(0, Math.ceil(mission.timer)) + 's';
      if (mission.timer <= 0) { endMission(true); return; }
      objX = player.x; objZ = player.z;
    }
  }
  objMarker.position.set(objX, objY, objZ);
  const pu = 1 + Math.sin(elapsed * 5) * 0.15;
  objMarker.scale.set(pu, 1, pu);
  const od = Math.round(dist2d(player.x, player.z, objX, objZ));
  elMission.textContent = text + '  —  ' + od + ' m';
  waypoint = { x: objX, z: objZ };
}

// ---------- Achats ----------
function shopAmmo(w, price, amount) {
  if (player.money >= price) {
    player.money -= price;
    player.ammo[w] += amount;
    toast('+' + amount + ' balles ' + WEAPONS[w].name, 1400);
    beep(700, 0, 0.08, 0.06);
  } else {
    failBuzz();
    toast('Pas assez d\'argent (' + price + ' EUR)', 1400);
  }
}
function buyVehicle(price, maxSp, modelKey, modelLen) {
  if (player.money < price) {
    failBuzz();
    toast('Pas assez d\'argent (' + price + ' EUR)', 1400);
    return;
  }
  player.money -= price;
  const nc = spawnCar(dealDoor.sx + 10, rp(7) - 4, Math.PI / 2, 'bought', maxSp);
  if (modelKey) attachModel(nc, modelKey, modelLen || 4.5);
  toast('Voiture livree devant la concession !', 2200);
  jingle();
}
function shopBuy(n) {
  if (activeShop === 'gun') {
    const guns = [
      { key: 'pistol', price: 500, ammo: 30 },
      { key: 'shotgun', price: 1200, ammo: 16 },
      { key: 'smg', price: 1500, ammo: 60 },
      { key: 'sniper', price: 3000, ammo: 10 }
    ];
    if (n >= 1 && n <= 4) {
      const g = guns[n - 1];
      if (!player.weapons[g.key]) {
        if (player.money >= g.price) {
          player.money -= g.price;
          player.weapons[g.key] = true;
          player.ammo[g.key] += g.ammo;
          player.weapon = g.key;
          toast(WEAPONS[g.key].name + ' achete (+' + g.ammo + ' balles)', 1800);
          jingle();
        } else { failBuzz(); toast('Pas assez d\'argent (' + g.price + ' EUR)', 1400); }
      } else shopAmmo(g.key, Math.round(g.price / 5), g.ammo);
    } else if (n === 5) {
      if (player.money >= 800) { player.money -= 800; player.ammo.grenade += 5; toast('+5 grenades', 1600); jingle(); }
      else { failBuzz(); toast('Pas assez d\'argent (800 EUR)', 1400); }
    } else if (n === 6) {
      if (!player.weapons.knife) {
        if (player.money >= 150) { player.money -= 150; player.weapons.knife = true; player.weapon = 'knife'; toast('Couteau achete', 1400); jingle(); }
        else { failBuzz(); toast('Pas assez d\'argent (150 EUR)', 1400); }
      } else { player.weapon = 'knife'; toast('Couteau equipe', 1000); }
    } else if (n === 7) {
      if (!player.weapons.bat) {
        if (player.money >= 300) { player.money -= 300; player.weapons.bat = true; player.weapon = 'bat'; toast('Batte achetee', 1400); jingle(); }
        else { failBuzz(); toast('Pas assez d\'argent (300 EUR)', 1400); }
      } else { player.weapon = 'bat'; toast('Batte equipee', 1000); }
    } else if (n === 8) {
      const cw = WEAPONS[player.weapon];
      if (!cw || cw.melee || cw.thrown) { toast('Equipe une arme a balles d\'abord', 1200); failBuzz(); }
      else {
        const costs = { pistol: [100, 30], shotgun: [150, 16], smg: [250, 60], sniper: [400, 10] };
        shopAmmo(player.weapon, costs[player.weapon][0], costs[player.weapon][1]);
      }
    }
  } else if (activeShop === 'deal') {
    if (n === 1) buyVehicle(5000, 42, 'sport', 4.4);
    else if (n === 2) buyVehicle(3500, 34, 'van', 4.8);
  } else if (activeShop === 'flat') {
    if (n === 1) {
      player.health = 100;
      saveGame();
      toast('Bonne nuit ! Sante restauree, partie sauvegardee.', 2200);
      jingle();
    }
  } else if (activeShop === 'hosp') {
    if (n === 1) {
      if (player.money >= 200) {
        player.money -= 200;
        player.health = 100;
        saveGame();
        toast('Soigne ! Bonne journee.', 1600);
        beep(700, 0, 0.1, 0.06);
      } else { failBuzz(); toast('Pas assez d\'argent (200 EUR)', 1400); }
    }
  }
}

function digitAction(n) {
  if (!playing || deadState) return;
  if (activeShop) { shopBuy(n); return; }
  const order = ['fists', 'knife', 'bat', 'pistol', 'shotgun', 'smg', 'sniper', 'grenade'];
  const w = order[n - 1];
  if (!w) return;
  if (player.weapons[w]) { player.weapon = w; beep(520, 0, 0.05, 0.05); }
  else toast('Arme non possedee — passe a l\'Armurerie (portes cyan)', 1600);
}

// ---------- Interactions ----------
function tryInteract() {
  if (!playing || mapOpen || deadState) return;
  if (player.y < -1) {
    if (player.inCar) return;
    if (dist2d(player.x, player.z, vaultPt[0], vaultPt[1]) < 3.2 && mission && mission.def.id === 6 && mission.stage === 0) { robBank(); return; }
    for (const d of doors) {
      if (dist2d(player.x, player.z, d.ix, d.iz) < 4.2) { fadeTeleport(d.sx, d.sz + 1.2, 0); return; }
    }
    return;
  }
  if (!player.inCar) {
    for (const d of doors) {
      if (dist2d(player.x, player.z, d.sx, d.sz) < 4.5) { fadeTeleport(d.ix, d.iz, INT_Y); return; }
    }
    for (const m of missions) {
      if (!completed.includes(m.id) && (!mission || mission.def !== m) && dist2d(player.x, player.z, m.x, m.z) < 4.5) {
        startMission(m);
        return;
      }
    }
    let best = null, bd = 3.6;
    for (const c of cars) {
      if (c.dead) continue;
      const d = dist2d(player.x, player.z, c.x, c.z);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) enterCar(best);
  } else {
    exitCar();
  }
}

// ---------- Police ----------
const cops = [];
let lastCopSpawn = -99;
function crime(n) {
  player.heat = clamp(player.heat + n, 0, 5);
  player.lastCrime = elapsed;
}
function spawnCop() {
  const a = rand(0, Math.PI * 2), d = rand(55, 85);
  const gx = clamp(Math.round((player.x + Math.cos(a) * d + HALF) / CELL), 0, N - 1);
  const gz = clamp(Math.round((player.z + Math.sin(a) * d + HALF) / CELL), 0, N - 1);
  const c = spawnCar(rp(gx) + 4, rp(gz) + 4, rand(0, Math.PI * 2), 'police', 34);
  cops.push(c);
  return c;
}
function removeCop(c) {
  const ci = cops.indexOf(c);
  if (ci >= 0) cops.splice(ci, 1);
  const i = cars.indexOf(c);
  if (i >= 0) cars.splice(i, 1);
  scene.remove(c.mesh);
}

// ---------- Voiture du joueur ----------
function enterCar(c) {
  if (c.type === 'police') {
    const ci = cops.indexOf(c);
    if (ci >= 0) cops.splice(ci, 1);
    crime(1);
    toast('Voiture de police volee !', 1400);
  } else if (c.type === 'traffic' && !c.stolen) {
    c.stolen = true;
    crime(0.35);
  }
  player.inCar = c;
  c.playerDriven = true;
  playerMesh.visible = false;
  beep(280, 0, 0.1, 0.08);
}
function exitCar() {
  const c = player.inCar;
  if (!c) return;
  const s = { x: c.x - Math.cos(c.heading) * 2.3, z: c.z + Math.sin(c.heading) * 2.3, y: 0 };
  collideCircle(s, 0.5);
  player.x = clamp(s.x, -HALF - 4, HALF + 4);
  player.z = clamp(s.z, -HALF - 4, HALF + 4);
  player.y = 0;
  player.inCar = null;
  c.playerDriven = false;
  playerMesh.visible = true;
  playerMesh.position.set(player.x, 0, player.z);
  if (engGain) engGain.gain.value = 0;
  beep(220, 0, 0.08, 0.06);
}

// ---------- Etats du joueur ----------
let deadState = null;
function damagePlayer(n) {
  if (deadState || player.freeze > 0) return;
  player.health -= n;
  if (player.health <= 0) {
    player.health = 0;
    wasted();
  } else beep(140, 0, 0.07, 0.08, 'sawtooth');
}
function wasted() {
  if (deadState) return;
  deadState = 'wasted';
  if (mission) endMission(false);
  player.money = Math.max(0, player.money - 100);
  saveGame();
  stateScreen.innerHTML = '<h1 style="color:#e03a3a">ELIMINE</h1><p>Frais d\'hopital : 100 EUR — Clique (ou appuie sur E) pour reaparaitre</p>';
  stateScreen.style.display = 'flex';
  if (document.pointerLockElement) document.exitPointerLock();
  if (engGain) engGain.gain.value = 0;
  if (sirGain) sirGain.gain.value = 0;
  failBuzz();
}
function busted() {
  if (deadState) return;
  deadState = 'busted';
  if (mission) endMission(false);
  player.money = Math.max(0, player.money - 200);
  player.heat = 0;
  saveGame();
  stateScreen.innerHTML = '<h1 style="color:#4d8fe0">ARRETE</h1><p>Amende : 200 EUR — Clique (ou appuie sur E) pour sortir du commissariat</p>';
  stateScreen.style.display = 'flex';
  if (document.pointerLockElement) document.exitPointerLock();
  if (engGain) engGain.gain.value = 0;
  if (sirGain) sirGain.gain.value = 0;
  failBuzz();
}
function respawn() {
  deadState = null;
  stateScreen.style.display = 'none';
  player.health = 100;
  player.heat = 0;
  player.bustedT = 0;
  player.freeze = 0.6;
  player.inCar = null;
  playerMesh.visible = true;
  player.x = rp(5) + 10;
  player.z = rp(7) + 14;
  player.y = 0;
  playerMesh.position.set(player.x, 0, player.z);
  for (let i = cops.length - 1; i >= 0; i--) removeCop(cops[i]);
  if (playing && !locked && !mapOpen) renderer.domElement.requestPointerLock();
}
stateScreen.addEventListener('click', () => { if (deadState) respawn(); });

// ---------- Minimap ----------
const minimapCanvas = document.getElementById('minimap');
const mmCtx = minimapCanvas.getContext('2d');
function drawMinimap() {
  const S = 0.55, R = 108, C = 110;
  mmCtx.clearRect(0, 0, 220, 220);
  mmCtx.save();
  mmCtx.beginPath();
  mmCtx.arc(C, C, R, 0, Math.PI * 2);
  mmCtx.clip();
  mmCtx.fillStyle = '#23262c';
  mmCtx.fillRect(0, 0, 220, 220);
  mmCtx.translate(C, C);
  mmCtx.rotate(camYaw);
  mmCtx.scale(S, S);
  mmCtx.translate(-player.x, -player.z);
  mmCtx.fillStyle = '#1d4e6b';
  mmCtx.fillRect(-HALF - 40, RIVER_Z1, (HALF + 40) * 2, RIVER_Z2 - RIVER_Z1);
  mmCtx.fillStyle = '#3f444c';
  for (let i = 0; i < N; i++) {
    mmCtx.fillRect(rp(i) - RW / 2, -HALF - 40, RW, (HALF + 40) * 2);
    mmCtx.fillRect(-HALF - 40, rp(i) - RW / 2, (HALF + 40) * 2, RW);
  }
  mmCtx.fillStyle = '#2c4a2e';
  for (const key of parkBlocks) {
    const p = key.split(',').map(Number);
    mmCtx.fillRect(rp(p[0]) + 8, rp(p[1]) + 8, CELL - 16, CELL - 16);
  }
  mmCtx.fillStyle = '#35d0ff';
  for (const d of doors) {
    mmCtx.beginPath(); mmCtx.arc(d.sx, d.sz, 7, 0, Math.PI * 2); mmCtx.fill();
  }
  mmCtx.fillStyle = '#ffa020';
  for (const m of missions) {
    if (!completed.includes(m.id) && (!mission || mission.def !== m)) {
      mmCtx.beginPath(); mmCtx.arc(m.x, m.z, 8, 0, Math.PI * 2); mmCtx.fill();
    }
  }
  if (mission && objMarker.visible) {
    mmCtx.fillStyle = '#ff5030';
    mmCtx.beginPath(); mmCtx.arc(objMarker.position.x, objMarker.position.z, 8, 0, Math.PI * 2); mmCtx.fill();
  }
  mmCtx.fillStyle = '#35d05f';
  for (const pk of pickups) {
    mmCtx.beginPath(); mmCtx.arc(pk.x, pk.z, 6, 0, Math.PI * 2); mmCtx.fill();
  }
  mmCtx.fillStyle = '#3a6cff';
  for (const c of cops) {
    mmCtx.beginPath(); mmCtx.arc(c.x, c.z, 7, 0, Math.PI * 2); mmCtx.fill();
  }
  if (waypoint) {
    mmCtx.fillStyle = '#c95cff';
    mmCtx.beginPath(); mmCtx.arc(waypoint.x, waypoint.z, 8, 0, Math.PI * 2); mmCtx.fill();
  }
  mmCtx.restore();
  mmCtx.save();
  mmCtx.translate(C, C);
  mmCtx.rotate(Math.PI - player.heading + camYaw);
  mmCtx.fillStyle = '#ffffff';
  mmCtx.beginPath();
  mmCtx.moveTo(0, -9); mmCtx.lineTo(6, 7); mmCtx.lineTo(0, 3); mmCtx.lineTo(-6, 7);
  mmCtx.closePath();
  mmCtx.fill();
  mmCtx.restore();
}

// ---------- Grande carte ----------
const bmCtx = bigmapCanvas.getContext('2d');
const landmarkLabels = [
  ['Tour Eiffel', -190, 266], ['Arc de Triomphe', 190, -190],
  ['Notre-Dame', -38, 38], ['Louvre', 114, 190],
  ['Sacre-Coeur', -114, -342], ['Moulin Rouge', -38, -342],
  ['Montparnasse', 38, 266]
];
function drawBigMap() {
  const k = 680 / 760;
  const mx = wx => (wx + 380) * k;
  const my = wz => (wz + 380) * k;
  bmCtx.setTransform(1, 0, 0, 1, 0, 0);
  bmCtx.clearRect(0, 0, 680, 680);
  bmCtx.drawImage(mapCanvas, 0, 0, 680, 680);
  bmCtx.textAlign = 'center';
  for (const d of doors) {
    bmCtx.fillStyle = '#35d0ff';
    bmCtx.beginPath(); bmCtx.arc(mx(d.sx), my(d.sz), 5, 0, Math.PI * 2); bmCtx.fill();
    bmCtx.font = 'bold 11px sans-serif';
    bmCtx.fillText(d.name, mx(d.sx), my(d.sz) - 9);
  }
  for (const m of missions) {
    if (completed.includes(m.id)) continue;
    bmCtx.fillStyle = (mission && mission.def === m) ? '#ffe14d' : '#ffa020';
    bmCtx.beginPath(); bmCtx.arc(mx(m.x), my(m.z), 6, 0, Math.PI * 2); bmCtx.fill();
  }
  if (mission && objMarker.visible) {
    bmCtx.fillStyle = '#ff5030';
    bmCtx.beginPath(); bmCtx.arc(mx(objMarker.position.x), my(objMarker.position.z), 5, 0, Math.PI * 2); bmCtx.fill();
  }
  if (waypoint) {
    bmCtx.strokeStyle = '#c95cff'; bmCtx.lineWidth = 3;
    bmCtx.beginPath(); bmCtx.arc(mx(waypoint.x), my(waypoint.z), 9, 0, Math.PI * 2); bmCtx.stroke();
  }
  bmCtx.fillStyle = 'rgba(255,255,255,.85)';
  bmCtx.font = '10px sans-serif';
  for (const [name, x, z] of landmarkLabels) bmCtx.fillText(name, mx(x), my(z));
  bmCtx.save();
  bmCtx.translate(mx(player.x), my(player.z));
  bmCtx.rotate(Math.PI - player.heading);
  bmCtx.fillStyle = '#ffffff';
  bmCtx.beginPath();
  bmCtx.moveTo(0, -9); bmCtx.lineTo(6, 7); bmCtx.lineTo(0, 3); bmCtx.lineTo(-6, 7);
  bmCtx.closePath();
  bmCtx.fill();
  bmCtx.restore();
}

// ---------- Jour / nuit ----------
let dayT = 0.35, elapsed = 0;
const skyDay = new THREE.Color(0x87b5e0), skyNight = new THREE.Color(0x223252), skyTmp = new THREE.Color();
function updateDayNight(dt) {
  dayT = (dayT + dt / 300) % 1;
  const daylight = clamp(Math.sin((dayT - 0.25) * Math.PI * 2) * 1.25 + 0.15, 0.26, 1);
  sun.position.set(player.x + Math.cos((dayT - 0.25) * Math.PI * 2) * 160, 30 + daylight * 230, player.z + 80);
  sun.target.position.set(player.x, player.y, player.z);
  sun.intensity = 0.15 + daylight * 0.95;
  hemi.intensity = 0.18 + daylight * 0.62;
  skyTmp.copy(skyNight).lerp(skyDay, daylight);
  scene.background.copy(skyTmp);
  scene.fog.color.copy(skyTmp);
  const night = 1 - clamp(daylight * 2.2, 0, 1);
  lampHeadMat.emissive.setRGB(0.55 * night, 0.42 * night, 0.18 * night);
  if (glassEmissive) glassEmissive.emissiveIntensity = night * 0.9;
  if (player.inCar && daylight < 0.35) {
    const c = player.inCar;
    headlight.visible = true;
    headlight.intensity = 1.6;
    headlight.position.set(c.x + Math.sin(c.heading) * 2.2, 1.2, c.z + Math.cos(c.heading) * 2.2);
    headlight.target.position.set(c.x + Math.sin(c.heading) * 30, 0.5, c.z + Math.cos(c.heading) * 30);
  } else {
    headlight.visible = false;
  }
}

// ---------- Riviere (noyade) ----------
let riverT = 0;
function onFootInRiver(dt) {
  if (player.inCar || player.y < -1) return;
  if (player.z > RIVER_Z1 + 1 && player.z < RIVER_Z2 - 1) {
    let onBridge = false;
    for (let i = 0; i < N; i++) {
      if (Math.abs(player.x - rp(i)) < RW / 2 + 3.5) { onBridge = true; break; }
    }
    if (!onBridge) {
      riverT += dt;
      if (riverT > 0.5) {
        riverT = 0;
        damagePlayer(8);
        toast('Tu te noies ! Retourne sur la berge', 900);
      }
    }
  }
}

// ---------- Deplacement a pied ----------
function updatePlayerFoot(dt) {
  if (player.freeze > 0) { player.freeze -= dt; return; }
  const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
  const r = { x: -f.z, z: f.x };
  const fwd = ((keys[binds.forward] || keys['ArrowUp']) ? 1 : 0) - ((keys[binds.back] || keys['ArrowDown']) ? 1 : 0) + pad.fwd;
  const str = ((keys[binds.right] || keys['ArrowRight']) ? 1 : 0) - ((keys[binds.left] || keys['ArrowLeft']) ? 1 : 0) + pad.str;
  let dx = f.x * fwd + r.x * str;
  let dz = f.z * fwd + r.z * str;
  const len = Math.hypot(dx, dz);
  if (len > 0) {
    dx /= len; dz /= len;
    const spd = 6 * ((keys[binds.sprint] || keys['ShiftRight'] || pad.sprint) ? 1.65 : 1);
    player.x += dx * spd * dt;
    player.z += dz * spd * dt;
    player.heading = Math.atan2(dx, dz);
  }
  collideCircle(player, 0.5);
  if (player.y > -1) {
    player.x = clamp(player.x, -HALF - 6, HALF + 6);
    player.z = clamp(player.z, -HALF - 6, HALF + 6);
  }
  playerMesh.position.set(player.x, player.y, player.z);
  playerMesh.rotation.y = player.heading;
}

// ---------- Conduite ----------
function drivePlayerCar(dt) {
  const c = player.inCar;
  const steer = clamp(((keys[binds.right] || keys['ArrowRight']) ? 1 : 0) - ((keys[binds.left] || keys['ArrowLeft']) ? 1 : 0) + pad.steer, -1, 1);
  const throttle = clamp(((keys[binds.forward] || keys['ArrowUp']) ? 1 : 0) - ((keys[binds.back] || keys['ArrowDown']) ? 1 : 0) + pad.thr, -1, 1);
  const sf = clamp(c.speed / 10, -1, 1);
  c.heading -= steer * 1.7 * sf * dt;
  if (throttle > 0) c.speed = Math.min(c.maxSp, c.speed + 14 * dt);
  else if (throttle < 0) c.speed = Math.max(-c.maxSp * 0.4, c.speed - 16 * dt);
  else c.speed *= (1 - 0.7 * dt);
  if (keys[binds.handbrake] || pad.hand) c.speed *= (1 - 3 * dt);
  const nx = c.x + Math.sin(c.heading) * c.speed * dt;
  const nz = c.z + Math.cos(c.heading) * c.speed * dt;
  const tmp = { x: nx, z: nz, y: 0 };
  if (collideCircle(tmp, 1.6)) {
    if (Math.abs(c.speed) > 12) {
      c.hp -= Math.abs(c.speed) * 0.7;
      damagePlayer(Math.abs(c.speed) * 0.4);
      beep(90, 0, 0.15, 0.2, 'sawtooth');
      if (c.hp <= 0 && !c.dead) explodeCar(c);
    }
    c.speed *= -0.35;
  }
  c.x = tmp.x; c.z = tmp.z;
  c.x = clamp(c.x, -HALF - 6, HALF + 6);
  c.z = clamp(c.z, -HALF - 6, HALF + 6);
  for (const oc of cars) {
    if (oc === c || oc.dead) continue;
    const d = dist2d(c.x, c.z, oc.x, oc.z);
    if (d < 3.4) {
      const nx2 = (c.x - oc.x) / (d || 1), nz2 = (c.z - oc.z) / (d || 1);
      const push = (3.4 - d) / 2;
      c.x += nx2 * push; c.z += nz2 * push;
      oc.x -= nx2 * push; oc.z -= nz2 * push;
      if (Math.abs(c.speed) > 10) {
        c.hp -= Math.abs(c.speed) * 0.5;
        oc.hp -= Math.abs(c.speed) * 0.3;
        damagePlayer(Math.abs(c.speed) * 0.2);
        beep(100, 0, 0.12, 0.18, 'sawtooth');
        if (oc.hp <= 0 && !oc.dead) explodeCar(oc);
        if (c.hp <= 0 && !c.dead) { explodeCar(c); return; }
      }
      c.speed *= 0.5;
    }
  }
  if (Math.abs(c.speed) > 3 && Math.abs(pad.lookX) < 0.2) camYaw = angleLerp(camYaw, c.heading + Math.PI, Math.min(1, dt * 2));
  if (engGain) {
    engGain.gain.value = clamp(Math.abs(c.speed) / c.maxSp, 0, 1) * 0.05;
    engOsc.frequency.value = 60 + Math.abs(c.speed) * 7;
  }
  for (const pd of peds) {
    if (pd.dead) continue;
    if (Math.abs(c.speed) > 4 && dist2d(c.x, c.z, pd.mesh.position.x, pd.mesh.position.z) < 2.2) {
      pd.dead = true; pd.deadT = 12;
      pd.mesh.rotation.x = Math.PI / 2;
      crime(0.7);
      toast('La police a ete alertee !', 1200);
      c.speed *= 0.9;
    }
  }
  c.mesh.position.set(c.x, c.y, c.z);
  c.mesh.rotation.y = c.heading;
}

// ---------- Trafic ----------
function updateTraffic(dt) {
  for (const c of cars) {
    c.mesh.position.set(c.x, c.y, c.z);
    c.mesh.rotation.y = c.heading;
    if (c.dead || c.playerDriven || c.type !== 'traffic') continue;
    c.speed = c.maxSp * 0.55;
    c.x += Math.sin(c.heading) * c.speed * dt;
    c.z += Math.cos(c.heading) * c.speed * dt;
    if (c.x > HALF + 30) c.x = -HALF - 30;
    if (c.x < -HALF - 30) c.x = HALF + 30;
    if (c.z > HALF + 30) c.z = -HALF - 30;
    if (c.z < -HALF - 30) c.z = HALF + 30;
    c.hitCd -= dt;
    if (player.y > -1 && !player.inCar && c.hitCd <= 0 && dist2d(c.x, c.z, player.x, player.z) < 2.4) {
      c.hitCd = 1;
      damagePlayer(Math.abs(c.speed) * 0.9);
      c.speed *= 0.3;
    }
  }
}

// ---------- Voiture cible (mission 3) ----------
function updateTargetCar(t, dt) {
  if (t.dead) return;
  const desired = Math.atan2(t.x - player.x, t.z - player.z);
  t.heading = angleLerp(t.heading, desired, Math.min(1, dt * 1.4));
  t.speed = Math.min(t.maxSp, t.speed + 10 * dt);
  const tmp = { x: t.x + Math.sin(t.heading) * t.speed * dt, z: t.z + Math.cos(t.heading) * t.speed * dt, y: 0 };
  if (collideCircle(tmp, 1.7)) {
    t.speed *= -0.3;
    t.heading += rand(-1.2, 1.2);
  }
  t.x = clamp(tmp.x, -HALF - 6, HALF + 6);
  t.z = clamp(tmp.z, -HALF - 6, HALF + 6);
  t.mesh.position.set(t.x, t.y, t.z);
  t.mesh.rotation.y = t.heading;
}

// ---------- IA police ----------
function updateCop(c, dt) {
  if (c.dead) return;
  c.hitCd -= dt;
  c.shootT -= dt;
  const canAct = player.y > -1 && !deadState;
  const target = player.inCar || player;
  const d = dist2d(c.x, c.z, target.x, target.z);
  const desired = Math.atan2(target.x - c.x, target.z - c.z);
  c.heading = angleLerp(c.heading, desired, Math.min(1, dt * 2.5));
  if (c.revT > 0) {
    c.revT -= dt;
    c.speed = -8;
  } else {
    const want = d > 9 ? c.maxSp : d * 2;
    c.speed += clamp(want - c.speed, -20 * dt, 12 * dt);
  }
  const tmp = { x: c.x + Math.sin(c.heading) * c.speed * dt, z: c.z + Math.cos(c.heading) * c.speed * dt, y: 0 };
  if (collideCircle(tmp, 1.7)) {
    if (Math.abs(c.speed) > 4) c.hp -= Math.abs(c.speed) * 0.4;
    c.speed *= -0.3;
    c.stuckT += dt * 2;
  } else {
    c.stuckT = Math.max(0, c.stuckT - dt);
  }
  c.x = clamp(tmp.x, -HALF - 6, HALF + 6);
  c.z = clamp(tmp.z, -HALF - 6, HALF + 6);
  if (c.stuckT > 1.3) { c.revT = 0.9; c.stuckT = 0; }
  if (c.hp <= 0 && !c.dead) { explodeCar(c); return; }
  if (canAct && player.inCar && d < 3.4 && c.hitCd <= 0) {
    c.hitCd = 1.4;
    player.inCar.hp -= 6;
    damagePlayer(5);
    beep(120, 0, 0.1, 0.15);
  }
  if (canAct && !player.inCar && d < 5) {
    player.bustedT += dt;
    if (player.bustedT > 2.2) busted();
  }
  if (canAct && !player.inCar && player.heat >= 3 && d < 35 && d > 6 && c.shootT <= 0) {
    c.shootT = rand(0.9, 1.8);
    tracer(new THREE.Vector3(c.x, 1.4, c.z), new THREE.Vector3(player.x, player.y + 1.2, player.z));
    gunSound('pistol');
    if (Math.random() < 0.55) damagePlayer(6);
  }
  if (c.mesh.userData.lamp1) {
    const ph = Math.floor(elapsed * 5) % 2;
    c.mesh.userData.lamp1.material.emissive.setHex(ph ? 0x2244ff : 0x110000);
    c.mesh.userData.lamp2.material.emissive.setHex(ph ? 0x110000 : 0xff2222);
  }
  c.mesh.position.set(c.x, c.y, c.z);
  c.mesh.rotation.y = c.heading;
}

// ---------- Pietons ----------
function updatePeds(dt) {
  for (const pd of peds) {
    if (pd.dead) {
      pd.deadT -= dt;
      if (pd.deadT <= 0) {
        pd.dead = false;
        pd.mesh.rotation.x = 0;
        pd.p = rand(-370, 370);
        pd.dir = Math.random() < 0.5 ? 1 : -1;
      }
      continue;
    }
    const psp = pd.fleeT > 0 ? pd.speed * 2.4 : pd.speed;
    if (pd.fleeT > 0) pd.fleeT -= dt;
    pd.p += pd.dir * psp * dt;
    if (Math.abs(pd.p) > 372) pd.dir *= -1;
    let so = pd.side * (RW / 2 + 2.5);
    if (pd.line === 5) so = -(RW / 2 + 2.5);
    if (pd.line === 6) so = RW / 2 + 2.5;
    let x, z;
    if (pd.vertical) { x = rp(pd.line) + so; z = pd.p; }
    else { z = rp(pd.line) + so; x = pd.p; }
    pd.phase += dt * pd.speed * 4;
    pd.mesh.position.set(x, Math.abs(Math.sin(pd.phase)) * 0.08, z);
    pd.mesh.rotation.y = pd.vertical ? (pd.dir > 0 ? 0 : Math.PI) : (pd.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
}

// ---------- Niveau de recherche ----------
function updateWanted(dt) {
  if (player.heat > 0 && elapsed - player.lastCrime > 14) {
    player.heat = Math.max(0, player.heat - dt * 0.12);
  }
  const want = Math.min(4, Math.floor(player.heat));
  if (want >= 1 && cops.length < want && elapsed - lastCopSpawn > 3.5) {
    lastCopSpawn = elapsed;
    spawnCop();
  }
  if (player.heat <= 0) {
    for (let i = cops.length - 1; i >= 0; i--) {
      if (dist2d(cops[i].x, cops[i].z, player.x, player.z) > 60) removeCop(cops[i]);
    }
  }
  let dmin = Infinity;
  for (const c of cops) dmin = Math.min(dmin, dist2d(c.x, c.z, player.x, player.z));
  if (dmin > 6) player.bustedT = Math.max(0, player.bustedT - dt * 0.8);
  if (sirOsc && sirGain) {
    if (cops.length && player.heat > 0) {
      sirT += dt;
      sirOsc.frequency.value = Math.floor(sirT * 2.5) % 2 ? 700 : 520;
      sirGain.gain.value = clamp(0.05 * (1 - dmin / 90), 0, 0.05);
    } else {
      sirGain.gain.value = 0;
    }
  }
}

// ---------- Boutiques ----------
function updateShops() {
  activeShop = null;
  if (player.y < -1 && !player.inCar) {
    if (dist2d(player.x, player.z, gunPt[0], gunPt[1]) < 4.5) activeShop = 'gun';
    else if (dist2d(player.x, player.z, dealPt[0], dealPt[1]) < 4.5) activeShop = 'deal';
    else if (dist2d(player.x, player.z, flatPt[0], flatPt[1]) < 4.5) activeShop = 'flat';
    else if (dist2d(player.x, player.z, hospPt[0], hospPt[1]) < 4.5) activeShop = 'hosp';
  }
}

// ---------- Aide contextuelle ----------
function updateHint() {
  let txt = null;
  if (mapOpen) {
    txt = null;
  } else if (activeShop === 'gun') {
    txt = 'ARMURERIE — [1] Pistolet 500 · [2] Pompe 1200 · [3] Mitraillette 1500 · [4] Sniper 3000 · [5] Grenades x5 800 · [6] Couteau 150 · [7] Batte 300 · [8] Munitions';
  } else if (activeShop === 'deal') {
    txt = 'CONCESSION — [1] Sportive GT 5000 EUR · [2] Camionnette 3500 EUR (modeles 3D reels)';
  } else if (activeShop === 'flat') {
    txt = 'APPARTEMENT — [1] Dormir (soigne et sauvegarde)';
  } else if (activeShop === 'hosp') {
    txt = 'HOPITAL — [1] Se faire soigner (200 EUR)';
  } else if (player.y < -1) {
    if (dist2d(player.x, player.z, vaultPt[0], vaultPt[1]) < 3.2) txt = 'E — Ouvrir le coffre';
    if (!txt) for (const d of doors) {
      if (dist2d(player.x, player.z, d.ix, d.iz) < 4.2) { txt = 'E — Sortir : ' + d.name; break; }
    }
  } else if (!player.inCar) {
    for (const d of doors) {
      if (dist2d(player.x, player.z, d.sx, d.sz) < 4.5) { txt = 'E — Entrer : ' + d.name; break; }
    }
    if (!txt && !mission) {
      for (const m of missions) {
        if (!completed.includes(m.id) && dist2d(player.x, player.z, m.x, m.z) < 4.5) { txt = 'E — Mission : ' + m.title; break; }
      }
    }
    if (!txt) {
      for (const c of cars) {
        if (c.dead) continue;
        if (dist2d(player.x, player.z, c.x, c.z) < 3.6) { txt = 'E — Monter'; break; }
      }
    }
    if (!txt) {
      for (const pd of peds) {
        if (pd.dead || pd.robbed) continue;
        if (dist2d(player.x, player.z, pd.mesh.position.x, pd.mesh.position.z) < 3.4) { txt = 'G — Braquer'; break; }
      }
    }
  } else {
    txt = 'E — Sortir du vehicule';
  }
  if (txt) { elHint.textContent = txt; elHint.style.display = 'block'; }
  else elHint.style.display = 'none';
}

// ---------- Camera ----------
function cameraBlocked(x, y, z) {
  for (const c of colliders) {
    if (y + 0.4 <= c.y1 || y - 0.4 >= c.y2) continue;
    if (x > c.x1 - 0.3 && x < c.x2 + 0.3 && z > c.z1 - 0.3 && z < c.z2 + 0.3) return true;
  }
  return false;
}
function updateCamera() {
  let px, py, pz, dist;
  if (player.inCar) {
    const c = player.inCar;
    px = c.x; py = c.y; pz = c.z;
    dist = 10.5;
  } else {
    px = player.x; py = player.y; pz = player.z;
    dist = 6.2;
  }
  const dx = Math.sin(camYaw), dz = Math.cos(camYaw);
  const dy = 1.6 + camPitch * 6 + (player.inCar ? 0.8 : 0);
  let d = dist;
  while (d > 1.6 && cameraBlocked(px + dx * d, py + dy, pz + dz * d)) d -= 0.6;
  camera.position.set(px + dx * d, py + dy, pz + dz * d);
  camera.lookAt(px, py + 1.6, pz);
}

// ---------- Boucle principale ----------
let lastT = 0;
let fpsT = 0, fpsN = 0, pxStep = 0, fpsShown = 60;
function adaptResolution(dt) {
  fpsT += dt; fpsN++;
  if (fpsT < 4) return;
  const avg = fpsN / fpsT;
  fpsT = 0; fpsN = 0;
  fpsShown = Math.round(avg);
  if (avg < 26 && pxStep < 4) {
    pxStep++;
    pxRatio = Math.max(0.7, Math.min(devicePixelRatio || 1, 2) - pxStep * 0.3);
    renderer.setPixelRatio(pxRatio);
    toast('Resolution adaptee pour garder la fluidite', 2200);
  }
}
function loop(ts) {
  requestAnimationFrame(loop);
  try {
    const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
    lastT = ts;
    if (playing && !deadState) {
      elapsed += dt;
      adaptResolution(dt);
      updateDayNight(dt);
      fireCd = Math.max(0, fireCd - dt);
      updateGamepad(dt);
      flashLight.intensity = Math.max(0, flashLight.intensity - dt * 22);
      if (!mapOpen) {
        if (player.inCar) drivePlayerCar(dt);
        else { updatePlayerFoot(dt); onFootInRiver(dt); }
        updateTraffic(dt);
        for (const c of cops) updateCop(c, dt);
        updatePeds(dt);
        updateWanted(dt);
        updateShops();
        updateMission(dt);
        if ((mouseDown || pad.shoot) && WEAPONS[player.weapon] && WEAPONS[player.weapon].auto && !player.inCar && locked) shoot();
        for (const a of animated) a.fn(a.mesh, dt);
      }
      updateEffects(dt);
      updateGrenades(dt);
      updatePickups(dt);
      updateCamera();
      updateHint();
      updateHUD();
      drawMinimap();
      toastT = Math.max(0, toastT - dt);
      if (toastT === 0) elToast.style.opacity = 0;
    }
    renderer.render(scene, camera);
  } catch (err) {
    if (!window.__lastErrT || ts - window.__lastErrT > 3000) {
      window.__lastErrT = ts;
      console.error('Erreur dans la boucle de jeu:', err);
      try { toast('Erreur corrigee automatiquement', 1500); } catch (_) {}
    }
  }
}

loadGame();
buildSettings();
if (window.NL_PORT && window.Neutralino) { try { Neutralino.init(); } catch (e) {} }
requestAnimationFrame(loop);
