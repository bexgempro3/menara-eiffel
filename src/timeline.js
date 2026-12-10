import { clamp, easeInOutCubic, easeOutCubic, lerp, segT, smoothstep } from "./prng.js";

/**
 * Single source of truth for shot boundaries (locked to audio/subtitles.vtt),
 * physics simulations, and window.EV sound events.
 */
export const DUR = 128.0;

export const SHOTS = {
  S1: { start: 0.0, end: 12.1 },   // Pembuka & Skala 300 m (Dawn)
  S2: { start: 12.1, end: 26.6 },  // Pra-Fabrikasi Levallois-Perret
  S3: { start: 26.6, end: 44.7 },  // Cutaway Caisson -15m & Dongkrak 800 Ton
  S4: { start: 44.7, end: 57.5 },  // Kaki Miring, Perancah Kayu & Lantai 1 (57,6m)
  S5: { start: 57.5, end: 68.4 },  // Derek Merambat -> Lantai 2 (115,7m)
  S6: { start: 68.4, end: 82.8 },  // Makro Paku Keling 900C & Penyusutan Termal
  S7: { start: 82.8, end: 99.7 },  // Signature Shot: Badai Angin & Kurva Koechlin
  S8: { start: 99.7, end: 111.4 }, // Cutaway Lift Hidrolik Kaki Miring (Dusk)
  S9: { start: 111.4, end: 128.0 }, // Puncak 300m & Lampu Malam Paris (Night Finale)
};

export const LIGHTING_MARKERS = {
  s2End: SHOTS.S2.end,
  s4Start: SHOTS.S4.start,
  s6End: SHOTS.S6.end,
  s7End: SHOTS.S7.end,
  s8End: SHOTS.S8.end,
  s9NightStart: 112.2,
};

// Exact physical timestamps shared identically between window.render(t) and window.EV
export const PREFAB_LOCK_TIMES = [14.8, 17.6, 20.4, 23.1];
export const RIVET_INSERT_TIME = 73.1;
export const RIVET_HAMMER_TIMES = [75.85, 76.65, 77.45];
export const NIGHT_IGNITE_TIMES = [112.2, 113.1, 114.0, 114.9];

export function getActiveShot(t) {
  for (const [id, s] of Object.entries(SHOTS)) {
    if (t >= s.start && t < s.end) return { id, ...s, localT: t - s.start, u: segT(t, s.start, s.end) };
  }
  return { id: "S9", ...SHOTS.S9, localT: t - SHOTS.S9.start, u: 1 };
}

/**
 * Compute riveting physics state at time t (used by both S6 visuals and EV).
 */
export function getRivetPhysics(t) {
  const insertProgress = easeOutCubic(segT(t, RIVET_INSERT_TIME, RIVET_INSERT_TIME + 1.15));

  // Hammer swing envelope peaking sharply at each of the 3 exact RIVET_HAMMER_TIMES
  let hammerSwing = 0;
  let flatten = 0;
  const sparkAges = [];
  for (let i = 0; i < RIVET_HAMMER_TIMES.length; i++) {
    const ht = RIVET_HAMMER_TIMES[i];
    const dt = t - ht;
    sparkAges.push(dt);
    // Anticipation (-0.24..0) -> impact (0) -> recoil (0..+0.28)
    if (dt >= -0.24 && dt < 0) {
      const a = (dt + 0.24) / 0.24;
      hammerSwing = Math.max(hammerSwing, a * a * a);
    } else if (dt >= 0 && dt < 0.28) {
      const r = 1 - dt / 0.28;
      hammerSwing = Math.max(hammerSwing, r * r);
    }
    flatten += smoothstep(ht - 0.02, ht + 0.14, t) / RIVET_HAMMER_TIMES.length;
  }

  // Thermal cooling starts after 3rd hammer strike (77.45s -> 81.8s)
  const temp = 1.0 - easeInOutCubic(segT(t, 77.6, 81.8)) * 0.90;

  return { insertProgress, flattenProgress: clamp(flatten, 0, 1), temp, hammerSwing, sparkAges };
}

/**
 * Compute wind gust & elastic summit sway in S7 (shared between visuals and EV).
 */
export function getStormPhysics(t) {
  const u = segT(t, SHOTS.S7.start, SHOTS.S7.end);
  const env = smoothstep(0.0, 0.12, u) * (1 - smoothstep(0.90, 1.0, u) * 0.45);
  const gust1 = Math.exp(-Math.pow((t - 86.2) / 1.8, 2));
  const gust2 = Math.exp(-Math.pow((t - 93.8) / 2.2, 2));
  const gustStrength = clamp((0.45 + gust1 * 0.55 + gust2 * 0.65) * env, 0, 1.2);
  // Subtle physically weighted elastic sway of the 300m spire
  const swayAmount = gustStrength * (0.28 + 0.14 * Math.sin(t * 2.15) + 0.06 * Math.sin(t * 4.4));
  return { gustStrength, swayAmount };
}

