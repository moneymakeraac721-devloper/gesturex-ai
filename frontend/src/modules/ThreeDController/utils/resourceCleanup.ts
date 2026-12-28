import * as THREE from 'three';
import type { LoadedModelBundle } from '../types';

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'bumpMap',
  'alphaMap',
  'envMap',
] as const;

export function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  const list = Array.isArray(material) ? material : [material];
  for (const mat of list) {
    const rec = mat as unknown as Record<string, unknown>;
    for (const key of TEXTURE_KEYS) {
      const tex = rec[key];
      if (tex instanceof THREE.Texture) {
        tex.dispose();
      }
    }
    mat.dispose();
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      disposeMaterial(mesh.material);
    }
  });
}

export function disposeModelBundle(bundle: LoadedModelBundle | null): void {
  if (!bundle) return;
  try {
    disposeObject3D(bundle.object);
    bundle.meshSnapshots.forEach((snap) => {
      disposeMaterial(snap.material);
    });
    bundle.meshSnapshots.clear();
  } catch {
    // ignore disposal errors on partially constructed objects
  }
  for (const url of bundle.objectUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}
