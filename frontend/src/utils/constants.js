export const STUDIO_BACKGROUNDS = [
  { name: 'Alabaster', hex: '#f0eee9' },
  { name: 'Pure Studio', hex: '#f8f9fa' },
  { name: 'Warm Sand', hex: '#e5ddd0' },
  { name: 'Sage Mist', hex: '#dde3de' },
  { name: 'Slate Light', hex: '#d8dee6' },
  { name: 'Warm Taupe', hex: '#c8bfb3' },
  { name: 'Graphite', hex: '#2a2d33' },
  { name: 'Obsidian', hex: '#141518' },
];

export const HDRI_PRESETS = [
  { id: 'studio', label: 'Studio Softbox', desc: 'Balanced crisp overhead softboxes' },
  { id: 'showroom', label: 'Warm Showroom', desc: 'Golden architectural retail glow' },
  { id: 'daylight', label: 'Daylight Loft', desc: 'Cool north-window natural light' },
  { id: 'gallery', label: 'Evening Gallery', desc: 'Dramatic moody spotlight contrast' },
  { id: 'none', label: 'Direct Only', desc: 'Minimal ambient + directional light' },
];

export const MATERIAL_PRESETS = [
  { id: 'original', label: 'Original', swatch: '#d6d3cb', roughness: 0.55, metalness: 0.08 },
  { id: 'oak', label: 'White Oak', swatch: '#bfa074', roughness: 0.62, metalness: 0.02 },
  { id: 'walnut', label: 'Walnut', swatch: '#5e3b24', roughness: 0.52, metalness: 0.02 },
  { id: 'brass', label: 'Brushed Brass', swatch: '#caa45c', roughness: 0.26, metalness: 0.94 },
  { id: 'boucle', label: 'Oat Bouclé', swatch: '#e2dcd1', roughness: 0.94, metalness: 0.0 },
  { id: 'velvet', label: 'Terracotta', swatch: '#a84f34', roughness: 0.88, metalness: 0.0 },
  { id: 'ceramic', label: 'Slate Stone', swatch: '#4a5058', roughness: 0.44, metalness: 0.08 },
  { id: 'glass', label: 'Frosted Glass', swatch: '#dce8ed', roughness: 0.14, metalness: 0.05 },
];

export const DEFAULT_VIEWER_STATE = {
  backgroundColor: '#f0eee9',
  wireframeMode: false,
  showGrid: true,
  showHotspots: true,
  autoRotate: false,
  hdriPreset: 'studio',
  lighting: {
    ambientIntensity: 0.65,
    directionalIntensity: 1.85,
    exposure: 1.05,
  },
  materialOverride: {
    preset: 'original',
    colorTint: '#ffffff',
    useTint: false,
    roughness: 0.55,
    metalness: 0.08,
    targetMesh: '__all__',
  },
};

export function isDarkColor(hex) {
  const clean = (hex || '#f0eee9').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestamp(value) {
  if (!value) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return String(value);
  }
}
