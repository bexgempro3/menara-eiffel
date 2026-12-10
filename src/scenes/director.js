import * as THREE from "three";
import { getLightingState, PALETTE } from "../palette.js";
import { clamp, easeInOutCubic, easeOutCubic, lerp, segT, smoothstep } from "../prng.js";
import {
  createContactShadowTexture,
  createGravelTextures,
  createHaussmannTextures,
  createLimestoneTextures,
  createProceduralEnvMap,
  createSoilStrataTextures,
  createTimberTextures,
  createWroughtIronTextures,
} from "../textures.js";
import { createSkyDomeMaterial } from "../shaders/customShaders.js";
import { createEiffelTower, eiffelProfile } from "../assets/eiffelTower.js";
import { createCaissonRig } from "../assets/caisson.js";
import { createCreeperCrane } from "../assets/creeperCrane.js";
import { createRivetAssembly } from "../assets/rivetAssembly.js";
import { createHydraulicLift } from "../assets/hydraulicLift.js";
import { createParisEnvironment } from "../assets/parisEnvironment.js";
import {
  getActiveShot,
  getRivetPhysics,
  getStormPhysics,
  LIGHTING_MARKERS,
  PREFAB_LOCK_TIMES,
  SHOTS,
} from "../timeline.js";

/**
 * Main 3D Director: manages persistent WebGL2 renderer, all 6 hero assets,
 * neutral-backdrop window.renderAsset(asset, view), and full 9-shot choreography.
 */
