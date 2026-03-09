# Docker Setup Design

## Goal
Containerize the app so it auto-starts with Docker and is accessible at `http://filament.local:3001`.

## Architecture
Single container running Express, serving both the built Vite static files and the `/api` routes.

## Changes

### 1. Make API URLs relative
- Change `API_BASE` from `http://localhost:3001/api` to `/api` in `filamentStore.js` and `useDatabase.js`
- Add Vite dev proxy: `/api` → `http://localhost:3001` so dev workflow is unchanged

### 2. Express serves static files
- Add `express.static('dist')` to `server.js` for production
- Single port (3001) serves everything

### 3. Dockerfile (multi-stage)
- Stage 1: `node` image, `npm ci`, `npm run build`
- Stage 2: `node` image, copy `dist/`, `server.js`, `package.json`, install prod deps, run Express

### 4. docker-compose.yml
- Mount `./data/` as volume for LevelDB persistence
- `restart: always` for auto-start
- Expose port 3001

### 5. Git LFS
- Track `data/*.ldb` and `data/MANIFEST*` via `.gitattributes`

### 6. DNS
- Manual `/etc/hosts` entry: `127.0.0.1 filament.local`

## Dev workflow (unchanged)
- `npm run dev` (Vite on 5174, proxy forwards /api to 3001)
- `npm run db` (Express on 3001)
