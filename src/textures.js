import * as THREE from "three";
import { mulberry32 } from "./prng.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, isColor = true, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 1024px wrought iron ("fer puddlé" Rouge Venise) map + roughness + bump.
 */
export function createWroughtIronTextures(baseHex = "#7A4230", seed = 101) {
  const S = 512;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const cRough = makeCanvas(S, S);
  const cBump = makeCanvas(S, S);
  const m = cMap.getContext("2d");
  const r = cRough.getContext("2d");
  const b = cBump.getContext("2d");

  m.fillStyle = baseHex;
  m.fillRect(0, 0, S, S);
  r.fillStyle = "rgb(132,132,132)";
  r.fillRect(0, 0, S, S);
  b.fillStyle = "rgb(128,128,128)";
  b.fillRect(0, 0, S, S);

  // Fine rolled-iron directional grain
  for (let i = 0; i < 4200; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 8 + rng() * 34;
    const dark = rng() > 0.5;
    m.fillStyle = dark ? "rgba(32,14,8,0.08)" : "rgba(210,148,116,0.06)";
    m.fillRect(x, y, len, 1.5);
    const rv = Math.floor(110 + rng() * 48);
    r.fillStyle = `rgba(${rv},${rv},${rv},0.16)`;
    r.fillRect(x, y, len, 2);
  }

  // Subtle patina mottling
  for (let i = 0; i < 240; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 10 + rng() * 36;
    const g = m.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rng() > 0.45 ? "rgba(48,22,14,0.12)" : "rgba(176,112,82,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    m.fillStyle = g;
    m.beginPath();
    m.arc(x, y, rad, 0, Math.PI * 2);
    m.fill();
  }

  // Plate seam lines & rivet rows
  const step = 128;
  for (let y = 0; y < S; y += step) {
    m.fillStyle = "rgba(25,10,6,0.34)";
    m.fillRect(0, y, S, 3);
    b.fillStyle = "rgb(75,75,75)";
    b.fillRect(0, y, S, 3);
    r.fillStyle = "rgb(185,185,185)";
    r.fillRect(0, y, S, 4);

    for (let x = 16; x < S; x += 32) {
      // Rivet heads flanking seam
      for (const dy of [12, step - 12]) {
        m.fillStyle = "rgba(218,162,130,0.22)";
        m.beginPath();
        m.arc(x, y + dy, 3.6, 0, Math.PI * 2);
        m.fill();
        m.fillStyle = "rgba(28,12,8,0.32)";
        m.beginPath();
        m.arc(x + 1.2, y + dy + 1.4, 3.4, 0, Math.PI * 2);
        m.fill();
        b.fillStyle = "rgb(225,225,225)";
        b.beginPath();
        b.arc(x, y + dy, 3.5, 0, Math.PI * 2);
        b.fill();
      }
    }
  }

  return {
    map: finalizeTex(cMap, true, 1, 1),
    roughnessMap: finalizeTex(cRough, false, 1, 1),
    bumpMap: finalizeTex(cBump, false, 1, 1),
  };
}

/**
 * Parisian ashlar limestone blocks with fine mineral speckle.
 */
export function createLimestoneTextures(seed = 202) {
  const S = 512;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const cBump = makeCanvas(S, S);
  const m = cMap.getContext("2d");
  const b = cBump.getContext("2d");

  m.fillStyle = "#D6CCB9";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "rgb(140,140,140)";
  b.fillRect(0, 0, S, S);

  const rows = 8;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const cols = 4;
    const colW = S / cols;
    const off = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + off;
      const shade = Math.floor(204 + (rng() - 0.5) * 20);
      m.fillStyle = `rgb(${shade + 10}, ${shade + 2}, ${shade - 12})`;
      m.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      m.strokeStyle = "rgba(82,72,58,0.42)";
      m.lineWidth = 2;
      m.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
      b.strokeStyle = "rgb(72,72,72)";
      b.lineWidth = 2.5;
      b.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
    }
  }

  // Fine stone pores
  for (let i = 0; i < 6000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    m.fillStyle = rng() > 0.5 ? "rgba(90,80,64,0.10)" : "rgba(255,250,240,0.09)";
    m.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTex(cMap, true, 2, 2),
    bumpMap: finalizeTex(cBump, false, 2, 2),
  };
}

/**
 * Stratified Parisian alluvial soil & gravel cutaway texture (15m depth).
 */
export function createSoilStrataTextures(seed = 303) {
  const S = 1024;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const cBump = makeCanvas(S, S);
  const m = cMap.getContext("2d");
  const b = cBump.getContext("2d");

  const grad = m.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0.0, "#7A6B54"); // Champ de Mars fill
  grad.addColorStop(0.20, "#6B5A45"); // Sandy loam
  grad.addColorStop(0.48, "#475054"); // Waterlogged Seine silt
  grad.addColorStop(0.76, "#585247"); // River gravel & cobbles
  grad.addColorStop(1.0, "#6E685C"); // Deep limestone marl
  m.fillStyle = grad;
  m.fillRect(0, 0, S, S);

  b.fillStyle = "rgb(128,128,128)";
  b.fillRect(0, 0, S, S);

  // Fine natural sedimentary bedding lines
  for (let i = 0; i < 160; i++) {
    const y0 = rng() * S;
    m.strokeStyle = rng() > 0.5 ? "rgba(32,25,18,0.11)" : "rgba(205,190,165,0.08)";
    m.lineWidth = 1.2 + rng() * 2.5;
    m.beginPath();
    for (let x = 0; x <= S; x += 32) {
      const y = y0 + Math.sin(x * 0.015 + i * 0.7) * 4;
      if (x === 0) m.moveTo(x, y);
      else m.lineTo(x, y);
    }
    m.stroke();
  }

  // Crisp fine-grained mineral sand & tiny gravel (zero blurry blobs!)
  for (let i = 0; i < 26000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const sz = y > S * 0.62 ? 1.0 + rng() * 2.2 : 0.8 + rng() * 1.4;
    m.fillStyle = rng() > 0.48 ? "rgba(28,22,16,0.20)" : "rgba(222,210,188,0.16)";
    m.fillRect(x, y, sz, sz);
    b.fillStyle = rng() > 0.5 ? "rgb(168,168,168)" : "rgb(92,92,92)";
    b.fillRect(x, y, sz, sz);
  }

  return {
    map: finalizeTex(cMap, true, 1, 1),
    bumpMap: finalizeTex(cBump, false, 1, 1),
  };
}

