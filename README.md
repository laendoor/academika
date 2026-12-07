# Académika

[![backend](https://codecov.io/gh/laendoor/academika/branch/main/graph/badge.svg?flag=backend)](https://codecov.io/gh/laendoor/academika)
[![frontend](https://codecov.io/gh/laendoor/academika/branch/main/graph/badge.svg?flag=frontend)](https://codecov.io/gh/laendoor/academika)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=laendoor_academika&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=laendoor_academika)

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

Las dependencias de web viven en la imagen: `make dev` la rebuildea y renueva el
`node_modules` del container, así que un cambio en `package.json` se toma solo. Los datos de
postgres quedan en el volumen `pg_data` y sobreviven a `dev-down`.

## Seeds

| Comando                  | Cuándo usarlo                                                      |
| ------------------------ | ------------------------------------------------------------------ |
| `make dev-exec-seed`     | Siempre — LKPs de referencia, prod-safe, idempotente               |
| `make dev-exec-seed-dev` | Solo local — LKPs, datos de muestra y `admin@unq.edu.ar` / `admin` |

`make seed` y `make seed-dev` corren lo mismo desde el host, con uv, contra el postgres que
publica el stack en `:5432`. `make seed-admin` (interactivo, crea el admin inicial) existe solo
desde el host.

En producción el admin se crea por el droplet (ver `docs/DEPLOY.md`).

## Más comandos

```bash
make help
```
