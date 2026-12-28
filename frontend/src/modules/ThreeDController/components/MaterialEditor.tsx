import React from 'react';
import { RotateCcw, Sparkles, Sun } from 'lucide-react';
import type { LightingSettingsState, MaterialSettingsState } from '../types';
import { Button } from '../../../components/ui/Button';

interface MaterialEditorProps {
  material: MaterialSettingsState;
  onChangeMaterial: (next: MaterialSettingsState) => void;
  onRestoreOriginal: () => void;
  lighting: LightingSettingsState;
  onChangeLighting: (next: LightingSettingsState) => void;
}

export const MaterialEditor: React.FC<MaterialEditorProps> = ({
  material,
  onChangeMaterial,
  onRestoreOriginal,
  lighting,
  onChangeLighting,
}) => {
  return (
    <div className="space-y-5 text-xs">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-white uppercase tracking-wider text-[10px]">Material</span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={material.holographic ? 'primary' : 'outline'}
              onClick={() => onChangeMaterial({ ...material, holographic: !material.holographic })}
              className="px-2 py-1 text-[10px]"
            >
              <Sparkles className="h-3 w-3" /> Holo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onRestoreOriginal}
              className="px-2 py-1 text-[10px]"
              title="Restore original model materials"
            >
              <RotateCcw className="h-3 w-3" /> Orig
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-slate-400">Base Color</span>
            <input
              type="color"
              value={material.color}
              onChange={(e) => onChangeMaterial({ ...material, color: e.target.value, holographic: false })}
              className="w-full h-8 rounded-lg bg-slate-900 border border-white/10 cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Emissive</span>
            <input
              type="color"
              value={material.emissive}
              onChange={(e) => onChangeMaterial({ ...material, emissive: e.target.value, holographic: false })}
              className="w-full h-8 rounded-lg bg-slate-900 border border-white/10 cursor-pointer"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Metalness</span><span className="font-mono text-cyan-300">{material.metalness.toFixed(2)}</span></div>
          <input type="range" min={0} max={1} step={0.05} value={material.metalness} onChange={(e) => onChangeMaterial({ ...material, metalness: Number(e.target.value), holographic: false })} className="w-full accent-cyan-400" />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Roughness</span><span className="font-mono text-cyan-300">{material.roughness.toFixed(2)}</span></div>
          <input type="range" min={0} max={1} step={0.05} value={material.roughness} onChange={(e) => onChangeMaterial({ ...material, roughness: Number(e.target.value), holographic: false })} className="w-full accent-cyan-400" />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Opacity</span><span className="font-mono text-cyan-300">{Math.round(material.opacity * 100)}%</span></div>
          <input type="range" min={0.15} max={1} step={0.05} value={material.opacity} onChange={(e) => onChangeMaterial({ ...material, opacity: Number(e.target.value), transparent: Number(e.target.value) < 0.99, holographic: false })} className="w-full accent-purple-400" />
        </label>

        <label className="flex items-center justify-between pt-1 cursor-pointer">
          <span className="text-slate-300">Wireframe Inspection</span>
          <input
            type="checkbox"
            checked={material.wireframe}
            onChange={(e) => onChangeMaterial({ ...material, wireframe: e.target.checked })}
            className="accent-cyan-400 h-4 w-4"
          />
        </label>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-3">
        <div className="flex items-center gap-1.5 font-semibold text-white uppercase tracking-wider text-[10px]">
          <Sun className="h-3.5 w-3.5 text-amber-300" /> Lighting Rig
        </div>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Ambient</span><span className="font-mono text-cyan-300">{lighting.ambientIntensity.toFixed(2)}</span></div>
          <input type="range" min={0} max={2} step={0.05} value={lighting.ambientIntensity} onChange={(e) => onChangeLighting({ ...lighting, ambientIntensity: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Key Directional</span><span className="font-mono text-cyan-300">{lighting.directionalIntensity.toFixed(2)}</span></div>
          <input type="range" min={0} max={4} step={0.1} value={lighting.directionalIntensity} onChange={(e) => onChangeLighting({ ...lighting, directionalIntensity: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Cyan Point</span><span className="font-mono text-cyan-300">{lighting.pointCyanIntensity}</span></div>
          <input type="range" min={0} max={180} step={5} value={lighting.pointCyanIntensity} onChange={(e) => onChangeLighting({ ...lighting, pointCyanIntensity: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Purple Point</span><span className="font-mono text-purple-300">{lighting.pointPurpleIntensity}</span></div>
          <input type="range" min={0} max={180} step={5} value={lighting.pointPurpleIntensity} onChange={(e) => onChangeLighting({ ...lighting, pointPurpleIntensity: Number(e.target.value) })} className="w-full accent-purple-400" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-slate-400">Environment</span>
            <select
              value={lighting.environmentPreset}
              onChange={(e) => onChangeLighting({ ...lighting, environmentPreset: e.target.value as LightingSettingsState['environmentPreset'] })}
              className="w-full rounded-lg bg-slate-900 border border-white/10 px-2 py-1.5 text-white text-[11px]"
            >
              <option value="city">City</option>
              <option value="studio">Studio</option>
              <option value="night">Night</option>
              <option value="none">None</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Background</span>
            <input
              type="color"
              value={lighting.backgroundColor}
              onChange={(e) => onChangeLighting({ ...lighting, backgroundColor: e.target.value })}
              className="w-full h-8 rounded-lg bg-slate-900 border border-white/10 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
