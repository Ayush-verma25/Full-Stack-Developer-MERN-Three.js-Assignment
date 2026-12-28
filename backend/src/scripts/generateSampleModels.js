import fs from 'node:fs/promises';
import path from 'node:path';
import { getUploadDir } from '../config/storage.js';

/**
 * Pure Node.js glTF 2.0 binary (.glb) builder for crisp architectural furniture models.
 * Generates valid indexed meshes with normals, UVs, PBR materials, and named nodes.
 */
class GlbBuilder {
  constructor(name) {
    this.name = name;
    this.materials = [];
    this.meshes = [];
    this.nodes = [];
    this.accessors = [];
    this.bufferViews = [];
    this.chunks = [];
    this.byteLength = 0;
  }

  addMaterial({ name, baseColor = [0.8, 0.8, 0.8, 1], metallic = 0, roughness = 0.6, emissive = null }) {
    const mat = {
      name,
      pbrMetallicRoughness: {
        baseColorFactor: baseColor,
        metallicFactor: metallic,
        roughnessFactor: roughness,
      },
    };
    if (emissive) {
      mat.emissiveFactor = emissive;
    }
    const index = this.materials.length;
    this.materials.push(mat);
    return index;
  }

  _appendBuffer(typedArray, target) {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    const padded = pad ? Buffer.concat([raw, Buffer.alloc(pad)]) : raw;
    const byteOffset = this.byteLength;
    this.chunks.push(padded);
    this.byteLength += padded.length;

    const viewIndex = this.bufferViews.length;
    this.bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
      ...(target ? { target } : {}),
    });
    return viewIndex;
  }

  addMesh(name, geometry, materialIndex, transform = {}) {
    const positions = new Float32Array(geometry.positions);
    const normals = new Float32Array(geometry.normals);
    const uvs = new Float32Array(geometry.uvs);
    const indices = new Uint32Array(geometry.indices);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }

    const posView = this._appendBuffer(positions, 34962);
    const normView = this._appendBuffer(normals, 34962);
    const uvView = this._appendBuffer(uvs, 34962);
    const idxView = this._appendBuffer(indices, 34963);

    const posAccessor = this.accessors.length;
    this.accessors.push({
      bufferView: posView,
      componentType: 5126,
      count: positions.length / 3,
      type: 'VEC3',
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    });

    const normAccessor = this.accessors.length;
    this.accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: normals.length / 3,
      type: 'VEC3',
    });

    const uvAccessor = this.accessors.length;
    this.accessors.push({
      bufferView: uvView,
      componentType: 5126,
      count: uvs.length / 2,
      type: 'VEC2',
    });

    const idxAccessor = this.accessors.length;
    this.accessors.push({
      bufferView: idxView,
      componentType: 5125,
      count: indices.length,
      type: 'SCALAR',
    });

    const meshIndex = this.meshes.length;
    this.meshes.push({
      name,
      primitives: [
        {
          attributes: {
            POSITION: posAccessor,
            NORMAL: normAccessor,
            TEXCOORD_0: uvAccessor,
          },
          indices: idxAccessor,
          material: materialIndex,
        },
      ],
    });

    const node = { name, mesh: meshIndex };
    if (transform.translation) node.translation = transform.translation;
    if (transform.rotation) node.rotation = transform.rotation;
    if (transform.scale) node.scale = transform.scale;
    const nodeIndex = this.nodes.length;
    this.nodes.push(node);
    return nodeIndex;
  }

  toBuffer() {
    const binBuffer = Buffer.concat(this.chunks);
    const rootNodeIndices = this.nodes.map((_, i) => i);

    const gltf = {
      asset: {
        version: '2.0',
        generator: 'Studio3D Architectural GLB Generator',
      },
      scene: 0,
      scenes: [{ name: this.name, nodes: rootNodeIndices }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: binBuffer.length }],
    };

    const rawJson = Buffer.from(JSON.stringify(gltf), 'utf8');
    const jsonPad = (4 - (rawJson.length % 4)) % 4;
    const jsonChunkData = jsonPad
      ? Buffer.concat([rawJson, Buffer.alloc(jsonPad, 0x20)])
      : rawJson;

    const totalLength = 12 + 8 + jsonChunkData.length + 8 + binBuffer.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // "glTF"
    header.writeUInt32LE(2, 4); // version 2
    header.writeUInt32LE(totalLength, 8);

    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonChunkData.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuffer.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

    return Buffer.concat([header, jsonHeader, jsonChunkData, binHeader, binBuffer]);
  }
}

