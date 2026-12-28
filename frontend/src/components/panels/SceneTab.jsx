import { Sun, Sparkles, Spline, Grid3X3, RotateCw } from 'lucide-react';
import { HDRI_PRESETS, STUDIO_BACKGROUNDS } from '../../utils/constants.js';

export function SceneTab({
  backgroundColor,
  onBackgroundChange,
  wireframeMode,
  onWireframeChange,
  showGrid,
  onGridChange,
  autoRotate,
  onAutoRotateChange,
  hdriPreset,
  onHdriChange,
  lighting,
  onLightingChange,
}) {
  return (
    <>
      {/* Background Color Picker (Mandatory) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Studio Backdrop
          </h3>
          <span className="text-[11px] font-mono text-studio-muted uppercase">{backgroundColor}</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative h-9 w-12 rounded-lg border border-studio-line overflow-hidden cursor-pointer shrink-0 shadow-xs">
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => onBackgroundChange(e.target.value)}
              className="absolute -inset-2 w-16 h-14 cursor-pointer border-0"
              aria-label="Pick studio background color"
            />
          </label>
          <input
            type="text"
            value={backgroundColor}
            onChange={(e) => {
              const val = e.target.value;
              if (/^#[0-9a-fA-F]{0,6}$/.test(val)) onBackgroundChange(val);
            }}
            className="flex-1 h-9 px-2.5 rounded-lg border border-studio-line bg-studio-bg/50 font-mono text-[12px] text-studio-ink uppercase focus:outline-none focus:border-studio-ink"
          />
        </div>

        <div className="grid grid-cols-8 gap-1.5 pt-0.5">
          {STUDIO_BACKGROUNDS.map((bg) => {
            const selected = backgroundColor.toLowerCase() === bg.hex.toLowerCase();
            return (
              <button
                key={bg.hex}
                type="button"
                title={`${bg.name} (${bg.hex})`}
                onClick={() => onBackgroundChange(bg.hex)}
                className={`h-6 rounded-md border transition-transform ${
                  selected
                    ? 'border-studio-ink ring-2 ring-studio-ink/25 scale-105'
                    : 'border-black/15 hover:scale-105'
                }`}
                style={{ backgroundColor: bg.hex }}
              />
            );
          })}
        </div>
      </section>

      {/* Display Toggles (Wireframe Mandatory) */}
      <section className="space-y-2 pt-2 border-t border-studio-line">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
          Viewport Display
        </h3>

        <ToggleRow
          icon={Spline}
          title="Wireframe Mode"
          subtitle="Inspect mesh topology"
          checked={wireframeMode}
          onChange={onWireframeChange}
        />
        <ToggleRow
          icon={Grid3X3}
          title="Studio Floor Grid"
          subtitle="Metric ground reference"
          checked={showGrid}
          onChange={onGridChange}
        />
        <ToggleRow
          icon={RotateCw}
          title="Auto-Orbit Turntable"
          subtitle="Smooth 360° product spin"
          checked={autoRotate}
          onChange={onAutoRotateChange}
        />
      </section>

      {/* HDRI Environment Lighting (Bonus) */}
      <section className="space-y-2.5 pt-2 border-t border-studio-line">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-studio-accent" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            HDRI Environment
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {HDRI_PRESETS.map((env) => {
            const active = hdriPreset === env.id;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => onHdriChange(env.id)}
                className={`text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between ${
                  active
                    ? 'bg-studio-ink text-white border-studio-ink'
                    : 'bg-white hover:bg-studio-bg border-studio-line text-studio-ink'
                }`}
              >
                <div>
                  <div className="text-[12px] font-medium leading-tight">{env.label}</div>
                  <div className={`text-[10px] mt-0.5 ${active ? 'text-white/70' : 'text-studio-muted'}`}>
                    {env.desc}
                  </div>
                </div>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    active ? 'bg-amber-400' : 'bg-studio-line'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Minimal Light Rig Controls */}
      <section className="space-y-3 pt-2 border-t border-studio-line">
        <div className="flex items-center gap-1.5">
          <Sun className="w-3.5 h-3.5 text-studio-accent" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Light Rig
          </h3>
        </div>

        <SliderField
          label="Ambient Light"
          value={lighting.ambientIntensity}
          min={0}
          max={2.5}
          step={0.05}
          onChange={(v) => onLightingChange({ ...lighting, ambientIntensity: v })}
        />
        <SliderField
          label="Directional Key Light"
          value={lighting.directionalIntensity}
          min={0}
          max={4}
          step={0.05}
          onChange={(v) => onLightingChange({ ...lighting, directionalIntensity: v })}
        />
        <SliderField
          label="Exposure (ACES)"
          value={lighting.exposure}
          min={0.4}
          max={2.0}
          step={0.05}
          onChange={(v) => onLightingChange({ ...lighting, exposure: v })}
        />
      </section>
    </>
  );
}

function ToggleRow({ icon: Icon, title, subtitle, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-colors ${
        checked
          ? 'bg-studio-bg border-studio-ink/25'
          : 'bg-white hover:bg-studio-bg/60 border-studio-line'
      }`}
    >
      <div className="flex items-center gap-2.5 text-left">
        <Icon className={`w-4 h-4 ${checked ? 'text-studio-ink' : 'text-studio-muted'}`} />
        <div>
          <div className="text-[12px] font-medium text-studio-ink leading-tight">{title}</div>
          <div className="text-[10px] text-studio-muted">{subtitle}</div>
        </div>
      </div>
      <div
        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
          checked ? 'bg-studio-ink justify-end' : 'bg-black/15 justify-start'
        }`}
      >
        <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
      </div>
    </button>
  );
}

function SliderField({ label, value, min, max, step, onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-studio-ink/85">{label}</span>
        <span className="font-mono text-[11px] text-studio-muted">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}