/**
 * Procedural Haussmann Parisian limestone building facade + emissive window mask for night.
 */
export function createHaussmannTextures(seed = 606) {
  const S = 512;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const cEm = makeCanvas(S, S);
  const m = cMap.getContext("2d");
  const em = cEm.getContext("2d");

  m.fillStyle = "#D8CFC0";
  m.fillRect(0, 0, S, S);
  em.fillStyle = "#000000";
  em.fillRect(0, 0, S, S);

  // Subtle horizontal stone belt courses
  const floors = 5;
  const cols = 6;
  const fH = S / floors;
  const cW = S / cols;

  for (let f = 0; f < floors; f++) {
    const y = f * fH;
    m.fillStyle = "rgba(110,98,82,0.35)";
    m.fillRect(0, y, S, 4);
    m.fillStyle = "rgba(248,242,230,0.45)";
    m.fillRect(0, y + 4, S, 3);

    for (let c = 0; c < cols; c++) {
      const x = c * cW + cW * 0.24;
      const ww = cW * 0.52;
      const wh = fH * 0.58;
      const wy = y + fH * 0.22;

      // Recessed dark window pane
      m.fillStyle = "#2A3442";
      m.fillRect(x, wy, ww, wh);
      // Stone frame + iron balcony rail
      m.strokeStyle = "#ABA08E";
      m.lineWidth = 2.5;
      m.strokeRect(x, wy, ww, wh);
      m.fillStyle = "#3A3C40";
      m.fillRect(x - 3, wy + wh - 10, ww + 6, 10);

      // Warm lit Parisian apartments at night (~45% of windows lit)
      if (rng() > 0.52) {
        const warm = rng() > 0.4 ? "#FFB95A" : "#FFE09E";
        em.fillStyle = warm;
        em.fillRect(x + 3, wy + 3, ww - 6, wh - 12);
      }
    }
  }

  return {
    map: finalizeTex(cMap, true, 1, 1),
    emissiveMap: finalizeTex(cEm, true, 1, 1),
  };
}

/**
 * Champ de Mars packed gravel + grass border texture.
 */
export function createGravelTextures(seed = 404) {
  const S = 512;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const m = cMap.getContext("2d");

  m.fillStyle = "#B8AA93";
  m.fillRect(0, 0, S, S);

  for (let i = 0; i < 120; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 18 + rng() * 50;
    const g = m.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rng() > 0.5 ? "rgba(130,115,92,0.14)" : "rgba(220,210,190,0.12)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    m.fillStyle = g;
    m.beginPath();
    m.arc(x, y, rad, 0, Math.PI * 2);
    m.fill();
  }

  for (let i = 0; i < 8000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    m.fillStyle = rng() > 0.5 ? "rgba(75,65,50,0.16)" : "rgba(240,234,220,0.14)";
    m.fillRect(x, y, 2, 2);
  }

  return { map: finalizeTex(cMap, true, 6, 6) };
}

/**
 * Weathered scaffolding timber plank texture.
 */
export function createTimberTextures(seed = 505) {
  const S = 256;
  const rng = mulberry32(seed);
  const cMap = makeCanvas(S, S);
  const m = cMap.getContext("2d");
  m.fillStyle = "#8B6947";
  m.fillRect(0, 0, S, S);
  for (let i = 0; i < 1600; i++) {
    const x = rng() * S;
    const y = rng() * S;
    m.fillStyle = rng() > 0.5 ? "rgba(52,34,18,0.14)" : "rgba(180,145,105,0.10)";
    m.fillRect(x, y, 2, 14 + rng() * 34);
  }
  return { map: finalizeTex(cMap, true, 1, 2) };
}

/**
 * Soft radial contact shadow decal texture for clean noise-free grounding.
 */
export function createContactShadowTexture() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.48);
  g.addColorStop(0.0, "rgba(14, 16, 22, 0.56)");
  g.addColorStop(0.55, "rgba(14, 16, 22, 0.24)");
  g.addColorStop(1.0, "rgba(14, 16, 22, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural IBL environment map via PMREMGenerator for crisp metallic speculars.
 */
export function createProceduralEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vPos;
      void main() { vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float h = vPos.y * 0.5 + 0.5;
        vec3 ground = vec3(0.22, 0.18, 0.14);
        vec3 horizon = vec3(0.82, 0.78, 0.72);
        vec3 zenith = vec3(0.32, 0.52, 0.78);
        vec3 col = h < 0.5 ? mix(ground, horizon, smoothstep(0.32, 0.5, h)) : mix(horizon, zenith, smoothstep(0.5, 0.92, h));
        float sun = pow(max(dot(vPos, normalize(vec3(0.6, 0.55, 0.5))), 0.0), 18.0);
        col += vec3(1.4, 1.15, 0.85) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return rt.texture;
}
