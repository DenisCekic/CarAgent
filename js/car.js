import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A low-poly 3D car with simple arcade physics.
// Forward direction is +Z when heading === 0.
export class Car {
  constructor(scene) {
    this.group = new THREE.Group();
    this.position = this.group.position; // x/z are what matter
    this.heading = 0; // radians
    this.speed = 0;   // signed, +forward
    this._build();
    scene.add(this.group);
  }

  _build() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd23b3b, flatShading: true, roughness: 0.55, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c2c38, flatShading: true, roughness: 0.15, metalness: 0.5 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x15161a, flatShading: true, roughness: 0.9 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111214, flatShading: true, roughness: 0.95 });
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff2c2, flatShading: true, emissive: 0xfff2c2, emissiveIntensity: 0.7 });

    const add = (geo, mat, x, y, z, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };

    // Main body
    add(new THREE.BoxGeometry(1.5, 0.7, 2.5), bodyMat, 0, 0.55, 0);
    // Cabin / greenhouse
    add(new THREE.BoxGeometry(1.32, 0.55, 1.25), glassMat, 0, 1.0, -0.12);
    // Hood accent
    add(new THREE.BoxGeometry(1.35, 0.18, 0.55), darkMat, 0, 0.9, 0.8);
    // Rear wing accent
    add(new THREE.BoxGeometry(1.4, 0.14, 0.25), darkMat, 0, 1.02, -1.18);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
    wheelGeo.rotateX(Math.PI / 2);
    for (const [x, z] of [[0.82, 0.85], [-0.82, 0.85], [0.82, -0.85], [-0.82, -0.85]]) {
      add(wheelGeo, wheelMat, x, 0.42, z);
    }

    // Headlights
    add(new THREE.BoxGeometry(0.28, 0.18, 0.06), lightMat, 0.45, 0.62, 1.26);
    add(new THREE.BoxGeometry(0.28, 0.18, 0.06), lightMat, -0.45, 0.62, 1.26);
    // Tail lights
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x551111, flatShading: true, emissive: 0xff2222, emissiveIntensity: 0.5 });
    add(new THREE.BoxGeometry(0.28, 0.16, 0.06), tailMat, 0.45, 0.62, -1.26);
    add(new THREE.BoxGeometry(0.28, 0.16, 0.06), tailMat, -0.45, 0.62, -1.26);
  }

  reset(x, z, heading = 0) {
    this.position.set(x, 0, z);
    this.heading = heading;
    this.speed = 0;
    this.group.rotation.y = heading;
  }

  // Advances the simulation. Returns the proposed new {nx, nz} WITHOUT writing
  // position (the caller resolves collisions, then writes back via car.position).
  update(dt, input, cfg) {
    const c = cfg.car;

    // Longitudinal forces
    if (input.throttle > 0) this.speed += c.accel * dt * input.throttle;
    if (input.brake > 0) {
      if (this.speed > 0.25) this.speed -= c.brakeForce * dt * input.brake; // braking
      else this.speed -= c.accel * 0.6 * dt * input.brake;                  // reversing
    }
    // Rolling drag
    this.speed -= this.speed * Math.min(1, c.drag * dt);
    this.speed = clamp(this.speed, -c.maxReverse, c.maxSpeed);
    if (Math.abs(this.speed) < 0.01) this.speed = 0;

    // Steering (effectiveness scales with speed; inverts when reversing)
    const steerFactor = clamp(Math.abs(this.speed) / c.steerRefSpeed, 0, 1);
    const dir = this.speed >= 0 ? 1 : -1;
    this.heading -= input.steer * c.steerRate * steerFactor * dir * dt;
    this.group.rotation.y = this.heading;

    // Integrate position
    const nx = this.position.x + Math.sin(this.heading) * this.speed * dt;
    const nz = this.position.z + Math.cos(this.heading) * this.speed * dt;
    return { nx, nz };
  }
}
