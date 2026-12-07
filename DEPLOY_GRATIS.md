# Deploy gratis: Denunciar MVP

Guía para desplegar la app con **Next.js en Vercel**, **PostgreSQL + PostGIS en Neon o Supabase** y **almacenamiento de imágenes opcional en Supabase Storage**. Todo dentro de free tiers.

## 1. Desarrollo local con Docker

Requisitos: Docker Desktop y Node.js 20.9+.

```bash
npm install
cp .env.example .env.local
docker compose up -d
npm run dev
```

La primera vez que levanta PostGIS se ejecutan automáticamente:

- `migrations/001_init.sql`
- `db/seed.sql`

Abrí `http://localhost:3000`.

Para resetear la base local:

```bash
docker compose down -v
docker compose up -d
```

También podés cargar migración y seed manualmente:

```bash
python scripts/seed.py
```

O directamente con `psql` dentro del contenedor:

```bash
docker compose exec -T db psql -U postgres -d denuncias -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/001_init.sql
docker compose exec -T db psql -U postgres -d denuncias -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/seed.sql
```

## 2. Base de datos gratis

Elegí **una** opción:

### Opción A — Neon

1. Creá un proyecto gratis en Neon.
2. En **SQL Editor**, pegá y ejecutá primero `migrations/001_init.sql` y luego `migrations/002_rosales.sql`.
3. Opcionalmente pegá `db/seed.sql` solo en una base vacía para datos de prueba.
4. Copiá la connection string. Preferí la versión **pooled** si aparece `-pooler`.
5. Usala como `DATABASE_URL` en Vercel.

### Opción B — Supabase

1. Creá un proyecto gratis en Supabase.
2. En **SQL Editor**, pegá y ejecutá primero `migrations/001_init.sql` y luego `migrations/002_rosales.sql`. Las migraciones habilitan PostGIS.
3. Opcionalmente pegá `db/seed.sql` solo en una base vacía.
4. En **Project Settings → Database → Connection string**, copiá la URI.
5. Usala como `DATABASE_URL` en Vercel.

> Si usás el connection string de Supabase con `pgbouncer`, la app ya maneja SSL para hosts externos.

## 3. Supabase Storage para fotos (opcional pero recomendado)

Si no configurás Storage, la app guarda la foto WebP comprimida como data URL en la base de datos. Funciona, pero consume más espacio en Postgres.

Para usar Supabase Storage:

1. En Supabase andá a **Storage → New bucket**.
2. Nombre: `reclamos`.
3. Activá **Public bucket**.
4. Configurá en Vercel:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=service-role-key
SUPABASE_STORAGE_BUCKET=reclamos
```

No uses la `anon key` para subir desde el servidor; usá `service_role` solo en variables de entorno del backend.

## 4. Despliegue en Vercel

1. Subí el repo a GitHub/GitLab/Bitbucket.
2. En Vercel elegí **Add New → Project** e importá el repo.
3. Framework preset: **Next.js**.
4. Completá estas variables de entorno:

```env
DATABASE_URL=postgres://usuario:password@host/db?sslmode=require
ADMIN_PASSWORD=una-clave-larga-y-segura
NEXT_PUBLIC_DEFAULT_LAT=-38.8805
NEXT_PUBLIC_DEFAULT_LON=-62.07503
NEXT_PUBLIC_DEFAULT_ZOOM=13
NEXT_PUBLIC_APP_URL=https://tu-app.vercel.app
```

Si usás Supabase Storage, agregá también:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=service-role-key
SUPABASE_STORAGE_BUCKET=reclamos
```

5. Deploy.
6. Verificá:
   - `https://tu-app.vercel.app/` → mapa
   - `https://tu-app.vercel.app/admin` → pedirá usuario/contraseña Basic Auth
   - `https://tu-app.vercel.app/api/v1/categorias` → JSON con categorías

## 5. Variables de entorno

| Variable | Obligatoria | Uso |
|---|---:|---|
| `DATABASE_URL` | Sí | PostgreSQL/PostGIS de Neon o Supabase |
| `ADMIN_PASSWORD` | Sí para `/admin` | Contraseña del panel operativo |
| `NEXT_PUBLIC_DEFAULT_LAT` | No | Latitud inicial del mapa |
| `NEXT_PUBLIC_DEFAULT_LON` | No | Longitud inicial del mapa |
| `NEXT_PUBLIC_DEFAULT_ZOOM` | No | Zoom inicial |
| `NEXT_PUBLIC_APP_URL` | No | URL pública de la app |
| `SUPABASE_URL` | No | Storage de imágenes |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Storage de imágenes |
| `SUPABASE_STORAGE_BUCKET` | No | Bucket, default `reclamos` |

## 6. Notas de costo $0

- **Vercel Hobby**: suficiente para el MVP.
- **Neon/Supabase free tier**: alcanza para desarrollo y MVP.
- **OpenStreetMap tiles**: uso moderado está bien; para producción con mucho tráfico conviene evaluar un tile provider con free tier o self-host.
- **Photon/OSM geocoding**: gratis; la app cachea resultados en `geocoding_cache` para reducir llamadas.
- **Imágenes**: se comprimen en el navegador a WebP, máx. 1024 px, calidad inicial 0.75 y objetivo <150 KB.

## 7. Endpoints principales

- `GET /api/v1/categorias`
- `GET /api/v1/reclamos?bbox=minLon,minLat,maxLon,maxLat&categoria=ID&estado=pendiente`
- `POST /api/v1/reclamos`
- `POST /api/v1/reclamos/verificar-cercanos`
- `GET /api/v1/reclamos/{id}`
- `POST /api/v1/reclamos/{id}/adhesion`
- `GET /api/v1/geocode?q=calle`
- `GET /api/v1/admin/reclamos`
- `PATCH /api/v1/admin/reclamos/{id}/estado`
- `GET /api/v1/admin/export?format=csv|geojson`
- `POST /api/v1/upload`
