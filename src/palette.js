import * as THREE from "three";
import { clamp, lerp, smoothstep } from "./prng.js";

/**
 * Shared palette tokens from STYLE.md ("Parisian Iron Atelier").
 */
export const PALETTE = {
  ironPrimary: 0x7a4230,
  ironLight: 0x9a5b42,
  ironDark: 0x4c291e,
  ironCaisson: 0x4b4642,
  steelBright: 0xb8c0c8,
  brass: 0xc99a3b,
  limestone: 0xd8cebc,
  limestoneDark: 0xb9aa93,
  gravel: 0xb5a791,
  slateRoof: 0x4a5563,
  timber: 0x8a6848,
  foliage: 0x4e6542,
  foliageDark: 0x35472d,
  seineWater: 0x2c4b5e,
  accentAmber: "#F4B942",
  accentCyan: "#4FD1E8",
  accentHeat: "#FF6B1A",
  captionText: "#F7F4EC",
  shadowAnchor: "#161B24",
};

const MOODS = {
  dawn: {
    zenith: new THREE.Color("#2C4E78"),
    mid: new THREE.Color("#7B9AB8"),
    horizon: new THREE.Color("#E9C190"),
    fog: new THREE.Color("#C9B7A2"),
    fogDensity: 0.0042,
    sunColor: new THREE.Color("#FFD19B"),
    sunIntensity: 2.6,
    sunDir: new THREE.Vector3(0.72, 0.34, 0.60).normalize(),
    hemiSky: new THREE.Color("#8DB2D9"),
    hemiGround: new THREE.Color("#5A4A3A"),
    hemiIntensity: 0.62,
    cloudTint: new THREE.Color("#F4DEC0"),
    cloudDensity: 0.42,
    storm: 0.0,
    night: 0.0,
  },
  day: {
    zenith: new THREE.Color("#2D639E"),
    mid: new THREE.Color("#6DA0D0"),
    horizon: new THREE.Color("#CFE0EE"),
    fog: new THREE.Color("#B8CCE0"),
    fogDensity: 0.0028,
    sunColor: new THREE.Color("#FFF4DF"),
    sunIntensity: 3.3,
    sunDir: new THREE.Vector3(0.58, 0.72, 0.38).normalize(),
    hemiSky: new THREE.Color("#A8CCF0"),
    hemiGround: new THREE.Color("#6D5E4C"),
    hemiIntensity: 0.68,
    cloudTint: new THREE.Color("#F7F9FC"),
    cloudDensity: 0.35,
    storm: 0.0,
    night: 0.0,
  },
  storm: {
    zenith: new THREE.Color("#1C2736"),
    mid: new THREE.Color("#334559"),
    horizon: new THREE.Color("#5E6E7D"),
    fog: new THREE.Color("#495A6B"),
    fogDensity: 0.0056,
    sunColor: new THREE.Color("#B5C8DC"),
    sunIntensity: 1.75,
    sunDir: new THREE.Vector3(-0.42, 0.56, 0.71).normalize(),
    hemiSky: new THREE.Color("#637B96"),
    hemiGround: new THREE.Color("#2D343C"),
    hemiIntensity: 0.52,
    cloudTint: new THREE.Color("#607080"),
    cloudDensity: 0.85,
    storm: 1.0,
    night: 0.15,
  },
  dusk: {
    zenith: new THREE.Color("#1D2E4E"),
    mid: new THREE.Color("#6D5A6E"),
    horizon: new THREE.Color("#E59256"),
    fog: new THREE.Color("#8B6D62"),
    fogDensity: 0.0038,
    sunColor: new THREE.Color("#FFA45C"),
    sunIntensity: 2.3,
    sunDir: new THREE.Vector3(-0.74, 0.24, 0.62).normalize(),
    hemiSky: new THREE.Color("#7B7696"),
    hemiGround: new THREE.Color("#4A3628"),
    hemiIntensity: 0.48,
    cloudTint: new THREE.Color("#E6A378"),
    cloudDensity: 0.48,
    storm: 0.0,
    night: 0.35,
  },
  night: {
    zenith: new THREE.Color("#050914"),
    mid: new THREE.Color("#0D172B"),
    horizon: new THREE.Color("#1A263D"),
    fog: new THREE.Color("#0C1424"),
    fogDensity: 0.0052,
    sunColor: new THREE.Color("#6B88B8"),
    sunIntensity: 0.35,
    sunDir: new THREE.Vector3(-0.45, 0.62, 0.64).normalize(),
    hemiSky: new THREE.Color("#1B2C4A"),
    hemiGround: new THREE.Color("#14100D"),
    hemiIntensity: 0.22,
    cloudTint: new THREE.Color("#1E2C42"),
    cloudDensity: 0.28,
    storm: 0.0,
    night: 1.0,
  },
};

const _out = {
  zenith: new THREE.Color(),
  mid: new THREE.Color(),
  horizon: new THREE.Color(),
  fog: new THREE.Color(),
  fogDensity: 0.003,
  sunColor: new THREE.Color(),
  sunIntensity: 3.0,
  sunDir: new THREE.Vector3(),
  hemiSky: new THREE.Color(),
  hemiGround: new THREE.Color(),
  hemiIntensity: 0.6,
  cloudTint: new THREE.Color(),
  cloudDensity: 0.4,
  storm: 0,
  night: 0,
};

function blendMoods(a, b, u) {
  const k = clamp(u, 0, 1);
  _out.zenith.copy(a.zenith).lerp(b.zenith, k);
  _out.mid.copy(a.mid).lerp(b.mid, k);
  _out.horizon.copy(a.horizon).lerp(b.horizon, k);
  _out.fog.copy(a.fog).lerp(b.fog, k);
  _out.fogDensity = lerp(a.fogDensity, b.fogDensity, k);
  _out.sunColor.copy(a.sunColor).lerp(b.sunColor, k);
  _out.sunIntensity = lerp(a.sunIntensity, b.sunIntensity, k);
  _out.sunDir.copy(a.sunDir).lerp(b.sunDir, k).normalize();
  _out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, k);
  _out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, k);
  _out.hemiIntensity = lerp(a.hemiIntensity, b.hemiIntensity, k);
  _out.cloudTint.copy(a.cloudTint).lerp(b.cloudTint, k);
  _out.cloudDensity = lerp(a.cloudDensity, b.cloudDensity, k);
  _out.storm = lerp(a.storm, b.storm, k);
  _out.night = lerp(a.night, b.night, k);
  return _out;
}

/**
 * Evolves Paris lighting smoothly across acts based on timeline shot markers.
 */
export function getLightingState(t, markers) {
  const { s2End, s4Start, s6End, s7End, s8End, s9NightStart } = markers;
  if (t < s2End) {
    return blendMoods(MOODS.dawn, MOODS.day, smoothstep(s2End - 6, s2End, t));
  }
  if (t < s6End - 1.2) {
    return blendMoods(MOODS.day, MOODS.day, smoothstep(s4Start, s6End, t));
  }
  if (t < s7End - 1.0) {
    return blendMoods(MOODS.day, MOODS.storm, smoothstep(s6End - 1.2, s6End + 1.8, t));
  }
  if (t < s8End) {
    return blendMoods(MOODS.storm, MOODS.dusk, smoothstep(s7End - 1.0, s7End + 2.2, t));
  }
  return blendMoods(MOODS.dusk, MOODS.night, smoothstep(s8End, s9NightStart + 2.6, t));
}
