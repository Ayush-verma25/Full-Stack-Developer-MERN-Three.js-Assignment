import * as THREE from 'three';

const cache = new Map();

function configureTexture(canvas, repeatX = 2, repeatY = 2) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeWoodTexture(baseHex, grainHex, seed = 11) {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.045) * 0.4 + Math.sin(y * 0.19) * 0.18;
    const alpha = Math.max(0.03, Math.min(0.32, 0.14 + wave * 0.12 + (rand() - 0.5) * 0.08));
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, y, size, 1 + (rand() > 0.65 ? 1 : 0));
  }

  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 140; i++) {
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.3,
      y + (rand() - 0.5) * 26,
      size * 0.7,
      y + (rand() - 0.5) * 26,
      size,
      y + (rand() - 0.5) * 14
    );
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, 2, 2);
}

function makeFabricTexture(baseHex, altHex, seed = 23, scale = 3) {
  const size = 256;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const step = scale;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const checker = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = checker ? altHex : baseHex;
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      ctx.fillRect(x, y, step - 0.5, step - 0.5);
    }
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, 3, 3);
}

function makeStoneTexture(baseHex, veinHex, seed = 37) {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral speckles
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() * 1.8;
    ctx.fillStyle = rand() > 0.5 ? veinHex : '#ffffff';
    ctx.globalAlpha = 0.04 + rand() * 0.07;
    ctx.fillRect(x, y, r, r);
  }

  // Organic mineral veins
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += 40 + (rand() - 0.3) * 80;
      y += (rand() - 0.5) * 65;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = veinHex;
    ctx.lineWidth = 0.7 + rand() * 2.2;
    ctx.globalAlpha = 0.14;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, 2, 2);
}

function makeBrushedMetalTexture(baseHex, streakHex, seed = 51) {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    ctx.fillStyle = rand() > 0.45 ? streakHex : '#fff7dc';
    ctx.globalAlpha = 0.03 + rand() * 0.09;
    ctx.fillRect(0, y, size, 1);
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, 2, 2);
}

export function getProceduralTexture(presetId) {
  if (cache.has(presetId)) return cache.get(presetId);

  let tex = null;
  switch (presetId) {
    case 'oak':
      tex = makeWoodTexture('#c8aa80', '#8d6c44', 11);
      break;
    case 'walnut':
      tex = makeWoodTexture('#5c3b26', '#2e1a0e', 17);
      break;
    case 'brass':
      tex = makeBrushedMetalTexture('#c8a156', '#8d6f32', 51);
      break;
    case 'boucle':
      tex = makeFabricTexture('#e5dfd4', '#c9c1b2', 23, 4);
      break;
    case 'velvet':
      tex = makeFabricTexture('#a95136', '#7a331e', 29, 2);
      break;
    case 'ceramic':
      tex = makeStoneTexture('#4d535c', '#2b2f36', 37);
      break;
    default:
      tex = null;
  }

  cache.set(presetId, tex);
  return tex;
}