/* ---------- Vector helpers ---------- */
function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function quatFromEulerXYZ(rx, ry, rz) {
  const cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);
  const cy = Math.cos(ry / 2), sy = Math.sin(ry / 2);
  const cz = Math.cos(rz / 2), sz = Math.sin(rz / 2);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

/* ---------- Geometry Primitives ---------- */
function createRoundedBox(w, h, d, r = 0.04, seg = 5) {
  // Smooth pillowed/beveled box by mapping a subdivided cube onto a rounded box SDF shell
  const hx = Math.max(0.001, w / 2 - r);
  const hy = Math.max(0.001, h / 2 - r);
  const hz = Math.max(0.001, d / 2 - r);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const faces = [
    { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] },
    { u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, -1] },
    { u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0] },
    { u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] },
    { u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] },
    { u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0] },
  ];

  const steps = seg * 2 + 2;
  let baseIdx = 0;

  for (const f of faces) {
    for (let iy = 0; iy <= steps; iy++) {
      const vt = iy / steps;
      const sv = (vt - 0.5) * 2;
      for (let ix = 0; ix <= steps; ix++) {
        const ut = ix / steps;
        const su = (ut - 0.5) * 2;
        const px = (f.u[0] * su + f.v[0] * sv + f.n[0]) * (w / 2);
        const py = (f.u[1] * su + f.v[1] * sv + f.n[1]) * (h / 2);
        const pz = (f.u[2] * su + f.v[2] * sv + f.n[2]) * (d / 2);

        const cx = Math.max(-hx, Math.min(hx, px));
        const cy = Math.max(-hy, Math.min(hy, py));
        const cz = Math.max(-hz, Math.min(hz, pz));
        const dx = px - cx;
        const dy = py - cy;
        const dz = pz - cz;
        const n = normalize([dx || f.n[0] * 0.001, dy || f.n[1] * 0.001, dz || f.n[2] * 0.001]);
        positions.push(cx + n[0] * r, cy + n[1] * r, cz + n[2] * r);
        normals.push(n[0], n[1], n[2]);
        uvs.push(ut, vt);
      }
    }

    const row = steps + 1;
    for (let iy = 0; iy < steps; iy++) {
      for (let ix = 0; ix < steps; ix++) {
        const a = baseIdx + iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const dIdx = c + 1;
        indices.push(a, b, dIdx, a, dIdx, c);
      }
    }
    baseIdx += row * row;
  }

  return { positions, normals, uvs, indices };
}

