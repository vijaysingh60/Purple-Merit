# StyleSync (PurpleMerit)

Full-stack app that ingests a URL with **Playwright**, extracts design tokens and DOM regions, and lets you tune them in a React UI—including an **artboard** for moving, resizing, and styling decomposed homepage regions.

## Prerequisites

- **Node.js** 20+ (LTS recommended)
- **PostgreSQL** 14+ (local or hosted, e.g. Supabase)
- **npm** (ships with Node)

## Repository layout

| Path        | Role                                      |
| ----------- | ----------------------------------------- |
| `backend/`  | Express API, Prisma, Playwright scraper   |
| `frontend/` | Vite + React + Tailwind                   |

## Backend setup

1. **Install dependencies**

   ```bash
   cd backend
   npm install
   ```

2. **Environment**

   Copy the example env file and edit values:

   ```bash
   cp .env.example .env
   ```

   | Variable          | Purpose                                                                 |
   | ----------------- | ----------------------------------------------------------------------- |
   | `DATABASE_URL`    | Postgres connection string (pooled URL if you use PgBouncer)             |
   | `DIRECT_URL`      | Direct Postgres URL (migrations); use same as `DATABASE_URL` for local |
   | `PORT`            | API port (default `4000`)                                               |
   | `FRONTEND_ORIGIN` | CORS allowlist (default `http://localhost:5173`)                        |

3. **Database schema**

   Apply migrations (creates tables):

   ```bash
   npx prisma migrate deploy
   ```

   For local iteration you can instead run:

   ```bash
   npm run db:migrate
   ```

   (`db:push` is also available if you prefer `prisma db push` without migration files.)

4. **Playwright (Chromium)**

   Required for URL ingest and screenshots:

   ```bash
   npm run playwright:install
   ```

5. **Run the API (development)**

   ```bash
   npm run dev
   ```

   Health check: [http://localhost:4000/api/health](http://localhost:4000/api/health)

6. **Production build**

   ```bash
   npm run build
   npm start
   ```

## Frontend setup

1. **Install and run**

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

2. **API proxy**

   Vite proxies `/api` → `http://localhost:4000` (see `frontend/vite.config.ts`). Start the backend on port **4000** before using **Ingest & extract** in the UI.

3. **Production build**

   ```bash
   npm run build
   npm run preview
   ```

   Serve the built `frontend/dist` behind your static host and point API requests to the same origin or configure your host’s reverse proxy to the backend.

## Typical local workflow

1. Start Postgres and ensure `DATABASE_URL` / `DIRECT_URL` in `backend/.env` are correct.
2. Terminal A: `cd backend && npm run dev`
3. Terminal B: `cd frontend && npm run dev`
4. Open [http://localhost:5173](http://localhost:5173), enter a URL, run **Ingest & extract**.

## Troubleshooting

- **“Chromium is not installed” / scrape partial**  
  Run `cd backend && npm run playwright:install`.

- **Prisma errors about missing columns**  
  Run `npx prisma migrate deploy` from `backend/` after pulling new migrations.

- **CORS errors**  
  Set `FRONTEND_ORIGIN` to the exact origin you use (scheme + host + port), e.g. `http://127.0.0.1:5173` if you do not use `localhost`.

- **Large JSON / 413**  
  The API uses a ~2MB JSON body limit for token patches; very large screenshots are already capped server-side.

## Security note

The scraper loads arbitrary URLs in a headless browser on your server. Run it only in environments you trust, and do not expose the ingest endpoint to the public internet without additional hardening (auth, rate limits, allowlists).
