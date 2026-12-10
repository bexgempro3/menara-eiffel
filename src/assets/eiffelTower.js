import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp, smoothstep } from "../prng.js";
import { buildInstancedStruts } from "./trussUtils.js";
import { createBeaconBeamMaterial } from "../shaders/customShaders.js";

/**
 * Parametric exponential profile of the Eiffel Tower (scale: 1 unit = 10 meters, height = 30.0 units = 300m).
 * Returns outer half-span and inner hollow half-span at altitude y in [0, 30].
 */
export function eiffelProfile(y) {
  const u = clamp(y / 30.0, 0, 1);
  // Real Eiffel exponential flare calibrated to:
  // y=0 -> 6.25 (125m), y=5.76 -> 3.53 (70.7m), y=11.57 -> 2.05 (41m), y=27.6 -> 0.82, y=30 -> 0.24
  let outer;
  if (y <= 11.57) {
    const t = y / 11.57;
    outer = 6.25 * Math.pow(0.328, Math.pow(t, 0.86));
  } else if (y <= 27.6) {
    const t = (y - 11.57) / (27.6 - 11.57);
    outer = 2.05 * Math.pow(0.39, Math.pow(t, 0.82));
  } else {
    const t = (y - 27.6) / 2.4;
    outer = lerp(0.80, 0.22, t);
  }
  // Pier thickness tapers cleanly from 2.45 at base to merged shaft at y=11.57
  const legWidth = y < 11.57 ? lerp(2.42, 0.95, clamp(y / 11.57, 0, 1)) : outer;
  const inner = Math.max(0, outer - legWidth);
  return { outer, inner, legWidth, u };
}

/**
 * Build the 3-tier hero Eiffel Tower asset with bay-by-bay buildProgress, arches, sway, and night lighting.
 */
