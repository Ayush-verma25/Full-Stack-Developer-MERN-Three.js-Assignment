import { useState } from 'react';
import { Database, Loader2, RefreshCw, Save, Trash2 } from 'lucide-react';
import { formatTimestamp } from '../../utils/constants.js';

export function SavedTab({
  savedPresets,
  isSaving,
  isLoading,
  backendOnline,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onRefresh,
}) {
  const [presetName, setPresetName] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    const ok = await onSavePreset(presetName.trim());
    if (ok) setPresetName('');
  };

  return (
    <>
      {/* Save Viewer Settings Form */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Save Configuration
          </h3>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${
              backendOnline
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <Database className="w-2.5 h-2.5" />
            {backendOnline ? 'MongoDB' : 'Offline'}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-2">
          <input
            type="text"
            placeholder="Preset name (e.g., Warm Showroom)"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            maxLength={100}
            className="w-full h-9 px-3 rounded-lg border border-studio-line bg-white text-[12px] text-studio-ink focus:outline-none focus:border-studio-ink"
          />
          <button
            type="submit"
            disabled={isSaving}
            className="w-full h-9 rounded-lg bg-studio-ink hover:bg-[#2a2a2e] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{isSaving ? 'Saving to MongoDB…' : 'Save Current Viewer Settings'}</span>
          </button>
        </form>
        <p className="text-[11px] text-studio-muted">
          Persists background color, wireframe mode, HDRI preset, material finish, camera angle, annotations, and timestamp.
        </p>
      </section>

      {/* Saved Presets List */}
      <section className="space-y-2 pt-2 border-t border-studio-line">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Saved Presets ({savedPresets.length})
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            className="p-1 rounded text-studio-muted hover:text-studio-ink hover:bg-studio-bg"
            title="Refresh from MongoDB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {savedPresets.length === 0 ? (
          <div className="text-center py-8 px-3 rounded-xl border border-dashed border-studio-line text-[12px] text-studio-muted">
            {backendOnline
              ? 'No saved configurations yet. Save your current view above.'
              : 'Connect MongoDB & backend API to fetch saved configurations.'}
          </div>
        ) : (
          <div className="space-y-2">
            {savedPresets.map((preset) => (
              <div
                key={preset.id}
                onClick={() => onLoadPreset(preset)}
                className="p-3 rounded-xl border border-studio-line bg-white hover:border-studio-ink/40 cursor-pointer transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg border border-black/15 shrink-0 shadow-inner"
                      style={{ backgroundColor: preset.backgroundColor }}
                      title={`Background: ${preset.backgroundColor}`}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-studio-ink truncate">
                        {preset.name}
                      </div>
                      <div className="text-[10px] text-studio-muted truncate">
                        {preset.modelName || 'Product View'} · {formatTimestamp(preset.timestamp || preset.createdAt)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePreset(preset.id);
                    }}
                    title="Delete preset"
                    className="p-1 rounded text-studio-muted hover:text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-studio-bg border border-studio-line uppercase">
                    {preset.backgroundColor}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border ${
                      preset.wireframeMode
                        ? 'bg-studio-ink text-white border-studio-ink'
                        : 'bg-white text-studio-muted border-studio-line'
                    }`}
                  >
                    {preset.wireframeMode ? 'Wireframe ON' : 'Shaded'}
                  </span>
                  {preset.hdriPreset && preset.hdriPreset !== 'none' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 capitalize">
                      {preset.hdriPreset}
                    </span>
                  )}
                  {preset.materialOverride?.preset && preset.materialOverride.preset !== 'original' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-studio-bg text-studio-ink border border-studio-line capitalize">
                      {preset.materialOverride.preset}
                    </span>
                  )}
                  {preset.hotspots?.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-studio-bg text-studio-muted border border-studio-line">
                      {preset.hotspots.length} pins
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
