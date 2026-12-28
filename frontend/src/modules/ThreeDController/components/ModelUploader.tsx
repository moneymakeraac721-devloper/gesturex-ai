import React, { useRef, useState } from 'react';
import { AlertTriangle, FileBox, Trash2, UploadCloud } from 'lucide-react';
import type { BuiltinModelKind, LibraryEntry, LoadedModelBundle } from '../types';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';

interface ModelUploaderProps {
  bundle: LoadedModelBundle | null;
  loading: boolean;
  progress: number;
  error: string | null;
  warnings: string[];
  library: LibraryEntry[];
  onUploadFile: (file: File) => void;
  onSelectBuiltin: (kind: BuiltinModelKind) => void;
  onRemoveCurrent: () => void;
  onReloadLibrary: (id: string) => void;
  onRemoveLibrary: (id: string) => void;
  onClearLibrary: () => void;
}

const STARTERS: Array<{ id: BuiltinModelKind; label: string }> = [
  { id: 'arc_core', label: 'Arc Reactor' },
  { id: 'torus', label: 'Torus Knot' },
  { id: 'cube', label: 'Quantum Cube' },
  { id: 'sphere', label: 'Geo Sphere' },
  { id: 'icosahedron', label: 'Icosahedron' },
];

export const ModelUploader: React.FC<ModelUploaderProps> = ({
  bundle,
  loading,
  progress,
  error,
  warnings,
  library,
  onUploadFile,
  onSelectBuiltin,
  onRemoveCurrent,
  onReloadLibrary,
  onRemoveLibrary,
  onClearLibrary,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onUploadFile(files[0]);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition ${
          dragging
            ? 'border-cyan-300 bg-cyan-500/15 shadow-glowCyan'
            : 'border-cyan-400/30 bg-slate-900/60 hover:border-cyan-400/60 hover:bg-cyan-500/5'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".glb,.gltf,.obj,.stl,.fbx"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <UploadCloud className="h-8 w-8 text-cyan-300 mx-auto mb-2" />
        <p className="text-xs font-semibold text-white">Drop 3D Model or Browse</p>
        <p className="text-[11px] text-slate-400 mt-1">GLB (recommended), GLTF, OBJ, STL, FBX</p>
        <p className="text-[10px] text-slate-500 mt-1">Processed locally in browser • Max 50 MB</p>
      </div>

      {loading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-cyan-300 font-mono">
            <span>Loading model...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-2.5 text-[11px] text-red-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="space-y-1">
          {warnings.map((w, i) => (
            <div key={i} className="rounded-xl bg-amber-500/15 border border-amber-400/35 p-2 text-[11px] text-amber-200">
              {w}
            </div>
          ))}
        </div>
      )}

      {bundle && (
        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileBox className="h-4 w-4 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-white truncate">{bundle.metadata.fileName}</div>
              <div className="text-[10px] text-slate-400 uppercase">{bundle.metadata.format}</div>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={onRemoveCurrent} title="Remove loaded model">
            <Trash2 className="h-3.5 w-3.5 text-red-300" />
          </Button>
        </div>
      )}

      <div>
        <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Starter Holograms</div>
        <div className="grid grid-cols-2 gap-1.5">
          {STARTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectBuiltin(s.id)}
              className="rounded-lg border border-white/10 bg-white/[0.03] hover:border-cyan-400/40 px-2 py-1.5 text-[11px] text-slate-200 transition text-left truncate"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] uppercase tracking-widest text-slate-400">Model Library</span>
          {library.length > 0 && (
            <button type="button" onClick={onClearLibrary} className="text-[10px] text-slate-500 hover:text-red-300">
              Clear
            </button>
          )}
        </div>
        {library.length === 0 ? (
          <p className="text-[11px] text-slate-500">Uploaded models appear here for quick session reload.</p>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {library.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => onReloadLibrary(entry.id)}
                  className="text-left min-w-0 flex-1 hover:text-cyan-300"
                >
                  <div className="font-medium text-white truncate">{entry.fileName}</div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                    <span className="uppercase">{entry.format}</span>
                    <span>• {entry.meshCount} meshes</span>
                    <Badge tone={entry.inSession ? 'green' : 'slate'} className="px-1.5 py-0 text-[9px]">
                      {entry.inSession ? 'Session' : 'Meta Only'}
                    </Badge>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveLibrary(entry.id)}
                  className="text-slate-500 hover:text-red-300"
                  aria-label="Remove from library"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] text-slate-500 mt-1.5">
          Metadata persists locally; binary model files remain in browser session memory only.
        </p>
      </div>
    </div>
  );
};