function createCylinder(rTop, rBottom, height, radialSeg = 32, caps = true, fluteCount = 0, fluteDepth = 0) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const halfH = height / 2;

  for (let iy = 0; iy <= 1; iy++) {
    const v = iy;
    const y = -halfH + v * height;
    const baseR = rBottom + (rTop - rBottom) * v;
    for (let ix = 0; ix <= radialSeg; ix++) {
      const u = ix / radialSeg;
      const theta = u * Math.PI * 2;
      const wave = fluteCount > 0 ? Math.cos(theta * fluteCount) * fluteDepth : 0;
      const r = baseR + wave;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);

      let slope = (rBottom - rTop) / Math.max(height, 0.0001);
      let dTheta = fluteCount > 0 ? -Math.sin(theta * fluteCount) * fluteDepth * fluteCount / Math.max(r, 0.001) : 0;
      const tx = -Math.sin(theta) + dTheta * Math.cos(theta);
      const tz = Math.cos(theta) + dTheta * Math.sin(theta);
      const nx = tz;
      const nz = -tx;
      const n = normalize([nx, slope, nz]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(u, v);
    }
  }

  const row = radialSeg + 1;
  for (let ix = 0; ix < radialSeg; ix++) {
    const a = ix;
    const b = ix + 1;
    const c = ix + row;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }

  if (caps) {
    // Top cap
    const topCenter = positions.length / 3;
    positions.push(0, halfH, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);
    for (let ix = 0; ix <= radialSeg; ix++) {
      const theta = (ix / radialSeg) * Math.PI * 2;
      const wave = fluteCount > 0 ? Math.cos(theta * fluteCount) * fluteDepth : 0;
      const r = rTop + wave;
      positions.push(Math.cos(theta) * r, halfH, Math.sin(theta) * r);
      normals.push(0, 1, 0);
      uvs.push(0.5 + Math.cos(theta) * 0.5, 0.5 + Math.sin(theta) * 0.5);
    }
    for (let ix = 0; ix < radialSeg; ix++) {
      indices.push(topCenter, topCenter + 1 + ix + 1, topCenter + 1 + ix);
    }

    // Bottom cap
    const botCenter = positions.length / 3;
    positions.push(0, -halfH, 0);
    normals.push(0, -1, 0);
    uvs.push(0.5, 0.5);
    for (let ix = 0; ix <= radialSeg; ix++) {
      const theta = (ix / radialSeg) * Math.PI * 2;
      const wave = fluteCount > 0 ? Math.cos(theta * fluteCount) * fluteDepth : 0;
      const r = rBottom + wave;
      positions.push(Math.cos(theta) * r, -halfH, Math.sin(theta) * r);
      normals.push(0, -1, 0);
      uvs.push(0.5 + Math.cos(theta) * 0.5, 0.5 + Math.sin(theta) * 0.5);
    }
    for (let ix = 0; ix < radialSeg; ix++) {
      indices.push(botCenter, botCenter + 1 + ix, botCenter + 1 + ix + 1);
    }
  }

  return { positions, normals, uvs, indices };
}