/**
 * Build deterministic EV timeline array for audio/mix.py (exact t, d, v, pan).
 */
export function buildEvents() {
  const ev = [];

  // Scene-locked ambience beds (note 0.8s deliberate breathing silence at 111.4..112.2 before S9 climax!)
  ev.push({ t: 0.0, d: 12.4, type: "amb_dawn_paris", v: 0.95 });
  ev.push({ t: 11.9, d: 14.9, type: "amb_construction_day", v: 0.85 });
  ev.push({ t: 26.4, d: 18.5, type: "amb_underground_caisson", v: 1.0 });
  ev.push({ t: 44.5, d: 38.5, type: "amb_construction_day", v: 0.95 });
  ev.push({ t: 82.6, d: 17.3, type: "amb_storm_wind", v: 1.0 });
  ev.push({ t: 99.5, d: 11.9, type: "amb_dusk_paris", v: 0.85 });
  // Intentional 0.8s silence 111.4 -> 112.2 before night illumination ignites!
  ev.push({ t: 112.2, d: 15.8, type: "amb_night_paris", v: 0.95 });

  // S1: Blueprint-to-iron resolve whoosh
  ev.push({ t: 2.2, d: 2.6, type: "blueprint_resolve", v: 0.85, pan: 0.0 });

  // S2: 4 prefabricated iron modules locking on alignment pins
  PREFAB_LOCK_TIMES.forEach((lt, idx) => {
    ev.push({ t: lt, type: "metal_lock", v: 0.82 + idx * 0.04, pan: lerp(-0.35, 0.35, idx / 3) });
  });

  // S3: Pneumatic caisson air pressure, water seepage & 800-ton hydraulic jacks
  ev.push({ t: 28.4, d: 8.2, type: "air_pressure", v: 0.78, pan: -0.25 });
  ev.push({ t: 30.2, d: 5.5, type: "water_seep", v: 0.62, pan: -0.45 });
  ev.push({ t: 37.5, d: 5.6, type: "hydraulic_press", v: 0.92, pan: 0.12 });

  // S4: Timber scaffolding creak, 1st floor belt girder lock & Sauvestre arches
  ev.push({ t: 45.8, d: 2.8, type: "wood_creak", v: 0.72, pan: -0.18 });
  ev.push({ t: 49.6, type: "girder_seat", v: 0.96, pan: 0.0 });
  ev.push({ t: 52.4, type: "girder_seat", v: 0.88, pan: 0.22 });
  ev.push({ t: 55.1, type: "arch_lock", v: 0.90, pan: 0.0 });

  // S5: Creeper crane climbing ratchets, winch cable hoist & steam puffs
  ev.push({ t: 58.6, type: "crane_ratchet", v: 0.82, pan: -0.12 });
  ev.push({ t: 60.4, d: 6.4, type: "winch_cable", v: 0.80, pan: 0.08 });
  ev.push({ t: 61.5, d: 1.6, type: "steam_puff", v: 0.76, pan: -0.28 });
  ev.push({ t: 63.2, type: "crane_ratchet", v: 0.85, pan: 0.14 });
  ev.push({ t: 66.0, type: "crane_ratchet", v: 0.88, pan: 0.0 });

  // S6: Macro 900C hot rivet insert, 3 exact hammer strikes & thermal cooling sizzle
  ev.push({ t: RIVET_INSERT_TIME + 0.35, type: "rivet_insert", v: 0.75, pan: 0.0 });
  RIVET_HAMMER_TIMES.forEach((ht, idx) => {
    ev.push({ t: ht, type: "rivet_hammer", v: 0.92 + idx * 0.04, pan: (idx - 1) * 0.08 });
  });
  ev.push({ t: 78.0, d: 3.4, type: "metal_sizzle", v: 0.78, pan: 0.0 });

  // S7: Storm wind gusts & subtle wrought-iron lattice strain
  ev.push({ t: 84.8, d: 3.6, type: "wind_gust", v: 0.95, pan: -0.35 });
  ev.push({ t: 89.2, d: 2.2, type: "iron_creak", v: 0.65, pan: 0.15 });
  ev.push({ t: 92.2, d: 4.2, type: "wind_gust", v: 1.0, pan: 0.30 });

  // S8: Hydraulic elevator glide & cable hum
  ev.push({ t: 100.4, d: 9.8, type: "hydraulic_glide", v: 0.82, pan: 0.0 });
  ev.push({ t: 102.0, d: 7.5, type: "lift_cable_hum", v: 0.68, pan: 0.18 });

  // S9: 4-tier Paris night floodlight ignition cascade + beacon hum
  NIGHT_IGNITE_TIMES.forEach((nt, idx) => {
    ev.push({ t: nt, type: "light_ignite", v: 0.82 + idx * 0.05, pan: lerp(-0.22, 0.22, idx / 3) });
  });
  ev.push({ t: 115.2, d: 11.5, type: "beacon_hum", v: 0.52, pan: 0.0 });

  return ev.sort((a, b) => a.t - b.t);
}
