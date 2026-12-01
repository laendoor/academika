# Académika

[![backend](https://codecov.io/gh/laendoor/academika/branch/main/graph/badge.svg?flag=backend)](https://codecov.io/gh/laendoor/academika)
[![frontend](https://codecov.io/gh/laendoor/academika/branch/main/graph/badge.svg?flag=frontend)](https://codecov.io/gh/laendoor/academika)

Plataforma AI-first para seguimiento académico en la UNQ. Stack: FastAPI + Next.js + PostgreSQL.

## Requisitos

- Docker — alcanza para levantar el stack de desarrollo.
- Node.js 20+ y [uv](https://docs.astral.sh/uv/) — solo para tests, lint y `make clika` en el host (`make install`).

## Quick start

```bash
cp .env.example .env
make dev                # api :8000 + web :3000 + postgres en docker, todo con hot reload
make dev-exec-migrate   # aplicar migraciones
make dev-exec-seed-dev  # LKPs + datos de desarrollo, incluye admin@unq.edu.ar / admin
make dev-logs           # seguir los logs (también en localhost:8080/logs)
make dev-down           # bajar el stack
```

Las dependencias de web viven en el volumen `web_node_modules` y sobreviven a `dev-down`.
Después de cambiar `package.json`, o si el volumen se armó en otra arquitectura (arm64 vs
amd64), reconstruirlo con `docker compose down -v && make dev` — `-v` borra también los datos
de postgres.

## Seeds

| Comando                  | Cuándo usarlo                                                      |
| ------------------------ | ------------------------------------------------------------------ |
| `make dev-exec-seed`     | Siempre — LKPs de referencia, prod-safe, idempotente               |
| `make dev-exec-seed-dev` | Solo local — LKPs, datos de muestra y `admin@unq.edu.ar` / `admin` |

`make seed`, `make seed-dev` y `make seed-admin` (interactivo) corren lo mismo desde el host,
con uv, contra el postgres que publica el stack en `:5432`.

En producción el admin se crea por el droplet (ver `docs/DEPLOY.md`).

## Más comandos

```bash
make help
```
