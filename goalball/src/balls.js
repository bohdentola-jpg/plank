// Turns a ball recipe into a three.js mesh.
import * as THREE from 'three';
import { SHAPES } from './match.js';
import { FINISHES, paintSkin } from './skins.js';
import { STAR_R } from './physics.js';

const geos = {};
function geometry(shape) {
  if (geos[shape]) return geos[shape];
  if (shape === 'star') return (geos[shape] = new THREE.SphereGeometry(STAR_R, 56, 36));
  const { r, a } = SHAPES[shape] || SHAPES.round;
  const g = new THREE.SphereGeometry(1, 56, 36);
  if (shape !== 'football') g.scale(r, r, r);
  else {
    // Ellipsoid pinched towards the tips, with exact normals.
    const p = g.attributes.position, n = g.attributes.normal, E = 0.74;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i), q = Math.max(1e-4, 1 - t * t), rad = Math.hypot(p.getY(i), p.getZ(i)) || 1e-6;
      const uy = p.getY(i) / rad, uz = p.getZ(i) / rad, f = r * q ** E;
      const slope = -2 * E * t * r * q ** (E - 1) / a, l = Math.hypot(1, slope);
      p.setXYZ(i, a * t, uy * f, uz * f);
      n.setXYZ(i, -slope / l, uy / l, uz / l);
    }
  }
  return (geos[shape] = g);
}

export function skinTexture(skin, size) {
  const t = new THREE.CanvasTexture(paintSkin(skin, size));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Ball {
  constructor(env, star = false) {
    this.star = star;
    this.mat = new THREE.MeshStandardMaterial({ envMap: env });
    this.mesh = new THREE.Mesh(geometry(star ? 'star' : 'round'), this.mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  wear(skin, size = 768) {
    const f = FINISHES[skin.finish] || FINISHES.satin;
    if (this.mat.map) this.mat.map.dispose();
    this.mat.map = skinTexture(skin, size);
    this.mat.roughness = f.roughness;
    this.mat.metalness = f.metalness;
    this.mat.envMapIntensity = f.env;
    this.mat.needsUpdate = true;
    if (!this.star) this.mesh.geometry = geometry(skin.shape);
    return this;
  }
}
