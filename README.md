# Denunciar

MVP de reclamos urbanos geolocalizados con Next.js 16, React 19, PostgreSQL/PostGIS, Leaflet y PWA.

## Inicio rápido

```bash
npm install
cp .env.example .env.local   # en Windows: copy .env.example .env.local
docker compose up -d
npm run dev
```

La base local se inicializa con `migrations/001_init.sql` y `db/seed.sql` la primera vez.

## Deploy gratis

Ver `DEPLOY_GRATIS.md` para Neon/Supabase + Vercel.

## Scripts

- `npm run dev`
- `npm run build`
- `npm run lint`
