import React, { useState } from 'react';
import { Box, Eye, EyeOff, Layers, RotateCcw } from 'lucide-react';
import type { HierarchyNode, LoadedModelBundle } from '../types';

interface ModelExplorerProps {
  bundle: LoadedModelBundle | null;
  selectedUuid: string | null;
  onSelectMesh: (uuid: string | null) => void;
  exploded: number;
  onExplodedChange: (v: number) => void;
  onResetMeshTransform: () => void;
  onHierarchyUpdated: () => void;
}

export const ModelExplorer: React.FC<ModelExplorerProps> = ({
  bundle,
  selectedUuid,
  onSelectMesh,
  exploded,
  onExplodedChange,
  onResetMeshTransform,
  onHierarchyUpdated,
}) => {
  const [renamingUuid, setRenamingUuid] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');

  if (!bundle) {
    return <p className="text-xs text-slate-500">Upload or choose a 3D model to inspect its hierarchy.</p>;
  }

  const toggleVisibility = (uuid: string) => {
    const obj = bundle.object.getObjectByProperty('uuid', uuid);
    if (obj) {
      obj.visible = !obj.visible;
      onHierarchyUpdated();
    }
  };

  const commitRename = (uuid: string) => {
    const obj = bundle.object.getObjectByProperty('uuid', uuid);
    if (obj && renameVal.trim()) {
      obj.name = renameVal.trim();
      onHierarchyUpdated();
    }
    setRenamingUuid(null);
  };

  const renderNode = (node: HierarchyNode) => {
    const isSel = selectedUuid === node.uuid;
    const obj = bundle.object.getObjectByProperty('uuid', node.uuid);
    const liveName = obj?.name || node.name;
    const liveVis = obj ? obj.visible : node.visible;

    return (
      <div key={node.uuid}>
        <div
          className={`flex items-center justify-between gap-1.5 rounded-lg px-2 py-1 text-xs cursor-pointer transition ${
            isSel ? 'bg-cyan-500/20 border border-cyan-400/40 text-white' : 'hover:bg-white/5 text-slate-300 border border-transparent'
          }`}
          style={{ paddingLeft: `${8 + node.depth * 12}px` }}
          onClick={() => onSelectMesh(node.isMesh ? node.uuid : null)}
          onDoubleClick={() => {
            setRenamingUuid(node.uuid);
            setRenameVal(liveName);
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {node.isMesh ? <Box className="h-3 w-3 text-cyan-400 shrink-0" /> : <Layers className="h-3 w-3 text-purple-400 shrink-0" />}
            {renamingUuid === node.uuid ? (
              <input
                autoFocus
                value={renameVal}
                onChange={(e) => setRenameVal(e.target.value)}
                onBlur={() => commitRename(node.uuid)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename(node.uuid);
                  if (e.key === 'Escape') setRenamingUuid(null);
                }}
                onClick={(e) => e.stopPropagation()}
                className="bg-slate-900 border border-cyan-400 rounded px-1 text-[11px] w-full text-white"
              />
            ) : (
              <span className="truncate text-[11px]">{liveName}</span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleVisibility(node.uuid);
            }}
            className="text-slate-400 hover:text-white shrink-0"
            title={liveVis ? 'Hide object' : 'Show object'}
          >
            {liveVis ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-slate-600" />}
          </button>
        </div>
        {node.children.map(renderNode)}
      </div>
    );
  };

  const canExplode = bundle.metadata.meshCount >= 2;

  return (
    <div className="space-y-4">
      <div className="space-y-1 max-h-56 overflow-y-auto rounded-xl bg-space-950/60 border border-white/10 p-1.5">
        {bundle.hierarchy.map(renderNode)}
      </div>

      {selectedUuid && (
        <button
          type="button"
          onClick={onResetMeshTransform}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 py-1.5 text-[11px] text-slate-200"
        >
          <RotateCcw className="h-3 w-3" /> Reset Selected Mesh Transform
        </button>
      )}

      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300 font-medium">Exploded View</span>
          <span className="font-mono text-cyan-300">{Math.round(exploded * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.05}
          value={exploded}
          disabled={!canExplode}
          onChange={(e) => onExplodedChange(Number(e.target.value))}
          className="w-full accent-cyan-400 disabled:opacity-40"
        />
        {!canExplode && (
          <p className="text-[10px] text-slate-500">Single-mesh model: exploded view requires 2+ separate parts.</p>
        )}
      </div>
      <p className="text-[10px] text-slate-500">Tip: Double-click any item to rename it locally.</p>
    </div>
  );
};
