import { Box, Camera, CloudOff, Download, PanelRightClose, PanelRightOpen, Save, Upload } from 'lucide-react';

export function Header({
  activeModel,
  modelStats,
  backendOnline,
  isUploading,
  inspectorOpen,
  onToggleInspector,
  onOpenUpload,
  onSavePreset,
  onScreenshot,
}) {
  return (
    <header className="h-14 shrink-0 bg-white/90 backdrop-blur-md border-b border-studio-line px-4 flex items-center justify-between z-30">
      {/* Left: Brand + Active Model */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-studio-ink text-white flex items-center justify-center shadow-sm">
            <Box className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-semibold tracking-tight text-studio-ink">Studio3D</span>
              <span className="hidden sm:inline-block text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded bg-studio-bg text-studio-muted border border-studio-line">
                Product Viewer
              </span>
            </div>
            <div className="hidden md:flex items-center gap-1.5 text-[11px] text-studio-muted">
              <span>Ref:</span>
              <a
                href="https://arnxt.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-studio-accent transition-colors"
              >
                ARnxt
              </a>
              <span>·</span>
              <a
                href="https://design247pro.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-studio-accent transition-colors"
              >
                Design247Pro
              </a>
            </div>
          </div>
        </div>

        <div className="hidden lg:block h-5 w-px bg-studio-line mx-1" />

        <div className="hidden lg:flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium text-studio-ink truncate max-w-[200px]">
            {activeModel?.name || 'No model loaded'}
          </span>
          {modelStats && (
            <span className="text-[11px] font-mono text-studio-muted bg-studio-bg border border-studio-line rounded px-1.5 py-0.5 shrink-0">
              {modelStats.triangles.toLocaleString()} tris · {modelStats.meshCount} meshes
            </span>
          )}
          {backendOnline === false && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 shrink-0"
              title="Backend API unreachable. Local preview still works."
            >
              <CloudOff className="w-3 h-3" />
              Offline mode
            </span>
          )}
        </div>
      </div>

      {/* Right: Studio Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenUpload}
          disabled={isUploading}
          className="h-8 px-3 rounded-lg bg-studio-bg hover:bg-[#e7e4dc] text-studio-ink text-[12px] font-medium border border-studio-line flex items-center gap-1.5 transition-colors disabled:opacity-60"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isUploading ? 'Uploading…' : 'Upload GLB'}</span>
        </button>

        <button
          type="button"
          onClick={onScreenshot}
          title="Export PNG Snapshot"
          className="h-8 w-8 rounded-lg bg-white hover:bg-studio-bg text-studio-ink border border-studio-line flex items-center justify-center transition-colors"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onSavePreset}
          className="h-8 px-3 rounded-lg bg-studio-ink hover:bg-[#2a2a2e] text-white text-[12px] font-medium flex items-center gap-1.5 shadow-sm transition-colors"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Save Preset</span>
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title={inspectorOpen ? 'Hide Inspector' : 'Show Inspector'}
          aria-label={inspectorOpen ? 'Hide Inspector' : 'Show Inspector'}
          aria-expanded={inspectorOpen}
          className="h-8 w-8 rounded-lg bg-white hover:bg-studio-bg text-studio-ink border border-studio-line flex items-center justify-center transition-colors"
        >
          {inspectorOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}