export function createDirector(webglCanvas, overlay) {
  const renderer = new THREE.WebGLRenderer({
    canvas: webglCanvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(webglCanvas.width, webglCanvas.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#B8CCE0", 0.003);
  scene.environment = createProceduralEnvMap(renderer);
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(42, webglCanvas.width / webglCanvas.height, 0.1, 240);

  // Lights (1 crisp shadow-casting directional key + cool hemisphere fill + warm rim)
  const keyLight = new THREE.DirectionalLight("#FFF4DF", 3.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 120;
  keyLight.shadow.camera.left = -26;
  keyLight.shadow.camera.right = 26;
  keyLight.shadow.camera.top = 36;
  keyLight.shadow.camera.bottom = -16;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight("#A8CCF0", "#6D5E4C", 0.65);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight("#DCEBFF", 0.55);
  rimLight.position.set(-22, 18, -26);
  scene.add(rimLight);

  // Procedural Paris Sky Dome
  const skyMat = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 20), skyMat);
  scene.add(skyDome);

  // Pre-allocate procedural PBR textures once
  const ironTex = createWroughtIronTextures("#7A4230", 101);
  const limestoneTex = createLimestoneTextures(202);
  const soilTex = createSoilStrataTextures(303);
  const gravelTex = createGravelTextures(404);
  const timberTex = createTimberTextures(505);
  const haussmannTex = createHaussmannTextures(606);
  const contactTex = createContactShadowTexture();

  // Mount all 6 dedicated hero/environment assets into isolated stage groups
  const stageA = new THREE.Group(); // Main Eiffel Tower + Champ de Mars + Seine + Mounted Creeper Crane
  const stageB = new THREE.Group(); // Underground Pneumatic Caisson & 800t Hydraulic Jacks Cutaway
  const stageC = new THREE.Group(); // Macro 900C Hot-Riveting Rig
  const stageD = new THREE.Group(); // Inclined-Leg Hydraulic Lift Cutaway
  const assetStudio = new THREE.Group(); // Neutral floor & backdrop for window.renderAsset
  scene.add(stageA, stageB, stageC, stageD, assetStudio);

  const eiffel = createEiffelTower({ ironTex, limestoneTex, contactTex });
  const parisEnv = createParisEnvironment({ gravelTex, limestoneTex, timberTex, ironTex, haussmannTex, contactTex });
  const crane = createCreeperCrane({ ironTex });
  crane.root.scale.setScalar(0.16); // Mounted scale on Stage A tower
  stageA.add(eiffel.root, parisEnv.root, crane.root);

  const caisson = createCaissonRig({ ironTex, limestoneTex, soilTex, gravelTex });
  stageB.add(caisson.root);

  const rivet = createRivetAssembly({ ironTex });
  stageC.add(rivet.root);

  const lift = createHydraulicLift({ ironTex });
  stageD.add(lift.root);

  // Neutral Look-Dev Asset QA backdrop floor
  const studioFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.92, metalness: 0.0 })
  );
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.y = -0.02;
  studioFloor.receiveShadow = true;
  assetStudio.add(studioFloor);
  assetStudio.visible = false;

  // Dedicated standalone crane for Asset QA at 1:1 scale
  const craneStandalone = createCreeperCrane({ ironTex });
  craneStandalone.root.visible = false;
  assetStudio.add(craneStandalone.root);

  function setStageVisibility({ a = false, b = false, c = false, d = false, studio = false }) {
    stageA.visible = a;
    stageB.visible = b;
    stageC.visible = c;
    stageD.visible = d;
    assetStudio.visible = studio;
    skyDome.visible = !studio;
  }

  function applyShadowFrustum(size, centerY = 0) {
    keyLight.shadow.camera.left = -size;
    keyLight.shadow.camera.right = size;
    keyLight.shadow.camera.top = size * 1.4;
    keyLight.shadow.camera.bottom = -size * 0.8;
    keyLight.target.position.set(0, centerY, 0);
    keyLight.shadow.camera.updateProjectionMatrix();
  }

  /**
   * Neutral-light 4-angle Asset QA viewer required for all 6 hero/foreground assets.
   */
  function renderAsset(assetName, view = "three-quarter") {
    scene.background = new THREE.Color("#CFD6DE");
    scene.fog.density = 0.0;
    keyLight.color.set("#FFF7EA");
    keyLight.intensity = 2.8;
    keyLight.position.set(18, 28, 22);
    hemiLight.color.set("#DCE8F5");
    hemiLight.groundColor.set("#8C8882");
    hemiLight.intensity = 0.85;
    rimLight.intensity = 0.7;

    setStageVisibility({ studio: true });
    craneStandalone.root.visible = false;
    eiffel.root.visible = false;
    parisEnv.root.visible = false;
    crane.root.visible = false;
    caisson.root.visible = false;
    rivet.root.visible = false;
    lift.root.visible = false;
    studioFloor.visible = true;
    studioFloor.position.y = -0.02;

    const camViews = {
      eiffelTower: {
        setup: () => {
          stageA.visible = true;
          eiffel.root.visible = true;
          eiffel.update({ buildProgress: 1.0, archProgress: 1.0, swayAmount: 0, nightTier: 0, t: 0 });
          applyShadowFrustum(20, 14);
        },
        front: { pos: [0, 14.5, 42], look: [0, 14.2, 0], fov: 44 },
        "three-quarter": { pos: [28, 16.5, 32], look: [0, 14.0, 0], fov: 44 },
        side: { pos: [42, 14.5, 0], look: [0, 14.2, 0], fov: 44 },
        detail: { pos: [8.8, 5.4, 10.5], look: [0, 5.2, 0], fov: 42 },
      },
      caisson: {
        setup: () => {
          stageB.visible = true;
          caisson.root.visible = true;
          studioFloor.visible = false;
          caisson.update({ concreteFill: 0.92, jackLift: 0.65, t: 2.5 });
          applyShadowFrustum(14, -5);
        },
        front: { pos: [0, -4.5, 27], look: [0, -5.0, 0], fov: 45 },
        "three-quarter": { pos: [14, -2.5, 24], look: [0, -5.2, 0], fov: 45 },
        side: { pos: [25, -4.0, 6], look: [0, -5.0, 0], fov: 45 },
        detail: { pos: [3.2, 3.6, 8.8], look: [0.4, 3.2, 0], fov: 40 },
      },
      creeperCrane: {
        setup: () => {
          craneStandalone.root.visible = true;
          craneStandalone.update({ jibYaw: 0.25, hoistLen: 3.2, ratchetStep: 0.3, t: 2.0 });
          studioFloor.position.y = -0.82;
          applyShadowFrustum(12, 2);
        },
        front: { pos: [0, 3.2, 17.5], look: [0, 2.4, 2.2], fov: 44 },
        "three-quarter": { pos: [12.5, 4.8, 13.5], look: [0, 2.4, 2.0], fov: 44 },
        side: { pos: [17.5, 3.2, 2.0], look: [0, 2.4, 2.0], fov: 44 },
        detail: { pos: [4.8, 2.2, 4.8], look: [0, 1.4, 0.2], fov: 40 },
      },
      rivetAssembly: {
        setup: () => {
          stageC.visible = true;
          rivet.root.visible = true;
          studioFloor.visible = false;
          rivet.update({ insertProgress: 1.0, flattenProgress: 0.55, temp: 0.88, hammerSwing: 0.15, sparkAges: [0.12, -1, -1] });
          applyShadowFrustum(6, 0);
        },
        front: { pos: [-1.2, 0.3, 7.6], look: [0.1, 0, 0], fov: 40 },
        "three-quarter": { pos: [-3.8, 1.5, 6.4], look: [0.2, 0, 0], fov: 40 },
        side: { pos: [7.5, 0.4, 1.4], look: [0, 0, 0], fov: 40 },
        detail: { pos: [-2.4, 0.7, 3.9], look: [0, 0, 0.35], fov: 36 },
      },
      hydraulicLift: {
        setup: () => {
          stageD.visible = true;
          lift.root.visible = true;
          studioFloor.visible = false;
          lift.update({ progress: 0.48 });
          applyShadowFrustum(16, 10);
        },
        front: { pos: [-1.8, 10.5, 28], look: [-2.0, 10.5, 0], fov: 46 },
        "three-quarter": { pos: [13.5, 11.5, 24], look: [-2.0, 10.2, 0], fov: 46 },
        side: { pos: [24, 10.5, 2], look: [-2.0, 10.5, 0], fov: 46 },
        detail: { pos: [1.5, 11.2, 10.8], look: [-2.2, 11.0, 0], fov: 40 },
      },
      parisEnvironment: {
        setup: () => {
          stageA.visible = true;
          parisEnv.root.visible = true;
          studioFloor.visible = false;
          parisEnv.update({ t: 4.0, storm: 0, nightGlow: 0, scaffoldAlpha: 1.0, prefabVisible: true, prefabLocks: [1, 1, 1, 0.6] });
          applyShadowFrustum(35, 2);
        },
        front: { pos: [0, 12, 34], look: [0, 2.5, 4], fov: 48 },
        "three-quarter": { pos: [24, 14, 28], look: [0, 2.5, 4], fov: 48 },
        side: { pos: [32, 10, 8], look: [0, 2.5, 8], fov: 48 },
        detail: { pos: [4.8, 3.2, 16.5], look: [0, 0.9, 11.2], fov: 44 },
      },
    };

    const spec = camViews[assetName];
    if (!spec) throw new Error(`Unknown asset for renderAsset: ${assetName}`);
    spec.setup();
    const v = spec[view] || spec["three-quarter"];
    camera.fov = v.fov;
    camera.updateProjectionMatrix();
    camera.position.set(...v.pos);
    camera.lookAt(...v.look);

    // Clear 2D HUD during neutral Asset QA
    const ctx2d = document.getElementById("hud")?.getContext("2d");
    if (ctx2d) ctx2d.clearRect(0, 0, ctx2d.canvas.width, ctx2d.canvas.height);

    renderer.render(scene, camera);
  }

  /**
   * Pure deterministic frame renderer at time t seconds.
   */
  function render(t) {
    const shot = getActiveShot(t);
    const mood = getLightingState(t, LIGHTING_MARKERS);

    // Update sky dome, fog & global lighting from mood state
    scene.background = null;
    scene.fog.color.copy(mood.fog);
    scene.fog.density = mood.fogDensity;

    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uZenith.value.copy(mood.zenith);
    skyMat.uniforms.uMid.value.copy(mood.mid);
    skyMat.uniforms.uHorizon.value.copy(mood.horizon);
    skyMat.uniforms.uSunDir.value.copy(mood.sunDir);
    skyMat.uniforms.uSunColor.value.copy(mood.sunColor);
    skyMat.uniforms.uCloudTint.value.copy(mood.cloudTint);
    skyMat.uniforms.uCloudDensity.value = mood.cloudDensity;
    skyMat.uniforms.uStorm.value = mood.storm;
    skyMat.uniforms.uNight.value = mood.night;

    keyLight.color.copy(mood.sunColor);
    keyLight.intensity = mood.sunIntensity;
    keyLight.position.copy(mood.sunDir).multiplyScalar(48);
    hemiLight.color.copy(mood.hemiSky);
    hemiLight.groundColor.copy(mood.hemiGround);
    hemiLight.intensity = mood.hemiIntensity;

    // Reset visibility defaults
    eiffel.root.visible = true;
    parisEnv.root.visible = true;
    crane.root.visible = false;
    craneStandalone.root.visible = false;
    const hudState = {};

    if (shot.id === "S1") {
      // S1: Monumental vertical dawn tilt up full 300m Eiffel Tower
      setStageVisibility({ a: true });
      applyShadowFrustum(24, 14);
      const u = easeInOutCubic(shot.u);
      const bp = smoothstep(0.0, 0.42, shot.u);
      eiffel.update({ buildProgress: lerp(0.18, 1.0, bp), archProgress: smoothstep(0.28, 0.55, shot.u), swayAmount: 0, nightTier: 0, t });
      parisEnv.update({
        t, storm: 0, nightGlow: 0,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.horizon,
        scaffoldAlpha: 0, prefabVisible: false,
      });

      camera.fov = 38;
      camera.position.set(lerp(15.5, 22.0, u), lerp(3.4, 16.5, u), lerp(24.5, 34.5, u));
      camera.lookAt(0, lerp(7.5, 14.8, u), 0);
    } else if (shot.id === "S2") {
      // S2: Levallois-Perret Prefabricated Iron Truss Modules gliding into 0.1mm lock
      setStageVisibility({ a: true });
      applyShadowFrustum(14, 2);
      eiffel.update({ buildProgress: 0.12, archProgress: 0, swayAmount: 0, nightTier: 0, t });
      const locks = PREFAB_LOCK_TIMES.map((lt) => easeOutCubic(segT(t, lt - 1.6, lt)));
      parisEnv.update({
        t, storm: 0, nightGlow: 0,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.horizon,
        scaffoldAlpha: 0.45, prefabVisible: true, prefabLocks: locks,
      });

      const u = easeInOutCubic(shot.u);
      camera.fov = 40;
      camera.position.set(lerp(-4.2, 4.4, u), lerp(2.6, 3.2, u), lerp(18.2, 17.6, u));
      camera.lookAt(0, 1.15, 11.0);
    } else if (shot.id === "S3") {
      // S3: Underground Pneumatic Caisson (-15m) & 800-Ton Hydraulic Jacks Cutaway
      setStageVisibility({ b: true });
      scene.fog.density = 0.0012;
      applyShadowFrustum(14, -4);
      const concreteFill = smoothstep(32.0, 36.6, t);
      const jackLift = easeInOutCubic(segT(t, 37.5, 43.2));
      caisson.update({ concreteFill, jackLift, t });

      // Dive down into caisson (-13m), then smoothly rise to 54-deg sabot & 800-ton jacks
      const riseU = easeInOutCubic(segT(t, 36.2, 39.2));
      const panX = lerp(-1.8, 1.4, shot.u);
      camera.fov = 42;
      camera.position.set(panX, lerp(-9.2, 3.8, riseU), lerp(18.5, 14.8, riseU));
      camera.lookAt(lerp(-0.4, 0.4, riseU), lerp(-9.8, 2.8, riseU), 0);
    } else if (shot.id === "S4") {
      // S4: 4 Inclined Piers + Timber Scaffolding + 1st Floor Belt Lock (57.6m) + Sauvestre Arches
      setStageVisibility({ a: true });
      applyShadowFrustum(18, 5);
      const buildP = lerp(0.08, 0.29, easeInOutCubic(segT(t, SHOTS.S4.start, 52.8)));
      const archP = easeOutCubic(segT(t, 54.6, 56.8));
      const scafA = 1.0 - smoothstep(52.5, 55.2, t);
      eiffel.update({ buildProgress: buildP, archProgress: archP, swayAmount: 0, nightTier: 0, t });
      parisEnv.update({
        t, storm: 0, nightGlow: 0,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.mid,
        scaffoldAlpha: scafA, prefabVisible: false,
      });

      const ang = lerp(0.52, 1.48, easeInOutCubic(shot.u));
      const rad = lerp(19.5, 17.5, shot.u);
      camera.fov = 40;
      camera.position.set(Math.sin(ang) * rad, lerp(3.4, 7.2, shot.u), Math.cos(ang) * rad);
      camera.lookAt(0, lerp(3.5, 5.4, shot.u), 0);
    } else if (shot.id === "S5") {
      // S5: Steam Creeper Crane ("Grue Grimpante") climbing rail from Floor 1 (57.6m) to Floor 2 (115.7m)
      setStageVisibility({ a: true });
      applyShadowFrustum(18, 9);
      const climbU = easeInOutCubic(shot.u);
      const craneY = lerp(6.0, 11.2, climbU);
      const prof = eiffelProfile(craneY);
      const buildP = lerp(0.29, 0.54, climbU);
      eiffel.update({ buildProgress: buildP, archProgress: 1.0, swayAmount: 0, nightTier: 0, t });
      parisEnv.update({
        t, storm: 0, nightGlow: 0,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.mid,
        scaffoldAlpha: 0, prefabVisible: false,
      });

      crane.root.visible = true;
      crane.root.scale.setScalar(0.26);
      const cx = prof.outer + 0.22;
      crane.root.position.set(cx, craneY, cx);
      crane.root.rotation.set(0, Math.PI * 0.25, 0);
      crane.update({
        jibYaw: Math.sin(shot.u * Math.PI * 1.4) * 0.35,
        hoistLen: lerp(5.0, 2.2, smoothstep(0.15, 0.85, shot.u)),
        ratchetStep: climbU * 5.0,
        t,
      });
      hudState.craneY = craneY + 0.5;

      camera.fov = 40;
      camera.position.set(cx + 6.4, craneY + 1.5, cx + 8.0);
      camera.lookAt(cx * 0.72, craneY + 0.7, cx * 0.72);
    } else if (shot.id === "S6") {
      // S6: Macro 900C Hot-Riveting & Thermal Shrinkage Clamping
      setStageVisibility({ c: true });
      scene.fog.density = 0.001;
      applyShadowFrustum(6, 0);
      const rp = getRivetPhysics(t);
      rivet.update(rp);
      hudState.rivetTemp = rp.temp;

      // Locked telephoto macro from left-3/4 angle so glowing 900C rivet & clamping gap stay hero!
      let punch = 0;
      for (const age of rp.sparkAges) {
        if (age >= 0 && age < 0.16) punch += (1 - age / 0.16) * 0.14;
      }
      camera.fov = 35;
      const drift = Math.sin(shot.u * Math.PI) * 0.45;
      camera.position.set(-2.95 - drift, 0.72 + punch * 0.35, 5.8 - punch);
      camera.lookAt(0.15, 0.05, 0.25);
    } else if (shot.id === "S7") {
      // S7 (Signature Shot): Full Tower Storm Wind Simulation & Koechlin Exponential Curve Physics
      setStageVisibility({ a: true });
      applyShadowFrustum(26, 15);
      const sp = getStormPhysics(t);
      eiffel.update({ buildProgress: 1.0, archProgress: 1.0, swayAmount: sp.swayAmount, nightTier: 0, t });
      parisEnv.update({
        t, storm: mood.storm, nightGlow: 0,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.mid,
        scaffoldAlpha: 0, prefabVisible: false,
      });

      const u = easeInOutCubic(shot.u);
      camera.fov = 38;
      camera.position.set(lerp(-3.0, 2.5, u), lerp(14.5, 16.0, u), lerp(44.0, 39.5, u));
      camera.lookAt(0, 14.5, 0);
    } else if (shot.id === "S8") {
      // S8: Dusk Cutaway Hydraulic Lift climbing curved inclined Eiffel leg
      setStageVisibility({ d: true });
      scene.fog.density = 0.0015;
      applyShadowFrustum(18, 10);
      const liftU = lerp(0.14, 0.84, easeInOutCubic(shot.u));
      lift.update({ progress: liftU });
      const cabinPt = lift.trackPoint(liftU);
      hudState.liftCabinPos = cabinPt.clone().add(new THREE.Vector3(0, 2.4, 0));
      hudState.liftAngleRad = lift.trackAngle(liftU);

      camera.fov = 42;
      camera.position.set(cabinPt.x + 4.8, cabinPt.y + 3.2, 15.8);
      camera.lookAt(cabinPt.x + 0.2, cabinPt.y + 2.2, 0);
    } else {
      // S9: Finale — 0.8s Twilight Breath -> 4-Tier Paris Night Illumination -> Sweeping Lighthouse Beacon
      setStageVisibility({ a: true });
      applyShadowFrustum(26, 15);
      const nightTier = smoothstep(112.2, 116.8, t);
      eiffel.update({ buildProgress: 1.0, archProgress: 1.0, swayAmount: 0, nightTier, t });
      parisEnv.update({
        t, storm: 0, nightGlow: nightTier,
        sunDir: mood.sunDir, sunColor: mood.sunColor, skyColor: mood.horizon,
        scaffoldAlpha: 0, prefabVisible: false,
      });

      const u = easeInOutCubic(shot.u);
      camera.fov = 40;
      // Smooth majestic pullback framing entire 300m glowing Eiffel Tower + Seine night reflection cleanly below title
      camera.position.set(lerp(6.5, 13.5, u), lerp(20.5, 13.5, u), lerp(26.0, 52.0, u));
      camera.lookAt(0, lerp(19.5, 15.8, u), 0);
    }

    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (overlay) overlay.render(t, shot, camera, hudState);
  }

  return { render, renderAsset };
}
