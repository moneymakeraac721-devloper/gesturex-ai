import type * as THREE from 'three';

export type SupportedFormat = 'glb' | 'gltf' | 'obj' | 'stl' | 'fbx' | 'builtin';
export type BuiltinModelKind = 'arc_core' | 'torus' | 'cube' | 'sphere' | 'icosahedron';
export type InteractionMode = 'idle' | 'rotate' | 'grab_move' | 'scale' | 'freeze' | 'wireframe' | 'reset';
export type CameraPreset = 'default' | 'front' | 'back' | 'top' | 'side';
export type ProjectionMode = 'perspective' | 'orthographic';
export type QualityMode = 'performance' | 'balanced' | 'ultra';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface HierarchyNode {
  uuid: string;
  name: string;
  type: string;
  isMesh: boolean;
  visible: boolean;
  vertexCount: number;
  materialName: string;
  depth: number;
  children: HierarchyNode[];
}

export interface ModelMetadata {
  fileName: string;
  format: SupportedFormat;
  fileSizeBytes: number | null;
  dimensions: Vec3;
  bboxMin: Vec3;
  bboxMax: Vec3;
  meshCount: number;
  vertexCount: number;
  vertexCountEstimated: boolean;
  materialCount: number;
  textureCount: number;
  animationCount: number;
  animationNames: string[];
}

export interface OriginalMeshSnapshot {
  uuid: string;
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: THREE.Vector3;
  explodedDir: THREE.Vector3;
  material: THREE.Material | THREE.Material[];
}

export interface LoadedModelBundle {
  id: string;
  object: THREE.Object3D;
  animations: THREE.AnimationClip[];
  metadata: ModelMetadata;
  hierarchy: HierarchyNode[];
  meshSnapshots: Map<string, OriginalMeshSnapshot>;
  objectUrls: string[];
  warnings: string[];
}

export interface MaterialSettingsState {
  color: string;
  emissive: string;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  wireframe: boolean;
  holographic: boolean;
}

export interface LightingSettingsState {
  ambientIntensity: number;
  directionalIntensity: number;
  pointCyanIntensity: number;
  pointPurpleIntensity: number;
  environmentPreset: 'city' | 'studio' | 'night' | 'none';
  backgroundColor: string;
}

export interface Gesture3DMappings {
  open_palm: 'rotate' | 'grab_move' | 'freeze' | 'none';
  pinch_index: 'grab_move' | 'rotate' | 'freeze' | 'none';
  two_hands: 'scale' | 'none';
  fist: 'freeze' | 'none';
  two_fingers: 'toggle_wireframe' | 'reset_model' | 'none';
  thumbs_up: 'reset_model' | 'toggle_wireframe' | 'none';
}

export interface LibraryEntry {
  id: string;
  fileName: string;
  format: SupportedFormat;
  fileSizeBytes: number | null;
  meshCount: number;
  animationCount: number;
  loadedAt: string;
  inSession: boolean;
  thumbnailDataUrl?: string;
}
