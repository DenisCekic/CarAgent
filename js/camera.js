import * as THREE from 'three';

const _target = new THREE.Vector3();

// Smoothly follow the car from a fixed elevated offset (axis-aligned, no roll).
export function followCamera(camera, car, cfg, dt, state = 'playing') {
  const off = cfg.camera.offset;
  if (state === 'start') {
    // slow orbit for the menu
    camera.position.lerp(_target.set(0, 26, -18), 0.05);
    camera.lookAt(0, 0, 0);
    return;
  }
  _target.set(car.position.x, 0, car.position.z);
  const desired = new THREE.Vector3(
    _target.x + off.x,
    _target.y + off.y,
    _target.z + off.z
  );
  // frame-rate independent smoothing
  const t = 1 - Math.exp(-cfg.camera.smooth * dt);
  camera.position.lerp(desired, t);
  camera.lookAt(_target);
}
