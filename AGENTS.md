# Académika

Stack: FastAPI (`apps/api/`) + Next.js (`apps/web/`) + packages (`packages/`). Decisiones de stack: [ADR-003](https://github.com/laendoor/proyecto-finisterre/blob/main/decisiones/ADR-003-stack-academika.md); el frontend, [ADR-008](https://github.com/laendoor/proyecto-finisterre/blob/main/decisiones/ADR-008-ui-kit-mantine.md).

## Convenciones de código

**[docs/CODE_CONVENTIONS.md](docs/CODE_CONVENTIONS.md)** — testing (unit vs integration, NullPool,
testcontainers), IDs (UUID v7, generate_uuid), async SQLAlchemy (selectinload, no lazy loading),
Alembic (naming, validación en CI).

## Reglas clave

- Tests que requieren DB van en el `tests/integration/` de su app (`apps/api/`, `apps/cli/`), nunca en `unit/` (los de packages, en `packages/<pkg>/tests/`)
- No usar lazy loading en async SQLAlchemy — siempre `selectinload()` o `joinedload()`
- IDs: siempre via `generate_uuid()` de `db.base` (package `academika-db`), nunca `uuid_utils.uuid7()` directo
- UI: solo componentes de Mantine y sus style props; nada de `className`, `style={{}}` ni CSS propio (la única `className` es la de `next/font` en `<html>`, que expone las variables de fuente). Un ajuste visual va al `theme` (`apps/web/src/theme.ts`), nunca a una pantalla ([docs/DESIGN.md](docs/DESIGN.md))
- UI: en una card del Studio, todo control (de la cascada o de un chart: eje, rango, filtros, switches, qué series mostrar) va en la columna de la derecha, nunca arriba ni al lado del chart; el chart lleva solo su título ([docs/DESIGN.md § Cards de métricas](docs/DESIGN.md))
