import { Crosshair, Grid3X3, MapPin, RotateCcw, RotateCw, Spline } from 'lucide-react';

export function QuickToolbar({
  wireframeMode,
  showGrid,
  showHotspots,
  autoRotate,
  hotspotPlacementMode,
  onToggleWireframe,
  onToggleGrid,
  onToggleHotspots,
  onToggleAutoRotate,
  onTogglePlacementMode,
  onResetCamera,
}) {
  const items = [
    {
      id: 'wireframe',
      icon: Spline,
      label: 'Wireframe',
      active: wireframeMode,
      onClick: onToggleWireframe,
    },
    {
      id: 'grid',
      icon: Grid3X3,
      label: 'Grid',
      active: showGrid,
      onClick: onToggleGrid,
    },
    {
      id: 'hotspots',
      icon: MapPin,
      label: 'Pins',
      active: showHotspots,
      onClick: onToggleHotspots,
    },
    {
      id: 'place',
      icon: Crosshair,
      label: 'Add Pin',
      active: hotspotPlacementMode,
      onClick: onTogglePlacementMode,
      accent: true,
    },
    {
      id: 'rotate',
      icon: RotateCw,
      label: 'Orbit',
      active: autoRotate,
      onClick: onToggleAutoRotate,
    },
  ];

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 lg:left-auto lg:right-4 lg:translate-x-0 z-20 flex items-center gap-1 p-1.5 rounded-full bg-white/95 backdrop-blur-md border border-studio-line shadow-pill">
      {items.map((item) => {
        const Icon = item.icon;
        const activeClass = item.active
          ? item.accent
            ? 'bg-studio-accent text-white shadow-sm'
            : 'bg-studio-ink text-white shadow-sm'
          : 'text-studio-ink/80 hover:bg-studio-bg';
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            title={item.label}
            className={`h-8 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition-all ${activeClass}`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
      <div className="h-4 w-px bg-studio-line mx-0.5" />
      <button
        type="button"
        onClick={onResetCamera}
        title="Reset Camera View"
        className="h-8 w-8 rounded-full text-studio-ink/80 hover:bg-studio-bg flex items-center justify-center transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
