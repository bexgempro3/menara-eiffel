import * as THREE from "three";
import { PALETTE } from "../palette.js";
import { clamp, lerp, mulberry32, smoothstep } from "../prng.js";
import { buildInstancedRivets } from "./trussUtils.js";
import { createThermalRivetMaterial } from "../shaders/customShaders.js";

/**
 * Hero Asset 4: Macro Hot-Riveting Junction (900C Thermal Shrinkage Clamping Rig).
 * Local scale: 1 unit = 0.1m (10 cm).
 */
export function createRivetAssembly({ ironTex }) {
  const root = new THREE.Group();
  root.name = "rivetAssembly";

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ironTex.map,
    roughnessMap: ironTex.roughnessMap,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.055,
    metalness: 0.74,
    roughness: 0.46,
  });

  const flangeMat = new THREE.MeshStandardMaterial({
    color: PALETTE.ironDark,
    roughnessMap: ironTex.roughnessMap,
    bumpMap: ironTex.bumpMap,
    bumpScale: 0.04,
    metalness: 0.78,
    roughness: 0.42,
  });

  const steelToolMat = new THREE.MeshStandardMaterial({
    color: PALETTE.steelBright,
    metalness: 0.90,
    roughness: 0.24,
  });

  const woodHandleMat = new THREE.MeshStandardMaterial({
    color: 0x735235,
    roughness: 0.82,
    metalness: 0.0,
  });

  // 1. Rear Gusset Plate (fixed) + L-angle flange + surrounding already-installed rivets
  const backPlateGroup = new THREE.Group();
  root.add(backPlateGroup);

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 0.42), plateMat);
  backPlate.position.set(0, 0, -0.26);
  backPlate.castShadow = true;
  backPlate.receiveShadow = true;
  backPlateGroup.add(backPlate);

  const topFlange = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 1.45), flangeMat);
  topFlange.position.set(0, 2.04, -0.62);
  topFlange.castShadow = true;
  backPlateGroup.add(topFlange);

  // 2. Front Gusset Plate (visibly clamps tighter onto backPlate as hot rivet cools & shrinks!)
  const frontPlateGroup = new THREE.Group();
  root.add(frontPlateGroup);

  // Front plate with central pre-punched hole framed by 4 solid quadrants (clean hole, zero clipping!)
  const holeR = 0.34;
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.55, 0.40), plateMat);
  fTop.position.set(0, 1.12, 0.26);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.55, 0.40), plateMat);
  fBot.position.set(0, -1.12, 0.26);
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.70, 0.40), plateMat);
  fLeft.position.set(-1.37, 0, 0.26);
  const fRight = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.70, 0.40), plateMat);
  fRight.position.set(1.37, 0, 0.26);
  for (const m of [fTop, fBot, fLeft, fRight]) {
    m.castShadow = true;
    m.receiveShadow = true;
    frontPlateGroup.add(m);
  }

  // Chamfered collar ring around central punched hole
  const holeRim = new THREE.Mesh(new THREE.TorusGeometry(holeR + 0.04, 0.05, 10, 24), flangeMat);
  holeRim.position.set(0, 0, 0.46);
  frontPlateGroup.add(holeRim);

  // Surrounding already-hammered dome rivets on front plate
  const installedRivets = [];
  for (const rx of [-1.75, 0, 1.75]) {
    for (const ry of [-1.28, 1.28]) {
      installedRivets.push({ pos: new THREE.Vector3(rx, ry, 0.46), normal: new THREE.Vector3(0, 0, 1), radius: 0.28 });
    }
  }
  installedRivets.push({ pos: new THREE.Vector3(-1.75, 0, 0.46), normal: new THREE.Vector3(0, 0, 1), radius: 0.28 });
  installedRivets.push({ pos: new THREE.Vector3(1.75, 0, 0.46), normal: new THREE.Vector3(0, 0, 1), radius: 0.28 });
  frontPlateGroup.add(buildInstancedRivets(installedRivets, flangeMat));

  // 3. Rear Dolly Anvil (Backing Bar holding the factory head of the hot rivet)
  const dolly = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 1.8, 18), steelToolMat);
  dolly.rotation.x = Math.PI / 2;
  dolly.position.set(0, 0, -1.62);
  root.add(dolly);

  // 4. Hero Glowing 900C Wrought-Iron Rivet (Thermal Blackbody Shader + Head Morph)
  const thermalMat = createThermalRivetMaterial();
  const rivetGroup = new THREE.Group();
  root.add(rivetGroup);

  const factoryHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), thermalMat);
  factoryHead.scale.set(1, 1, 0.62);
  factoryHead.position.z = -0.52;
  rivetGroup.add(factoryHead);

  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.25, 18), thermalMat);
  shank.rotation.x = Math.PI / 2;
  shank.position.z = 0.08;
  rivetGroup.add(shank);

  // Front tail that flattens & widens into a hemispherical dome as hammer strikes
  const tailCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.62, 18), thermalMat);
  tailCylinder.rotation.x = Math.PI / 2;
  tailCylinder.position.z = 0.72;
  rivetGroup.add(tailCylinder);

  const formedDome = new THREE.Mesh(new THREE.SphereGeometry(0.44, 20, 14), thermalMat);
  formedDome.scale.set(0.62, 0.62, 0.35);
  formedDome.position.z = 0.50;
  rivetGroup.add(formedDome);

  // Warm incandescent point light cast by the 900C rivet onto surrounding iron plates
  const heatLight = new THREE.PointLight("#FF6A1A", 14, 7.5, 1.6);
  heatLight.position.set(0, 0, 1.35);
  root.add(heatLight);

  // 5. Articulated Forged Steel Riveting Hammer (Sculpted Head + Collar + Tapered Handle)
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(2.95, -1.25, 1.55);
  root.add(hammerPivot);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.1, 16), woodHandleMat);
  handle.rotation.z = Math.PI / 3.1;
  handle.position.set(-1.35, 0.68, 0.25);
  hammerPivot.add(handle);

  // Sculpted forged steel hammer head with tapered rear peen, collar band, and concave forming die
  const hammerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.95, 24), steelToolMat);
  hammerHead.rotation.x = Math.PI / 2;
  hammerHead.position.set(-2.65, 1.25, 0.12);
  hammerHead.castShadow = true;
  hammerPivot.add(hammerHead);

  const hammerRearPeen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.32, 24), flangeMat);
  hammerRearPeen.rotation.x = Math.PI / 2;
  hammerRearPeen.position.set(-2.65, 1.25, 0.74);
  hammerPivot.add(hammerRearPeen);

  const hammerDie = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.26, 24), flangeMat);
  hammerDie.rotation.x = Math.PI / 2;
  hammerDie.position.set(-2.65, 1.25, -0.45);
  hammerPivot.add(hammerDie);

  // 6. Deterministic Spark Burst Particles on Hammer Impacts
  const rng = mulberry32(6090);
  const sparkCount = 42;
  const sparkGeo = new THREE.BoxGeometry(0.04, 0.04, 0.24);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  const sparkSeeds = Array.from({ length: sparkCount }, () => {
    const ang = rng() * Math.PI * 2;
    const spd = 2.4 + rng() * 5.2;
    return {
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd + 1.2,
      vz: 0.8 + rng() * 2.6,
      hitIdx: Math.floor(rng() * 3),
    };
  });
  root.add(sparks);

  const _sm = new THREE.Matrix4();
  const _sp = new THREE.Vector3();
  const _sq = new THREE.Quaternion();
  const _ss = new THREE.Vector3();
  const _sv = new THREE.Vector3();
  const _fwd = new THREE.Vector3(0, 0, 1);

  /**
   * Drive riveting physics cleanly from shared timeline parameters.
   * hitTimes: array of 3 exact impact timestamps relative to local shot time.
   */
  function update({
    insertProgress = 1.0, // 0->1 hot rivet slides in from back
    flattenProgress = 0.0, // 0->1 tail deforms into dome across 3 hits
    temp = 1.0, // 1.0 (900C) -> 0.08 (cooled)
    hammerSwing = 0.0, // 0 = parked back, 1 = striking rivet face
    sparkAges = [-1, -1, -1], // seconds since each of 3 impacts (<0 = inactive)
  } = {}) {
    const ins = clamp(insertProgress, 0, 1);
    const fl = clamp(flattenProgress, 0, 1);
    const tp = clamp(temp, 0, 1);

    // Thermal cooling visibly shrinks rivet & clamps frontPlate tight onto backPlate!
    const coolShrink = 1.0 - tp;
    const plateGap = lerp(0.15, 0.008, smoothstep(0.05, 0.95, coolShrink) * fl);
    frontPlateGroup.position.z = plateGap;

    rivetGroup.position.z = lerp(-1.35, 0.0, ins);
    tailCylinder.scale.set(1 + fl * 0.45, 1 + fl * 0.45, Math.max(0.05, 1 - fl * 0.85));
    tailCylinder.position.z = lerp(0.72, 0.48, fl);
    formedDome.scale.set(lerp(0.58, 1.05, fl), lerp(0.58, 1.05, fl), lerp(0.28, 0.68, fl));
    formedDome.position.z = plateGap + 0.46;

    thermalMat.uniforms.uTemp.value = tp;
    heatLight.intensity = tp * 16.0;

    // Hammer strike arc — parks cleanly to the right-back so glowing 900C rivet stays fully visible!
    const sw = clamp(hammerSwing, 0, 1);
    hammerPivot.position.x = lerp(3.45, 2.68, sw);
    hammerPivot.position.z = lerp(2.15, 1.18 + plateGap, sw);
    hammerPivot.rotation.y = lerp(-0.62, 0.0, sw);

    // Sparks flying from exact hammer hit timestamps
    for (let i = 0; i < sparkCount; i++) {
      const sd = sparkSeeds[i];
      const age = sparkAges[sd.hitIdx] ?? -1;
      if (age < 0 || age > 0.55) {
        _sm.makeScale(0, 0, 0);
      } else {
        const x = sd.vx * age;
        const y = sd.vy * age - 6.8 * age * age;
        const z = 0.65 + sd.vz * age;
        _sp.set(x, y, z);
        _sv.set(sd.vx, sd.vy - 13.6 * age, sd.vz).normalize();
        _sq.setFromUnitVectors(_fwd, _sv);
        const fade = 1.0 - age / 0.55;
        _ss.set(fade, fade, fade * 1.4);
        _sm.compose(_sp, _sq, _ss);
      }
      sparks.setMatrixAt(i, _sm);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }

  return { root, update };
}
