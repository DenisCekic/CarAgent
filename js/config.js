// Central, tunable game constants.
// Everything here is plain data (no three.js) so it stays importable anywhere.

export const CONFIG = {
  // --- City grid ---
  blocks: 4,        // number of building blocks per side (4 => 4x4 grid)
  blockSize: 14,    // square footprint of a block (with sidewalk)
  roadWidth: 6,     // width of every road

  // --- Goal ---
  coins: 20,        // total coins to collect
  collectRadius: 1.9,

  // --- Car physics (units are scene units, roughly meters) ---
  car: {
    radius: 1.25,       // collision radius used against buildings
    maxSpeed: 24,       // forward speed cap
    maxReverse: 9,      // reverse speed cap
    accel: 24,          // throttle acceleration
    brakeForce: 42,     // braking deceleration
    drag: 1.1,          // per-second velocity damping (rolling resistance)
    steerRate: 2.6,     // max steering rate (rad/s) at full steer factor
    steerRefSpeed: 9,   // speed at which steering becomes fully effective
  },

  // --- Camera ---
  camera: {
    fov: 50,
    offset: { x: 0, y: 22, z: -13 }, // elevated chase cam (behind car)
    smooth: 6,               // follow lerp strength (per second)
  },

  // --- Playfield ---
  playfield: 40,  // half-extent the car is clamped to (just inside the outer roads)
};
