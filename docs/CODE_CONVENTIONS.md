# Code Conventions — Académika

Decisiones de diseño que no son inferibles del código ni detectadas por ruff/pyright.
Para decisiones de stack y arquitectura, ver ADRs en `proyecto-finisterre/decisiones/`.

---

## Monorepo (`apps/` + `packages/`)

```txt
apps/api/       ← FastAPI deployable (routers, services, config, alembic, seeds)
apps/web/       ← Next.js deployable
apps/cli/       ← clika (#94)
packages/analytika/  ← motor de métricas: contratos, reglas, services de queries y métricas
packages/db/         ← capa de datos: session factory, Base, modelos
```

Workspace uv en la raíz (`uv.lock` en raíz, un solo `.venv`). Comandos desde la raíz:
`uv sync --all-packages --all-groups` (install), `uv run pytest apps/api/tests/unit/ apps/cli/tests/unit/ packages/analytika`, `uv run ruff check apps/api apps/cli packages`.

Boundary dura, en este orden de dependencia (nada importa hacia arriba):

- `packages/` no importa `apps/` ni lee env — solo sqlalchemy/pydantic + parámetros.
- `apps/` no importan entre sí — lo compartido baja a `packages/`.
- El engine de DB se crea lazy (`get_session_factory()`), nunca a import-time:
  importar un módulo no debe requerir driver ni env.

CI verifica las capas entre packages con import-linter (`uv run lint-imports`, contrato en
`pyproject.toml`): `db` ← `analytika` ← `app` | `clika`. Un import hacia arriba rompe el build.

### Layout de packages Python: `src/`

Cada proyecto Python del workspace (`apps/api`, `apps/cli`, `packages/*`) usa layout `src/`.
Distinguimos dos cosas que en flat layout se confunden:

- **Proyecto:** la carpeta con `pyproject.toml` (`packages/analytika/`). Es lo que lista el
  workspace en `members` y lo que nombran CI, Makefile y Dockerfile.
- **Package:** lo importable (`analytika`). Vive en `src/<package>/`.

```txt
packages/analytika/
├── pyproject.toml          ← [tool.setuptools.packages.find] where = ["src"]
├── src/analytika/          ← from analytika import …
└── tests/                  ← afuera de src/: no se instala
```

