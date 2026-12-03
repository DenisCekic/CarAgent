import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Deterministic RNG so the layout is stable between reloads.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Accumulates geometries per material key, then merges each into one mesh.
class Merged {
  constructor() { this.buckets = new Map(); }
  push(geo, matKey) {
    if (!geo) return;
    if (!this.buckets.has(matKey)) this.buckets.set(matKey, []);
    this.buckets.get(matKey).push(geo);
  }
  toGroup() {
    const group = new THREE.Group();
    for (const [matKey, geos] of this.buckets) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mat = new THREE.MeshStandardMaterial({
        color: COLORS[matKey].color,
        flatShading: true,
        roughness: COLORS[matKey].roughness ?? 0.9,
        metalness: COLORS[matKey].metalness ?? 0.0,
        emissive: COLORS[matKey].emissive ?? 0x000000,
        emissiveIntensity: COLORS[matKey].emissiveIntensity ?? 0,
        vertexColors: !!COLORS[matKey].vertexColors,
      });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = matKey !== 'ground' && matKey !== 'road' && matKey !== 'sidewalk';
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// Palette keyed by material bucket.
const COLORS = {
  ground:    { color: 0x8ecb6f, roughness: 1 },
  road:      { color: 0x3a3f47, roughness: 1 },
  roadline:  { color: 0xf4e34a, roughness: 1, emissive: 0x3a3410, emissiveIntensity: 0.2 },
  sidewalk:  { color: 0xb9bdc4, roughness: 1 },
  building:  { color: 0xffffff, roughness: 0.85, vertexColors: true }, // per-building tint via vertex colors
  roof:      { color: 0x5b6470, roughness: 0.9 },
  trunk:     { color: 0x6b4a2b, roughness: 1 },
  leaf:      { color: 0x4f8a3d, roughness: 1 },
  trunk2:    { color: 0x7a5633, roughness: 1 },
  leaf2:     { color: 0x6aa84b, roughness: 1 },
};

function box(w, h, d, x, y, z, matKey, acc) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  acc.push(g, matKey);
}

function cylinder(rTop, rBottom, h, seg, x, y, z, matKey, acc) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y, z);
  acc.push(g, matKey);
}

function cone(r, h, seg, x, y, z, matKey, acc) {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(x, y, z);
  acc.push(g, matKey);
}

