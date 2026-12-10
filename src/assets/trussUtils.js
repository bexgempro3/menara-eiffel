import * as THREE from "three";

const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

/**
 * Compute transform matrix aligning a unit Y-cylinder/box from point a to b.
 */
export function computeStrutMatrix(a, b, thicknessX, thicknessZ = thicknessX, out = new THREE.Matrix4()) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-5) {
    out.makeScale(0, 0, 0);
    return out;
  }
  _mid.addVectors(a, b).multiplyScalar(0.5);
  _dir.normalize();
  _quat.setFromUnitVectors(_up, _dir);
  _scale.set(thicknessX, len, thicknessZ);
  out.compose(_mid, _quat, _scale);
  return out;
}

/**
 * Create a single InstancedMesh of rectangular structural struts from an array of { a, b, w, d? }.
 */
export function buildInstancedStruts(struts, material, castShadow = true, receiveShadow = true) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, struts.length));
  const m = new THREE.Matrix4();
  for (let i = 0; i < struts.length; i++) {
    const s = struts[i];
    computeStrutMatrix(s.a, s.b, s.w, s.d ?? s.w, m);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Create instanced hemispherical rivet heads at given { pos, normal, radius }.
 */
export function buildInstancedRivets(rivets, material) {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, rivets.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  for (let i = 0; i < rivets.length; i++) {
    const r = rivets[i];
    q.setFromUnitVectors(_up, r.normal || _up);
    sc.set(r.radius, r.radius * 0.58, r.radius);
    m.compose(r.pos, q, sc);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
