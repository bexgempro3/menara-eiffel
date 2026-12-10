import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp, mulberry32 } from "../prng.js";
import { buildInstancedRivets, buildInstancedStruts } from "./trussUtils.js";
import { createSeineWaterMaterial } from "../shaders/customShaders.js";

/**
 * Hero Asset 2: Pneumatic Caisson Foundation & 800-Ton Hydraulic Leveling Jacks Cutaway (1 unit = 1m).
 * Clean capped cross-section down to -15m below Champ de Mars / Seine riverbank.
 */
export function createCaissonRig({ ironTex, limestoneTex, soilTex, gravelTex }) {
  const root = new THREE.Group();
  root.name = "caisson";

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: soilTex.map,
    bumpMap: soilTex.bumpMap,
    bumpScale: 0.12,
    roughness: 0.92,
    metalness: 0.0,
  });

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gravelTex.map,
    roughness: 0.90,
  });

  const caissonIronMat = new THREE.MeshStandardMaterial({
    color: PALETTE.ironCaisson,
    roughnessMap: ironTex.roughnessMap,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.04,
    metalness: 0.78,
    roughness: 0.46,
  });

  const eiffelIronMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.50,
  });

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: limestoneTex.map,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.85,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xb7b0a2,
    map: limestoneTex.map,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.88,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.steelBright,
    metalness: 0.90,
    roughness: 0.22,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brass,
    metalness: 0.85,
    roughness: 0.28,
  });

  // 1. Capped Underground Soil Cutaway Block (extends deep to -25m so zero sky peeks below!)
  const backSoil = new THREE.Mesh(new THREE.BoxGeometry(24, 25, 5.2), soilMat);
  backSoil.position.set(0, -12.5, -3.2);
  backSoil.receiveShadow = true;
  root.add(backSoil);

  const leftSoil = new THREE.Mesh(new THREE.BoxGeometry(8.2, 25, 2.2), soilMat);
  leftSoil.position.set(-7.9, -12.5, -0.1);
  leftSoil.receiveShadow = true;
  root.add(leftSoil);

  const rightSoil = new THREE.Mesh(new THREE.BoxGeometry(8.2, 25, 2.2), soilMat);
  rightSoil.position.set(7.9, -12.5, -0.1);
  rightSoil.receiveShadow = true;
  root.add(rightSoil);

  const deepFloorSoil = new THREE.Mesh(new THREE.BoxGeometry(10, 9.5, 2.4), soilMat);
  deepFloorSoil.position.set(0, -20.2, -0.1);
  deepFloorSoil.receiveShadow = true;
  root.add(deepFloorSoil);

  // Top Champ de Mars ground cap & riverbank embankment
  const topGround = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.45, 7.6), gravelMat);
  topGround.position.set(3.25, 0.22, -2.0);
  topGround.receiveShadow = true;
  root.add(topGround);

  // Seine water table on left side (x in [-11, -4.4], y = -2.2)
  const waterMat = createSeineWaterMaterial();
  const seineSurface = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.6), waterMat);
  seineSurface.rotation.x = -Math.PI / 2;
  seineSurface.position.set(-7.6, -1.8, -2.0);
  root.add(seineSurface);

  // Translucent groundwater seepage band in cutaway soil (-1.8 to -15m on left)
  const gwMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b7694,
    transparent: true,
    opacity: 0.34,
    roughness: 0.2,
    depthWrite: false,
  });
  const gwPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 13.2), gwMat);
  gwPlane.position.set(-7.5, -8.4, 1.06);
  root.add(gwPlane);

  // 2. Pneumatic Iron Caisson Bell (depth -15m to -11.4m, cutaway front open to camera)
  const caissonGroup = new THREE.Group();
  caissonGroup.position.set(0, -13.2, 0.15);
  root.add(caissonGroup);

  // Caisson roof plate + tapered cutting-edge side walls + back wall
  const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.42, 4.0), caissonIronMat);
  roofPlate.position.y = 1.65;
  roofPlate.castShadow = true;
  roofPlate.receiveShadow = true;
  caissonGroup.add(roofPlate);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.3, 0.32), caissonIronMat);
  backWall.position.set(0, 0, -1.75);
  backWall.receiveShadow = true;
  caissonGroup.add(backWall);

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.5, 3.8), caissonIronMat);
    sideWall.position.set(sx * 3.7, -0.05, 0);
    sideWall.castShadow = true;
    caissonGroup.add(sideWall);

    // Beveled cutting shoe at bottom (-15m)
    const cutter = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 4), steelMat);
    cutter.rotation.z = Math.PI;
    cutter.rotation.y = Math.PI / 4;
    cutter.position.set(sx * 3.7, -2.02, 0);
    caissonGroup.add(cutter);
  }

  // Interior work chamber warm practical lanterns (prevents unlit flat cutaway!)
  const chamberLight = new THREE.PointLight("#FFB354", 12, 11, 1.4);
  chamberLight.position.set(0, 0.55, 0.6);
  caissonGroup.add(chamberLight);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4aa,
    emissive: new THREE.Color("#FF9E38"),
    emissiveIntensity: 2.2,
  });
  for (const lx of [-1.7, 1.7]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lanternMat);
    lamp.position.set(lx, 1.25, -0.35);
    caissonGroup.add(lamp);
  }

  // Instanced rivets along caisson roof & side flanges
  const rivetPts = [];
  for (let x = -3.4; x <= 3.41; x += 0.45) {
    rivetPts.push({ pos: new THREE.Vector3(x, 1.65, 2.02), normal: new THREE.Vector3(0, 0, 1), radius: 0.065 });
  }
  for (let y = -1.5; y <= 1.5; y += 0.45) {
    rivetPts.push({ pos: new THREE.Vector3(-3.7, y, 1.92), normal: new THREE.Vector3(0, 0, 1), radius: 0.06 });
    rivetPts.push({ pos: new THREE.Vector3(3.7, y, 1.92), normal: new THREE.Vector3(0, 0, 1), radius: 0.06 });
  }
  caissonGroup.add(buildInstancedRivets(rivetPts, steelMat));

  // Twin vertical pressurized airlock chimneys rising to surface
  for (const ax of [-1.85, 1.85]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 12.6, 16), caissonIronMat);
    shaft.position.set(ax, 8.1, -0.55);
    shaft.castShadow = true;
    caissonGroup.add(shaft);

    // Flanged ring joints every 2.2m
    for (let fy = 2.6; fy <= 13.4; fy += 2.2) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 16), steelMat);
      flange.position.set(ax, fy, -0.55);
      caissonGroup.add(flange);
    }

    // Top pressurized airlock bell & brass pressure gauge
    const lockBell = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.52, 1.15, 16), caissonIronMat);
    lockBell.position.set(ax, 14.4, -0.55);
    caissonGroup.add(lockBell);

    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16), brassMat);
    valve.position.set(ax, 14.45, 0.14);
    caissonGroup.add(valve);
  }

  // 3. Concrete & Masonry Foundation Core (-11.3m to 0.0m)
  const concreteCore = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11.2, 3.4), concreteMat);
  concreteCore.position.set(0, -5.8, -0.35);
  concreteCore.receiveShadow = true;
  root.add(concreteCore);

  // 4. Inclined 54-degree Masonry Pier Pedestal, Cast-Iron Shoe (Sabot) & Twin 800-Ton Hydraulic Jacks
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.8, 3.8), limestoneMat);
  pedestal.position.set(0.1, 1.35, -0.2);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  // Inclined masonry wedge seated flush into pedestal at 54 degrees from horizontal
  const inclinePivot = new THREE.Group();
  inclinePivot.position.set(0.35, 2.05, -0.2);
  inclinePivot.rotation.z = -((90 - 54) * Math.PI) / 180; // 54 deg inclination
  root.add(inclinePivot);

  const stoneWedge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 3.3), limestoneMat);
  stoneWedge.position.y = 0.22;
  stoneWedge.castShadow = true;
  inclinePivot.add(stoneWedge);

  // Twin 800-ton hydraulic jack cylinders seated on stone wedge
  const jackPistons = [];
  for (const jx of [-1.15, 1.15]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.95, 16), caissonIronMat);
    cyl.position.set(jx, 1.38, 0.1);
    cyl.castShadow = true;
    inclinePivot.add(cyl);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 16), brassMat);
    collar.position.set(jx, 1.84, 0.1);
    inclinePivot.add(collar);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.05, 16), steelMat);
    piston.position.set(jx, 2.15, 0.1);
    inclinePivot.add(piston);
    jackPistons.push(piston);
  }

  // Cast-iron sabot & lower section of inclined Eiffel lattice leg lifted by jacks
  const sabotGroup = new THREE.Group();
  sabotGroup.position.set(0, 2.45, 0.1);
  inclinePivot.add(sabotGroup);

  const sabotBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.52, 2.6), caissonIronMat);
  sabotBase.castShadow = true;
  sabotGroup.add(sabotBase);

  // Lower Eiffel iron leg stub with open X-bracing
  const stubStruts = [];
  const c0 = [
    new THREE.Vector3(-1.4, 0.26, -1.0),
    new THREE.Vector3(1.4, 0.26, -1.0),
    new THREE.Vector3(1.4, 0.26, 1.0),
    new THREE.Vector3(-1.4, 0.26, 1.0),
  ];
  const c1 = [
    new THREE.Vector3(-1.25, 3.8, -0.9),
    new THREE.Vector3(1.25, 3.8, -0.9),
    new THREE.Vector3(1.25, 3.8, 0.9),
    new THREE.Vector3(-1.25, 3.8, 0.9),
  ];
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    stubStruts.push({ a: c0[k], b: c1[k], w: 0.26 });
    stubStruts.push({ a: c0[k], b: c1[kn], w: 0.11 });
    stubStruts.push({ a: c0[kn], b: c1[k], w: 0.11 });
    stubStruts.push({ a: c1[k], b: c1[kn], w: 0.14 });
  }
  sabotGroup.add(buildInstancedStruts(stubStruts, eiffelIronMat, true, true));

  // 5. Compressed-Air Bubble Particles (deterministic)
  const rng = mulberry32(3031);
  const bubbleCount = 26;
  const bubbleGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0x9cecff, transparent: true, opacity: 0.65 });
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  const bubbleSeeds = Array.from({ length: bubbleCount }, () => ({
    x: -4.15 - rng() * 1.4,
    phase: rng(),
    z: 0.95 + rng() * 0.35,
    sc: 0.55 + rng() * 0.85,
  }));
  root.add(bubbles);

  const _bm = new THREE.Matrix4();
  const _bp = new THREE.Vector3();
  const _bq = new THREE.Quaternion();
  const _bs = new THREE.Vector3();

  function update({ concreteFill = 1.0, jackLift = 0.0, t = 0.0 } = {}) {
    waterMat.uniforms.uTime.value = t;
    const cf = clamp(concreteFill, 0.08, 1.0);
    concreteCore.scale.y = cf;
    concreteCore.position.y = -11.4 + (11.2 * cf) * 0.5;

    const jl = clamp(jackLift, 0, 1);
    const liftY = jl * 0.48;
    for (const p of jackPistons) {
      p.position.y = 2.02 + liftY;
    }
    sabotGroup.position.y = 2.38 + liftY;

    // Subtle warm lantern flicker inside pressurized chamber
    chamberLight.intensity = 11.5 + Math.sin(t * 7.2) * 0.9;

    // Animated compressed-air bubbles rising outside the caisson cutting edge
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleSeeds[i];
      const u = (b.phase + t * 0.22) % 1;
      _bp.set(b.x + Math.sin(t * 2.5 + i) * 0.14, lerp(-14.6, -2.1, u), b.z);
      _bs.setScalar(b.sc * (0.6 + 0.6 * u));
      _bm.compose(_bp, _bq, _bs);
      bubbles.setMatrixAt(i, _bm);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }

  return { root, update };
}
