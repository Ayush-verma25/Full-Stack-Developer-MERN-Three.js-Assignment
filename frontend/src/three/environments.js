import * as THREE from 'three';

/**
 * Generates crisp procedural HDRI-style environment cubemaps using PMREMGenerator.
 * Eliminates external CDN .hdr downloads, CORS errors, and offline loading failures.
 */
function buildLightformerScene(preset) {
  const scene = new THREE.Scene();

  const configs = {
    studio: {
      bg: '#d9d8d4',
      panels: [
        { pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], size: [12, 8], color: '#ffffff', intensity: 2.2 },
        { pos: [-7, 2.5, 4], rot: [0, Math.PI / 2.6, 0], size: [6, 5], color: '#fff7eb', intensity: 1.9 },
        { pos: [7, 3, -2], rot: [0, -Math.PI / 2, 0], size: [7, 4], color: '#e6f0ff', intensity: 1.5 },
        { pos: [0, 2, -8], rot: [0, 0, 0], size: [10, 3], color: '#f5f2eb', intensity: 1.1 },
      ],
    },
    showroom: {
      bg: '#c7b8a3',
      panels: [
        { pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], size: [10, 10], color: '#ffe8c2', intensity: 2.3 },
        { pos: [-6, 2, 5], rot: [0, Math.PI / 3, 0], size: [6, 5], color: '#ffd8a8', intensity: 2.0 },
        { pos: [6, 3.5, 3], rot: [0, -Math.PI / 2.5, 0], size: [5, 5], color: '#fff5e0', intensity: 1.4 },
        { pos: [0, -3, 0], rot: [-Math.PI / 2, 0, 0], size: [18, 18], color: '#6b5b49', intensity: 0.7 },
      ],
    },
    daylight: {
      bg: '#c7d9ea',
      panels: [
        { pos: [0, 8, 0], rot: [Math.PI / 2, 0, 0], size: [16, 16], color: '#d7ebff', intensity: 2.0 },
        { pos: [-7, 3, 5], rot: [0, Math.PI / 2.8, 0], size: [9, 6], color: '#ffffff', intensity: 2.6 },
        { pos: [7, 2.5, -3], rot: [0, -Math.PI / 2.2, 0], size: [7, 5], color: '#b7d7ff', intensity: 1.4 },
        { pos: [0, -3.5, 0], rot: [-Math.PI / 2, 0, 0], size: [20, 20], color: '#8f99a3', intensity: 0.65 },
      ],
    },
    gallery: {
      bg: '#262930',
      panels: [
        { pos: [2, 6, 2], rot: [Math.PI / 2, 0, 0], size: [5, 5], color: '#fff1d9', intensity: 3.1 },
        { pos: [-7, 2, 4], rot: [0, Math.PI / 2.5, 0], size: [4, 5], color: '#c4d8f5', intensity: 1.6 },
        { pos: [6, 3, -5], rot: [0, -Math.PI / 1.8, 0], size: [3, 6], color: '#ffd3a3', intensity: 2.1 },
      ],
    },
  };

  const cfg = configs[preset] || configs.studio;
  scene.background = new THREE.Color(cfg.bg);

  for (const p of cfg.panels) {
    const geom = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const color = new THREE.Color(p.color).multiplyScalar(p.intensity);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    scene.add(mesh);
  }

  return scene;
}

export function createEnvironmentMap(renderer, preset) {
  if (!preset || preset === 'none') return null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = buildLightformerScene(preset);
  const renderTarget = pmrem.fromScene(envScene, 0.04);

  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  pmrem.dispose();

  return renderTarget;
}
