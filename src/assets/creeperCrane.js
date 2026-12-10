import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp, mulberry32 } from "../prng.js";
import { buildInstancedRivets, buildInstancedStruts } from "./trussUtils.js";

/**
 * Hero Asset 3: Steam-Powered Creeper Crane ("Grue Grimpante") riding inclined Eiffel elevator rails.
 * Local scale: 1 unit = 1m (scaled to 0.1 when mounted on Stage A tower).
 */
export function createCreeperCrane({ ironTex }) {
  const root = new THREE.Group();
  root.name = "creeperCrane";

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x5c3427,
    roughnessMap: ironTex.roughnessMap,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.03,
    metalness: 0.76,
    roughness: 0.46,
  });

  const girderMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.48,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.steelBright,
    metalness: 0.88,
    roughness: 0.28,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brass,
    metalness: 0.86,
    roughness: 0.25,
  });

  const boilerMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b2c,
    metalness: 0.72,
    roughness: 0.42,
  });

  // 1. Inclined Rail Bogie Carriage + Flanged Wheels + Ratcheting Climb Pawls
  const bogie = new THREE.Group();
  root.add(bogie);

  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 3.2), frameMat);
  deckBase.castShadow = true;
  deckBase.receiveShadow = true;
  bogie.add(deckBase);

  // Side steel cheeks & flanged rail wheels
  for (const sx of [-1.15, 1.15]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 3.4), frameMat);
    cheek.position.set(sx, -0.26, 0);
    bogie.add(cheek);

    for (const sz of [-1.15, 1.15]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 16), steelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, -0.52, sz);
      bogie.add(wheel);

      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 16), steelMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(sx * 0.92, -0.52, sz);
      bogie.add(flange);
    }
  }

  // Ratchet climbing pawl lever
  const pawl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.22), brassMat);
  pawl.position.set(0, -0.45, -1.45);
  bogie.add(pawl);

  // Rivets along bogie side frame
  const rivets = [];
  for (let z = -1.4; z <= 1.41; z += 0.4) {
    rivets.push({ pos: new THREE.Vector3(1.25, -0.22, z), normal: new THREE.Vector3(1, 0, 0), radius: 0.045 });
    rivets.push({ pos: new THREE.Vector3(-1.25, -0.22, z), normal: new THREE.Vector3(-1, 0, 0), radius: 0.045 });
  }
  bogie.add(buildInstancedRivets(rivets, steelMat));

  // 2. Steam Boiler, Brass Pressure Dome, Smokestack & Winch Drum
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.60, 1.85, 18), boilerMat);
  boiler.position.set(-0.55, 1.08, -0.72);
  boiler.castShadow = true;
  bogie.add(boiler);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), brassMat);
  dome.position.set(-0.55, 2.02, -0.72);
  bogie.add(dome);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.35, 12), boilerMat);
  stack.position.set(-0.55, 2.55, -0.95);
  bogie.add(stack);

  // Winch drum with axle
  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 16), steelMat);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0.45, 0.58, -0.35);
  bogie.add(winchDrum);

  // 3. Pivoting Lattice A-Frame Mast & Jib Boom
  const jibPivot = new THREE.Group();
  jibPivot.position.set(0.15, 0.25, 0.72);
  root.add(jibPivot);

  // Turntable slewing ring
  const slewRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.24, 18), steelMat);
  slewRing.position.y = 0.06;
  jibPivot.add(slewRing);

  // Lattice mast & inclined boom built from open struts
  const mastStruts = [];
  const mBase = [
    new THREE.Vector3(-0.45, 0.18, -0.45),
    new THREE.Vector3(0.45, 0.18, -0.45),
    new THREE.Vector3(0.45, 0.18, 0.45),
    new THREE.Vector3(-0.45, 0.18, 0.45),
  ];
  const mTop = new THREE.Vector3(0, 4.4, -0.15);
  const boomTip = new THREE.Vector3(0, 5.8, 5.4);

  for (let k = 0; k < 4; k++) {
    mastStruts.push({ a: mBase[k], b: mTop, w: 0.12 });
    mastStruts.push({ a: mBase[k], b: mBase[(k + 1) % 4], w: 0.10 });
  }

  // Open lattice jib boom (6 segmented truss bays from base to tip)
  const boomBays = 6;
  const bStartL = new THREE.Vector3(-0.34, 0.48, 0.32);
  const bStartR = new THREE.Vector3(0.34, 0.48, 0.32);
  const bEndL = new THREE.Vector3(-0.18, 5.8, 5.4);
  const bEndR = new THREE.Vector3(0.18, 5.8, 5.4);
  const bStartTop = new THREE.Vector3(0, 0.92, 0.25);
  const bEndTop = new THREE.Vector3(0, 6.08, 5.3);

  mastStruts.push({ a: bStartL, b: bEndL, w: 0.11 });
  mastStruts.push({ a: bStartR, b: bEndR, w: 0.11 });
  mastStruts.push({ a: bStartTop, b: bEndTop, w: 0.095 });

  for (let i = 0; i < boomBays; i++) {
    const u0 = i / boomBays;
    const u1 = (i + 1) / boomBays;
    const l0 = bStartL.clone().lerp(bEndL, u0);
    const l1 = bStartL.clone().lerp(bEndL, u1);
    const r0 = bStartR.clone().lerp(bEndR, u0);
    const r1 = bStartR.clone().lerp(bEndR, u1);
    const t0 = bStartTop.clone().lerp(bEndTop, u0);
    const t1 = bStartTop.clone().lerp(bEndTop, u1);
    mastStruts.push({ a: l0, b: r1, w: 0.055 });
    mastStruts.push({ a: r0, b: l1, w: 0.055 });
    mastStruts.push({ a: l0, b: t1, w: 0.05 });
    mastStruts.push({ a: r0, b: t1, w: 0.05 });
    mastStruts.push({ a: l1, b: r1, w: 0.055 });
  }
  // Tie-back tension rod from mast apex to jib tip
  mastStruts.push({ a: mTop, b: bEndTop, w: 0.065 });
  jibPivot.add(buildInstancedStruts(mastStruts, frameMat, true, true));

  // Tip sheave pulley wheel
  const tipPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16), brassMat);
  tipPulley.rotation.z = Math.PI / 2;
  tipPulley.position.set(0, 5.65, 5.35);
  jibPivot.add(tipPulley);

  // 4. Hoist Cable, Hook Block & Suspended Prefabricated Lattice Girder Payload
  const cablePivot = new THREE.Group();
  cablePivot.position.set(0, 5.65, 5.35);
  jibPivot.add(cablePivot);

  const cableGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 8);
  cableGeo.translate(0, -0.5, 0);
  const cableMesh = new THREE.Mesh(cableGeo, steelMat);
  cablePivot.add(cableMesh);

  const hookGroup = new THREE.Group();
  cablePivot.add(hookGroup);

  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.24), steelMat);
  hookGroup.add(hookBlock);

  // Suspended prefabricated wrought-iron lattice girder module (3-tier detail!)
  const payloadStruts = [];
  const pLen = 3.8;
  const pH = 0.56;
  const pW = 0.46;
  const cornersA = [
    new THREE.Vector3(-pLen / 2, -0.65, -pW / 2),
    new THREE.Vector3(-pLen / 2, -0.65, pW / 2),
    new THREE.Vector3(-pLen / 2, -0.65 - pH, pW / 2),
    new THREE.Vector3(-pLen / 2, -0.65 - pH, -pW / 2),
  ];
  const cornersB = cornersA.map((v) => v.clone().setX(pLen / 2));
  for (let k = 0; k < 4; k++) {
    payloadStruts.push({ a: cornersA[k], b: cornersB[k], w: 0.085 });
  }
  const pBays = 6;
  for (let i = 0; i < pBays; i++) {
    const u0 = i / pBays;
    const u1 = (i + 1) / pBays;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      const a0 = cornersA[k].clone().lerp(cornersB[k], u0);
      const a1 = cornersA[k].clone().lerp(cornersB[k], u1);
      const b0 = cornersA[kn].clone().lerp(cornersB[kn], u0);
      const b1 = cornersA[kn].clone().lerp(cornersB[kn], u1);
      payloadStruts.push({ a: a0, b: b1, w: 0.04 });
      payloadStruts.push({ a: b0, b: a1, w: 0.04 });
    }
  }
  // Sling cables from hook to girder
  payloadStruts.push({ a: new THREE.Vector3(0, -0.18, 0), b: new THREE.Vector3(-1.1, -0.65, 0), w: 0.025 });
  payloadStruts.push({ a: new THREE.Vector3(0, -0.18, 0), b: new THREE.Vector3(1.1, -0.65, 0), w: 0.025 });
  hookGroup.add(buildInstancedStruts(payloadStruts, girderMat, true, true));

  // 5. Deterministic Rising Steam Puffs from Boiler Stack
  const rng = mulberry32(4112);
  const puffCount = 14;
  const puffGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const puffMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f5,
    transparent: true,
    opacity: 0.55,
    roughness: 1.0,
    depthWrite: false,
  });
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  const puffSeeds = Array.from({ length: puffCount }, () => ({
    phase: rng(),
    driftX: (rng() - 0.3) * 0.65,
    driftZ: (rng() - 0.5) * 0.4,
  }));
  bogie.add(puffs);

  const _pm = new THREE.Matrix4();
  const _pp = new THREE.Vector3();
  const _pq = new THREE.Quaternion();
  const _ps = new THREE.Vector3();

  function update({ jibYaw = 0.0, hoistLen = 3.2, ratchetStep = 0.0, t = 0.0 } = {}) {
    jibPivot.rotation.y = jibYaw;
    const hLen = clamp(hoistLen, 1.2, 7.5);
    cableMesh.scale.y = hLen;
    hookGroup.position.y = -hLen;
    // Gentle pendulum sway of suspended heavy girder
    cablePivot.rotation.z = Math.sin(t * 1.45) * 0.045;
    cablePivot.rotation.x = Math.cos(t * 1.15) * 0.025;
    winchDrum.rotation.x = hLen * 2.4;
    tipPulley.rotation.x = -hLen * 3.1;
    pawl.rotation.x = Math.sin(ratchetStep * Math.PI * 2) * 0.35;

    for (let i = 0; i < puffCount; i++) {
      const s = puffSeeds[i];
      const u = (s.phase + t * 0.42) % 1;
      _pp.set(-0.55 + s.driftX * u * 2.2, 3.25 + u * 2.4, -0.95 + s.driftZ * u * 1.5);
      _ps.setScalar((0.5 + u * 1.65) * (1 - u * 0.35));
      _pm.compose(_pp, _pq, _ps);
      puffs.setMatrixAt(i, _pm);
    }
    puffs.instanceMatrix.needsUpdate = true;
  }

  return { root, update };
}
