import * as THREE from 'three';

const COIN_GOLD = new THREE.MeshStandardMaterial({ color: 0xffc832, metalness: 0.85, roughness: 0.3, emissive: 0x3a2a00, emissiveIntensity: 0.25, flatShading: true });
const COIN_RING = new THREE.MeshStandardMaterial({ color: 0xffe07a, metalness: 0.8, roughness: 0.35, flatShading: true });

// A batch of spinning, bobbing coins. Collect when the car comes within collectRadius.
export class Coins {
  constructor(scene, city, cfg, onCollected, keepOut) {
    this.scene = scene;
    this.city = city;
    this.cfg = cfg;
    this.onCollected = onCollected;
    this.keepOut = keepOut || { x: 0, z: 0, r: 6 };
    this.group = new THREE.Group();
    this.items = []; // { mesh, baseY, phase, alive, popT }
    scene.add(this.group);
    this.reset();
  }

  _makeCoinMesh() {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 18), COIN_GOLD);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 8, 20), COIN_RING);
    ring.castShadow = true;
    g.add(disc, ring);
    return g;
  }

  _placeOne(index) {
    const minGap = 7;
    const keepR = this.keepOut.r;
    let attempt = 0;
    let p = null;
    while (attempt < 60) {
      attempt++;
      const cand = this.city.randomRoadPoint();
      // distance from car start (keep-out)
      const dx = cand.x - this.keepOut.x, dz = cand.z - this.keepOut.z;
      if (dx * dx + dz * dz < keepR * keepR) continue;
      // min gap from existing coins
      let ok = true;
      for (const it of this.items) {
        if (!it.alive) continue;
        const ddx = it.mesh.position.x - cand.x, ddz = it.mesh.position.z - cand.z;
        if (ddx * ddx + ddz * ddz < minGap * minGap) { ok = false; break; }
      }
      if (ok) { p = cand; break; }
    }
    if (!p) {
      // fallback: a valid spot along a road center
      const rc = this.city.roadCenters[index % this.city.roadCenters.length];
      const along = -this.city.half + 4 + (index % 10) * 6;
      p = { x: rc, z: along };
    }
    const mesh = this._makeCoinMesh();
    mesh.position.set(p.x, 1.0, p.z);
    this.group.add(mesh);
    this.items.push({ mesh, baseY: 1.0, phase: Math.random() * Math.PI * 2, alive: true, popT: 0 });
  }

  reset() {
    // clear
    for (const it of this.items) { this.group.remove(it.mesh); }
    this.items.length = 0;
    for (let i = 0; i < this.cfg.coins; i++) this._placeOne(i);
    this._collected = 0;
    this._total = this.cfg.coins;
  }

  get collected() { return this._collected; }
  get total() { return this._total; }

  // dt in seconds; carPos a {x,z}
  update(dt, carPos) {
    const r = this.cfg.collectRadius;
    for (const it of this.items) {
      if (!it.alive) continue;
      it.phase += dt * 2.2;
      it.mesh.rotation.y += dt * 2.5;
      it.mesh.position.y = it.baseY + Math.sin(it.phase) * 0.18;

      const dx = it.mesh.position.x - carPos.x;
      const dz = it.mesh.position.z - carPos.z;
      if (dx * dx + dz * dz < r * r) {
        it.alive = false;
        it.popT = 1.0;
        this._collected++;
        if (this.onCollected) this.onCollected(this._collected, this._total);
      }
    }

    // pop-scale dead coins before removing
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.alive) continue;
      it.popT -= dt * 4;
      const s = Math.max(0.001, it.popT);
      it.mesh.scale.setScalar(s);
      it.mesh.position.y += dt * 3;
      if (it.popT <= 0) {
        this.group.remove(it.mesh);
        this.items.splice(i, 1);
      }
    }
  }
}
