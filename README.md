# Studio3D — 3D Product Viewer (MERN + Three.js)

An interactive full-stack **3D Product Viewer** built with **MongoDB, Express, React, Node.js, and Three.js**, inspired by the 3D/AR commerce and interior visualization workflows of [ARnxt](https://arnxt.com) and [Design247Pro](https://design247pro.com).

## Features

### Mandatory Requirements
- **Three.js 3D Viewer**: Loads any `.glb`/`.gltf` model with automatic bounding-box normalization, floor grounding, and soft shadows.
- **Camera Controls**: Smooth `OrbitControls` — Rotate (drag), Zoom (scroll), Pan (right-click drag), and Double-click / Reset button.
- **Minimal Studio Lighting**: Tunable Ambient Light + shadow-casting Directional Key Light (plus subtle studio rim light & ACES exposure).
- **UI Controls**:
  - Local `.glb`/`.gltf` file upload (button or drag-and-drop onto canvas) with instant preview and backend upload.
  - Background Color Picker + curated architectural studio swatches.
  - Toggle Wireframe Mode (lossless material preservation).
- **Node.js + Express + MongoDB Backend**:
  - `POST /api/models/upload` — Accepts `.glb`/`.gltf`, validates extension/size, stores locally in `backend/uploads/`, returns generated `fileUrl`.
  - `POST /api/settings` — Saves background color, wireframe mode, HDRI preset, lighting, material override, camera angle, hotspots, and timestamp to MongoDB.
  - `GET /api/settings` — Fetches saved configurations from MongoDB (plus `PUT`/`DELETE`).

### Bonus Enhancements
- **Material & Texture Customizer**: Target the entire product or individual named meshes (`Seat_Cushion`, `Armrest_Left`, `Marble_Base`, etc.) with procedural PBR finishes (White Oak, Walnut, Brushed Brass, Oat Bouclé, Terracotta, Slate Stone, Frosted Glass), Color Tint override, Roughness, and Metalness sliders.
- **Procedural HDRI Environments**: Instant `PMREMGenerator` lightformer presets (*Studio Softbox*, *Warm Showroom*, *Daylight Loft*, *Evening Gallery*, *Direct Only*) — zero external CDN dependency.
- **Interactive 3D Hotspots / Annotations**: Click existing product callout pins to inspect materials/specs, toggle pin visibility, or click anywhere on the 3D mesh in **Add Pin** mode to drop new annotations (persisted inside MongoDB presets).
- **PNG Render Snapshot**: One-click export of the current 3D view.
- **Starter Furniture Catalog**: Ships with 3 procedurally generated multi-mesh architectural `.glb` models (*Nordic Lounge Chair*, *Arc Pendant Floor Lamp*, *Fluted Pedestal Coffee Table*).

## Quick Start

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure env files (PowerShell: use Copy-Item instead of cp)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Start MongoDB (or set ALLOW_MEMORY_MONGO=true in backend/.env for local testing)
# 4. Run backend (port 5000) and frontend (port 5173)
npm run dev:backend
npm run dev:frontend
```

Or launch everything with Docker Compose:

```bash
docker compose up --build
```

## Smoke Testing

```bash
npm --prefix backend run test:smoke
```

## Documentation

See [docs/TECH_DOC.md](docs/TECH_DOC.md) for the **Architecture Diagram (Mermaid)**, **Tech Stack**, **Important Engineering Decisions**, **Folder Structure**, **API Reference**, and **Deployment Instructions**.
