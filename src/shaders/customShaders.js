import * as THREE from "three";

/**
 * Procedural atmospheric Paris Sky Dome with drifting deterministic clouds & sun/moon glow.
 */
export function createSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color("#2D639E") },
      uMid: { value: new THREE.Color("#6DA0D0") },
      uHorizon: { value: new THREE.Color("#CFE0EE") },
      uSunDir: { value: new THREE.Vector3(0.6, 0.5, 0.5).normalize() },
      uSunColor: { value: new THREE.Color("#FFF4DF") },
      uCloudTint: { value: new THREE.Color("#F7F9FC") },
      uCloudDensity: { value: 0.4 },
      uStorm: { value: 0.0 },
      uNight: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uCloudTint;
      uniform float uCloudDensity;
      uniform float uStorm;
      uniform float uNight;
      varying vec3 vDir;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uZenith, smoothstep(0.24, 0.88, h));

        // Sun / atmospheric Mie glow
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * (1.0 - uStorm * 0.75) * (1.0 - uNight * 0.85);
        float disc = smoothstep(0.9965, 0.9992, sunDot) * (1.0 - uStorm * 0.9) * (1.0 - uNight * 0.7);
        sky += uSunColor * (halo * 0.32 + disc * 0.9);

        // Crisp pinpoint Paris stars at night (circular, never square pixels)
        if (uNight > 0.35 && h > 0.14) {
          vec2 uvS = d.xz / max(d.y, 0.22) * 55.0;
          vec2 cell = floor(uvS);
          vec2 f = fract(uvS) - 0.5;
          float rnd = hash(cell);
          if (rnd > 0.965) {
            vec2 off = vec2(hash(cell + 13.7), hash(cell + 29.3)) - 0.5;
            float dist = length(f - off * 0.55);
            float star = smoothstep(0.11, 0.015, dist);
            sky += vec3(0.88, 0.94, 1.0) * star * smoothstep(0.35, 0.95, uNight) * smoothstep(0.14, 0.45, h) * 0.8;
          }
        }

        // Drifting layered clouds
        if (d.y > 0.03) {
          vec2 uv = d.xz / (d.y + 0.22);
          float speed = mix(0.025, 0.14, uStorm);
          vec2 shift = vec2(uTime * speed, uTime * speed * 0.22);
          float c1 = fbm(uv * 1.15 + shift);
          float c2 = fbm(uv * 2.4 - shift * 0.65);
          float cloud = smoothstep(0.56 - uCloudDensity * 0.32, 0.84 - uCloudDensity * 0.15, c1 * 0.72 + c2 * 0.28);
          cloud *= smoothstep(0.03, 0.18, d.y);
          vec3 cCol = mix(uCloudTint, uCloudTint * 0.52, uStorm * 0.55);
          sky = mix(sky, cCol, cloud * (0.68 + uStorm * 0.22));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Deterministic Seine River water shader with animated ripples and warm night reflections.
 */
export function createSeineWaterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color("#29495E") },
      uSkyColor: { value: new THREE.Color("#9EC0DE") },
      uSunDir: { value: new THREE.Vector3(0.58, 0.65, 0.4).normalize() },
      uSunColor: { value: new THREE.Color("#FFE4B8") },
      uStorm: { value: 0.0 },
      uNightGlow: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStorm;
      uniform float uNightGlow;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vWorldPos.xz * 0.55;
        float spd = mix(1.0, 2.4, uStorm);
        float w1 = sin(p.x * 2.6 + uTime * 1.4 * spd + sin(p.y * 1.8) * 0.7);
        float w2 = cos(p.y * 3.8 - uTime * 1.9 * spd + p.x * 1.1);
        float w3 = sin((p.x - p.y) * 5.2 + uTime * 2.5 * spd) * 0.5;
        vec3 n = normalize(vec3((w1 + w3) * (0.045 + uStorm * 0.04), 1.0, (w2 - w3) * (0.045 + uStorm * 0.04)));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);
        vec3 col = mix(uBaseColor, uSkyColor, clamp(fresnel * 0.78 + 0.12, 0.0, 0.92));

        // Sun specular shimmer
        vec3 halfV = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfV), 0.0), 42.0) * (1.0 - uStorm * 0.65);
        col += uSunColor * spec * 0.65;

        // Warm golden tower reflection on Seine at night
        if (uNightGlow > 0.01) {
          float xAlign = exp(-abs(vWorldPos.x) * 0.16);
          float shimmer = 0.55 + 0.45 * sin(vWorldPos.z * 2.4 - uTime * 3.2 + w1 * 2.5);
          col += vec3(1.0, 0.68, 0.28) * xAlign * shimmer * uNightGlow * 0.65;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Physical blackbody thermal cooling shader for 900C red-hot wrought-iron rivet.
 */
export function createThermalRivetMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemp: { value: 1.0 }, // 1.0 = ~900C incandescent, 0.0 = cooled dark iron
      uLightDir: { value: new THREE.Vector3(0.6, 0.7, 0.4).normalize() },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTemp;
      uniform vec3 uLightDir;
      varying vec3 vNormal;
      varying vec3 vPos;

      void main() {
        vec3 n = normalize(vNormal);
        float ndl = max(dot(n, normalize(uLightDir)), 0.0);
        vec3 coldIron = vec3(0.24, 0.16, 0.13) * (0.35 + 0.85 * ndl) + vec3(0.18, 0.14, 0.12) * pow(ndl, 14.0);

        float t = clamp(uTemp, 0.0, 1.0);
        // Slightly cooler at edges than core
        float core = clamp(t + 0.08 * sin(vPos.y * 12.0 + vPos.x * 8.0), 0.0, 1.0);
        vec3 glow = vec3(0.0);
        glow = mix(vec3(0.0), vec3(0.65, 0.08, 0.02), smoothstep(0.08, 0.40, core));
        glow = mix(glow, vec3(1.0, 0.36, 0.06), smoothstep(0.38, 0.74, core));
        glow = mix(glow, vec3(1.0, 0.90, 0.62), smoothstep(0.72, 1.0, core));

        vec3 col = mix(coldIron, coldIron * 0.45 + glow * 1.45, smoothstep(0.05, 0.95, t));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Volumetric sweeping lighthouse beacon shader for Paris night finale.
 */
export function createBeaconBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.0 },
      uColor: { value: new THREE.Color("#FFE8B5") },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float axial = pow(1.0 - vUv.y, 1.65) * smoothstep(0.0, 0.08, vUv.y);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 1.35);
        float alpha = axial * edge * uOpacity * 0.42;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
