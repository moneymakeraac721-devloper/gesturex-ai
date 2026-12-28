import type { SupportedFormat } from '../types';

export const ALLOWED_EXTENSIONS: Exclude<SupportedFormat, 'builtin'>[] = ['glb', 'gltf', 'obj', 'stl', 'fbx'];

export const DEFAULT_MAX_FILE_SIZE_MB = 50;

export interface ValidationResult {
  ok: boolean;
  format?: Exclude<SupportedFormat, 'builtin'>;
  error?: string;
  warnings: string[];
}

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1 || idx === name.length - 1) return '';
  return name.slice(idx + 1).toLowerCase();
}

function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
    reader.readAsArrayBuffer(blob);
  });
}

function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read text'));
    reader.readAsText(blob);
  });
}

export async function validateModelFile(
  file: File,
  maxSizeMB: number = DEFAULT_MAX_FILE_SIZE_MB,
): Promise<ValidationResult> {
  const warnings: string[] = [];
  if (!file || !file.name) {
    return { ok: false, error: 'No file provided.', warnings };
  }

  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext as Exclude<SupportedFormat, 'builtin'>)) {
    return {
      ok: false,
      error: `Unsupported format ".${ext || 'unknown'}". Allowed formats: GLB (recommended), GLTF, OBJ, STL, FBX.`,
      warnings,
    };
  }

  const format = ext as Exclude<SupportedFormat, 'builtin'>;
  if (file.size <= 0) {
    return { ok: false, error: 'Selected file is empty (0 bytes).', warnings };
  }

  const maxBytes = Math.max(1, maxSizeMB) * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the configured ${maxSizeMB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      warnings,
    };
  }

  // Content / magic-byte checks (defense against renamed arbitrary files)
  try {
    const headerSlice = await readBlobAsArrayBuffer(file.slice(0, 64));
    const bytes = new Uint8Array(headerSlice);
    const ascii = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trimStart();

    if (format === 'glb') {
      if (bytes.length < 12) {
        return { ok: false, error: 'Corrupted GLB file: header too short.', warnings };
      }
      const view = new DataView(headerSlice);
      const magic = view.getUint32(0, true);
      if (magic !== 0x46546c67) {
        return { ok: false, error: 'Invalid GLB binary signature (expected glTF magic header).', warnings };
      }
    } else if (format === 'gltf') {
      if (!ascii.startsWith('{')) {
        return { ok: false, error: 'Invalid GLTF file: expected JSON content starting with "{".', warnings };
      }
      // Check for external buffer/texture references that may fail in single-file upload
      if (file.size < 2 * 1024 * 1024) {
        const text = await readBlobAsText(file);
        try {
          const json = JSON.parse(text) as { buffers?: Array<{ uri?: string }>; images?: Array<{ uri?: string }> };
          const hasExtBuf = (json.buffers || []).some((b) => b.uri && !b.uri.startsWith('data:'));
          const hasExtImg = (json.images || []).some((i) => i.uri && !i.uri.startsWith('data:'));
          if (hasExtBuf) {
            warnings.push('This GLTF references external .bin buffer files. Use single-file GLB for best results.');
          }
          if (hasExtImg) {
            warnings.push('This GLTF references external texture files that may not load without bundling them.');
          }
        } catch {
          return { ok: false, error: 'Malformed GLTF JSON structure.', warnings };
        }
      }
    } else if (format === 'stl') {
      if (file.size < 84 && !ascii.toLowerCase().startsWith('solid')) {
        return { ok: false, error: 'Corrupted STL file: file too small to contain valid geometry.', warnings };
      }
    } else if (format === 'fbx') {
      const isBinaryFbx = ascii.startsWith('Kaydara FBX Binary');
      const isAsciiFbx = ascii.includes('FBXHeaderExtension') || ascii.startsWith(';');
      if (!isBinaryFbx && !isAsciiFbx) {
        warnings.push('FBX header did not match standard Kaydara signature; loader will still attempt parsing.');
      }
    } else if (format === 'obj') {
      if (bytes.length === 0 || (ascii.startsWith('<!DOCTYPE') || ascii.startsWith('<html'))) {
        return { ok: false, error: 'Invalid OBJ file content.', warnings };
      }
    }
  } catch (err) {
    return {
      ok: false,
      error: `Unable to read file header for validation: ${err instanceof Error ? err.message : String(err)}`,
      warnings,
    };
  }

  return { ok: true, format, warnings };
}
