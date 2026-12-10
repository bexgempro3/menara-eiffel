/**
 * Deterministic PRNG & easing/physics helpers (zero Math.random / Date.now).
 */

export function mulberry32(seed = 1889) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function segT(t, t0, t1) {
  if (t1 <= t0) return t >= t1 ? 1 : 0;
  return clamp((t - t0) / (t1 - t0), 0, 1);
}

export function smoothstep(a, b, x) {
  const u = segT(x, a, b);
  return u * u * (3 - 2 * u);
}

export function smootherstep(a, b, x) {
  const u = segT(x, a, b);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInCubic(t) {
  const u = clamp(t, 0, 1);
  return u * u * u;
}

export function easeInOutCubic(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutBack(t, s = 1.35) {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

export function dampedOsc(dt, freqHz = 3.2, decay = 4.5) {
  if (dt <= 0) return 0;
  return Math.exp(-dt * decay) * Math.sin(dt * freqHz * Math.PI * 2);
}

export function remap(v, inA, inB, outA, outB) {
  return lerp(outA, outB, segT(v, inA, inB));
}
