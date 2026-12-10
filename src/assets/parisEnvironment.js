import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp, mulberry32 } from "../prng.js";
import { buildInstancedStruts } from "./trussUtils.js";
import { createSeineWaterMaterial } from "../shaders/customShaders.js";

/**
 * Shared ground elevation function for Stage A (1 unit = 10m).
 */
export function groundY(x, z) {
  if (z < -12.0 && z > -24.0) return -0.75; // Seine riverbed channel
  return 0.0;
}

/**
 * Hero Environment Asset 6: Champ de Mars, Seine River, Haussmann Paris, Scaffolding & Multi-Cluster Trees.
 */
export function createParisEnvironment({ gravelTex, limestoneTex, timberTex, ironTex, contactTex }) {
  const root = new THREE.Group();
  root.name = "parisEnvironment";

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gravelTex.map,
    roughness: 0.92,
    metalness: 0.0,
  });

  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x5c6e4b,
    roughness: 0.94,
  });

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: limestoneTex.map,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.86,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: PALETTE.slateRoof,
    roughness: 0.68,
    metalness: 0.15,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: timberTex.map,
    roughness: 0.84,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.48,
  });

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x2c3847,
    emissive: new THREE.Color("#FFBA5C"),
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });

  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  // 1. Champ de Mars Ground Plane + Seine Embankment + Custom GLSL Seine River
  const southGround = new THREE.Mesh(new THREE.PlaneGeometry(180, 120), gravelMat);
  southGround.rotation.x = -Math.PI / 2;
  southGround.position.set(0, 0, 48.0); // z from -12 to +108
  southGround.receiveShadow = true;
  root.add(southGround);

  const northGround = new THREE.Mesh(new THREE.PlaneGeometry(180, 90), gravelMat);
  northGround.rotation.x = -Math.PI / 2;
  northGround.position.set(0, 0, -69.0); // z from -114 to -24
  northGround.receiveShadow = true;
  root.add(northGround);

  // Landscaped lawn parterres flanking Champ de Mars avenue
  for (const lx of [-13.5, 13.5]) {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.06, 26), lawnMat);
    lawn.position.set(lx, 0.03, 16.5);
    lawn.receiveShadow = true;
    root.add(lawn);
  }

  // Stone Seine Quay Embankment Walls
  for (const qz of [-12.0, -24.0]) {
    const quay = new THREE.Mesh(new THREE.BoxGeometry(180, 1.4, 0.9), limestoneMat);
    quay.position.set(0, -0.55, qz);
    quay.receiveShadow = true;
    root.add(quay);
  }

  // Seine River Water Plane (z in [-24, -12], y = -0.68)
  const waterMat = createSeineWaterMaterial();
  const seine = new THREE.Mesh(new THREE.PlaneGeometry(180, 12.2), waterMat);
  seine.rotation.x = -Math.PI / 2;
  seine.position.set(0, -0.68, -18.0);
  root.add(seine);

  // Pont d'Iéna stone bridge crossing the Seine directly in front of the tower
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.36, 13.4), limestoneMat);
  bridgeDeck.position.set(0, 0.14, -18.0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  root.add(bridgeDeck);

  // 2. Haussmann Parisian Perimeter Buildings (Limestone facades + Mansard slate roofs + Chimneys)
  const rng = mulberry32(1889);
  const cityGroup = new THREE.Group();
  root.add(cityGroup);

  const buildingSpots = [];
  // Left & right avenues of Champ de Mars + Trocadero/North bank horizon
  for (let z = -6; z <= 36; z += 7.5) {
    buildingSpots.push({ x: -24.5 - rng() * 3, z, w: 6.2, d: 6.0, h: 2.1 + rng() * 0.7 });
    buildingSpots.push({ x: 24.5 + rng() * 3, z, w: 6.2, d: 6.0, h: 2.1 + rng() * 0.7 });
  }
  for (let x = -46; x <= 46; x += 8.5) {
    if (Math.abs(x) < 6) continue;
    buildingSpots.push({ x, z: -31.5 - rng() * 4, w: 7.2, d: 5.5, h: 2.2 + rng() * 0.8 });
    buildingSpots.push({ x, z: 42.0 + rng() * 4, w: 7.4, d: 5.8, h: 2.0 + rng() * 0.6 });
  }

  for (const b of buildingSpots) {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), limestoneMat);
    body.position.y = b.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bg.add(body);

    // Recessed lit window band
    const win = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, b.h * 0.48, b.d + 0.04), windowMat);
    win.position.y = b.h * 0.52;
    bg.add(win);

    // Classic sloped Mansard slate roof
    const mansard = new THREE.Mesh(new THREE.CylinderGeometry(b.w * 0.46, b.w * 0.66, 0.72, 4), roofMat);
    mansard.rotation.y = Math.PI / 4;
    mansard.position.y = b.h + 0.36;
    mansard.scale.set(1.0, 1.0, b.d / b.w);
    bg.add(mansard);

    // Chimneys
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.55, 0.35), limestoneMat);
    chim.position.set(b.w * 0.22, b.h + 0.72, 0);
    bg.add(chim);

    cityGroup.add(bg);
  }

  // 3. Multi-Cluster Parisian Plane Trees (Tapered trunks + branches + layered foliage clusters — ZERO cones!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4a3a, roughness: 0.92 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: PALETTE.foliage, roughness: 0.86 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: PALETTE.foliageDark, roughness: 0.88 });
  const treePivots = [];

  const treeCoords = [
    [-11.5, 7.5], [-11.5, 13.5], [-11.5, 19.5], [-11.5, 25.5],
    [11.5, 7.5], [11.5, 13.5], [11.5, 19.5], [11.5, 25.5],
    [-16.5, -8.5], [-9.5, -9.2], [9.5, -9.2], [16.5, -8.5],
    [-17.5, 10.5], [17.5, 10.5], [-17.5, 21.5], [17.5, 21.5],
  ];

  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz] = treeCoords[i];
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);

    // Contact shadow plane
    const tSh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), contactMat);
    tSh.rotation.x = -Math.PI / 2;
    tSh.position.y = 0.015;
    tGroup.add(tSh);

    const bendPivot = new THREE.Group();
    tGroup.add(bendPivot);

    const sc = 0.85 + rng() * 0.35;
    // Tapered trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * sc, 0.18 * sc, 1.35 * sc, 8), trunkMat);
    trunk.position.y = 0.67 * sc;
    trunk.castShadow = true;
    bendPivot.add(trunk);

    // 3 secondary diverging limbs
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3 + rng() * 0.4;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * sc, 0.08 * sc, 0.72 * sc, 6), trunkMat);
      limb.position.set(Math.cos(ang) * 0.22 * sc, 1.35 * sc, Math.sin(ang) * 0.22 * sc);
      limb.rotation.z = -Math.cos(ang) * 0.55;
      limb.rotation.x = Math.sin(ang) * 0.55;
      bendPivot.add(limb);
    }

    // 5 organic layered foliage clusters per tree
    const clusterOffsets = [
      [0, 2.05, 0, 0.76],
      [-0.45, 1.72, 0.28, 0.58],
      [0.48, 1.78, -0.22, 0.62],
      [0.12, 1.68, 0.46, 0.55],
      [-0.18, 1.85, -0.44, 0.56],
    ];
    clusterOffsets.forEach(([cx, cy, cz, rad], ci) => {
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(rad * sc, 1),
        ci % 2 === 0 ? leafMatA : leafMatB
      );
      puff.position.set(cx * sc, cy * sc, cz * sc);
      puff.scale.set(1.08, 0.84, 1.02);
      puff.castShadow = true;
      puff.receiveShadow = true;
      bendPivot.add(puff);
    });

    root.add(tGroup);
    treePivots.push({ pivot: bendPivot, phase: rng() * Math.PI * 2 });
  }

  // 4. Four Pyramidal Timber Falsework Scaffolding Towers (Act II: 0 -> 5.76m supporting inclined legs)
  const scaffoldGroup = new THREE.Group();
  root.add(scaffoldGroup);
  const scafStruts = [];
  const scafCenters = [
    [3.2, 3.2],
    [-3.2, 3.2],
    [-3.2, -3.2],
    [3.2, -3.2],
  ];
  for (const [cx, cz] of scafCenters) {
    const levels = 6;
    const hMax = 5.45;
    for (let lv = 0; lv < levels; lv++) {
      const y0 = (lv / levels) * hMax;
      const y1 = ((lv + 1) / levels) * hMax;
      const w0 = lerp(1.25, 0.72, lv / levels);
      const w1 = lerp(1.25, 0.72, (lv + 1) / levels);
      const c0 = [
        new THREE.Vector3(cx - w0, y0, cz - w0),
        new THREE.Vector3(cx + w0, y0, cz - w0),
        new THREE.Vector3(cx + w0, y0, cz + w0),
        new THREE.Vector3(cx - w0, y0, cz + w0),
      ];
      const c1 = [
        new THREE.Vector3(cx - w1, y1, cz - w1),
        new THREE.Vector3(cx + w1, y1, cz - w1),
        new THREE.Vector3(cx + w1, y1, cz + w1),
        new THREE.Vector3(cx - w1, y1, cz + w1),
      ];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        scafStruts.push({ a: c0[k], b: c1[k], w: 0.11 });
        scafStruts.push({ a: c1[k], b: c1[kn], w: 0.085 });
        scafStruts.push({ a: c0[k], b: c1[kn], w: 0.06 });
      }
    }
  }
  scaffoldGroup.add(buildInstancedStruts(scafStruts, timberMat, true, true));

  // 5. Prefabricated Iron Truss Assembly Staging Rig (S2 — Levallois-Perret 0.1mm precision showcase)
  const prefabGroup = new THREE.Group();
  prefabGroup.position.set(0, 0.55, 11.2);
  root.add(prefabGroup);

  const timberBed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 3.0), timberMat);
  timberBed.position.y = -0.43;
  timberBed.receiveShadow = true;
  prefabGroup.add(timberBed);

  // 4 separate prefabricated wrought-iron lattice modules that slide together & lock on alignment pins
  const prefabPieces = [];
  for (let p = 0; p < 4; p++) {
    const pg = new THREE.Group();
    const struts = [];
    const len = 1.65;
    const h = 0.56;
    const d = 0.52;
    const a = [
      new THREE.Vector3(-len / 2, 0, -d / 2),
      new THREE.Vector3(-len / 2, 0, d / 2),
      new THREE.Vector3(-len / 2, h, d / 2),
      new THREE.Vector3(-len / 2, h, -d / 2),
    ];
    const b = a.map((v) => v.clone().setX(len / 2));
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      struts.push({ a: a[k], b: b[k], w: 0.08 });
      struts.push({ a: a[k], b: a[kn], w: 0.07 });
      struts.push({ a: b[k], b: b[kn], w: 0.07 });
      struts.push({ a: a[k], b: b[kn], w: 0.045 });
      struts.push({ a: a[kn], b: b[k], w: 0.045 });
    }
    pg.add(buildInstancedStruts(struts, ironMat, true, true));
    prefabGroup.add(pg);
    prefabPieces.push(pg);
  }

  function update({
    t = 0,
    storm = 0,
    nightGlow = 0,
    sunDir = null,
    sunColor = null,
    skyColor = null,
    scaffoldAlpha = 0,
    prefabVisible = false,
    prefabLocks = [0, 0, 0, 0], // 0..1 per module
  } = {}) {
    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uStorm.value = storm;
    waterMat.uniforms.uNightGlow.value = nightGlow;
    if (sunDir) waterMat.uniforms.uSunDir.value.copy(sunDir);
    if (sunColor) waterMat.uniforms.uSunColor.value.copy(sunColor);
    if (skyColor) waterMat.uniforms.uSkyColor.value.copy(skyColor);

    windowMat.emissiveIntensity = nightGlow * 1.15;

    // Scaffolding visibility & smooth retraction
    const sa = clamp(scaffoldAlpha, 0, 1);
    scaffoldGroup.visible = sa > 0.01;
    scaffoldGroup.scale.y = Math.max(0.02, sa);

    // Prefab staging pieces glide smoothly into locked 0.1mm alignment
    prefabGroup.visible = prefabVisible;
    if (prefabVisible) {
      const targets = [
        [-1.65, 0, -0.35],
        [0.02, 0, -0.35],
        [1.69, 0, -0.35],
        [0.02, 0.58, -0.35],
      ];
      const starts = [
        [-3.4, 0.85, 0.4],
        [0.02, 1.65, -0.35],
        [3.5, 0.95, 0.3],
        [0.02, 2.55, 0.25],
      ];
      for (let i = 0; i < 4; i++) {
        const u = clamp(prefabLocks[i] ?? 0, 0, 1);
        prefabPieces[i].position.set(
          lerp(starts[i][0], targets[i][0], u),
          lerp(starts[i][1], targets[i][1], u),
          lerp(starts[i][2], targets[i][2], u)
        );
      }
    }

    // Trees sway gently in breeze, bend noticeably in Act III storm
    const windAmp = lerp(0.025, 0.19, storm);
    const windFreq = lerp(1.1, 3.8, storm);
    for (const tp of treePivots) {
      tp.pivot.rotation.z = -(windAmp * 0.65 + Math.sin(t * windFreq + tp.phase) * windAmp * 0.45);
      tp.pivot.rotation.x = Math.cos(t * windFreq * 0.8 + tp.phase) * windAmp * 0.25;
    }
  }

  return { root, update };
}
