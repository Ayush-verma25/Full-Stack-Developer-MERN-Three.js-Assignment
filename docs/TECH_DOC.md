# Studio3D Product Viewer — Technical Architecture Document

> Reference platforms: [ARnxt](https://arnxt.com) · [Design247Pro](https://design247pro.com) (Quleep)

## 1. System Overview

Studio3D is a full-stack **MERN + Three.js** 3D Product Viewer built for furniture, lighting, and interior-design product catalogs. It lets buyers, designers, and retailers upload GLB/GLTF assets, inspect products interactively in a physically-based WebGL2 studio, switch materials/finishes and HDRI lighting presets, annotate product features with 3D hotspots, and persist complete viewer configurations in MongoDB.

---

## 2. Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Frontend (React 18 + Vite + Three.js)"]
    UI["Studio UI & Inspector Panels\n(Scene / Finish / Pins / Assets / Saved)"]
    Engine["ViewerEngine (Three.js)\nGLTFLoader · OrbitControls\nPMREM HDRI · Raycaster"]
    Tex["Procedural PBR Generator\n(CanvasTexture & Lightformers)"]
    API["REST Client (fetch)\nsrc/services/api.js"]
    UI <--> Engine
    Tex --> Engine
    UI <--> API
  end

  subgraph Server["Backend (Node.js + Express)"]
    App["Express App\nHelmet · CORS · Morgan · Zod"]
    ModelCtrl["Model Controller\n/api/models & /upload"]
    SettingsCtrl["Settings Controller\n/api/settings (CRUD)"]
    Multer["Multer Middleware\n(.glb/.gltf validation, 50MB max)"]
    Storage["Storage Adapter\nconfig/storage.js"]
    App --> ModelCtrl
    App --> SettingsCtrl
    ModelCtrl --> Multer --> Storage
  end

  subgraph Data["Persistence Layer"]
    Mongo[("MongoDB\nModelAsset & ViewerSetting")]
    Disk[("Local Disk\nbackend/uploads/*.glb")]
    S3[("Optional AWS S3\nSTORAGE_DRIVER=s3")]
  end

  API -->|JSON & multipart/form-data| App
  Engine -->|GET /uploads/*.glb| Disk
  ModelCtrl <--> Mongo
  SettingsCtrl <--> Mongo
  Storage --> Disk
  Storage -.->|Production upgrade| S3
```

### Key Request Flows
1. **Model Upload Flow**: User drops or selects a `.glb`/`.gltf` file → frontend creates an instant local `blob:` preview so rendering starts immediately → simultaneously `POST /api/models/upload` sends `multipart/form-data` (`model`) → Multer validates extension and writes a sanitized unique filename into `uploads/` → Mongoose persists `ModelAsset` metadata → API returns the generated `fileUrl` → frontend updates active model state.
2. **Save / Fetch Viewer Settings Flow**: Clicking **Save Preset** captures background color, wireframe mode, HDRI preset, lighting intensities, material/finish override, camera position/target, 3D hotspots, and timestamp → `POST /api/settings` validates with Zod and writes to MongoDB → `GET /api/settings` fetches sorted configurations to restore any saved view with one click.

---

## 3. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, Vite 6, Tailwind CSS 3, Lucide Icons | Responsive studio workspace and inspector controls |
| **3D Engine** | Three.js `0.172` (`GLTFLoader`, `OrbitControls`, `PMREMGenerator`) | Real-time PBR rendering, camera orbit/zoom/pan, shadows, raycasting |
| **Backend API** | Node.js (ESM), Express 4, Helmet, CORS, Morgan | RESTful API, security headers, static GLB delivery |
| **File Upload** | Multer | Multipart `.glb`/`.gltf` upload handling with MIME/extension filtering |
| **Validation** | Zod | Strict schema validation for viewer settings and color/vector inputs |
| **Database** | MongoDB + Mongoose 8 | Persistent catalog metadata and saved viewer presets |
| **Dev/QA Fallback** | `mongodb-memory-server` (devDependency only) | Opt-in real MongoDB wire-protocol fallback when no external server runs |
| **Containers** | Docker + Docker Compose + Nginx | One-command reproducible full-stack deployment |

---

## 4. Important Engineering Decisions

1. **Imperative Three.js `ViewerEngine` Class vs. Declarative React Wrapper**
   - Encapsulating Three.js inside `frontend/src/three/ViewerEngine.js` demonstrates direct mastery of the Three.js scene graph, bounding-box normalization, material snapshot/restore, raycasting, `PMREMGenerator`, and WebGL memory disposal—while avoiding React reconciliation overhead inside the `requestAnimationFrame` loop.
2. **Procedural HDRI Environments (`PMREMGenerator`) & Canvas PBR Textures**
   - Instead of relying on remote `.hdr` files or third-party texture CDNs (which fail offline, break with CORS, or slow startup), studio softbox/showroom/daylight/gallery environments are synthesized locally into cubemaps via `PMREMGenerator`, and wood/fabric/stone/brass textures are generated via `CanvasTexture`.
3. **Material Snapshot & Wireframe Toggle Safety**
   - On model load, every mesh's original material is cloned into `originalMaterials`. Toggling wireframe mode, applying color tints, or swapping PBR presets never permanently mutates the source material, allowing lossless reset and per-mesh targeting (e.g., changing only a chair's cushion or brass ferrules).
4. **Automatic GLB Normalization & Floor Grounding**
   - Uploaded 3D files vary wildly in scale and origin (millimeters vs. meters). `ViewerEngine.loadModel()` computes the `Box3` bounds, normalizes the longest dimension to `1.65` units, centers `X/Z`, and places `min.y` flush on `y = 0` so shadows and orbit framing always look studio-grade.
5. **Zero-Lag DOM-Projected 3D Hotspots**
   - Pin positions are projected from world space to 2D screen space every frame and written directly via DOM `style.transform` refs rather than `setState`, maintaining silky 60fps orbiting even with multiple annotations.
6. **Storage Adapter Pattern for AWS S3 Readiness**
   - `backend/src/config/storage.js` decouples file URL construction and deletion from route handlers. Local disk storage works out of the box, and setting `STORAGE_DRIVER=s3` enables clean migration to AWS S3 without modifying controllers or MongoDB documents.
7. **Deterministic Pure-Node Sample GLB Generator**
   - `backend/src/scripts/generateSampleModels.js` generates three valid binary glTF 2.0 furniture/lighting models (`nordic-lounge-chair.glb`, `arc-floor-lamp.glb`, `pedestal-coffee-table.glb`) with real named meshes, smooth normals, UVs, and PBR materials—ensuring the viewer opens with a rich product catalog immediately.
8. **Security Hardening**
   - Extension whitelist (`.glb`, `.gltf`), 50 MB upload cap, sanitized unique storage keys, `path.basename` traversal guard on delete, `X-Content-Type-Options: nosniff`, Helmet with `crossOriginResourcePolicy: 'cross-origin'`, and Zod input validation.

---

## 5. Folder Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                  # Mongoose connection + optional memory fallback
│   │   │   └── storage.js             # Local/S3 storage adapter & URL builder
│   │   ├── controllers/
│   │   │   ├── modelController.js     # Upload, list, get, delete GLB/GLTF models
│   │   │   └── settingsController.js  # CRUD for saved viewer configurations
│   │   ├── middleware/
│   │   │   ├── errorHandler.js        # Zod, Multer, Mongoose & HTTP error mapper
│   │   │   └── upload.js              # Multer disk storage + extension validation
│   │   ├── models/
│   │   │   ├── ModelAsset.js          # Mongoose schema for 3D model metadata
│   │   │   └── ViewerSetting.js       # Mongoose schema for saved viewer presets
│   │   ├── routes/
│   │   │   ├── modelRoutes.js
│   │   │   └── settingsRoutes.js
│   │   ├── scripts/
│   │   │   ├── generateSampleModels.js
│   │   │   ├── seed.js
│   │   │   └── smokeTest.js
│   │   ├── app.js                     # Express middleware & route wiring
│   │   └── server.js                  # Entrypoint & graceful shutdown
│   ├── uploads/                       # Stored .glb/.gltf files (+ 3 demo models)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── panels/
│   │   │   │   ├── HotspotsTab.jsx    # 3D pin list, visibility & placement form
│   │   │   │   ├── MaterialTab.jsx    # Mesh selector, PBR finishes, tint & sliders
│   │   │   │   ├── ModelsTab.jsx      # Upload dropzone & product catalog
│   │   │   │   ├── SavedTab.jsx       # Save & restore presets from MongoDB
│   │   │   │   └── SceneTab.jsx       # Background picker, wireframe, HDRI, lights
│   │   │   ├── Header.jsx
│   │   │   ├── InspectorPanel.jsx
│   │   │   ├── QuickToolbar.jsx
│   │   │   ├── Toast.jsx
│   │   │   └── ViewerCanvas.jsx
│   │   ├── services/api.js            # Typed API helper
│   │   ├── three/
│   │   │   ├── environments.js        # Procedural PMREM HDRI studio scenes
│   │   │   ├── textures.js            # Procedural wood/fabric/stone/metal maps
│   │   │   └── ViewerEngine.js        # Core Three.js controller class
│   │   ├── utils/constants.js         # Swatches, presets & formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── docs/TECH_DOC.md
├── docker-compose.yml
├── package.json
└── README.md
```

---

## 6. REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, active storage driver, and MongoDB connection state |
| `GET` | `/api/models` | List seeded catalog models and user-uploaded 3D assets |
| `GET` | `/api/models/:id` | Fetch single model metadata |
| `POST` | `/api/models/upload` | Upload `.glb`/`.gltf` (`multipart/form-data`, field `model`); returns `fileUrl` |
| `DELETE` | `/api/models/:id` | Delete an uploaded model file and metadata (seeded assets protected) |
| `GET` | `/api/settings` | Fetch saved viewer configurations from MongoDB (newest first) |
| `GET` | `/api/settings/:id` | Fetch a single saved preset |
| `POST` | `/api/settings` | Save viewer settings (background color, wireframe, HDRI, material, camera, pins, timestamp) |
| `PUT` | `/api/settings/:id` | Update an existing preset |
| `DELETE` | `/api/settings/:id` | Delete a saved preset |
| `GET` | `/uploads/:filename` | Static GLB/GLTF asset delivery with `model/gltf-binary` MIME type |

---

## 7. Deployment Instructions

### Option A — Docker Compose (Recommended Full Stack)
```bash
docker compose up --build
```
- Frontend (Nginx): `http://localhost:5173`
- Backend API: `http://localhost:5000`
- MongoDB 7: `mongodb://localhost:27017/studio3d_viewer` (persisted via `mongo_data` & `uploads_data` volumes)

### Option B — Local Development (Node + MongoDB)
1. **Install dependencies**:
   ```bash
   npm run install:all
   ```
2. **Configure environment files**:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
3. **Start MongoDB** (local `mongod`, Atlas URI in `backend/.env`, or set `ALLOW_MEMORY_MONGO=true` for zero-setup ephemeral testing).
4. **Seed starter models** (optional — server also auto-seeds on empty DB):
   ```bash
   npm run generate:models
   npm run seed
   ```
5. **Run Backend & Frontend**:
   ```bash
   # Terminal 1
   npm run dev:backend

   # Terminal 2
   npm run dev:frontend
   ```

### Option C — Cloud Production (Atlas + Render/Railway + Vercel)
1. **Database**: Create a free M0 cluster on **MongoDB Atlas** and copy the connection string into `MONGODB_URI`.
2. **Backend (Render / Railway)**:
   - Root directory: `backend`
   - Build command: `npm install --omit=dev`
   - Start command: `node src/server.js`
   - Env vars: `NODE_ENV=production`, `MONGODB_URI=<atlas-uri>`, `CORS_ORIGIN=https://<your-frontend-domain>`, `PUBLIC_BASE_URL=https://<your-backend-domain>`
   - Persistent disk / S3: Mount a persistent volume at `/app/uploads` (or swap `storage.js` to `@aws-sdk/client-s3` with `STORAGE_DRIVER=s3`, `AWS_S3_BUCKET`, and `AWS_REGION` for stateless horizontal scaling).
3. **Frontend (Vercel / Netlify)**:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Env var: `VITE_API_BASE_URL=https://<your-backend-domain>`

---

## 8. GitHub Repository Push Instructions
```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```
