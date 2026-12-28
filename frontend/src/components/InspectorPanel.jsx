import { Box, Layers, MapPin, Palette, SlidersHorizontal, BookmarkCheck } from 'lucide-react';
import { SceneTab } from './panels/SceneTab.jsx';
import { MaterialTab } from './panels/MaterialTab.jsx';
import { HotspotsTab } from './panels/HotspotsTab.jsx';
import { ModelsTab } from './panels/ModelsTab.jsx';
import { SavedTab } from './panels/SavedTab.jsx';

const TABS = [
  { id: 'scene', label: 'Scene', icon: SlidersHorizontal },
  { id: 'material', label: 'Finish', icon: Palette },
  { id: 'hotspots', label: 'Pins', icon: MapPin },
  { id: 'models', label: 'Assets', icon: Layers },
  { id: 'saved', label: 'Saved', icon: BookmarkCheck },
];

export function InspectorPanel({
  activeTab,
  onTabChange,
  sceneProps,
  materialProps,
  hotspotProps,
  modelsProps,
  savedProps,
}) {
  return (
    <aside className="w-full lg:w-[328px] shrink-0 h-[44%] lg:h-full bg-white border-t lg:border-t-0 lg:border-l border-studio-line flex flex-col z-20">
      {/* Compact Tab Rail */}
      <nav className="grid grid-cols-5 border-b border-studio-line bg-[#faf9f7] shrink-0">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative py-2.5 px-1 flex flex-col items-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-studio-ink bg-white' : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-studio-accent' : ''}`} />
              <span>{tab.label}</span>
              {active && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-studio-ink rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {activeTab === 'scene' && <SceneTab {...sceneProps} />}
        {activeTab === 'material' && <MaterialTab {...materialProps} />}
        {activeTab === 'hotspots' && <HotspotsTab {...hotspotProps} />}
        {activeTab === 'models' && <ModelsTab {...modelsProps} />}
        {activeTab === 'saved' && <SavedTab {...savedProps} />}
      </div>

      {/* Subtle footer badge */}
      <div className="shrink-0 px-4 py-2.5 border-t border-studio-line bg-[#faf9f7] flex items-center justify-between text-[11px] text-studio-muted">
        <span className="flex items-center gap-1.5">
          <Box className="w-3 h-3" />
          <span>Three.js PBR · WebGL2</span>
        </span>
        <span className="font-mono text-[10px]">GLB / GLTF</span>
      </div>
    </aside>
  );
}
