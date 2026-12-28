import * as THREE from 'three';
import type { HierarchyNode, ModelMetadata, OriginalMeshSnapshot, SupportedFormat } from '../types';

function round3(n: number): number {
  return Number.isFinite(n) ? Number(n.toFixed(3)) : 0;
}

function getTexturesFromMaterial(mat: THREE.Material): THREE.Texture[] {
  const textures: THREE.Texture[] = [];
  const rec = mat as unknown as Record<string, unknown>;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap', 'alphaMap']) {
    const val = rec[key];
    if (val instanceof THREE.Texture) {
      textures.push(val);
    }
  }
  return textures;
}

export function extractModelMetadataAndHierarchy(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  fileName: string,
  format: SupportedFormat,
  fileSizeBytes: number | null,
): {
  metadata: ModelMetadata;
  hierarchy: HierarchyNode[];
  meshSnapshots: Map<string, OriginalMeshSnapshot>;
} {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  if (!box.isEmpty()) {
    box.getSize(size);
    box.getCenter(center);
  }

  const materials = new Set<string>();
  const textures = new Set<string>();
  const meshSnapshots = new Map<string, OriginalMeshSnapshot>();
  let meshCount = 0;
  let vertexCount = 0;
  let vertexCountEstimated = false;

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      meshCount += 1;
      const posAttr = mesh.geometry?.getAttribute?.('position');
      if (posAttr) {
        vertexCount += posAttr.count;
      } else {
        vertexCountEstimated = true;
      }

      // Clone material instances so per-mesh edits never corrupt shared materials across meshes
      const clonedMaterial = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m.clone())
        : mesh.material
          ? mesh.material.clone()
          : new THREE.MeshStandardMaterial({
              color: '#38bdf8',
              metalness: 0.45,
              roughness: 0.35,
            });
      mesh.material = clonedMaterial;

      const matList = Array.isArray(clonedMaterial) ? clonedMaterial : [clonedMaterial];
      matList.forEach((m) => {
        materials.add(m.uuid);
        getTexturesFromMaterial(m).forEach((t) => textures.add(t.uuid));
      });

      const meshCenter = new THREE.Vector3();
      new THREE.Box3().setFromObject(mesh).getCenter(meshCenter);
      const dir = meshCenter.sub(center);
      if (dir.lengthSq() < 1e-6) {
        dir.set(0, 1, 0);
      } else {
        dir.normalize();
      }

      meshSnapshots.set(mesh.uuid, {
        uuid: mesh.uuid,
        position: mesh.position.clone(),
        rotation: mesh.rotation.clone(),
        scale: mesh.scale.clone(),
        explodedDir: dir,
        material: Array.isArray(clonedMaterial) ? clonedMaterial.map((m) => m.clone()) : clonedMaterial.clone(),
      });
    }
  });

  const buildNode = (obj: THREE.Object3D, depth: number): HierarchyNode => {
    const isMesh = Boolean((obj as THREE.Mesh).isMesh);
    const mesh = obj as THREE.Mesh;
    const matName = isMesh
      ? Array.isArray(mesh.material)
        ? `${mesh.material.length} materials`
        : mesh.material?.name || mesh.material?.type || 'Standard'
      : '';
    const vCount = isMesh ? mesh.geometry?.getAttribute?.('position')?.count ?? 0 : 0;

    return {
      uuid: obj.uuid,
      name: obj.name?.trim() || (isMesh ? `Mesh_${obj.uuid.slice(0, 5)}` : obj.type),
      type: obj.type,
      isMesh,
      visible: obj.visible,
      vertexCount: vCount,
      materialName: matName,
      depth,
      children: obj.children.map((c) => buildNode(c, depth + 1)),
    };
  };

  const hierarchy = [buildNode(root, 0)];

  return {
    metadata: {
      fileName,
      format,
      fileSizeBytes,
      dimensions: { x: round3(size.x), y: round3(size.y), z: round3(size.z) },
      bboxMin: { x: round3(box.min.x), y: round3(box.min.y), z: round3(box.min.z) },
      bboxMax: { x: round3(box.max.x), y: round3(box.max.y), z: round3(box.max.z) },
      meshCount,
      vertexCount,
      vertexCountEstimated,
      materialCount: materials.size,
      textureCount: textures.size,
      animationCount: animations.length,
      animationNames: animations.map((a, idx) => a.name || `Clip ${idx + 1}`),
    },
    hierarchy,
    meshSnapshots,
  };
}
