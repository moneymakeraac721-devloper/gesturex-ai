import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import type { BuiltinModelKind, LibraryEntry, LoadedModelBundle } from '../types';
import { extractModelMetadataAndHierarchy } from '../utils/modelMetadata';
import { DEFAULT_MAX_FILE_SIZE_MB, validateModelFile } from '../utils/modelValidation';
import { disposeModelBundle } from '../utils/resourceCleanup';

const LIBRARY_STORAGE_KEY = 'gesturex_3d_library_v2';

function readStoredLibrary(): LibraryEntry[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LibraryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((e) => ({ ...e, inSession: false })).slice(0, 12);
  } catch {
    return [];
  }
}

function writeStoredLibrary(entries: LibraryEntry[]) {
  try {
    const slim = entries.slice(0, 12).map(({ thumbnailDataUrl: _t, ...rest }) => rest);
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(slim));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeToStage(root: THREE.Object3D, targetSize = 2.6): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  const scale = targetSize / maxDim;
  root.scale.multiplyScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
}

function createBuiltinObject(kind: BuiltinModelKind): THREE.Object3D {
  const group = new THREE.Group();
  if (kind === 'arc_core') {
    group.name = 'ArcReactor_Assembly';
    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.14, 24, 72),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.2 }),
    );
    outer.name = 'Outer_Stabilizer_Ring';
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.08, 20, 64),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.75, metalness: 0.6, roughness: 0.15 }),
    );
    inner.name = 'Inner_Flux_Ring';
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 1.1, metalness: 0.2, roughness: 0.1 }),
    );
    core.name = 'Plasma_Core';
    const coils = new THREE.Group();
    coils.name = 'Coil_Array';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const coil = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.42, 0.28),
        new THREE.MeshStandardMaterial({ color: '#6366f1', emissive: '#7c3aed', emissiveIntensity: 0.3, metalness: 0.9, roughness: 0.25 }),
      );
      coil.name = `Induction_Coil_${i + 1}`;
      coil.position.set(Math.cos(angle) * 1.12, Math.sin(angle) * 1.12, 0);
      coil.rotation.z = angle + Math.PI / 2;
      coils.add(coil);
    }
    const backPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.32 }),
    );
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.z = -0.32;
    backPlate.name = 'Containment_Housing';
    group.add(outer, inner, core, coils, backPlate);
  } else if (kind === 'cube') {
    group.name = 'Quantum_Cube';
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.8, 1.8),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#3b82f6', emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.22 }),
    );
    mesh.name = 'Cube_Body';
    group.add(mesh);
  } else if (kind === 'sphere') {
    group.name = 'Geo_Sphere';
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 48, 48),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#6366f1', emissiveIntensity: 0.38, metalness: 0.65, roughness: 0.2 }),
    );
    mesh.name = 'Sphere_Shell';
    group.add(mesh);
  } else if (kind === 'icosahedron') {
    group.name = 'Holo_Icosahedron';
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.3, 1),
      new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#7e22ce', emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.22 }),
    );
    mesh.name = 'Crystal_Hull';
    group.add(mesh);
  } else {
    group.name = 'Torus_Knot_Assembly';
    const mesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.95, 0.32, 160, 32),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#4f46e5', emissiveIntensity: 0.35, metalness: 0.72, roughness: 0.2 }),
    );
    mesh.name = 'Torus_Knot_Mesh';
    group.add(mesh);
  }
  return group;
}