export function createEiffelTower({ ironTex, limestoneTex, contactTex }) {
  const root = new THREE.Group();
  root.name = "eiffelTower";

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.035,
    metalness: 0.70,
    roughness: 0.52,
  });

  const ironDarkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.ironDark,
    roughnessMap: ironTex.roughnessMap,
    metalness: 0.74,
    roughness: 0.48,
  });

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: limestoneTex.map,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.0,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.steelBright,
    metalness: 0.88,
    roughness: 0.26,
  });

  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d5e,
    emissive: new THREE.Color("#FFAA44"),
    emissiveIntensity: 0.05,
    roughness: 0.18,
    metalness: 0.35,
  });

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: new THREE.Color("#FFBC52"),
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  // 1. Foundations: 4 Masonry Pedestals + Cast-Iron Shoes (Sabots) + Hydraulic Jack Housings
  const foundationGroup = new THREE.Group();
  root.add(foundationGroup);

  const legSigns = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];

  const baseProfile = eiffelProfile(0);
  const legCenterOffset = (baseProfile.outer + baseProfile.inner) * 0.5;

  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  for (const [sx, sz] of legSigns) {
    const cx = sx * legCenterOffset;
    const cz = sz * legCenterOffset;

    // Grounded contact shadow decal
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), contactMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(cx, 0.012, cz);
    foundationGroup.add(sh);

    // Stepped limestone plinth
    const plinthLow = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.48, 3.1), limestoneMat);
    plinthLow.position.set(cx, 0.24, cz);
    plinthLow.castShadow = true;
    plinthLow.receiveShadow = true;
    foundationGroup.add(plinthLow);

    const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.42, 2.65), limestoneMat);
    plinthTop.position.set(cx, 0.68, cz);
    plinthTop.castShadow = true;
    plinthTop.receiveShadow = true;
    foundationGroup.add(plinthTop);

    // 4 cast-iron shoes (sabots) + hydraulic jack collars at each pier's 4 corners
    const halfW = baseProfile.legWidth * 0.5;
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.46), ironDarkMat);
      shoe.position.set(cx + dx * (halfW - 0.12), 0.96, cz + dz * (halfW - 0.12));
      shoe.castShadow = true;
      foundationGroup.add(shoe);

      const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 12), steelMat);
      jack.position.set(cx + dx * (halfW - 0.12), 1.15, cz + dz * (halfW - 0.12));
      foundationGroup.add(jack);
    }
  }

  // 2. Parametric Structural Lattice Bays (Grouped by elevation for progressive assembly & elastic sway)
  const towerDynamicGroup = new THREE.Group();
  root.add(towerDynamicGroup);

  const bayGroups = [];
  const bayHeights = [
    // Lower piers (0 -> Floor 1 at 5.76): 8 bays
    0.85, 1.48, 2.12, 2.78, 3.45, 4.15, 4.88, 5.70,
    // Mid piers (Floor 1 -> Floor 2 at 11.57): 8 bays
    6.45, 7.18, 7.90, 8.62, 9.34, 10.08, 10.82, 11.52,
    // Upper merged shaft (Floor 2 -> Floor 3 at 27.6): 16 bays
    12.55, 13.60, 14.65, 15.70, 16.75, 17.80, 18.85, 19.90,
    20.95, 22.00, 23.05, 24.10, 25.15, 26.20, 27.00, 27.60,
  ];

  function legCornersAt(y, sx, sz) {
    const { outer, inner } = eiffelProfile(y);
    const x0 = sx * inner;
    const x1 = sx * outer;
    const z0 = sz * inner;
    const z1 = sz * outer;
    return [
      new THREE.Vector3(x0, y, z0),
      new THREE.Vector3(x1, y, z0),
      new THREE.Vector3(x1, y, z1),
      new THREE.Vector3(x0, y, z1),
    ];
  }

  function shaftCornersAt(y) {
    const { outer } = eiffelProfile(y);
    return [
      new THREE.Vector3(-outer, y, -outer),
      new THREE.Vector3(outer, y, -outer),
      new THREE.Vector3(outer, y, outer),
      new THREE.Vector3(-outer, y, outer),
    ];
  }

  for (let b = 0; b < bayHeights.length - 1; b++) {
    const y0 = bayHeights[b];
    const y1 = bayHeights[b + 1];
    const yMid = (y0 + y1) * 0.5;
    const struts = [];
    const gussets = [];

    const chordW = y0 < 5.8 ? 0.21 : y0 < 11.6 ? 0.16 : 0.125;
    const braceW = chordW * 0.44;

    if (y1 <= 11.56) {
      // 4 separate inclined box-truss piers
      for (const [sx, sz] of legSigns) {
        const c0 = legCornersAt(y0, sx, sz);
        const c1 = legCornersAt(y1, sx, sz);

        // 4 main corner chords
        for (let k = 0; k < 4; k++) {
          struts.push({ a: c0[k], b: c1[k], w: chordW });
          // Corner gusset collar
          gussets.push({ a: c0[k].clone().lerp(c1[k], 0.04), b: c0[k].clone().lerp(c1[k], 0.14), w: chordW * 1.42 });
        }

        // 4 faces: horizontal transoms + open X-bracing diagonals
        for (let k = 0; k < 4; k++) {
          const kn = (k + 1) % 4;
          struts.push({ a: c1[k], b: c1[kn], w: braceW * 1.15 });
          struts.push({ a: c0[k], b: c1[kn], w: braceW });
          struts.push({ a: c0[kn], b: c1[k], w: braceW });
        }

        // Internal elevator guide rail pair along outer-facing axis of each leg
        const r0 = c0[0].clone().lerp(c0[2], 0.52);
        const r1 = c1[0].clone().lerp(c1[2], 0.52);
        struts.push({ a: r0, b: r1, w: 0.075 });
      }
    } else {
      // Merged upper lattice shaft (11.57 -> 27.6)
      const c0 = shaftCornersAt(y0);
      const c1 = shaftCornersAt(y1);
      for (let k = 0; k < 4; k++) {
        struts.push({ a: c0[k], b: c1[k], w: chordW });
        gussets.push({ a: c0[k].clone().lerp(c1[k], 0.05), b: c0[k].clone().lerp(c1[k], 0.16), w: chordW * 1.38 });
      }
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        struts.push({ a: c1[k], b: c1[kn], w: braceW * 1.1 });
        struts.push({ a: c0[k], b: c1[kn], w: braceW });
        struts.push({ a: c0[kn], b: c1[k], w: braceW });
        // Mid-face secondary vertical mullion for authentic Eiffel density
        const m0 = c0[k].clone().lerp(c0[kn], 0.5);
        const m1 = c1[k].clone().lerp(c1[kn], 0.5);
        struts.push({ a: m0, b: m1, w: braceW * 0.78 });
      }
      // Central elevator core tube spine
      struts.push({ a: new THREE.Vector3(0, y0, 0), b: new THREE.Vector3(0, y1, 0), w: 0.16 });
    }

    const g = new THREE.Group();
    g.userData = { y0, y1, yMid, baseY: 0 };
    g.add(buildInstancedStruts(struts, ironMat, true, true));
    if (gussets.length) g.add(buildInstancedStruts(gussets, ironDarkMat, false, true));
    towerDynamicGroup.add(g);
    bayGroups.push(g);
  }

  // 3. Decorative Sauvestre Arches (4 sides beneath Floor 1)
  const archGroup = new THREE.Group();
  towerDynamicGroup.add(archGroup);
  const archStruts = [];
  const archSegs = 20;
  const spanHalf = 3.65;
  const archBaseY = 1.65;
  const archCrownY = 5.15;

  for (let side = 0; side < 4; side++) {
    const rotY = (side * Math.PI) / 2;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, ly, lz) => new THREE.Vector3(lx * cosR - lz * sinR, ly, lx * sinR + lz * cosR);

    for (let i = 0; i < archSegs; i++) {
      const a0 = Math.PI * (i / archSegs);
      const a1 = Math.PI * ((i + 1) / archSegs);
      const x0 = -Math.cos(a0) * spanHalf;
      const y0 = archBaseY + Math.sin(a0) * (archCrownY - archBaseY);
      const x1 = -Math.cos(a1) * spanHalf;
      const y1 = archBaseY + Math.sin(a1) * (archCrownY - archBaseY);

      const zOuter = eiffelProfile(y0).outer * 0.96;
      const zOuter1 = eiffelProfile(y1).outer * 0.96;
      const zInner = zOuter - 0.36;
      const zInner1 = zOuter1 - 0.36;

      // Double curved arch ribs + cross-ties
      const p0o = toWorld(x0, y0, zOuter);
      const p1o = toWorld(x1, y1, zOuter1);
      const p0i = toWorld(x0, y0, zInner);
      const p1i = toWorld(x1, y1, zInner1);
      archStruts.push({ a: p0o, b: p1o, w: 0.14 });
      archStruts.push({ a: p0i, b: p1i, w: 0.11 });
      archStruts.push({ a: p0o, b: p0i, w: 0.08 });

      // Decorative vertical spandrel bars connecting arch crown up to 1st deck belt
      if (i > 0 && i < archSegs && y0 < 5.55) {
        const topO = toWorld(x0, 5.55, eiffelProfile(5.55).outer * 0.96);
        archStruts.push({ a: p0o, b: topO, w: 0.065 });
      }
    }
  }
  archGroup.add(buildInstancedStruts(archStruts, ironDarkMat, true, true));

  // 4. Three Observation Decks (Floor 1 @ 5.76, Floor 2 @ 11.57, Floor 3 @ 27.60)
  function buildDeck({ y, outerW, innerHoleW, height, hasArcade, hasLampRing }) {
    const dg = new THREE.Group();
    dg.position.y = y;

    // 4 perimeter belt girders framing open center courtyard
    const rimW = (outerW - innerHoleW) * 0.5;
    const midOff = (outerW + innerHoleW) * 0.5;
    const deckStruts = [];

    for (let side = 0; side < 4; side++) {
      const boxLen = side % 2 === 0 ? outerW * 2 : innerHoleW * 2;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(side % 2 === 0 ? boxLen : rimW * 2, height, side % 2 === 0 ? rimW * 2 : boxLen),
        ironMat
      );
      if (side === 0) slab.position.set(0, 0, midOff);
      if (side === 1) slab.position.set(midOff, 0, 0);
      if (side === 2) slab.position.set(0, 0, -midOff);
      if (side === 3) slab.position.set(-midOff, 0, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      dg.add(slab);
    }

    // Beveled cantilevered cornice trim & upper gallery handrail
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(outerW * 2 + 0.34, height * 0.28, outerW * 2 + 0.34),
      ironDarkMat
    );
    cornice.position.y = height * 0.52;
    cornice.castShadow = true;
    dg.add(cornice);

    // Glazed arcade windows around deck
    if (hasArcade) {
      const arcade = new THREE.Mesh(
        new THREE.BoxGeometry(outerW * 1.92, height * 0.58, outerW * 1.92),
        glassGlowMat
      );
      arcade.position.y = height * 0.92;
      dg.add(arcade);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(outerW * 2.02, height * 0.22, outerW * 2.02),
        ironMat
      );
      roof.position.y = height * 1.30;
      roof.castShadow = true;
      dg.add(roof);
    }

    // Perimeter balustrade posts & cantilevered under-brackets
    const posts = Math.max(8, Math.round(outerW * 4));
    for (let side = 0; side < 4; side++) {
      const rY = (side * Math.PI) / 2;
      const c = Math.cos(rY);
      const s = Math.sin(rY);
      const tx = (lx, ly, lz) => new THREE.Vector3(lx * c - lz * s, ly, lx * s + lz * c);
      for (let i = 0; i <= posts; i++) {
        const lx = lerp(-outerW, outerW, i / posts);
        const railY = hasArcade ? height * 1.42 : height * 0.68;
        deckStruts.push({ a: tx(lx, railY, outerW + 0.12), b: tx(lx, railY + 0.26, outerW + 0.12), w: 0.032 });
        if (i % 2 === 0) {
          deckStruts.push({
            a: tx(lx, -height * 0.55, outerW - 0.18),
            b: tx(lx, height * 0.35, outerW + 0.16),
            w: 0.055,
          });
        }
      }
      const railY = hasArcade ? height * 1.68 : height * 0.94;
      deckStruts.push({
        a: tx(-outerW - 0.12, railY, outerW + 0.12),
        b: tx(outerW + 0.12, railY, outerW + 0.12),
        w: 0.042,
      });
    }
    dg.add(buildInstancedStruts(deckStruts, ironDarkMat, false, true));

    // Warm architectural uplight fixtures
    if (hasLampRing) {
      for (const [sx, sz] of legSigns) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lampMat);
        bulb.position.set(sx * (outerW * 0.88), height * 0.65, sz * (outerW * 0.88));
        dg.add(bulb);
      }
    }

    return dg;
  }

  const deck1 = buildDeck({ y: 5.76, outerW: 3.72, innerHoleW: 1.95, height: 0.42, hasArcade: true, hasLampRing: true });
  const deck2 = buildDeck({ y: 11.57, outerW: 2.24, innerHoleW: 0.92, height: 0.38, hasArcade: true, hasLampRing: true });
  const deck3 = buildDeck({ y: 27.60, outerW: 1.04, innerHoleW: 0.0, height: 0.34, hasArcade: true, hasLampRing: true });
  towerDynamicGroup.add(deck1, deck2, deck3);

  // 5. Summit Cupola, Lantern, Spire (27.6 -> 30.0 = 300m) & Volumetric Lighthouse Beacon
  const summitGroup = new THREE.Group();
  summitGroup.position.y = 28.05;
  towerDynamicGroup.add(summitGroup);

  const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.58, 16), ironMat);
  cupolaBase.position.y = 0.29;
  cupolaBase.castShadow = true;
  summitGroup.add(cupolaBase);

  const cupolaDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    ironDarkMat
  );
  cupolaDome.position.y = 0.58;
  summitGroup.add(cupolaDome);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 16), lampMat);
  lanternGlass.position.y = 1.14;
  summitGroup.add(lanternGlass);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.32, 16), ironDarkMat);
  lanternCap.position.y = 1.50;
  summitGroup.add(lanternCap);

  const spireMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.075, 0.95, 10), steelMat);
  spireMast.position.y = 1.95;
  summitGroup.add(spireMast);

  // Sweeping twin volumetric lighthouse beams
  const beaconPivot = new THREE.Group();
  beaconPivot.position.y = 1.14;
  summitGroup.add(beaconPivot);

  const beaconMat = createBeaconBeamMaterial();
  const beamGeo = new THREE.ConeGeometry(2.6, 26.0, 20, 1, true);
  beamGeo.translate(0, -13.0, 0);
  beamGeo.rotateX(Math.PI / 2);

  const beamA = new THREE.Mesh(beamGeo, beaconMat);
  beamA.rotation.x = 0.08;
  const beamB = new THREE.Mesh(beamGeo, beaconMat);
  beamB.rotation.y = Math.PI;
  beamB.rotation.x = 0.08;
  beaconPivot.add(beamA, beamB);

  // Night illumination point lights (controlled smoothly in S9)
  const nightLightLow = new THREE.PointLight("#FFAA48", 0, 22, 1.5);
  nightLightLow.position.set(0, 4.2, 0);
  const nightLightMid = new THREE.PointLight("#FFB85C", 0, 24, 1.5);
  nightLightMid.position.set(0, 11.2, 0);
  const nightLightHigh = new THREE.PointLight("#FFC978", 0, 24, 1.5);
  nightLightHigh.position.set(0, 23.5, 0);
  towerDynamicGroup.add(nightLightLow, nightLightMid, nightLightHigh);

  /**
   * Update progressive construction, arches, elastic wind sway, and night illumination.
   */
  function update({
    buildProgress = 1.0,
    archProgress = 1.0,
    swayAmount = 0.0,
    nightTier = 0.0, // 0..1 progressive 4-tier illumination
    t = 0.0,
  } = {}) {
    const bp = clamp(buildProgress, 0, 1);
    const totalBays = bayGroups.length;

    for (let i = 0; i < totalBays; i++) {
      const g = bayGroups[i];
      const bayStart = (i / totalBays) * 0.94;
      const bayEnd = bayStart + 0.06;
      const u = smoothstep(bayStart, bayEnd, bp);
      g.visible = u > 0.005;
      // Subtle downward settle as each bay locks into place
      g.position.y = (1 - u) * 0.45;
      g.scale.setScalar(0.88 + 0.12 * u);

      // Elastic cantilever wind sway proportional to (y / 30)^2
      const hFrac = g.userData.yMid / 30.0;
      g.position.x = swayAmount * hFrac * hFrac;
      g.rotation.z = -swayAmount * 0.018 * hFrac;
    }

    // Decks appear as bays reach their elevation
    const d1u = smoothstep(0.22, 0.28, bp);
    deck1.visible = d1u > 0.01;
    deck1.position.y = 5.76 + (1 - d1u) * 0.55;
    deck1.position.x = swayAmount * Math.pow(5.76 / 30, 2);

    const d2u = smoothstep(0.47, 0.53, bp);
    deck2.visible = d2u > 0.01;
    deck2.position.y = 11.57 + (1 - d2u) * 0.55;
    deck2.position.x = swayAmount * Math.pow(11.57 / 30, 2);

    const d3u = smoothstep(0.91, 0.97, bp);
    deck3.visible = d3u > 0.01;
    deck3.position.y = 27.60 + (1 - d3u) * 0.45;
    deck3.position.x = swayAmount * Math.pow(27.6 / 30, 2);

    const sumU = smoothstep(0.95, 1.0, bp);
    summitGroup.visible = sumU > 0.01;
    summitGroup.position.y = 28.05 + (1 - sumU) * 0.4;
    summitGroup.position.x = swayAmount * Math.pow(29.0 / 30, 2);

    // Sauvestre arches
    const au = clamp(archProgress, 0, 1);
    archGroup.visible = au > 0.01;
    archGroup.position.y = -(1 - au) * 0.7;
    archGroup.scale.set(1, 0.75 + 0.25 * au, 1);

    // Night illumination 4-tier cascade
    const tLow = smoothstep(0.0, 0.28, nightTier);
    const tMid = smoothstep(0.24, 0.54, nightTier);
    const tHigh = smoothstep(0.48, 0.78, nightTier);
    const tBeacon = smoothstep(0.72, 1.0, nightTier);

    nightLightLow.intensity = tLow * 16.0;
    nightLightMid.intensity = tMid * 15.0;
    nightLightHigh.intensity = tHigh * 14.0;
    glassGlowMat.emissiveIntensity = 0.04 + tMid * 1.35;
    lampMat.emissiveIntensity = tLow * 2.2;
    beaconMat.uniforms.uOpacity.value = tBeacon;
    beaconPivot.rotation.y = t * 0.75;
  }

  return {
    root,
    update,
    getSummitWorldPos: () => new THREE.Vector3(0, 30.0, 0),
  };
}
