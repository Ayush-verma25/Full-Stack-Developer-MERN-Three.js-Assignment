import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header.jsx';
import { InspectorPanel } from './components/InspectorPanel.jsx';
import { QuickToolbar } from './components/QuickToolbar.jsx';
import { Toast } from './components/Toast.jsx';
import { ViewerCanvas } from './components/ViewerCanvas.jsx';
import { api } from './services/api.js';
import { DEFAULT_VIEWER_STATE } from './utils/constants.js';

export default function App() {
  const viewerRef = useRef(null);
  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const pendingCameraRestoreRef = useRef(null);

  const [models, setModels] = useState([]);
  const [activeModel, setActiveModel] = useState(null);
  const [modelStats, setModelStats] = useState(null);
  const [meshes, setMeshes] = useState([]);

  const [backgroundColor, setBackgroundColor] = useState(DEFAULT_VIEWER_STATE.backgroundColor);
  const [wireframeMode, setWireframeMode] = useState(DEFAULT_VIEWER_STATE.wireframeMode);
  const [showGrid, setShowGrid] = useState(DEFAULT_VIEWER_STATE.showGrid);
  const [showHotspots, setShowHotspots] = useState(DEFAULT_VIEWER_STATE.showHotspots);
  const [autoRotate, setAutoRotate] = useState(DEFAULT_VIEWER_STATE.autoRotate);
  const [hdriPreset, setHdriPreset] = useState(DEFAULT_VIEWER_STATE.hdriPreset);
  const [lighting, setLighting] = useState(DEFAULT_VIEWER_STATE.lighting);
  const [materialOverride, setMaterialOverride] = useState(DEFAULT_VIEWER_STATE.materialOverride);

  const [hotspots, setHotspots] = useState([]);
  const [selectedHotspotId, setSelectedHotspotId] = useState(null);
  const [hotspotPlacementMode, setHotspotPlacementMode] = useState(false);
  const [pendingPoint, setPendingPoint] = useState(null);

  const [savedPresets, setSavedPresets] = useState([]);
  const [backendOnline, setBackendOnline] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingPresets, setIsLoadingPresets] = useState(false);

  const [activeTab, setActiveTab] = useState('scene');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchBackendData = useCallback(async () => {
    setIsLoadingPresets(true);
    try {
      const [health, modelList, presetList] = await Promise.all([
        api.getHealth(),
        api.listModels(),
        api.listSettings(),
      ]);
      setBackendOnline(Boolean(health?.success && health.database?.state === 'connected'));
      setModels(modelList);
      setSavedPresets(presetList);

      if (modelList.length > 0) {
        setActiveModel((prev) => {
          if (prev) return prev;
          const hero =
            modelList.find((m) => m.storageKey === 'nordic-lounge-chair.glb') || modelList[0];
          setHotspots(hero.defaultHotspots || []);
          return hero;
        });
      }
    } catch (err) {
      setBackendOnline(false);
      showToast('Backend API unreachable — upload a local GLB/GLTF to preview.', 'error');
    } finally {
      setIsLoadingPresets(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchBackendData();
  }, [fetchBackendData]);

  const handleSelectModel = useCallback((model) => {
    setActiveModel(model);
    setSelectedHotspotId(null);
    setPendingPoint(null);
    setHotspotPlacementMode(false);
    setMaterialOverride(DEFAULT_VIEWER_STATE.materialOverride);
    setHotspots(model.defaultHotspots || []);
  }, []);

  const handleFileUpload = useCallback(
    async (file) => {
      if (!file) return;
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext !== 'glb' && ext !== 'gltf') {
        showToast('Please select a valid .glb or .gltf 3D model file.', 'error');
        return;
      }

      const displayName = file.name.replace(/\.(glb|gltf)$/i, '').replace(/[-_]+/g, ' ');
      const localUrl = URL.createObjectURL(file);

      // Immediate preview in Three.js while uploading to Express + Multer
      const tempModel = {
        id: `local-${Date.now()}`,
        name: displayName,
        format: ext,
        sizeBytes: file.size,
        category: 'Custom Upload',
        fileUrl: localUrl,
        isLocalOnly: true,
        defaultHotspots: [],
      };
      setActiveModel(tempModel);
      setHotspots([]);
      setSelectedHotspotId(null);
      setMaterialOverride(DEFAULT_VIEWER_STATE.materialOverride);
      setActiveTab('models');

      setIsUploading(true);
      try {
        const uploaded = await api.uploadModel(file, {
          name: displayName,
          category: 'Custom Upload',
        });
        setBackendOnline(true);
        setModels((prev) => [uploaded, ...prev]);
        setActiveModel(uploaded);
        URL.revokeObjectURL(localUrl);
        showToast(`Uploaded "${uploaded.name}" to server.`, 'success');
      } catch (err) {
        setModels((prev) => [tempModel, ...prev]);
        showToast(`Local preview active (server upload skipped: ${err.message})`, 'info');
      } finally {
        setIsUploading(false);
      }
    },
    [showToast]
  );

  const handleDeleteModel = useCallback(
    async (model) => {
      try {
        await api.deleteModel(model.id);
        setModels((prev) => {
          const next = prev.filter((m) => m.id !== model.id);
          if (activeModel?.id === model.id && next.length > 0) {
            handleSelectModel(next[0]);
          }
          return next;
        });
        showToast(`Deleted "${model.name}".`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [activeModel, handleSelectModel, showToast]
  );

  const handleSavePreset = useCallback(
    async (customName = '') => {
      if (!activeModel) {
        showToast('Load a 3D model before saving viewer settings.', 'error');
        return false;
      }
      setIsSaving(true);
      try {
        const cameraState = viewerRef.current?.getCameraState();
        const label =
          customName ||
          `${activeModel.name} · ${new Intl.DateTimeFormat(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date())}`;

        const saved = await api.saveSettings({
          name: label,
          modelId:
            activeModel.id && /^[0-9a-fA-F]{24}$/.test(activeModel.id)
              ? activeModel.id
              : null,
          modelName: activeModel.name,
          modelUrl: activeModel.relativePath || activeModel.fileUrl || '',
          backgroundColor,
          wireframeMode,
          showGrid,
          showHotspots,
          autoRotate,
          hdriPreset,
          lighting,
          materialOverride,
          cameraPosition: cameraState?.position,
          cameraTarget: cameraState?.target,
          hotspots,
        });

        setBackendOnline(true);
        setSavedPresets((prev) => [saved, ...prev]);
        setActiveTab('saved');
        showToast(`Saved "${saved.name}" to MongoDB.`, 'success');
        return true;
      } catch (err) {
        showToast(`Failed to save preset: ${err.message}`, 'error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      activeModel,
      autoRotate,
      backgroundColor,
      hdriPreset,
      hotspots,
      lighting,
      materialOverride,
      showGrid,
      showHotspots,
      showToast,
      wireframeMode,
    ]
  );

  const handleLoadPreset = useCallback(
    (preset) => {
      setBackgroundColor(preset.backgroundColor || DEFAULT_VIEWER_STATE.backgroundColor);
      setWireframeMode(Boolean(preset.wireframeMode));
      setShowGrid(preset.showGrid ?? true);
      setShowHotspots(preset.showHotspots ?? true);
      setAutoRotate(Boolean(preset.autoRotate));
      setHdriPreset(preset.hdriPreset || 'studio');
      if (preset.lighting) setLighting(preset.lighting);
      if (preset.materialOverride) setMaterialOverride(preset.materialOverride);
      setHotspots(preset.hotspots || []);
      setSelectedHotspotId(null);

      if (preset.modelUrl) {
        const resolved = api.resolveUrl(preset.modelUrl);
        const match = models.find(
          (m) => m.fileUrl === resolved || m.relativePath === preset.modelUrl
        );
        if (match && match.id !== activeModel?.id) {
          pendingCameraRestoreRef.current = {
            position: preset.cameraPosition,
            target: preset.cameraTarget,
          };
          setActiveModel(match);
        } else if (preset.cameraPosition || preset.cameraTarget) {
          viewerRef.current?.setCameraState(preset.cameraPosition, preset.cameraTarget);
        }
      } else if (preset.cameraPosition || preset.cameraTarget) {
        viewerRef.current?.setCameraState(preset.cameraPosition, preset.cameraTarget);
      }

      showToast(`Loaded preset "${preset.name}".`, 'success');
    },
    [activeModel, models, showToast]
  );

  const handleDeletePreset = useCallback(
    async (id) => {
      try {
        await api.deleteSettings(id);
        setSavedPresets((prev) => prev.filter((p) => p.id !== id));
        showToast('Preset deleted from MongoDB.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const handleModelLoaded = useCallback((stats) => {
    setModelStats(stats);
    setMeshes(stats.meshes || []);
    if (pendingCameraRestoreRef.current) {
      const { position, target } = pendingCameraRestoreRef.current;
      viewerRef.current?.setCameraState(position, target);
      pendingCameraRestoreRef.current = null;
    }
  }, []);

  const handleSurfaceClick = useCallback((hit) => {
    setPendingPoint(hit);
    setHotspotPlacementMode(false);
    setInspectorOpen(true);
    setActiveTab('hotspots');
  }, []);

  const handleConfirmHotspot = useCallback(
    (data) => {
      const newPin = {
        id: `hs-${Date.now()}`,
        ...data,
      };
      setHotspots((prev) => [...prev, newPin]);
      setSelectedHotspotId(newPin.id);
      setShowHotspots(true);
      setPendingPoint(null);
      showToast(`Pinned "${newPin.title}" on model.`, 'success');
    },
    [showToast]
  );

  const handleScreenshot = useCallback(() => {
    const dataUrl = viewerRef.current?.captureScreenshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${(activeModel?.name || 'studio3d').toLowerCase().replace(/\s+/g, '-')}-render.png`;
    link.click();
    showToast('Exported PNG render snapshot.', 'success');
  }, [activeModel, showToast]);

  return (
    <div className="h-screen w-screen flex flex-col bg-studio-bg overflow-hidden">
      {/* Hidden global file input for GLB/GLTF uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file);
          e.target.value = '';
        }}
      />

      <Header
        activeModel={activeModel}
        modelStats={modelStats}
        backendOnline={backendOnline}
        isUploading={isUploading}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onOpenUpload={() => fileInputRef.current?.click()}
        onSavePreset={() => handleSavePreset('')}
        onScreenshot={handleScreenshot}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Main Split Workspace */}
      <main className="flex-1 min-h-0 min-w-0 flex flex-col lg:flex-row relative overflow-hidden">
        <div className="relative flex-1 min-h-0 min-w-0 h-full overflow-hidden">
          <ViewerCanvas
            ref={viewerRef}
            modelUrl={activeModel?.fileUrl}
            backgroundColor={backgroundColor}
            wireframeMode={wireframeMode}
            showGrid={showGrid}
            showHotspots={showHotspots}
            autoRotate={autoRotate}
            hdriPreset={hdriPreset}
            lighting={lighting}
            materialOverride={materialOverride}
            hotspots={hotspots}
            selectedHotspotId={selectedHotspotId}
            hotspotPlacementMode={hotspotPlacementMode}
            onSelectHotspot={setSelectedHotspotId}
            onModelLoaded={handleModelLoaded}
            onModelError={(msg) => showToast(msg, 'error')}
            onSurfaceClick={handleSurfaceClick}
            onFileDrop={handleFileUpload}
          />

          <QuickToolbar
            wireframeMode={wireframeMode}
            showGrid={showGrid}
            showHotspots={showHotspots}
            autoRotate={autoRotate}
            hotspotPlacementMode={hotspotPlacementMode}
            onToggleWireframe={() => setWireframeMode((v) => !v)}
            onToggleGrid={() => setShowGrid((v) => !v)}
            onToggleHotspots={() => setShowHotspots((v) => !v)}
            onToggleAutoRotate={() => setAutoRotate((v) => !v)}
            onTogglePlacementMode={() => {
              setHotspotPlacementMode((v) => !v);
              setPendingPoint(null);
            }}
            onResetCamera={() => viewerRef.current?.resetCamera()}
          />
        </div>

        {inspectorOpen && (
          <InspectorPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            sceneProps={{
              backgroundColor,
              onBackgroundChange: setBackgroundColor,
              wireframeMode,
              onWireframeChange: setWireframeMode,
              showGrid,
              onGridChange: setShowGrid,
              autoRotate,
              onAutoRotateChange: setAutoRotate,
              hdriPreset,
              onHdriChange: setHdriPreset,
              lighting,
              onLightingChange: setLighting,
            }}
            materialProps={{
              meshes,
              materialOverride,
              onChange: setMaterialOverride,
              onReset: () => setMaterialOverride(DEFAULT_VIEWER_STATE.materialOverride),
            }}
            hotspotProps={{
              hotspots,
              showHotspots,
              onToggleShow: setShowHotspots,
              selectedHotspotId,
              onSelectHotspot: setSelectedHotspotId,
              hotspotPlacementMode,
              onTogglePlacementMode: () => {
                setHotspotPlacementMode((v) => !v);
                setPendingPoint(null);
              },
              pendingPoint,
              onConfirmPending: handleConfirmHotspot,
              onCancelPending: () => setPendingPoint(null),
              onDeleteHotspot: (id) => {
                setHotspots((prev) => prev.filter((h) => h.id !== id));
                if (selectedHotspotId === id) setSelectedHotspotId(null);
              },
            }}
            modelsProps={{
              models,
              activeModel,
              isUploading,
              onSelectModel: handleSelectModel,
              onOpenUpload: () => fileInputRef.current?.click(),
              onDeleteModel: handleDeleteModel,
            }}
            savedProps={{
              savedPresets,
              isSaving,
              isLoading: isLoadingPresets,
              backendOnline,
              onSavePreset: handleSavePreset,
              onLoadPreset: handleLoadPreset,
              onDeletePreset: handleDeletePreset,
              onRefresh: fetchBackendData,
            }}
          />
        )}
      </main>
    </div>
  );
}
