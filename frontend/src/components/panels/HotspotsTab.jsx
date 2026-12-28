import { useState } from 'react';
import { Crosshair, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';

export function HotspotsTab({
  hotspots,
  showHotspots,
  onToggleShow,
  selectedHotspotId,
  onSelectHotspot,
  hotspotPlacementMode,
  onTogglePlacementMode,
  pendingPoint,
  onConfirmPending,
  onCancelPending,
  onDeleteHotspot,
}) {
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('Material');
  const [description, setDescription] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !pendingPoint) return;
    onConfirmPending({
      title: title.trim(),
      tag: tag.trim() || 'Detail',
      description: description.trim(),
      position: pendingPoint.position,
    });
    setTitle('');
    setDescription('');
  };

  return (
    <>
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
            3D Annotations ({hotspots.length})
          </h3>
          <button
            type="button"
            onClick={() => onToggleShow(!showHotspots)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-studio-ink hover:text-studio-accent"
          >
            {showHotspots ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showHotspots ? 'Visible' : 'Hidden'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePlacementMode}
          className={`w-full h-9 rounded-lg text-[12px] font-medium flex items-center justify-center gap-2 border transition-colors ${
            hotspotPlacementMode
              ? 'bg-studio-accent text-white border-studio-accent'
              : 'bg-studio-ink text-white border-studio-ink hover:bg-[#2a2a2e]'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{hotspotPlacementMode ? 'Cancel Placement' : 'Place New Annotation Pin'}</span>
        </button>

        {pendingPoint && (
          <form
            onSubmit={handleSubmit}
            className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5"
          >
            <div className="text-[11px] font-semibold text-studio-ink">
              New Pin on <span className="font-mono">{pendingPoint.meshName.replace(/_/g, ' ')}</span>
            </div>
            <input
              type="text"
              placeholder="Title (e.g., Solid Brass Joint)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="w-full h-8 px-2.5 rounded-lg border border-studio-line bg-white text-[12px] focus:outline-none focus:border-studio-ink"
            />
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-studio-line bg-white text-[12px] focus:outline-none focus:border-studio-ink"
            >
              <option value="Material">Material</option>
              <option value="Craft">Craft</option>
              <option value="Hardware">Hardware</option>
              <option value="Dimension">Dimension</option>
              <option value="Surface">Surface</option>
              <option value="Optics">Optics</option>
            </select>
            <textarea
              rows={2}
              placeholder="Short product specification or finish note…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2 rounded-lg border border-studio-line bg-white text-[12px] resize-none focus:outline-none focus:border-studio-ink"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 h-8 rounded-lg bg-studio-ink text-white text-[12px] font-medium flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Pin
              </button>
              <button
                type="button"
                onClick={onCancelPending}
                className="h-8 px-3 rounded-lg border border-studio-line bg-white text-[12px] text-studio-muted hover:text-studio-ink"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="space-y-2 pt-2 border-t border-studio-line">
        {hotspots.length === 0 ? (
          <div className="text-center py-8 px-3 rounded-xl border border-dashed border-studio-line text-[12px] text-studio-muted">
            No annotation pins on this model yet. Click “Place New Annotation Pin” above to add one directly on the 3D surface.
          </div>
        ) : (
          hotspots.map((hs, idx) => {
            const active = hs.id === selectedHotspotId;
            return (
              <div
                key={hs.id}
                onClick={() => onSelectHotspot(active ? null : hs.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                  active
                    ? 'border-studio-accent bg-amber-50/40'
                    : 'border-studio-line bg-white hover:bg-studio-bg/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                        active ? 'bg-studio-accent text-white' : 'bg-studio-ink text-white'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-studio-ink truncate">
                        {hs.title}
                      </div>
                      <span className="inline-block text-[10px] text-studio-muted uppercase tracking-wide">
                        {hs.tag || 'Detail'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteHotspot(hs.id);
                    }}
                    className="p-1 rounded text-studio-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete annotation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {hs.description && (
                  <p className="text-[11px] text-studio-muted mt-1.5 pl-7 leading-relaxed">
                    {hs.description}
                  </p>
                )}
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
