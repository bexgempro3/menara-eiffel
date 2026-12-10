import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp } from "../prng.js";
import { buildInstancedStruts } from "./trussUtils.js";

/**
 * Hero Asset 5: Inclined-Leg Hydraulic Elevator Cutaway (Otis / Roux-Combaluzier 1889).
 * Shows curved rail guide inside inclined Eiffel pier + gimbal-leveled double-deck cabin + hydraulic piston.
 * Local scale: 1 unit = 1m, total track height ~22m.
 */
export function createHydraulicLift({ ironTex }) {
  const root = new THREE.Group();
  root.name = "hydraulicLift";

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.48,
  });

  const railSteelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.steelBright,
    metalness: 0.90,
    roughness: 0.22,
  });

  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a24,
    roughness: 0.44,
    metalness: 0.08,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brass,
    metalness: 0.88,
    roughness: 0.24,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
    metalness: 0.1,
  });

  // Curved path of the inclined leg (slope increases from ~54 deg at bottom to ~75 deg at top)
  function trackPoint(u) {
    const t = clamp(u, 0, 1);
    const y = lerp(0, 21.0, t);
    // Exponential horizontal curve matching Eiffel leg curvature
    const x = -5.4 + 4.8 * (1 - Math.pow(1 - t, 1.55));
    return new THREE.Vector3(x, y, 0);
  }

  function trackAngle(u) {
    const p0 = trackPoint(Math.max(0, u - 0.01));
    const p1 = trackPoint(Math.min(1, u + 0.01));
    return Math.atan2(p1.y - p0.y, p1.x - p0.x); // angle from +X
  }

  // 1. Cutaway Open Eiffel Leg Lattice Framing the Elevator Shaft (Front face open to camera)
  const segs = 16;
  const shaftStruts = [];
  const railStruts = [];

  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const p0 = trackPoint(u0);
    const p1 = trackPoint(u1);

    // 4 chords of the inclined pier cutaway (back 2 full, front 2 framed cleanly outside cabin corridor)
    const offsets = [
      new THREE.Vector3(-2.6, 0, -2.2),
      new THREE.Vector3(2.6, 0, -2.2),
      new THREE.Vector3(2.8, 0, 1.6),
      new THREE.Vector3(-2.8, 0, 1.6),
    ];
    for (let k = 0; k < 4; k++) {
      shaftStruts.push({ a: p0.clone().add(offsets[k]), b: p1.clone().add(offsets[k]), w: 0.28 });
    }
    // Back face + left/right side face X-bracing (front face open for crystal-clear cutaway view)
    for (const [k, kn] of [
      [0, 1],
      [1, 2],
      [3, 0],
    ]) {
      const a0 = p0.clone().add(offsets[k]);
      const a1 = p1.clone().add(offsets[k]);
      const b0 = p0.clone().add(offsets[kn]);
      const b1 = p1.clone().add(offsets[kn]);
      shaftStruts.push({ a: a0, b: b1, w: 0.11 });
      shaftStruts.push({ a: b0, b: a1, w: 0.11 });
      shaftStruts.push({ a: a1, b: b1, w: 0.13 });
    }

    // Twin curved steel elevator guide rails seated cleanly UNDER the bogie wheels (zero cabin clipping!)
    for (const rz of [-0.95, 0.95]) {
      railStruts.push({
        a: new THREE.Vector3(p0.x + 1.05, p0.y - 0.55, rz),
        b: new THREE.Vector3(p1.x + 1.05, p1.y - 0.55, rz),
        w: 0.14,
      });
    }
    // Cross sleeper ties under rails
    railStruts.push({
      a: new THREE.Vector3(p0.x + 1.15, p0.y - 0.65, -1.1),
      b: new THREE.Vector3(p0.x + 1.15, p0.y - 0.65, 1.1),
      w: 0.09,
    });
  }
  root.add(buildInstancedStruts(shaftStruts, ironMat, true, true));
  root.add(buildInstancedStruts(railStruts, railSteelMat, false, true));

  // 2. Top Sheave Pulley & Basement Hydraulic Cylinder + Moving Piston
  const topPt = trackPoint(1.0);
  const topPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.34, 24), brassMat);
  topPulley.rotation.x = Math.PI / 2;
  topPulley.position.set(topPt.x - 0.4, topPt.y + 0.5, 0);
  root.add(topPulley);

  const botPt = trackPoint(0.0);
  const hydCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 5.2, 18), ironMat);
  hydCyl.position.set(botPt.x + 2.4, 2.6, -1.25);
  root.add(hydCyl);

  const hydCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.28, 18), brassMat);
  hydCollar.position.set(botPt.x + 2.4, 5.2, -1.25);
  root.add(hydCollar);

  const hydPiston = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 5.0, 16), railSteelMat);
  hydPiston.position.set(botPt.x + 2.4, 6.2, -1.25);
  root.add(hydPiston);

  // 3. Wheeled Bogie Frame (tilts along curved rail) + Gimbal-Leveled Double-Deck Cabin (stays strictly 0 deg!)
  const bogieGroup = new THREE.Group();
  root.add(bogieGroup);

  const bogieChassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, 2.1), ironMat);
  bogieChassis.position.set(0, -0.22, 0);
  bogieGroup.add(bogieChassis);

  for (const bx of [-1.25, 1.25]) {
    for (const bz of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 14), railSteelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(bx, -0.32, bz);
      bogieGroup.add(wheel);
    }
  }

  // Articulated gimbal leveling pivot mounted on bogie
  const cabinGimbal = new THREE.Group();
  cabinGimbal.position.set(0, 0.45, 0);
  bogieGroup.add(cabinGimbal);

  // Brass gimbal hinge pins
  const gimbalPin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.35, 14), brassMat);
  gimbalPin.rotation.x = Math.PI / 2;
  cabinGimbal.add(gimbalPin);

  // Ornate 1889 double-deck mahogany & brass cabin
  const floor1 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 2.0), mahoganyMat);
  floor1.position.y = 0.25;
  cabinGimbal.add(floor1);

  const floor2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 2.0), mahoganyMat);
  floor2.position.y = 2.15;
  cabinGimbal.add(floor2);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.24, 2.15), brassMat);
  roof.position.y = 4.05;
  cabinGimbal.add(roof);

  // Brass roof haul-cable anchor shackle (locks cable physically to cabin roof)
  const shackle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.32, 12), brassMat);
  shackle.position.y = 4.24;
  cabinGimbal.add(shackle);

  // Corner brass mullions & glazed walls
  for (const cx of [-1.26, 1.26]) {
    for (const cz of [-0.92, 0.92]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 10), brassMat);
      post.position.set(cx, 2.15, cz);
      cabinGimbal.add(post);
    }
  }
  const glassCore = new THREE.Mesh(new THREE.BoxGeometry(2.46, 3.55, 1.78), glassMat);
  glassCore.position.y = 2.15;
  cabinGimbal.add(glassCore);

  // Warm interior cabin glow light
  const cabinLight = new THREE.PointLight("#FFBC66", 10, 9, 1.5);
  cabinLight.position.set(0, 2.4, 0.2);
  cabinGimbal.add(cabinLight);

  // Dynamic haul cable connecting cabin top to top sheave pulley
  const haulCableGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
  const haulCable = new THREE.Mesh(haulCableGeo, railSteelMat);
  root.add(haulCable);

  const _cA = new THREE.Vector3();
  const _cB = new THREE.Vector3();
  const _cDir = new THREE.Vector3();
  const _cMid = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  function update({ progress = 0.45 } = {}) {
    const u = clamp(progress, 0.08, 0.88);
    const pt = trackPoint(u);
    const ang = trackAngle(u); // radians from +X

    // Seat bogie squarely on top of the offset guide rails
    bogieGroup.position.set(pt.x + 0.55, pt.y - 0.15, 0);
    bogieGroup.rotation.z = ang;
    // Gimbal counter-rotates exactly -ang so cabin floor remains strictly horizontal!
    cabinGimbal.rotation.z = -ang;

    // Pulley rotation & hydraulic piston stroke driven by travel distance
    const dist = u * 23.0;
    topPulley.rotation.z = -dist / 0.85;
    hydPiston.position.y = lerp(4.8, 8.6, u);

    // Update haul cable locked directly into brass roof anchor shackle
    const roofWorld = new THREE.Vector3(0, 4.28, 0);
    cabinGimbal.updateMatrixWorld(true);
    cabinGimbal.localToWorld(roofWorld);
    _cA.copy(roofWorld);
    _cB.set(topPt.x - 0.4, topPt.y + 0.5, 0);
    _cDir.subVectors(_cB, _cA);
    const len = _cDir.length();
    _cMid.addVectors(_cA, _cB).multiplyScalar(0.5);
    haulCable.position.copy(_cMid);
    haulCable.scale.set(1, len, 1);
    haulCable.quaternion.setFromUnitVectors(_up, _cDir.normalize());
  }

  return { root, update, trackPoint, trackAngle };
}
