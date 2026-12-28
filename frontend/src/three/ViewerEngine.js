import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createEnvironmentMap } from './environments.js';
import { getProceduralTexture } from './textures.js';
import { isDarkColor } from '../utils/constants.js';

export class ViewerEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.loader = new GLTFLoader();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.modelRoot = null;
    this.modelGroup = new THREE.Group();
    this.modelGroup.name = 'ActiveProductGroup';
    this.meshes = [];
    this.originalMaterials = new Map();
    this.envRenderTarget = null;
    this.currentHdri = 'studio';
    this.currentBg = '#f0eee9';
    this.wireframeMode = false;
    this.hotspots = [];
    this.hotspotPlacementMode = false;
    this.disposed = false;
    this.pointerDownPos = { x: 0, y: 0 };

    this._initScene();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentBg);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 100);
    this.camera.position.set(2.4, 1.65, 2.75);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // OrbitControls: Rotate, Zoom, Pan
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 12;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.set(0, 0.55, 0);
    this.controls.update();

    // Minimal Light Setup (Mandatory: Ambient + Directional) + soft studio rim
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
    this.keyLight.position.set(4.2, 6.2, 3.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 18;
    const d = 2.6;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdce8ff, 0.45);
    this.rimLight.position.set(-4.0, 3.5, -3.5);
    this.scene.add(this.rimLight);

    // Subtle shadow-receiving floor plane
    const floorGeom = new THREE.PlaneGeometry(30, 30);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    this.shadowFloor = new THREE.Mesh(floorGeom, floorMat);
    this.shadowFloor.rotation.x = -Math.PI / 2;
    this.shadowFloor.receiveShadow = true;
    this.scene.add(this.shadowFloor);

    // Architectural studio grid helper
    this.gridHelper = new THREE.GridHelper(10, 20, 0x99968d, 0xd4d1c9);
    this.gridHelper.position.y = 0.001;
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.42;
    this.scene.add(this.gridHelper);

    this.scene.add(this.modelGroup);
    this.setEnvironment('studio');
  }

  _bindEvents() {
    this.resizeObserver = new ResizeObserver(() => this._handleResize());
    this.resizeObserver.observe(this.container);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('dblclick', this._onDoubleClick);
  }

  _handleResize() {
    if (this.disposed || !this.container) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  _onPointerDown = (e) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  _onPointerUp = (e) => {
    if (!this.hotspotPlacementMode || !this.modelRoot) return;
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 5) return; // Ignore orbit drags

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.meshes, true);
    if (hits.length > 0) {
      const hit = hits[0];
      const p = hit.point;
      this.callbacks.onSurfaceClick?.({
        position: {
          x: Number(p.x.toFixed(3)),
          y: Number(p.y.toFixed(3)),
          z: Number(p.z.toFixed(3)),
        },
        meshName: hit.object.name || 'Part',
      });
    }
  };

  _onDoubleClick = () => {
    if (!this.hotspotPlacementMode) {
      this.resetCamera();
    }
  };

  _clearCurrentModel() {
    if (!this.modelRoot) return;
    this.modelGroup.remove(this.modelRoot);
    this.modelRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    this.originalMaterials.forEach((orig) => {
      const mats = Array.isArray(orig) ? orig : [orig];
      mats.forEach((m) => m?.dispose?.());
    });
    this.originalMaterials.clear();
    this.meshes = [];
    this.modelRoot = null;
  }

  async loadModel(url, onProgress) {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          if (this.disposed) return;
          this._clearCurrentModel();

          const root = gltf.scene || gltf.scenes[0];
          if (!root) {
            reject(new Error('GLB/GLTF file does not contain a valid 3D scene.'));
            return;
          }

          // Compute bounding box & normalize size/position so every asset frames cleanly
          root.updateMatrixWorld(true);
          const rawBox = new THREE.Box3().setFromObject(root);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
          const scaleFactor = 1.65 / maxDim;

          root.scale.setScalar(scaleFactor);
          root.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(root);
          const center = scaledBox.getCenter(new THREE.Vector3());
          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= scaledBox.min.y; // Sit flush on studio floor y = 0

          let triangles = 0;
          let vertices = 0;
          const meshNames = [];

          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;

              const clonedMat = Array.isArray(obj.material)
                ? obj.material.map((m) => m.clone())
                : obj.material?.clone();
              this.originalMaterials.set(obj.uuid, clonedMat);

              // Clone again for active display so snapshots stay untouched
              obj.material = Array.isArray(clonedMat)
                ? clonedMat.map((m) => m.clone())
                : clonedMat?.clone();

              this.meshes.push(obj);
              const label = (obj.name || `Mesh_${this.meshes.length}`).replace(/_/g, ' ');
              meshNames.push({ id: obj.name || obj.uuid, label });

              const geom = obj.geometry;
              if (geom) {
                const posAttr = geom.getAttribute('position');
                if (posAttr) vertices += posAttr.count;
                if (geom.index) triangles += Math.floor(geom.index.count / 3);
                else if (posAttr) triangles += Math.floor(posAttr.count / 3);
              }
            }
          });

          this.modelRoot = root;
          this.modelGroup.add(root);
          this.modelRoot.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(this.modelRoot);
          const finalSize = finalBox.getSize(new THREE.Vector3());

          this.defaultFocusTarget = new THREE.Vector3(0, finalSize.y * 0.48, 0);
          const dist = Math.max(finalSize.x, finalSize.y, finalSize.z) * 1.95;
          this.defaultCameraPos = new THREE.Vector3(dist * 0.85, Math.max(finalSize.y * 0.95, 1.15), dist * 0.95);

          this.resetCamera();
          this.setWireframe(this.wireframeMode);

          resolve({
            meshes: meshNames,
            triangles,
            vertices,
            meshCount: this.meshes.length,
            dimensions: {
              w: Number(finalSize.x.toFixed(2)),
              h: Number(finalSize.y.toFixed(2)),
              d: Number(finalSize.z.toFixed(2)),
            },
          });
        },
        (evt) => {
          if (evt.total > 0) {
            onProgress?.(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
        (err) => {
          reject(err instanceof Error ? err : new Error('Failed to load 3D model file.'));
        }
      );
    });
  }

  setBackground(hex) {
    this.currentBg = hex;
    this.scene.background = new THREE.Color(hex);
    const dark = isDarkColor(hex);
    this.gridHelper.material.color.setHex(dark ? 0x565962 : 0xcfcac0);
    this.gridHelper.material.opacity = dark ? 0.35 : 0.45;
    this.shadowFloor.material.opacity = dark ? 0.36 : 0.16;
  }

  setGridVisible(visible) {
    this.gridHelper.visible = Boolean(visible);
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = Boolean(enabled);
    this.controls.autoRotateSpeed = 1.6;
  }

  setLighting({ ambientIntensity, directionalIntensity, exposure }) {
    if (typeof ambientIntensity === 'number') {
      this.ambientLight.intensity = ambientIntensity;
    }
    if (typeof directionalIntensity === 'number') {
      this.keyLight.intensity = directionalIntensity;
      this.rimLight.intensity = directionalIntensity * 0.24;
    }
    if (typeof exposure === 'number') {
      this.renderer.toneMappingExposure = exposure;
    }
  }

  setEnvironment(preset) {
    this.currentHdri = preset;
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (!preset || preset === 'none') {
      this.scene.environment = null;
      return;
    }
    this.envRenderTarget = createEnvironmentMap(this.renderer, preset);
    this.scene.environment = this.envRenderTarget?.texture || null;
  }

  setWireframe(enabled) {
    this.wireframeMode = Boolean(enabled);
    for (const mesh of this.meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (mat) {
          mat.wireframe = this.wireframeMode;
          mat.needsUpdate = true;
        }
      });
    }
  }

  applyMaterialOverride({ preset = 'original', colorTint = '#ffffff', useTint = false, roughness, metalness, targetMesh = '__all__' }) {
    const tex = getProceduralTexture(preset);

    for (const mesh of this.meshes) {
      const matchesTarget =
        targetMesh === '__all__' || mesh.name === targetMesh || mesh.uuid === targetMesh;

      const orig = this.originalMaterials.get(mesh.uuid);
      if (!orig) continue;

      if (!matchesTarget || (preset === 'original' && !useTint)) {
        // Restore original material snapshot cleanly
        const restored = Array.isArray(orig) ? orig.map((m) => m.clone()) : orig.clone();
        const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        oldMats.forEach((m) => m?.dispose?.());
        mesh.material = restored;
      } else {
        const base = Array.isArray(orig) ? orig[0] : orig;
        const mat = base.clone();

        if (preset === 'glass') {
          mat.color = new THREE.Color(useTint ? colorTint : '#d8eaf0');
          mat.map = null;
          mat.transparent = true;
          mat.opacity = 0.42;
          mat.roughness = typeof roughness === 'number' ? roughness : 0.14;
          mat.metalness = typeof metalness === 'number' ? metalness : 0.05;
        } else {
          mat.transparent = false;
          mat.opacity = 1.0;

          if (preset !== 'original' && tex) {
            mat.map = tex;
            mat.color = new THREE.Color(useTint ? colorTint : '#ffffff');
          } else if (useTint) {
            mat.color = new THREE.Color(colorTint);
          }

          if (typeof roughness === 'number') mat.roughness = roughness;
          if (typeof metalness === 'number') mat.metalness = metalness;
        }

        const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        oldMats.forEach((m) => m?.dispose?.());
        mesh.material = mat;
      }

      const activeMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      activeMats.forEach((m) => {
        m.wireframe = this.wireframeMode;
        m.needsUpdate = true;
      });
    }
  }

  setHotspots(hotspots) {
    this.hotspots = Array.isArray(hotspots) ? hotspots : [];
  }

  setHotspotPlacementMode(enabled) {
    this.hotspotPlacementMode = Boolean(enabled);
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : 'grab';
  }

  getCameraState() {
    return {
      position: {
        x: Number(this.camera.position.x.toFixed(3)),
        y: Number(this.camera.position.y.toFixed(3)),
        z: Number(this.camera.position.z.toFixed(3)),
      },
      target: {
        x: Number(this.controls.target.x.toFixed(3)),
        y: Number(this.controls.target.y.toFixed(3)),
        z: Number(this.controls.target.z.toFixed(3)),
      },
    };
  }

  setCameraState(position, target) {
    if (position) {
      this.camera.position.set(position.x, position.y, position.z);
    }
    if (target) {
      this.controls.target.set(target.x, target.y, target.z);
    }
    this.controls.update();
  }

  resetCamera() {
    const pos = this.defaultCameraPos || new THREE.Vector3(2.4, 1.65, 2.75);
    const tgt = this.defaultFocusTarget || new THREE.Vector3(0, 0.55, 0);
    this.camera.position.copy(pos);
    this.controls.target.copy(tgt);
    this.controls.update();
  }

  captureScreenshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  _updateProjectedHotspots() {
    if (!this.callbacks.onHotspotPositions || this.hotspots.length === 0) {
      return;
    }
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const vec = new THREE.Vector3();

    const projected = this.hotspots.map((hs) => {
      vec.set(hs.position.x, hs.position.y, hs.position.z);
      vec.project(this.camera);
      const visible = vec.z >= -1 && vec.z <= 1;
      return {
        id: hs.id,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible,
      };
    });

    this.callbacks.onHotspotPositions(projected);
  }

  _animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this._updateProjectedHotspots();
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('dblclick', this._onDoubleClick);
    this._clearCurrentModel();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