function createLathe(profile, radialSeg = 40) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let ip = 0; ip < profile.length; ip++) {
    const [r, y] = profile[ip];
    const prev = profile[Math.max(0, ip - 1)];
    const next = profile[Math.min(profile.length - 1, ip + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const nRad = dy;
    const nY = -dr;
    const v = ip / (profile.length - 1);

    for (let ix = 0; ix <= radialSeg; ix++) {
      const u = ix / radialSeg;
      const theta = u * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);
      const n = normalize([Math.cos(theta) * nRad, nY, Math.sin(theta) * nRad]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(u, v);
    }
  }

  const row = radialSeg + 1;
  for (let ip = 0; ip < profile.length - 1; ip++) {
    for (let ix = 0; ix < radialSeg; ix++) {
      const a = ip * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  return { positions, normals, uvs, indices };
}

function createTube(points, radius = 0.018, radialSeg = 16) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tangent = normalize(sub(next, prev));
    const ref = Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const binorm = normalize(cross(tangent, ref));
    const norm = normalize(cross(binorm, tangent));
    const v = i / (points.length - 1);

    for (let j = 0; j <= radialSeg; j++) {
      const u = j / radialSeg;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const nx = norm[0] * ct + binorm[0] * st;
      const ny = norm[1] * ct + binorm[1] * st;
      const nz = norm[2] * ct + binorm[2] * st;
      positions.push(p[0] + nx * radius, p[1] + ny * radius, p[2] + nz * radius);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const row = radialSeg + 1;
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < radialSeg; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return { positions, normals, uvs, indices };
}

function createSphere(radius, widthSeg = 24, heightSeg = 16) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= heightSeg; iy++) {
    const v = iy / heightSeg;
    const phi = v * Math.PI;
    for (let ix = 0; ix <= widthSeg; ix++) {
      const u = ix / widthSeg;
      const theta = u * Math.PI * 2;
      const nx = -Math.cos(theta) * Math.sin(phi);
      const ny = Math.cos(phi);
      const nz = Math.sin(theta) * Math.sin(phi);
      positions.push(nx * radius, ny * radius, nz * radius);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const row = widthSeg + 1;
  for (let iy = 0; iy < heightSeg; iy++) {
    for (let ix = 0; ix < widthSeg; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  return { positions, normals, uvs, indices };
}

/* ---------- 1. Nordic Lounge Chair ---------- */
function buildNordicLoungeChair() {
  const glb = new GlbBuilder('Nordic Lounge Chair');

  const matBoucle = glb.addMaterial({ name: 'Oatmeal Boucle Fabric', baseColor: [0.87, 0.84, 0.78, 1], metallic: 0.0, roughness: 0.92 });
  const matWalnut = glb.addMaterial({ name: 'American Walnut', baseColor: [0.36, 0.22, 0.13, 1], metallic: 0.02, roughness: 0.52 });
  const matBrass = glb.addMaterial({ name: 'Brushed Brass', baseColor: [0.78, 0.62, 0.34, 1], metallic: 0.92, roughness: 0.28 });
  const matAccentPillow = glb.addMaterial({ name: 'Terracotta Linen', baseColor: [0.72, 0.36, 0.24, 1], metallic: 0.0, roughness: 0.88 });

  // Seat cushion (plush rounded box tilted slightly back)
  glb.addMesh('Seat_Cushion', createRoundedBox(0.76, 0.16, 0.74, 0.055, 5), matBoucle, {
    translation: [0, 0.43, 0.04],
    rotation: quatFromEulerXYZ(-0.07, 0, 0),
  });

  // Backrest cushion
  glb.addMesh('Backrest_Cushion', createRoundedBox(0.74, 0.58, 0.15, 0.055, 5), matBoucle, {
    translation: [0, 0.74, -0.32],
    rotation: quatFromEulerXYZ(-0.26, 0, 0),
  });

  // Lumbar accent pillow
  glb.addMesh('Lumbar_Pillow', createRoundedBox(0.52, 0.24, 0.1, 0.042, 4), matAccentPillow, {
    translation: [0, 0.58, -0.18],
    rotation: quatFromEulerXYZ(-0.24, 0, 0),
  });

  // Walnut base frame rails
  glb.addMesh('Frame_Rail_Left', createRoundedBox(0.06, 0.07, 0.84, 0.015, 3), matWalnut, {
    translation: [-0.41, 0.33, 0.0],
    rotation: quatFromEulerXYZ(-0.06, 0, 0),
  });
  glb.addMesh('Frame_Rail_Right', createRoundedBox(0.06, 0.07, 0.84, 0.015, 3), matWalnut, {
    translation: [0.41, 0.33, 0.0],
    rotation: quatFromEulerXYZ(-0.06, 0, 0),
  });
  glb.addMesh('Frame_Crossbar_Front', createRoundedBox(0.84, 0.06, 0.06, 0.014, 3), matWalnut, {
    translation: [0, 0.335, 0.32],
  });
  glb.addMesh('Frame_Crossbar_Rear', createRoundedBox(0.84, 0.06, 0.06, 0.014, 3), matWalnut, {
    translation: [0, 0.295, -0.32],
  });

  // Sculpted walnut armrests
  glb.addMesh('Armrest_Left', createRoundedBox(0.075, 0.045, 0.68, 0.018, 3), matWalnut, {
    translation: [-0.42, 0.62, 0.03],
    rotation: quatFromEulerXYZ(-0.04, 0, 0),
  });
  glb.addMesh('Armrest_Right', createRoundedBox(0.075, 0.045, 0.68, 0.018, 3), matWalnut, {
    translation: [0.42, 0.62, 0.03],
    rotation: quatFromEulerXYZ(-0.04, 0, 0),
  });

  // Four angled walnut legs + vertical armrest risers + brass ferrules
  const legDefs = [
    { name: 'Leg_Front_Left', x: -0.41, z: 0.34, rx: -0.1, rz: 0.07, h: 0.66, y: 0.31 },
    { name: 'Leg_Front_Right', x: 0.41, z: 0.34, rx: -0.1, rz: -0.07, h: 0.66, y: 0.31 },
    { name: 'Leg_Rear_Left', x: -0.41, z: -0.30, rx: 0.14, rz: 0.07, h: 0.65, y: 0.30 },
    { name: 'Leg_Rear_Right', x: 0.41, z: -0.30, rx: 0.14, rz: -0.07, h: 0.65, y: 0.30 },
  ];

  for (const leg of legDefs) {
    glb.addMesh(leg.name, createCylinder(0.025, 0.016, leg.h, 24, true), matWalnut, {
      translation: [leg.x, leg.y, leg.z],
      rotation: quatFromEulerXYZ(leg.rx, 0, leg.rz),
    });
    // Brass foot cap ferrule
    glb.addMesh(`${leg.name}_Ferrule`, createCylinder(0.0185, 0.0165, 0.055, 24, true), matBrass, {
      translation: [leg.x + (leg.rz > 0 ? 0.017 : -0.017), 0.028, leg.z + (leg.rx < 0 ? 0.024 : -0.032)],
      rotation: quatFromEulerXYZ(leg.rx, 0, leg.rz),
    });
  }

  return glb.toBuffer();
}

/* ---------- 2. Arc Pendant Floor Lamp ---------- */
function buildArcFloorLamp() {
  const glb = new GlbBuilder('Arc Floor Lamp');

  const matMarble = glb.addMaterial({ name: 'Nero Marquina Marble', baseColor: [0.16, 0.16, 0.18, 1], metallic: 0.05, roughness: 0.28 });
  const matBrass = glb.addMaterial({ name: 'Satin Brass', baseColor: [0.80, 0.64, 0.35, 1], metallic: 0.94, roughness: 0.24 });
  const matShade = glb.addMaterial({ name: 'Spun Matte Charcoal', baseColor: [0.18, 0.19, 0.21, 1], metallic: 0.45, roughness: 0.42 });
  const matBulb = glb.addMaterial({ name: 'Warm Opal Glass', baseColor: [1.0, 0.94, 0.80, 1], metallic: 0.0, roughness: 0.18, emissive: [0.95, 0.72, 0.42] });

  // Heavy cylindrical marble plinth base
  glb.addMesh('Marble_Base', createCylinder(0.21, 0.22, 0.085, 40, true), matMarble, {
    translation: [-0.35, 0.0425, 0],
  });
  glb.addMesh('Base_Brass_Collar', createCylinder(0.032, 0.048, 0.04, 28, true), matBrass, {
    translation: [-0.35, 0.105, 0],
  });

  // Sweeping tubular arc arm using quadratic/cubic curve points
  const pts = [];
  const segs = 40;
  const p0 = [-0.35, 0.10, 0];
  const p1 = [-0.38, 1.55, 0];
  const p2 = [0.22, 2.02, 0];
  const p3 = [0.62, 1.48, 0];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const it = 1 - t;
    const x = it ** 3 * p0[0] + 3 * it ** 2 * t * p1[0] + 3 * it * t ** 2 * p2[0] + t ** 3 * p3[0];
    const y = it ** 3 * p0[1] + 3 * it ** 2 * t * p1[1] + 3 * it * t ** 2 * p2[1] + t ** 3 * p3[1];
    pts.push([x, y, 0]);
  }
  glb.addMesh('Brass_Arc_Arm', createTube(pts, 0.017, 20), matBrass);

  // Brass top socket cap
  glb.addMesh('Shade_Socket', createCylinder(0.035, 0.042, 0.075, 24, true), matBrass, {
    translation: [0.62, 1.445, 0],
  });

  // Spun dome lamp shade (lathe profile)
  const shadeProfile = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = (t * Math.PI) / 2;
    const r = Math.max(0.035, Math.sin(angle) * 0.22);
    const y = Math.cos(angle) * 0.18;
    shadeProfile.push([r, y]);
  }
  // Inner lip thickness
  for (let i = 14; i >= 0; i--) {
    const t = i / 14;
    const angle = (t * Math.PI) / 2;
    const r = Math.max(0.030, Math.sin(angle) * 0.208);
    const y = Math.cos(angle) * 0.168;
    shadeProfile.push([r, y]);
  }
  glb.addMesh('Dome_Shade', createLathe(shadeProfile, 44), matShade, {
    translation: [0.62, 1.24, 0],
  });

  // Warm opal diffuser bulb
  glb.addMesh('Opal_Diffuser_Bulb', createSphere(0.068, 24, 16), matBulb, {
    translation: [0.62, 1.28, 0],
  });

  return glb.toBuffer();
}

/* ---------- 3. Sculptural Fluted Pedestal Table ---------- */
function buildPedestalCoffeeTable() {
  const glb = new GlbBuilder('Fluted Pedestal Table');

  const matTravertine = glb.addMaterial({ name: 'Honed Travertine Stone', baseColor: [0.89, 0.85, 0.78, 1], metallic: 0.0, roughness: 0.68 });
  const matOak = glb.addMaterial({ name: 'Fluted White Oak', baseColor: [0.66, 0.51, 0.35, 1], metallic: 0.0, roughness: 0.58 });
  const matBronze = glb.addMaterial({ name: 'Aged Bronze Ring', baseColor: [0.34, 0.28, 0.22, 1], metallic: 0.86, roughness: 0.34 });

  // Recessed bronze floor ring
  glb.addMesh('Bronze_Base_Ring', createCylinder(0.28, 0.29, 0.035, 48, true), matBronze, {
    translation: [0, 0.0175, 0],
  });

  // Fluted architectural oak pedestal column
  glb.addMesh('Fluted_Oak_Pedestal', createCylinder(0.25, 0.265, 0.38, 128, true, 24, 0.016), matOak, {
    translation: [0, 0.225, 0],
  });

  // Subtle bronze shadow gap neck collar
  glb.addMesh('Neck_Shadow_Collar', createCylinder(0.27, 0.24, 0.024, 48, true), matBronze, {
    translation: [0, 0.425, 0],
  });

  // Wide beveled honed travertine tabletop
  const topProfile = [
    [0.001, -0.028],
    [0.54, -0.028],
    [0.58, -0.012],
    [0.59, 0.0],
    [0.59, 0.024],
    [0.578, 0.032],
    [0.001, 0.032],
  ];
  glb.addMesh('Travertine_Tabletop', createLathe(topProfile, 64), matTravertine, {
    translation: [0, 0.464, 0],
  });

  return glb.toBuffer();
}

async function generate() {
  const uploadDir = getUploadDir();
  await fs.mkdir(uploadDir, { recursive: true });

  const outputs = [
    { filename: 'nordic-lounge-chair.glb', build: buildNordicLoungeChair },
    { filename: 'arc-floor-lamp.glb', build: buildArcFloorLamp },
    { filename: 'pedestal-coffee-table.glb', build: buildPedestalCoffeeTable },
  ];

  for (const item of outputs) {
    const buffer = item.build();
    const outPath = path.join(uploadDir, item.filename);
    await fs.writeFile(outPath, buffer);
    console.log(`[models] Generated ${item.filename} (${(buffer.length / 1024).toFixed(1)} KB)`);
  }
}

generate().catch((err) => {
  console.error('[models] Generation failed:', err);
  process.exit(1);
});
