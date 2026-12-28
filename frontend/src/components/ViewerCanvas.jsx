import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Crosshair, Loader2, Upload, X } from 'lucide-react';
import { ViewerEngine } from '../three/ViewerEngine.js';
import { isDarkColor } from '../utils/constants.js';

export const ViewerCanvas = forwardRef(function ViewerCanvas(
  {
    modelUrl,
    backgroundColor,
    wireframeMode,
    showGrid,
    showHotspots,
    autoRotate,
    hdriPreset,
    lighting,
    materialOverride,
    hotspots,
    selectedHotspotId,
    hotspotPlacementMode,
    onSelectHotspot,
    onModelLoaded,
    onModelError,
    onSurfaceClick,
    onFileDrop,
  },
  ref
) {
  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const pinRefs = useRef(new Map());
  const cardRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [loadError, setLoadError] = useState('');

  const callbacksRef = useRef({});
  callbacksRef.current = { onSurfaceClick, onModelLoaded, onModelError, selectedHotspotId, showHotspots };

  useImperativeHandle(ref, () => ({
    resetCamera: () => engineRef.current?.resetCamera(),
    getCameraState: () => engineRef.current?.getCameraState(),
    setCameraState: (pos, target) => engineRef.current?.setCameraState(pos, target),
    captureScreenshot: () => engineRef.current?.captureScreenshot(),
  }));

  // Initialize Three.js engine once
  useEffect(() => {
    if (!containerRef.current) return;

    const engine = new ViewerEngine(containerRef.current, {
      onSurfaceClick: (hit) => callbacksRef.current.onSurfaceClick?.(hit),
      onHotspotPositions: (projected) => {
        for (const pt of projected) {
          const el = pinRefs.current.get(pt.id);
          if (el) {
            el.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(-50%, -50%)`;
            el.style.opacity = pt.visible ? '1' : '0';
            el.style.pointerEvents = pt.visible ? 'auto' : 'none';
          }
          if (cardRef.current && callbacksRef.current.selectedHotspotId === pt.id) {
            cardRef.current.style.transform = `translate(${pt.x}px, ${pt.y - 26}px) translate(-50%, -100%)`;
            cardRef.current.style.opacity = pt.visible ? '1' : '0';
          }
        }
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Load model whenever modelUrl changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !modelUrl) return;

    let cancelled = false;
    setLoading(true);
    setLoadProgress(0);
    setLoadError('');

    engine
      .loadModel(modelUrl, (pct) => {
        if (!cancelled) setLoadProgress(pct);
      })
      .then((stats) => {
        if (cancelled) return;
        engine.applyMaterialOverride(materialOverride);
        engine.setWireframe(wireframeMode);
        setLoading(false);
        callbacksRef.current.onModelLoaded?.(stats);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err?.message || 'Could not load 3D model.';
        setLoadError(msg);
        setLoading(false);
        callbacksRef.current.onModelError?.(msg);
      });

    return () => {
      cancelled = true;
    };
  }, [modelUrl]);

  // Sync viewer state properties cleanly into Three.js engine
  useEffect(() => {
    engineRef.current?.setBackground(backgroundColor);
  }, [backgroundColor]);

  useEffect(() => {
    engineRef.current?.setWireframe(wireframeMode);
  }, [wireframeMode]);

  useEffect(() => {
    engineRef.current?.setGridVisible(showGrid);
  }, [showGrid]);

  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    engineRef.current?.setEnvironment(hdriPreset);
  }, [hdriPreset]);

  useEffect(() => {
    engineRef.current?.setLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    engineRef.current?.applyMaterialOverride(materialOverride);
  }, [materialOverride]);

  useEffect(() => {
    engineRef.current?.setHotspots(hotspots || []);
  }, [hotspots]);

  useEffect(() => {
    engineRef.current?.setHotspotPlacementMode(hotspotPlacementMode);
  }, [hotspotPlacementMode]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileDrop?.(file);
  };

  const activeHotspot = showHotspots
    ? (hotspots || []).find((h) => h.id === selectedHotspotId)
    : null;
  const darkBg = isDarkColor(backgroundColor);

  return (
    <div
      className="relative flex-1 min-w-0 min-h-0 h-full w-full overflow-hidden select-none"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* WebGL Canvas Container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* 3D Projected Hotspots Overlay */}
      {showHotspots && !loading && (hotspots || []).length > 0 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {hotspots.map((hs, idx) => {
            const isActive = hs.id === selectedHotspotId;
            return (
              <button
                key={hs.id}
                type="button"
                ref={(el) => {
                  if (el) pinRefs.current.set(hs.id, el);
                  else pinRefs.current.delete(hs.id);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHotspot?.(isActive ? null : hs.id);
                }}
                style={{ left: 0, top: 0, opacity: 0 }}
                className={`absolute w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold transition-colors shadow-md border-2 ${
                  isActive
                    ? 'bg-studio-accent text-white border-white scale-110 z-20'
                    : 'bg-studio-ink/90 text-white border-white/90 hover:bg-studio-accent z-10'
                }`}
                title={hs.title}
              >
                {idx + 1}
              </button>
            );
          })}

          {activeHotspot && (
            <div
              ref={cardRef}
              style={{ left: 0, top: 0, opacity: 0 }}
              className="absolute z-30 pointer-events-auto w-64 rounded-xl bg-white/95 backdrop-blur-md border border-studio-line shadow-studio p-3.5 text-left"
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div>
                  <span className="inline-block text-[10px] font-medium uppercase tracking-wider text-studio-accent bg-amber-50 border border-amber-200/70 rounded px-1.5 py-0.5 mb-1">
                    {activeHotspot.tag || 'Detail'}
                  </span>
                  <h4 className="text-[13px] font-semibold text-studio-ink leading-snug">
                    {activeHotspot.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectHotspot?.(null)}
                  className="p-0.5 rounded text-studio-muted hover:text-studio-ink hover:bg-studio-bg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeHotspot.description && (
                <p className="text-[12px] text-studio-muted leading-relaxed">
                  {activeHotspot.description}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hotspot Placement Banner */}
      {hotspotPlacementMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-studio-ink text-white text-[12px] font-medium px-3.5 py-2 rounded-full shadow-pill flex items-center gap-2">
          <Crosshair className="w-3.5 h-3.5 text-amber-400" />
          <span>Click anywhere on the 3D model to place an annotation pin</span>
        </div>
      )}

      {/* Bottom-left subtle navigation hint */}
      <div
        className={`hidden xl:flex absolute bottom-4 left-4 z-20 items-center gap-2 px-3 py-1.5 rounded-full text-[11px] backdrop-blur-md border ${
          darkBg
            ? 'bg-black/45 border-white/15 text-white/85'
            : 'bg-white/85 border-studio-line text-studio-muted'
        }`}
      >
        <span>Drag: Rotate</span>
        <span>·</span>
        <span>Scroll: Zoom</span>
        <span>·</span>
        <span>Right-click: Pan</span>
        <span>·</span>
        <span>Dbl-click: Reset</span>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-40 bg-studio-bg/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
          <div className="bg-white/95 border border-studio-line shadow-studio rounded-2xl px-6 py-4 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-studio-accent animate-spin" />
            <div className="text-left">
              <div className="text-[13px] font-semibold text-studio-ink">Loading 3D Asset</div>
              <div className="text-[11px] text-studio-muted font-mono">
                {loadProgress > 0 ? `${loadProgress}% downloaded` : 'Parsing geometry & PBR materials…'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {loadError && !loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-6 pointer-events-none">
          <div className="pointer-events-auto max-w-sm bg-white border border-red-200 shadow-studio rounded-2xl p-5 text-center">
            <div className="text-[14px] font-semibold text-red-700 mb-1">Model Load Failed</div>
            <p className="text-[12px] text-studio-muted">{loadError}</p>
          </div>
        </div>
      )}

      {/* Drag & Drop Upload Overlay */}
      {isDragOver && (
        <div className="absolute inset-3 z-50 rounded-2xl border-2 border-dashed border-studio-accent bg-white/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2 pointer-events-none">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
            <Upload className="w-6 h-6 text-studio-accent" />
          </div>
          <div className="text-[15px] font-semibold text-studio-ink">Drop .glb or .gltf model</div>
          <div className="text-[12px] text-studio-muted">
            Instant preview in Three.js & automatic upload to backend
          </div>
        </div>
      )}
    </div>
  );
});