export function useModelLoader(maxFileSizeMB = DEFAULT_MAX_FILE_SIZE_MB) {
  const [bundle, setBundle] = useState<LoadedModelBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [library, setLibrary] = useState<LibraryEntry[]>(() => readStoredLibrary());

  const bundleRef = useRef<LoadedModelBundle | null>(null);
  const sessionFilesRef = useRef<Map<string, File>>(new Map());

  const commitBundle = useCallback((next: LoadedModelBundle | null) => {
    const prev = bundleRef.current;
    bundleRef.current = next;
    setBundle(next);
    if (prev && prev !== next) {
      disposeModelBundle(prev);
    }
  }, []);

  const loadBuiltin = useCallback(
    (kind: BuiltinModelKind) => {
      setError(null);
      setWarnings([]);
      setLoading(true);
      setProgress(40);
      try {
        const obj = createBuiltinObject(kind);
        normalizeToStage(obj, 2.5);
        const labelMap: Record<BuiltinModelKind, string> = {
          arc_core: 'Arc Reactor Core (Built-in)',
          torus: 'Torus Knot (Built-in)',
          cube: 'Quantum Cube (Built-in)',
          sphere: 'Geo Sphere (Built-in)',
          icosahedron: 'Holo Icosahedron (Built-in)',
        };
        const { metadata, hierarchy, meshSnapshots } = extractModelMetadataAndHierarchy(
          obj,
          [],
          labelMap[kind],
          'builtin',
          null,
        );
        commitBundle({
          id: `builtin-${kind}-${Date.now()}`,
          object: obj,
          animations: [],
          metadata,
          hierarchy,
          meshSnapshots,
          objectUrls: [],
          warnings: [],
        });
        setProgress(100);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to build starter model.');
      } finally {
        setLoading(false);
      }
    },
    [commitBundle],
  );

  const loadFile = useCallback(
    async (file: File) => {
      setError(null);
      setWarnings([]);
      setLoading(true);
      setProgress(5);

      const validation = await validateModelFile(file, maxFileSizeMB);
      if (!validation.ok || !validation.format) {
        setError(validation.error || 'Invalid 3D model file.');
        setLoading(false);
        setProgress(0);
        return false;
      }

      const format = validation.format;
      const objectUrl = URL.createObjectURL(file);
      const objectUrls = [objectUrl];
      setProgress(25);

      try {
        let root: THREE.Object3D;
        let animations: THREE.AnimationClip[] = [];

        if (format === 'glb' || format === 'gltf') {
          const loader = new GLTFLoader();
          const gltf = await loader.loadAsync(objectUrl, (ev) => {
            if (ev.total > 0) {
              setProgress(25 + Math.round((ev.loaded / ev.total) * 60));
            }
          });
          root = gltf.scene || new THREE.Group();
          animations = gltf.animations || [];
        } else if (format === 'obj') {
          const loader = new OBJLoader();
          root = await loader.loadAsync(objectUrl, (ev) => {
            if (ev.total > 0) setProgress(25 + Math.round((ev.loaded / ev.total) * 60));
          });
        } else if (format === 'stl') {
          const loader = new STLLoader();
          const geom = await loader.loadAsync(objectUrl, (ev) => {
            if (ev.total > 0) setProgress(25 + Math.round((ev.loaded / ev.total) * 60));
          });
          geom.computeVertexNormals();
          const mesh = new THREE.Mesh(
            geom,
            new THREE.MeshStandardMaterial({
              color: '#38bdf8',
              emissive: '#1e3a8a',
              emissiveIntensity: 0.25,
              metalness: 0.55,
              roughness: 0.3,
            }),
          );
          mesh.name = file.name.replace(/\.stl$/i, '') || 'STL_Mesh';
          root = new THREE.Group();
          root.name = mesh.name;
          root.add(mesh);
        } else {
          // fbx
          const loader = new FBXLoader();
          root = await loader.loadAsync(objectUrl, (ev) => {
            if (ev.total > 0) setProgress(25 + Math.round((ev.loaded / ev.total) * 60));
          });
          animations = (root as unknown as { animations?: THREE.AnimationClip[] }).animations || [];
        }

        normalizeToStage(root, 2.6);
        setProgress(90);

        const { metadata, hierarchy, meshSnapshots } = extractModelMetadataAndHierarchy(
          root,
          animations,
          file.name,
          format,
          file.size,
        );

        const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const nextBundle: LoadedModelBundle = {
          id,
          object: root,
          animations,
          metadata,
          hierarchy,
          meshSnapshots,
          objectUrls,
          warnings: validation.warnings,
        };

        sessionFilesRef.current.set(id, file);
        commitBundle(nextBundle);
        setWarnings(validation.warnings);

        const entry: LibraryEntry = {
          id,
          fileName: file.name,
          format,
          fileSizeBytes: file.size,
          meshCount: metadata.meshCount,
          animationCount: metadata.animationCount,
          loadedAt: new Date().toISOString(),
          inSession: true,
        };
        setLibrary((prev) => {
          const updated = [entry, ...prev.filter((e) => e.fileName !== file.name)].slice(0, 12);
          writeStoredLibrary(updated);
          return updated;
        });

        setProgress(100);
        return true;
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        setError(
          `Failed to parse "${file.name}": ${err instanceof Error ? err.message : 'Corrupted or unsupported 3D file.'}`,
        );
        setProgress(0);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [commitBundle, maxFileSizeMB],
  );

  const reloadLibraryEntry = useCallback(
    async (entryId: string) => {
      const f = sessionFilesRef.current.get(entryId);
      if (!f) {
        setError('This model file is no longer in browser session memory. Re-upload the file to open it again.');
        return false;
      }
      return loadFile(f);
    },
    [loadFile],
  );

  const removeLibraryEntry = useCallback((entryId: string) => {
    sessionFilesRef.current.delete(entryId);
    setLibrary((prev) => {
      const updated = prev.filter((e) => e.id !== entryId);
      writeStoredLibrary(updated);
      return updated;
    });
  }, []);

  const clearLibrary = useCallback(() => {
    sessionFilesRef.current.clear();
    setLibrary([]);
    writeStoredLibrary([]);
  }, []);

  const removeCurrentModel = useCallback(() => {
    commitBundle(null);
    setError(null);
    setWarnings([]);
    setProgress(0);
  }, [commitBundle]);

  // Load default starter hologram once on mount
  useEffect(() => {
    loadBuiltin('arc_core');
    return () => {
      if (bundleRef.current) {
        disposeModelBundle(bundleRef.current);
        bundleRef.current = null;
      }
    };
  }, [loadBuiltin]);

  return {
    bundle,
    loading,
    progress,
    error,
    warnings,
    library,
    loadFile,
    loadBuiltin,
    reloadLibraryEntry,
    removeLibraryEntry,
    clearLibrary,
    removeCurrentModel,
    clearError: () => setError(null),
  };
}