// Returns { group, colliders, randomRoadPoint, bounds, size, half, roadCenters, blockCenters }
export function buildCity(cfg) {
  const rand = mulberry32(1337);

  const { blocks, blockSize, roadWidth } = cfg;
  const pitch = blockSize + roadWidth;            // center-to-center distance
  const size = blocks * blockSize + (blocks + 1) * roadWidth;
  const half = size / 2;

  // Road center lines (both axes) run at these coordinates.
  // For blocks=4: -40, -20, 0, 20, 40
  const roadCenters = [];
  for (let i = 0; i <= blocks; i++) {
    roadCenters.push(-half + roadWidth / 2 + i * pitch);
  }

  // Block centers sit between roads.
  const blockCenters = [];
  for (let i = 0; i < blocks; i++) {
    blockCenters.push(-half + roadWidth + blockSize / 2 + i * pitch);
  }

  const acc = new Merged();

  // Ground slab
  box(size + 40, 0.4, size + 40, 0, -0.2, 0, 'ground', acc);

  // Roads (full length strips) + sidewalks + dashed center lines
  const roadHalf = roadWidth / 2;
  for (const c of roadCenters) {
    // Horizontal road (along X) at z = c
    box(size, 0.12, roadWidth, 0, 0.0, c, 'road', acc);
    // Vertical road (along Z) at x = c
    box(roadWidth, 0.12, size, c, 0.0, 0, 'road', acc);
    // Center dashed lines (small boxes spaced along the strip)
    const dashLen = 1.4, dashGap = 2.4;
    const count = Math.floor((size - 6) / (dashLen + dashGap));
    for (let i = 0; i < count; i++) {
      const off = -size / 2 + 3 + i * (dashLen + dashGap) + dashLen / 2;
      box(dashLen, 0.14, 0.22, off, 0.08, c, 'roadline', acc);   // on horizontal road
      box(0.22, 0.14, dashLen, c, 0.08, off, 'roadline', acc);   // on vertical road
    }
  }

  const colliders = [];
  const roadSet = new Set(roadCenters);

  // Blocks: sidewalk platform + 1 or 2 buildings + occasional tree
  const buildingPalette = [0xc9d3dd, 0xd8c3a5, 0xbcd6c0, 0xd6b8c6, 0xc4cbe8, 0xe0d0b0];
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      // Sidewalk platform slightly raised, a touch smaller than the block.
      const sw = blockSize - 1.2;
      box(sw, 0.22, sw, bx, 0.11, bz, 'sidewalk', acc);

      // Subdivide the block into up to 4 lots, fill 2-3 with buildings.
      const lots = [];
      const q = (blockSize - 1.2) / 2;
      const lotOffsets = [[-q / 2 - 0.2, -q / 2 - 0.2], [q / 2 + 0.2, -q / 2 - 0.2], [-q / 2 - 0.2, q / 2 + 0.2], [q / 2 + 0.2, q / 2 + 0.2]];
      for (const [ox, oz] of lotOffsets) lots.push([bx + ox, bz + oz]);

      // Choose how many buildings (2 or 3)
      const nBuild = 2 + (rand() < 0.5 ? 1 : 0);
      const chosen = lots.slice();
      // shuffle
      for (let i = chosen.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
      }
      const used = chosen.slice(0, nBuild);

      const color = new THREE.Color();
      for (const [lx, lz] of used) {
        const w = 3.4 + rand() * 2.6;
        const d = 3.4 + rand() * 2.6;
        const h = 3 + rand() * 9;
        const baseY = 0.22; // on sidewalk
        const cy = baseY + h / 2;
        const body = new THREE.BoxGeometry(w, h, d);
        body.translate(lx, cy, lz);
        // per-building tint via vertex colors
        const colAttr = new THREE.Float32BufferAttribute(new Float32Array(body.attributes.position.count * 3), 3);
        color.setHex(buildingPalette[Math.floor(rand() * buildingPalette.length)]);
        for (let i = 0; i < body.attributes.position.count; i++) {
          colAttr.setXYZ(i, color.r, color.g, color.b);
        }
        body.setAttribute('color', colAttr);
        acc.push(body, 'building');
        // Roof cap
        const roof = new THREE.BoxGeometry(w + 0.25, 0.35, d + 0.25);
        roof.translate(lx, baseY + h + 0.17, lz);
        acc.push(roof, 'roof');

        colliders.push({
          minX: lx - w / 2, maxX: lx + w / 2,
          minZ: lz - d / 2, maxZ: lz + d / 2,
        });
      }

      // Occasionally add a tree in an empty lot
      if (lots.length > nBuild && rand() < 0.7) {
        const [tx, tz] = lots[nBuild];
        cylinder(0.18, 0.24, 1.4, 6, tx, 0.22 + 0.7, tz, 'trunk', acc);
        cone(1.3, 2.4, 7, tx, 0.22 + 1.4 + 1.1, tz, 'leaf', acc);
      }
    }
  }

  // Scattered street trees along road edges for life
  for (const c of roadCenters) {
    const side = roadWidth / 2 + 0.6;
    const spacing = 10;
    const n = Math.floor(size / spacing);
    for (let i = 0; i < n; i++) {
      if (rand() < 0.45) continue; // sparse
      const t = -half + spacing / 2 + i * spacing;
      // Place a tree on +x side of vertical road c, and -z side of horizontal road c
      cylinder(0.16, 0.22, 1.3, 6, t, 0.15 + 0.65, c + side, 'trunk2', acc);
      cone(1.1, 2.1, 7, t, 0.15 + 1.3 + 1.0, c + side, 'leaf2', acc);
      cylinder(0.16, 0.22, 1.3, 6, c + side, 0.15 + 0.65, t, 'trunk2', acc);
      cone(1.1, 2.1, 7, c + side, 0.15 + 1.3 + 1.0, t, 'leaf2', acc);
    }
  }

  const group = acc.toGroup();

  const bounds = {
    minX: -cfg.playfield, maxX: cfg.playfield,
    minZ: -cfg.playfield, maxZ: cfg.playfield,
  };

  // A random point on a road (either axis), used to place coins.
  function randomRoadPoint() {
    const useX = rand() < 0.5;
    const line = roadCenters[Math.floor(rand() * roadCenters.length)];
    const along = -half + 2 + rand() * (size - 4);
    if (useX) return { x: line, z: along }; // on the vertical road at x=line
    return { x: along, z: line };           // on the horizontal road at z=line
  }

  return { group, colliders, randomRoadPoint, bounds, size, half, roadCenters, blockCenters };
}
