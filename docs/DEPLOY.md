# Deploy y Rollback

## Flujo de deploy

1. Cada push a `main` corre `.github/workflows/release-please.yml`, que abre o actualiza el PR de release (`chore(main): release X.Y.Z`) con el bump y el CHANGELOG. CI corre sobre ese PR como sobre cualquier otro.
2. Mergear ese PR **es** el release: release-please crea el tag `vX.Y.Z` y la GitHub Release. Lo mergea solo Lean.
3. El tag dispara `.github/workflows/deploy.yml`.
4. Build + push de imágenes (`leandrojdl/academika-api` + `academika-web`) a Docker Hub
5. Deploy al droplet: `pull` → `migrate` → `seed` → `up`

El bump sale de los conventional commits (`feat` → minor y `fix` → patch mientras estemos en 0.x). La versión es una sola para todo el monorepo: `release-please-config.json` la propaga a los `pyproject.toml`, a `apps/web/package.json` / `package-lock.json` y a `uv.lock`. CI corre `uv sync --locked`, así que si `uv.lock` queda desfasado el PR de release falla en vez de mergearse.

### GitHub App de release

release-please actúa con un token de una GitHub App, no con el `GITHUB_TOKEN`: lo que crea el `GITHUB_TOKEN` no dispara otros workflows, y sin eso ni CI correría en el PR de release (y `main` exige los checks de codecov) ni el tag dispararía el deploy.

- App propia de la cuenta, instalada solo en `academika`. Permisos de repo: `Contents`, `Pull requests` e `Issues` en Read and write. Webhook apagado.
- Client ID en la variable de Actions `RELEASE_APP_CLIENT_ID`; private key en el secret `RELEASE_APP_PRIVATE_KEY`.
- Si se pierde o se filtra la key: generar una nueva en la página de la App, revocar la anterior y volver a cargar el secret (`gh secret set RELEASE_APP_PRIVATE_KEY < key.pem`).

## Redeploy

Para reintentar un deploy que falló, o volver a una versión publicada desde v0.7.0: Actions → **Deploy** → *Run workflow* con el tag (`vX.Y.Z`). No reconstruye imágenes: deploya las que ya están en Docker Hub, con el `compose.prod.yaml` de ese tag.

Corre el mismo `migrate` que un deploy normal. Si la versión elegida es anterior a una migración ya aplicada, su alembic no conoce la revisión de la base y el job falla **antes** de `up -d`: prod queda como estaba. Ese caso es el [rollback manual](#rollback-manual).

Los tags anteriores a v0.7.0 no se pueden redeployar así: el comando de deploy sale del workflow de `main` y busca `apps/api/alembic.ini`, pero esas imágenes tienen el layout viejo (`/app/alembic.ini`). Fallan en `migrate`, antes de `up -d`.

Ojo: el `compose.prod.yaml` del tag se copia al servidor **antes** de `migrate`. Si el redeploy falla ahí, el servidor queda con el compose del tag elegido aunque los contenedores sigan siendo los de antes; volver a correr el redeploy con el tag actual lo restaura.

## Migraciones

`alembic upgrade head` corre en el deploy, **antes** de `up -d`. Si falla, el deploy aborta y la versión anterior sigue corriendo (prod intacto).

## Seeds

- **`seeds.runner reference`** (LKPs de referencia) corre en el deploy, después de las migraciones. Es idempotente y prod-safe.
- **`seeds.create_admin`** (primer usuario admin) es **manual** e interactivo — no va en el CD. Se ejecuta en el servidor:

```bash
cd /opt/academika && docker compose -f compose.prod.yaml exec -it api uv run python -m seeds.create_admin
```

## Log viewer (Dozzle)

`compose.prod.yaml` incluye Dozzle (`amir20/dozzle:v11`), solo vía nginx en
`https://academika.net.ar/logs/` con login propio. En local prende junto al
resto (`http://localhost:8080/logs/`, sin auth).

### Setup one-time en el droplet (manual, como `create_admin`)

Hacerlo ANTES del release: el release levanta Dozzle solo, y sin `users.yml`
Dozzle no arranca (fail-closed), ni la ruta `/logs/` existe sin el location.

Dozzle lee usuarios de `/data/users.yml` (no hay env para passwords):

```bash
mkdir -p /opt/academika/dozzle-data
docker run --rm amir20/dozzle:v11 generate admin --password '<PASSWORD>' \
  --email admin@unq.edu.ar --name Admin --user-roles none > /opt/academika/dozzle-data/users.yml
chmod 600 /opt/academika/dozzle-data/users.yml
```

(`--user-roles none`: solo lectura de logs; sin roles el default es todos.)

Copiar el `location /logs/` de `infra/nginx.conf` al server block, agregar en
el bloque `http` del nginx principal:

```nginx
limit_req_zone $binary_remote_addr zone=logs:10m rate=10r/s;
```

(10r/s con burst 30: la página de login carga ~15 assets juntos; contra un
password fuerte ese rate no le sirve a un brute-force.)

y recargar:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### Notas

- El `compose.prod.yaml` se sincroniza solo en cada release: el servicio
  levanta sin pasos extra. El `users.yml` vive fuera de git y sobrevive.
- Dozzle corre con actions y shell apagados (defaults) y `roles: none`
  (solo lectura de logs). El socket va en `:ro`.
- Smoke post-release: `/logs/` sin login rechaza; con login muestra api/web.

## Rollback manual

Si un deploy sale mal **después** de aplicar (la migración pasó pero hay un bug):

1. Redeployar la versión anterior: desde GitHub con el [Redeploy](#redeploy), o en el servidor:

```bash
cd /opt/academika && IMAGE_TAG=<version_vieja> docker compose -f compose.prod.yaml up -d
```

```bash
# 2. Solo si la migración fue destructiva (borrar/renombrar columna o tabla) (en el servidor)
cd /opt/academika && docker compose -f compose.prod.yaml run --rm api uv run alembic -c apps/api/alembic.ini downgrade <revision_anterior>
```

Notas:

- **Migraciones aditivas** (agregar columna/tabla) no rompen la versión anterior → el paso 2 no es necesario.
- **Migraciones destructivas** (borrar/renombrar) sí requieren el `downgrade`.
- Para ver el histórico de revisiones: `docker compose -f compose.prod.yaml run --rm api uv run alembic -c apps/api/alembic.ini history`.