**Por qué `src/` y no flat.** Flat mezcla en la misma carpeta lo importable con lo que no lo
es (`tests/`, `alembic/`, config) y repite el nombre (`packages/analytika/analytika/`). Con
`src/` lo único importable es lo que está adentro: un `alembic/` o un script en la raíz del
proyecto no se puede importar por accidente, y local, CI y Docker resuelven los imports por el
mismo editable install de `uv sync`. Es además el layout que generan `uv init`, Poetry y Hatch.
Referencias:
[PyPA — src layout vs flat layout](https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/),
[uv — workspaces](https://docs.astral.sh/uv/concepts/projects/workspaces/).

Lo que `src/` **no** hace acá: detectar un package que el wheel no incluiría. `uv sync` instala
editable y el `.pth` pone `src/` entero en `sys.path`, así que todo lo que esté en `src/` es
importable en local, CI y la imagen. Por eso los `pyproject.toml` no llevan `include`.

Reglas:

- Todo lo importable va en `src/`, también lo de una app deployable (`apps/api/src/app/`,
  `apps/api/src/seeds/`). Sin excepciones por "no repite nombre".
- Lo que no se importa queda en la raíz del proyecto: `tests/`, `alembic/`, config, datos
  de ejemplo.
- Un path relativo a `__file__` dentro de `src/` cuenta un nivel más hasta la raíz del
  proyecto (`parents[2]` desde `src/app/config.py`).
- Cada `pyproject.toml` declara `[build-system]` con setuptools. Un archivo que no es `.py` y
  el código lee en runtime (los `.sql` de `seeds`) va en `[tool.setuptools.package-data]`: el
  editable install lo ve igual, pero el wheel lo deja afuera.
- Mover un proyecto o cambiar su `pyproject.toml` pide `uv sync`: el `.pth` editable apunta a
  su `src/`. Un package nuevo dentro de un `src/` existente es importable sin re-sync.

---

## Métricas (analytika)

Una métrica es una subclase de `MetricaBase` con `key`, `name`, `description`, `params` y
`run(session, params) -> MetricaResult` (`dict` o `list[dict]`), en `analytika/metricas/` y registrada
por `register_metricas()` al importar `analytika`. `clika` las lista y ejecuta sin comando nuevo:
`metrica <key> [clave=valor ...]` contra `DATABASE_URL`; la web, desde las cards de Studio.

- `params` es una tupla de `Param` (nombre, tipo `text | year | enum`, obligatorio, opciones, `multiple`,
  `source`) que `GET /api/v1/analytics` expone y de la que Studio arma el form: una métrica nueva
  funciona sin tocar el front. El label legible de un param, el ícono de la card y el gráfico sí
  viven en el front (`ParamInput`, `StudioPanel`, `MetricaResult`). `source` nombra el origen de los valores (`alumnos`,
  `carreras`, `estado_academico`, `planes`) y cada cliente lo mapea a su búsqueda; un test falla si una métrica
  registrada no declara su metadata o usa un `source` desconocido.
- Un param `multiple` llega unido por comas (`carrera=P,W`); `max_values` lo topea, y la
  métrica lo valida con `param_list`. Las que comparan alumnos o carreras usan `MAX_COMPARADOS` (5);
  `ritmo` topea en `MAX_ALUMNOS` (500) porque recibe todos los alumnos de un segmento de Avance.

- Las queries que tocan la DB viven en `analytika/services/` (una clase con la sesión en el
  constructor, igual que los services de la API); las métricas solo orquestan.
- La clasificación de notas vive en `analytika/notas.py`: `clasificar_nota()` (6-10 promocionado, 4-5
  aprobado, `A` equivalencia, `D` y 1-3 desaprobado, `PA` y sin nota pendiente).
- Lo que los planes piden y Guaraní no exporta (optativas y talleres requeridos) vive en
  `analytika/planes.py` hasta #190: una sola regla para todos los planes mientras ninguno muestre otra.
- Los períodos (`"2016-S1"`) salen de `analytika/utils/fechas.py`: `periodo_cursada()` toma el año y el
  cuatrimestre de Guaraní, nunca `fecha_inscripcion`, que cae antes de que la cursada empiece;
  `periodo_lectivo()` convierte fechas de trámites como el ingreso (ene-jun S1, jul-dic S2).
- `proximo_ingreso()` ubica lo que no tiene fecha de ingreso (un rechazado, un pendiente, una aceptada sin
  fecha) en el primer marzo o agosto posterior a su inscripción. Un período con solo pendientes es una
  ventana abierta: la serie de inscripciones termina en el último con aceptadas o rechazadas.
- Las reglas de abandono, riesgo y plan completo viven en `analytika/abandono.py` (N entre 3 y 5; completo gana
  a abandono) y las proyecciones, en `analytika/proyeccion.py`: cualquier métrica que clasifique alumnos o
  proyecte una serie las reusa en lugar de copiarlas.
- Los helpers de fecha y número (parseo, promedio, porcentaje) viven en `analytika/utils/`; una métrica
  falla con `MetricaParamError` o `MetricaNotFoundError`, nunca con `ValueError`.
- Los parámetros llegan como strings: la métrica valida los que necesita y falla con `MetricaParamError`,
  que `clika` muestra sin tumbar el REPL.
- Un resultado agrupado devuelve una fila por corte con su N; `None` se renderiza `-`.

---

## Componentes (frontend)

El criterio es conceptual: componentizar cuando mejora la legibilidad y la estructura del código, no mecánicamente. El fragmento merece ser componente cuando tiene nombre propio y cuando su extracción hace que el código que queda sea más fácil de leer y razonar.

La repetición es la señal práctica más confiable. Los programadores la usan como heurística para no sobrediseñar: si aparece una sola vez, la abstracción puede ser prematura; cuando aparece por segunda vez, el componente se justifica. La IA tiende a estar enfocada en la tarea puntual y puede no ver patrones entre archivos — hay que proponer candidatos activamente cuando aparezca repetición o cuando la extracción mejore claramente una página.

### Ubicación

```txt
apps/web/src/components/
  admin/      ← componentes de dominio por sección
  auth/
  workspace/
  *.tsx       ← compartidos entre secciones (SiteHeader, ListPagination)
```

Los primitivos (modal, tabs, tabla, paginación) los trae Mantine: no hay una carpeta `ui/`
propia. Colores, tipografía y la regla de no tener CSS propio: [`docs/DESIGN.md`](DESIGN.md).

### Íconos

Usar `lucide-react` para todos los íconos. No SVG inline. Import tree-shakeable por ícono.

```tsx
// Correcto
import { ChevronLeft, FileText } from "lucide-react";
<ChevronLeft size={16} />

// Evitar — SVG inline
<svg width="16" height="16" viewBox="0 0 24 24" ...>
  <path d="..." />
</svg>
```

`lucide-react` se elige sobre otras librerías de íconos (Heroicons, Tabler, Phosphor) porque es el estándar en el ecosistema Next.js, tiene ~1,400 íconos y es tree-shakeable.

---

### Server vs Client components

Sin `"use client"` por defecto. Agregar solo cuando el componente necesita hooks (`useState`, `useActionState`, `useSearchParams`) o event handlers interactivos. Los componentes de presentación pura funcionan en ambos contextos sin `"use client"`.

Un server component no puede pasarle una función como prop a un componente de Mantine: `<Anchor component={Link}>` compila y `next build` pasa, pero falla en runtime. Ese render va en un client component, y el server le pasa datos (ver `SiteHeader` → `SiteHeaderBar`).

---

## Hooks (frontend)

Los custom hooks encapsulan estado, efectos y llamadas a la API. Los componentes son presentación pura.

```txt
apps/web/src/hooks/
  auth/      ← hooks de dominio auth (useLoginForm, useForgotPasswordForm, ...)
  admin/     ← hooks de dominio admin (useAdminUsers, ...)
```

**Regla:** si un componente tiene `useState` + llamadas a la API, extraer a un hook del dominio correspondiente.

```tsx
// Correcto — página solo presenta
export default function AdminPage() {
  const { users, loading, error, updating, handleUpdate } = useAdminUsers();
  // solo JSX
}

// Evitar — estado y lógica mezclados en el componente
export default function AdminPage() {
  const [users, setUsers] = useState([]);
  useEffect(() => { fetch(...).then(...) }, []);
  async function handleUpdate(...) { ... }
  // JSX
}
```

Cada carpeta de dominio tiene un `index.ts` con barrel exports.

### Lookups

Los lookups (`/api/v1/lookups/*`) se consumen por el módulo central `apps/web/src/lib/api/lookups.ts`, con el
tipo `{ key, label }` fiel al `LookupResponse` del API. Los hooks van en `apps/web/src/hooks/lookups.ts`
(ej. `useUserRoles`).

Usar el lookup en vez de hardcodear labels en el frontend: los labels viven en las tablas `lkp_*`, y
hardcodearlos desincroniza la UI del backend (ej. `UsersTable` mostraba "Director" mientras el lookup
dice "Director de Carrera").

Si dos componentes hermanos necesitan el mismo lookup, se fetchea **una sola vez en el padre** y se baja
como prop — no un hook por componente (serían requests duplicados).

---

## BFF / route handlers (frontend)

El navegador nunca habla directo con la API: toda llamada pasa por un route handler de Next en
`apps/web/src/app/api/**` (patrón BFF). El token de sesión vive en una cookie httpOnly, así que el JS del
cliente no lo ve ni lo maneja.

- Los handlers se envuelven con `apiHandler` (`apps/web/src/lib/api/route.ts`): traduce `RouteError` a
  `{ error, status }` y cualquier otra excepción a un 500 genérico.
- Una ruta que solo reenvía al backend es una línea con `proxy(req, path, init?)`: llama con
  `fetchWithToken`, convierte un error en `apiError` y un 204 en `ok()`. Para un body JSON,
  `jsonBody(req, "PUT")` arma el `init`:

  ```typescript
  export const GET = apiHandler((req) => proxy(req, "/api/v1/lookups/estado-academico"));
  ```

  Las rutas con lógica propia (login, register, reset-password) llaman a `fetch` directo; una ruta
  nueva que necesite el token y algo más que reenviar usa `fetchWithToken`.
- `fetchWithToken(req, url, init)`: lee la cookie `access_token`,
  agrega `Authorization: Bearer` y, ante 401/403, lanza `RouteError` con el `detail` que devolvió la API
  (así el usuario ve "El email debe pertenecer al dominio @unq.edu.ar" y no un "No autorizado" genérico).
- La sesión se renueva en `apps/web/src/proxy.ts`; ante un 401 del BFF, `lib/api/client.ts` manda al login y
  vuelve a la página. Ver [docs/AUTH.md](AUTH.md).
- Las funciones cliente viven en `apps/web/src/lib/api/*` y devuelven `ApiResult<T>`
  (`{ ok: true, data } | { ok: false, error }`). Para endpoints sin payload existe `OkResponse`.

### Endpoints con 204 → el proxy responde `ok()`

`parseResult` de `lib/api/client.ts` siempre hace `res.json()` en respuestas 2xx. Si el API devuelve 204
sin body (invite, borrar un usuario, ...), el route handler responde `ok()` (`{ ok: true }`) para que el
cliente no falle parseando un body vacío. `proxy` lo hace solo.

### Mapear el error del API, no tragárselo

Un solo criterio, en `apiError`, para que el usuario vea lo mismo desde cualquier ruta:

- Un **4xx** llega con su status y el `detail` del API (un 422 de Pydantic, con el primer `msg` de la
  lista). El BFF no reescribe el mensaje: si el texto del backend no sirve, se corrige en el backend.
- Un **5xx** llega como 500 con el mensaje genérico, porque su `detail` puede traer internals.

```typescript
if (!res.ok) throw await apiError(res);
```

---

## Variables de entorno

Nunca acceder a `process.env.*` (frontend) ni a `os.environ` (backend) directamente en código de negocio. Toda lectura de env vars va en un módulo central:

- **Frontend:** `apps/web/src/lib/constants.ts`
- **Backend:** cada app lee las suyas (`apps/api/src/app/config.py` con pydantic-settings). Los packages **nunca leen env**: reciben lo que necesitan por parámetros (ej. `session_factory_for(url)`).

El `.env` de la raíz es para compose (entra como env del container). Python no lo lee directo: `env_file` está anclado al dir de la app, así los tests nunca leakean el `.env` local. `DATABASE_URL` con scheme bare (`postgresql://`) se normaliza a `postgresql+asyncpg://` en el validator de config.

```typescript
// constants.ts
export const API_URL = process.env.API_URL ?? "http://localhost:8000";
export const IS_PRODUCTION = process.env.NODE_ENV === "production";

// En el código de negocio:
import { API_URL, IS_PRODUCTION } from "@/lib/constants";
```

Ventaja: un solo lugar para auditar qué env vars usa la app, y fácil de mockear en tests.

### Prefijo `NEXT_PUBLIC_` para env leídas en el cliente

Next.js solo inyecta en el bundle del navegador las env vars con prefijo `NEXT_PUBLIC_`. Una var sin ese prefijo leída en un hook `"use client"` o componente con estado llega como `undefined` y cae al fallback — el cliente conecta a `localhost` en vez del host real (bug del WS en #42).

Dos opciones para exponer una var al cliente:

- Usar `NEXT_PUBLIC_*` cuando el valor es conocido en build (ej. `NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws` para dev cross-origin).
- Derivarla en runtime desde `window.location` cuando debe ser same-origin (ej. `WS_URL`: `wss://<host>/ws` con el protocolo según `https`/`http`).

`API_URL` se mantiene sin prefijo porque se consume solo server-side (route handlers / BFF), donde `process.env.*` sí está disponible.

---

## Testing

### Testing frontend (Vitest + RTL)

Tests en `apps/web/` con Vitest + React Testing Library + jest-dom, environment `jsdom`. Van junto al fuente con
extensión `.test.ts(x)` — no hay directorio `__tests__`.

Sin `globals: true`: importar explícitamente de `vitest` (`describe`, `it`, `expect`, `vi`).

El setup (`apps/web/vitest.setup.ts`) registra los matchers de jest-dom y `afterEach(cleanup)`. Sin `globals`,
RTL no auto-limpia el DOM entre tests — los renders se acumulan y `screen.getBy*` falla con
"Found multiple elements".

**Mocking:** `vi.mock` de los módulos `@/lib/api/*` y de los hooks (`@/hooks/*`) que usa el código bajo test.
`vi.hoisted` para capturar callbacks pasados a un mock (ej. `onMessage` de `useWebSocket`). `next/navigation`
se mockea para `usePathname`/`useRouter`; `next/link` no necesita mock (renderiza `<a>`).

**Server components async** (ej. `SiteHeader`) no se testean con Vitest — ir por E2E.

```bash
npm run test     # vitest run (no-watch)
make test-web
make test        # python unit + web
```

### Testing de route handlers (BFF)

Los route handlers también se testean con Vitest + jsdom: se construye un `NextRequest` y se stubea el
`fetch` global (el handler llama a la API real vía `fetchWithToken`).

```typescript
vi.stubGlobal("fetch", vi.fn());
vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }));

const res = await POST(makeRequest("token-admin")); // NextRequest con cookie access_token
expect(await res.json()).toEqual({ ok: true });
```

Casos que valen la pena: 204 del API → `ok()`, error del API con `detail` (409/401), 422 con lista de
`msg`, y request sin cookie → 401 sin llamar a `fetch`. Ver `apps/web/src/app/api/auth/invite/route.test.ts`.

El proxy se testea en el environment `node` (`// @vitest-environment node` en `apps/web/src/proxy.test.ts`):
en jsdom, `jose` rechaza las keys `Uint8Array` y no se puede firmar ni verificar un JWT.

### Unit vs Integration

| Carpeta                         | Regla                                                                 |
| ------------------------------- | --------------------------------------------------------------------- |
| `apps/<app>/tests/unit/`        | Sin infraestructura. Dependencias externas mockeadas. Corren offline. |
| `apps/<app>/tests/integration/` | Requieren infraestructura real (DB, etc.). Usan testcontainers.       |

Si un test necesita base de datos, va en el `tests/integration/` de su app: `apps/api/` o `apps/cli/`. Nunca en `unit/`.

### Fixtures de testcontainers

Los fixtures de DB viven en el `tests/integration/conftest.py` de cada app, nunca en un `tests/conftest.py` raíz.
Así `pytest apps/<app>/tests/unit/` nunca arranca un contenedor.

**Patrón NullPool** — cada test recibe su propio engine sin connection pool:

```python
@pytest_asyncio.fixture
async def db_session(db_url) -> AsyncSession:
    engine = create_async_engine(db_url, poolclass=NullPool)
    ...
    yield session
    await session.rollback()
    await engine.dispose()
```

Por qué: pytest-asyncio 1.x crea un nuevo event loop por test (function scope). Un engine con pool
guarda conexiones atadas al loop anterior → `RuntimeError: Task got Future attached to a different
loop`. NullPool elimina el pool; cada test crea y destruye su engine limpio.

### Schema en tests de integración

Se usa `Base.metadata.create_all()` en el fixture `db_url` (no `alembic upgrade head`).
Velocidad sobre fidelidad de migración en el loop local. Las migraciones se validan por separado en CI
(job `alembic-check`: upgrade → check → downgrade → upgrade).

Si el schema tiene columnas `search_term`, antes de `create_all()` hay que crear la función que las genera:
`CREATE EXTENSION IF NOT EXISTS unaccent` + `F_UNACCENT_SQL` (`packages/db/src/db/search.py`), o el `CREATE TABLE`
falla con `function f_unaccent(text) does not exist`. Ver `_create_search_helpers` en los conftest de integración.

### Async SQLAlchemy — lazy loading

Los lazy loads sincrónicos están prohibidos en contexto async (lanzan `MissingGreenlet`).
Siempre cargar relaciones explícitamente:

```python
# Leer relaciones: selectinload o joinedload
result = await session.execute(
    select(PlanDeEstudio).options(selectinload(PlanDeEstudio.materias))
)

# Escribir en M2M: insert directo a la tabla de asociación
await session.execute(insert(plan_materia).values(plan_id=..., materia_id=...))
```

### Relationships — back_populates obligatorio

Toda `relationship()` en un modelo debe tener `back_populates` con el lado opuesto declarado.
Sin `back_populates`, SQLAlchemy puede invalidar la caché de identidad de formas inesperadas y
las relaciones inversas no son navegables.

Excepción aceptada: relationships hacia lookup tables (`lkp_*`) no tienen `back_populates`
porque las lkp no exponen colecciones de vuelta (son tablas de referencia, no entidades).

### Association tables — Table() + Column() es intencional

Las tablas de asociación M2M sin columnas extra se definen con `Table()` standalone (SA legacy API):

```python
study_plan_course = Table(
    "study_plan_course",
    Base.metadata,
    Column("plan_id", Uuid, ForeignKey("study_plan.id"), primary_key=True),
    Column("course_id", Uuid, ForeignKey("course.id"), primary_key=True),
)
```

`Table()` standalone no acepta `mapped_column()` ni `Mapped[]` — `Column()` es correcto aquí.
Si la tabla de asociación necesita columnas extra (ej. `order`, `created_at`), convertirla
a un modelo completo con `mapped_column()`.

---

## Auth y autorización de endpoints (backend)

Todo endpoint nace **con auth**. Los únicos públicos son la whitelist explícita: `GET /health`,
`POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/forgot-password` y
`POST /auth/reset-password`. Agregar un endpoint público es la excepción y queda acá.

### Niveles de acceso

Los aliases viven en `app/auth/dependencies.py` — los routers no definen los suyos:

| Alias                 | Rol            | Endpoints                                                                                           |
| --------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| `AdminRole`           | admin          | `auth/invite`, `admin/users`, `admin/import-guarani`, `admin/settings`                              |
| `DirectorOrAdminRole` | director+admin | CRUD (`carreras`, `materias`, `planes`, `alumnos`, `cursadas`), `sources`, `workspace`, `analytics` |
| `CurrentUser`         | autenticado    | `lookups`                                                                                           |

El director es el gestor de los datos de su carrera: accede a lectura **y escritura** de los CRUD.
`docente` no accede a ninguno de estos endpoints (todavía no tiene superficie en la app).

### Cómo declarar la dependencia

- Router uniforme (todos los métodos, mismo nivel): `APIRouter(dependencies=[DirectorOrAdminRole])`.
- Nivel distinto por método: `dependencies=[...]` en el decorador de la ruta.
- El handler necesita el usuario: agregar el parámetro (`user: CurrentUser`), no re-declarar la dep.
  FastAPI cachea `get_current_user` por request, así que el parámetro no suma queries.

### Tests de acceso (integración)

- `client` — sin auth: para 401 (falta token) y 403 (token de rol sin permiso).
- `auth_client` — token de director por default: para flujos funcionales de endpoints dir+admin.
- `admin_token` / `docente_token` — para casos puntuales por rol.
- La matriz 401/403 de los CRUD vive en `apps/api/tests/integration/test_crud_auth.py`: al agregar un
  endpoint CRUD, sumarlo a `CRUD_ENDPOINTS`.

---

## Services

Cada service es responsable de las queries sobre sus propios modelos.
Si necesita datos de otro modelo debe invocar al service correspondiente,
pero no escribir la query directamente.

Esta regla la controla la review, no CI. import-linter ve imports y la regla habla de queries:
todos los modelos viven en `db.models` y un service importa modelos ajenos por motivos legítimos
(type hints, joins, columnas de un `select`). Un contrato por par service→modelo daría falsos
positivos en casi todos los services, o una lista de excepciones tan larga que no verificaría nada.

### Naming de métodos de búsqueda

| Prefijo  | Retorno                     | Cuándo usarlo                                                 |
| -------- | --------------------------- | ------------------------------------------------------------- |
| `find_*` | `T \| None`                 | la ausencia es un outcome válido — el caller decide qué hacer |
| `get_*`  | `T` o lanza `NotFoundError` | la ausencia es un error del caller                            |

```python
user = await self.users.find_active_by_email(email)  # None si no existe
user = await self.users.get_by_id(user_id)           # lanza NotFoundError si no existe
```

```python
# Evitar: AuthService hace una query directa sobre la tabla de User
result = await self.session.execute(select(User).where(...))

# Correcto: AuthService recibe UserService por inyección y lo usa
user = await self.users.find_active_by_email(email)
```

### Búsqueda de texto

Toda búsqueda de texto libre va contra la columna generada `search_term` de la entidad, con
`search_criteria` de `packages/db/src/db/search.py`. Nunca `ILIKE` suelto sobre columnas individuales:
la normalización vive en la columna, así la query no la repite y un índice futuro la encuentra sin tocar
el service.

- `search_term` se arma con las columnas que se buscan a mano (alumnos: DNI, apellido, nombre; materias:
  código, sigla, nombre) y guarda el valor **normalizado** (`f_unaccent(lower(...))`): no sirve para
  mostrar.
- El término se parte en tokens y cada uno es un `AND` sobre la misma columna, así `luci fernandez`
  encuentra `Fernández Lucía` en cualquier orden.
- Los comodines que escribe el usuario se escapan: `%` es texto, no "cualquier cosa".
- `unaccent()` es `STABLE`, por eso las columnas y las queries usan el wrapper `f_unaccent()`
  (`IMMUTABLE`). Cualquier índice nuevo sobre una expresión normalizada tiene que usar el wrapper, o
  Postgres rechaza el `CREATE INDEX`.
- Autocompletado: `GET /alumnos/search` y `GET /materias/search` (`q`, `limit=8`), declarados **antes**
  de `/{id}` en su router. Después, `search` se parsea como UUID y devuelve 422.

### Inyección de services en services

Las dependencias entre services se declaran en el constructor e inyectan desde `dep()`.
`dep()` es el único lugar que sabe cómo construir sus dependencias.

```python
class AuthService:
    def __init__(self, session: AsyncSession, users: UserService) -> None:
        self.session = session
        self.users = users

    @classmethod
    def dep(cls, session: SessionDep, users: Annotated[UserService, Depends(UserService.dep)]) -> "AuthService":
        return cls(session, users)
```

Ventaja: el constructor es puro y testeable sin FastAPI:
`AuthService(mock_session, mock_users)`.

Para uso fuera de FastAPI (seeds, scripts): instanciar manualmente:
`AuthService(session, UserService(session))`.

---

## Estilo de código

### Complejidad

CI gatea la complejidad con los umbrales default de cada tool: ruff `C90` (McCabe 10) y `PLR`
(argumentos, returns, branches, magic values) en backend, y biome `noExcessiveCognitiveComplexity`
(15) en frontend. Ante una violación, primero se refactoriza: un endpoint con muchos filtros recibe
un modelo de query params (`Annotated[Filters, Query()]`), un despacho largo pasa a una tabla. Una
excepción lleva su motivo en la misma línea. `PLR2004` está apagada en tests: ahí el literal es el
valor esperado. SonarQube Cloud informa en cada PR maintainability, complejidad y duplicación sin
bloquear el merge.

### Tipos con concepto

En código de producción, todo lo que cruza una firma (parámetro, return, atributo) se tipa con el
concepto que representa, no con su forma: `list[CuatrimestreCycle]` y no `list[tuple[int, str, int]]`,
`dict[str, Requirement]` y no `dict[str, dict[str, int]]`. Con la forma, el lector tiene que leer el
cuerpo para saber qué es cada posición o clave; con el concepto, la firma lo dice. Para valores
inmutables alcanza un `NamedTuple` (sigue siendo tupla: se desempaqueta, compara y pasa a `dict` con
`_asdict()`, y suma derivados como properties); para algo con más comportamiento, una `dataclass` o un
modelo Pydantic. Ejemplo: `CuatrimestreCycle(numero, ciclo, orden)` en `analytika/planes.py`, con
`label` como property.

Quedan afuera los casos triviales, donde el tipo ya es el concepto (`list[uuid.UUID]`, `dict[str, int]`
de conteos), las variables locales, y los tests y scripts de dev.

### Ramas positivas

Preferir condiciones positivas sobre negaciones, especialmente en alternativas cortas donde se retorna
en uno u otro camino. Las negaciones (y más aún sus combinaciones con `and`/`or`) aumentan la carga
cognitiva al leer.

```python
# Preferido
if user and verify_password(password, user.hashed_password):
    return tokens
raise UnauthorizedError(...)

# Evitar
if not user or not verify_password(password, user.hashed_password):
    raise UnauthorizedError(...)
return tokens
```

### Helpers `ensure_*` para guard clauses con efectos secundarios

Cuando una validación implica un `try/except` o un `if` que lanza una excepción, extraerla a una
función `_ensure_*`. El nombre comunica la intención ("garantizar que X sea válido") sin que el lector
tenga que parsear la mecánica del error.

```python
def _ensure_payload_decoded(token: str, expected_type: str) -> dict:
    try:
        return decode_token(token, expected_type=expected_type)
    except jwt.InvalidTokenError as e:
        raise UnauthorizedError("Token inválido o expirado") from e

# En el método:
payload = _ensure_payload_decoded(token, "reset")  # flujo feliz, sin ruido
user = await self.session.get(User, uuid.UUID(payload["sub"]))
```

Aplicar cuando la alternativa inline dificulta ver el flujo principal del método.
No aplicar mecánicamente: un `if x is None: raise` de una línea no necesita helper.

---

## IDs

UUID v7 via `generate_uuid()` de `db.base`. Nunca `uuid_utils.uuid7()` directo.

```python
id: Mapped[uuid.UUID] = mapped_column(Uuid(native_uuid=True), primary_key=True, default=generate_uuid)
```

**Por qué Python-side y no el DB:** PG16 no tiene `uuidv7()` nativo (llegó en PG17). Generarlo en
Python garantiza time-ordering sin depender de la versión del motor.

**Por qué el wrapper:** `uuid_utils.UUID.__eq__` no es compatible con `uuid.UUID` stdlib. SQLAlchemy
devuelve `uuid.UUID` después de un round-trip por la DB → las comparaciones en tests fallaban.
`generate_uuid()` convierte `uuid_utils.uuid7()` → `uuid.UUID` stdlib antes de que llegue a SQLAlchemy.

---

## Alembic

**Naming de migraciones:** `yyyy-mm-dd_hash_slug` vía `file_template` en `alembic.ini`. Ejemplo:
`2026-04-16_76410612f603_schema_inicial.py`.

**`script.py.mako`** configurado con `from collections.abc import Sequence` y union types (`|`) para
que las migraciones autogeneradas sean ruff-compliant sin intervención manual.

**Validación en CI** (job `alembic-check`):

1. `alembic upgrade head` — aplica todas las migraciones
2. `alembic check` — falla si hay cambios en los modelos sin migración correspondiente
3. `alembic downgrade base` — revierte todo
4. `alembic upgrade head` — valida que el camino completo desde cero funciona

Este flujo detecta: migraciones rotas, divergencia modelo-migración, y downgrade parcial fallido.
