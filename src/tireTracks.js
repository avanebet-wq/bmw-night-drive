import * as THREE from 'three';
import { getTerrainHeight, getTerrainNormal } from './terrain.js';

export class TireTracks {
  constructor(scene, maxSegments = 1600) {
    this.maxSegments = maxSegments;
    this.index = 0;

    // Each segment = 1 quad (2 triangles = 6 vertices)
    const vertCount = maxSegments * 6;
    this.positions = new Float32Array(vertCount * 3);
    this.alphas = new Float32Array(vertCount);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: {
        uColor: { value: new THREE.Color(0x0a0907) },
      },
      vertexShader: `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          gl_FragColor = vec4(uColor, vAlpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this._normal = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  addTrackQuad(p1, p2, width = 0.24, opacity = 0.55) {
    this._dir.subVectors(p2, p1);
    if (this._dir.lengthSq() < 0.002) return;
    this._dir.normalize();

    getTerrainNormal(p2.x, p2.z, this._normal);
    this._side.crossVectors(this._dir, this._normal).normalize().multiplyScalar(width * 0.5);

    const y1 = getTerrainHeight(p1.x, p1.z) + 0.035;
    const y2 = getTerrainHeight(p2.x, p2.z) + 0.035;

    const v0x = p1.x - this._side.x, v0y = y1, v0z = p1.z - this._side.z;
    const v1x = p1.x + this._side.x, v1y = y1, v1z = p1.z + this._side.z;
    const v2x = p2.x - this._side.x, v2y = y2, v2z = p2.z - this._side.z;
    const v3x = p2.x + this._side.x, v3y = y2, v3z = p2.z + this._side.z;

    const base = this.index * 18; // 6 verts * 3 floats
    const aBase = this.index * 6;

    // Tri 1: v0, v1, v2
    this.positions[base + 0] = v0x; this.positions[base + 1] = v0y; this.positions[base + 2] = v0z;
    this.positions[base + 3] = v1x; this.positions[base + 4] = v1y; this.positions[base + 5] = v1z;
    this.positions[base + 6] = v2x; this.positions[base + 7] = v2y; this.positions[base + 8] = v2z;

    // Tri 2: v1, v3, v2
    this.positions[base + 9] = v1x;  this.positions[base + 10] = v1y; this.positions[base + 11] = v1z;
    this.positions[base + 12] = v3x; this.positions[base + 13] = v3y; this.positions[base + 14] = v3z;
    this.positions[base + 15] = v2x; this.positions[base + 16] = v2y; this.positions[base + 17] = v2z;

    for (let i = 0; i < 6; i++) {
      this.alphas[aBase + i] = opacity;
    }

    this.index = (this.index + 1) % this.maxSegments;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }

  clear() {
    this.alphas.fill(0);
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
}
