import { RotateCcw } from 'lucide-react';
import { MATERIAL_PRESETS } from '../../utils/constants.js';

export function MaterialTab({ meshes, materialOverride, onChange, onReset }) {
  const handlePreset = (preset) => {
    onChange({
      ...materialOverride,
      preset: preset.id,
      roughness: preset.roughness,
      metalness: preset.metalness,
      useTint: preset.id === 'original' ? materialOverride.useTint : false,
    });
  };

  return (
    <>
      {/* Target Mesh Selector */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Target Part
          </h3>
          <button
            type="button"
            onClick={onReset}
            className="text-[11px] text-studio-muted hover:text-studio-ink flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <select
          value={materialOverride.targetMesh}
          onChange={(e) => onChange({ ...materialOverride, targetMesh: e.target.value })}
          className="w-full h-9 px-2.5 rounded-lg border border-studio-line bg-white text-[12px] text-studio-ink focus:outline-none focus:border-studio-ink"
        >
          <option value="__all__">Entire Product (All Meshes)</option>
          {meshes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-studio-muted">
          Apply procedural textures and PBR finishes globally or to individual product components.
        </p>
      </section>

      {/* Surface / Texture Library */}
      <section className="space-y-2.5 pt-2 border-t border-studio-line">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
          Material & Texture Presets
        </h3>

        <div className="grid grid-cols-2 gap-2">
          {MATERIAL_PRESETS.map((preset) => {
            const active = materialOverride.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePreset(preset)}
                className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-all ${
                  active
                    ? 'border-studio-ink bg-studio-bg shadow-xs'
                    : 'border-studio-line bg-white hover:border-studio-ink/40'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-md border border-black/15 shrink-0 shadow-inner"
                  style={{ backgroundColor: preset.swatch }}
                />
                <span className="text-[12px] font-medium text-studio-ink leading-tight">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Color Tint */}
      <section className="space-y-2.5 pt-2 border-t border-studio-line">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Color Tint Override
          </h3>
          <button
            type="button"
            onClick={() => onChange({ ...materialOverride, useTint: !materialOverride.useTint })}
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border transition-colors ${
              materialOverride.useTint
                ? 'bg-studio-ink text-white border-studio-ink'
                : 'bg-white text-studio-muted border-studio-line hover:text-studio-ink'
            }`}
          >
            {materialOverride.useTint ? 'Active' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative h-9 w-12 rounded-lg border border-studio-line overflow-hidden cursor-pointer shrink-0">
            <input
              type="color"
              value={materialOverride.colorTint}
              onChange={(e) =>
                onChange({ ...materialOverride, colorTint: e.target.value, useTint: true })
              }
              className="absolute -inset-2 w-16 h-14 cursor-pointer border-0"
            />
          </label>
          <input
            type="text"
            value={materialOverride.colorTint}
            onChange={(e) => {
              const val = e.target.value;
              if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                onChange({ ...materialOverride, colorTint: val, useTint: true });
              }
            }}
            className="flex-1 h-9 px-2.5 rounded-lg border border-studio-line bg-studio-bg/50 font-mono text-[12px] text-studio-ink uppercase focus:outline-none focus:border-studio-ink"
          />
        </div>
      </section>

      {/* PBR Sliders */}
      <section className="space-y-3 pt-2 border-t border-studio-line">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
          PBR Surface Tuning
        </h3>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-studio-ink/85">Roughness (Matte → Gloss)</span>
            <span className="font-mono text-[11px] text-studio-muted">
              {materialOverride.roughness.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={materialOverride.roughness}
            onChange={(e) =>
              onChange({
                ...materialOverride,
                roughness: Number(e.target.value),
                useTint: materialOverride.preset === 'original' ? true : materialOverride.useTint,
              })
            }
            className="studio-slider"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-studio-ink/85">Metalness</span>
            <span className="font-mono text-[11px] text-studio-muted">
              {materialOverride.metalness.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={materialOverride.metalness}
            onChange={(e) =>
              onChange({
                ...materialOverride,
                metalness: Number(e.target.value),
                useTint: materialOverride.preset === 'original' ? true : materialOverride.useTint,
              })
            }
            className="studio-slider"
          />
        </div>
      </section>
    </>
  );
}
