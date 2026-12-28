import { Check, Copy, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { formatBytes } from '../../utils/constants.js';

export function ModelsTab({
  models,
  activeModel,
  isUploading,
  onSelectModel,
  onOpenUpload,
  onDeleteModel,
}) {
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyUrl = (e, model) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(model.fileUrl);
    setCopiedId(model.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <>
      <section className="space-y-2.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
          Upload 3D Model
        </h3>
        <button
          type="button"
          onClick={onOpenUpload}
          disabled={isUploading}
          className="w-full py-5 px-3 rounded-xl border-2 border-dashed border-studio-line hover:border-studio-accent bg-studio-bg/40 hover:bg-amber-50/30 transition-colors flex flex-col items-center justify-center gap-1.5 text-center disabled:opacity-60"
        >
          <div className="w-9 h-9 rounded-xl bg-white border border-studio-line flex items-center justify-center shadow-xs">
            <Upload className="w-4 h-4 text-studio-ink" />
          </div>
          <div className="text-[12px] font-semibold text-studio-ink">
            {isUploading ? 'Uploading to server…' : 'Choose .glb or .gltf file'}
          </div>
          <div className="text-[11px] text-studio-muted">
            Or drag & drop anywhere onto the canvas (max 50 MB)
          </div>
        </button>
      </section>

      <section className="space-y-2 pt-2 border-t border-studio-line">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            Product Library ({models.length})
          </h3>
        </div>

        <div className="space-y-2">
          {models.map((model) => {
            const active = activeModel?.id === model.id || activeModel?.fileUrl === model.fileUrl;
            return (
              <div
                key={model.id || model.fileUrl}
                onClick={() => onSelectModel(model)}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  active
                    ? 'border-studio-ink bg-studio-bg shadow-xs'
                    : 'border-studio-line bg-white hover:border-studio-ink/35'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-semibold text-studio-ink truncate">
                        {model.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-[10px] text-studio-muted">
                      <span className="px-1.5 py-0.5 rounded bg-studio-bg border border-studio-line uppercase font-mono">
                        {model.format || 'glb'}
                      </span>
                      <span>{model.category || 'Product'}</span>
                      <span>·</span>
                      <span className="font-mono">{formatBytes(model.sizeBytes)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {model.fileUrl && !model.fileUrl.startsWith('blob:') && (
                      <button
                        type="button"
                        onClick={(e) => handleCopyUrl(e, model)}
                        title="Copy generated file URL"
                        className="p-1 rounded text-studio-muted hover:text-studio-ink hover:bg-white"
                      >
                        {copiedId === model.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    {!model.isSeeded && !model.isLocalOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteModel(model);
                        }}
                        title="Delete uploaded model"
                        className="p-1 rounded text-studio-muted hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {model.description && (
                  <p className="text-[11px] text-studio-muted mt-1.5 line-clamp-2 leading-relaxed">
                    {model.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
