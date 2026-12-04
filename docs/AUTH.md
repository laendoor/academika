# Sesión y renovación de tokens (web)

Cómo `apps/web` mantiene viva la sesión, y qué pasa cuando se vence.

La sesión vive en dos cookies httpOnly que setea el login:

| Cookie          | Duración | Para qué                                                   |
| --------------- | -------- | ---------------------------------------------------------- |
| `access_token`  | 15 min   | JWT que el BFF manda a la API como `Authorization: Bearer` |
| `refresh_token` | 7 días   | Pide un `access_token` nuevo a `POST /api/v1/auth/refresh` |

El JS del cliente nunca ve ninguna de las dos. Un solo lugar renueva el access:
`apps/web/src/proxy.ts`, que corre antes de cada página y de cada ruta del BFF
(`/api/**`), salvo los endpoints públicos de auth (login, register,
forgot-password, reset-password y signout). Los route handlers solo leen la cookie.

## Qué decide el proxy

```mermaid
flowchart TD
    A[Request] --> B{¿access_token<br/>con firma válida?}
    B -- sí --> P{¿/api?}
    B -- no --> C{¿hay refresh_token?}
    C -- no --> P
    C -- sí --> D[POST /api/v1/auth/refresh]
    D -- 200 --> E[Token nuevo:<br/>a la ruta en este request<br/>y Set-Cookie al navegador]
    D -- error --> P
    E --> P
    P -- sí --> Q[Pasa a la ruta del BFF<br/>nunca redirige]
    P -- no --> R{¿hay sesión?}
    R -- sí --> S[Pasa a la página<br/>/admin exige rol admin]
    R -- no, página protegida --> T["Redirect a /login?next=&lt;página&gt;"]
```

En `/api` el proxy no redirige nunca: el que llama es un `fetch`, y un redirect le
devolvería el HTML del login como si fuera la respuesta. Sin sesión, la ruta
responde 401 y el cliente decide qué hacer (ver abajo).

## Access vencido, refresh vigente

El caso de todos los días: el usuario lleva más de 15 minutos en el workspace sin
navegar y cambia un filtro. El proxy renueva sin que el usuario se entere.

```mermaid
sequenceDiagram
    participant B as Navegador
    participant P as proxy.ts
    participant R as Ruta del BFF<br/>(fetchWithToken)
    participant A as API

    B->>P: GET /api/carreras<br/>cookie: refresh_token (access vencido)
    P->>A: POST /api/v1/auth/refresh
    A-->>P: 200 { access_token: nuevo }
    Note over P: request.cookies.set(access_token)<br/>NextResponse.next({ request })
    P->>R: mismo request, con access_token nuevo
    R->>A: GET /api/v1/carreras<br/>Authorization: Bearer nuevo
    A-->>R: 200 datos
    R-->>B: 200 datos<br/>Set-Cookie: access_token=nuevo
    Note over B: las llamadas siguientes<br/>ya no renuevan
```

El token nuevo tiene que llegar a la ruta en el mismo request, porque la ruta lee
`req.cookies`; por eso el proxy lo escribe en el request además de en la
respuesta. Si el workspace dispara varias llamadas a la vez, cada una renueva por
su cuenta: el refresh es un JWT stateless, no de un solo uso, así que no se pisan.

## Sesión vencida del todo

Si el refresh también venció (o la API lo rechaza), la llamada termina en 401 y
`lib/api/client.ts` pasa por `/api/auth/signout`, que borra las cookies y manda al
login guardando la página actual. Después del login, el usuario vuelve a donde
estaba. Pasar por signout importa cuando el JWT es válido pero la API lo rechaza
(usuario desactivado): sin borrar la cookie, el proxy lo devolvería de `/login` a
la página y el 401 se repetiría en loop.

```mermaid
sequenceDiagram
    participant B as Navegador<br/>(/workspace?carrera=tpi)
    participant C as client.ts
    participant P as proxy.ts
    participant R as Ruta del BFF
    participant L as /login

    B->>C: cambia un filtro
    C->>P: GET /api/carreras (sin cookies válidas)
    P->>R: pasa sin renovar
    R-->>C: 401 No autorizado
    C->>B: location.assign("/api/auth/signout?next=%2Fworkspace%3Fcarrera%3Dtpi")
    Note over B: signout borra las cookies y<br/>redirige a /login?next=…
    B->>L: login OK
    Note over L: safeNext(next): ¿resuelve<br/>dentro de la app?
    L->>B: router.push("/workspace?carrera=tpi")
```

Lo mismo pasa al navegar: el proxy redirige a `/login?next=<página>` antes de
renderizarla.

Dos bordes:

- **Los 401 de `/api/auth/*` no redirigen.** Ahí un 401 significa "credenciales
  inválidas" y el form lo tiene que mostrar como error.
- **`next` solo vuelve a rutas de la app.** `safeNext` lo resuelve con el URL
  parser y lo acepta solo si queda en el mismo origin; si no, va a `/workspace`.
  Validar por prefijo no alcanza: `//braavos.example`, `/\braavos.example` o un tab
  entre las barras pasan un chequeo de "empieza con `/`" y el browser los lee como
  otro sitio (open redirect).

## Dónde está cada cosa

| Qué                                       | Dónde                                      |
| ----------------------------------------- | ------------------------------------------ |
| Duración y seteo de las cookies           | `apps/web/src/lib/cookies.ts`              |
| Renovación, redirect a login y `matcher`  | `apps/web/src/proxy.ts`                    |
| Lectura del token en las rutas            | `fetchWithToken` en `apps/web/src/lib/api/route.ts` |
| Redirect al login ante un 401             | `apps/web/src/lib/api/client.ts`           |
| Vuelta a `next` después del login         | `apps/web/src/hooks/auth/useLoginForm.ts`  |
