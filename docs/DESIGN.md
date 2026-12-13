# Diseño — Académika

La web usa Mantine 9 y un único `theme`, en `apps/web/src/theme.ts`. Ese archivo es la
fuente de verdad del diseño. Este documento explica los roles de cada color y los
contrastes que se midieron para elegirlos; no los reemplaza. La decisión de fondo
está en [ADR-008](https://github.com/laendoor/proyecto-finisterre/blob/main/decisiones/ADR-008-ui-kit-mantine.md).

Todos los contrastes son WCAG 2.1 medidos contra blanco (`#FFFFFF`), salvo donde se
aclare.

## Regla: nada de CSS propio

Las pantallas se arman solo con componentes de Mantine (`AppShell`, `Stack`, `Group`,
`Table`, `Modal`…) y sus style props (`p`, `gap`, `c="dimmed"`, `bg="gray.1"`). No hay
`className`, ni `style={{}}`, ni archivos `.css`: el único CSS de la app es el de
Mantine. La excepción es la `className` de `next/font` en `<html>`: así `next/font` expone
las variables de fuente que lee el `theme`, y sin ella la app cae a la fuente del sistema.

Un ajuste visual va al `theme`, nunca a una pantalla: los colores en `colors`, y el
default de un componente en `theme.components`. Así, cambiar cómo se ve un botón en
toda la app es tocar un solo lugar. Una regla CSS en una pantalla es un bug.

Cuando Mantine tiene algo, se usa eso aunque se vea distinto de lo que había: el
objetivo es no tener que diseñar cada pantalla.

## Paleta

Las rampas tienen los 10 tonos que pide Mantine (`0` es el más claro). Se generaron
en OKLCH desde cada ancla con el
[laboratorio de paletas](https://claude.ai/artifact/JJ5AvNGHSRaPrt4T63Pg9K), y el ancla
reemplaza al tono de luminosidad más cercana.

| Color     | Ancla     | Tono | Rol                                                         |
| --------- | --------- | ---- | ----------------------------------------------------------- |
| `primary` | `#0F6E73` | 7    | Verde petróleo: acciones, links, foco, navegación activa    |
| `red`     | `#B01C2E` | 7    | Pantone 187 C: identidad UNQ **y** error / acción peligrosa |
| `green`   | `#2B8A3E` | 6    | Éxito                                                       |
| `yellow`  | `#A16207` | 6    | Aviso                                                       |
| `gray`    | hue 200   | —    | Neutro levemente azulado                                    |
| `dark`    | `#111718` | 9    | Tinta: texto principal                                      |

- **`primaryShade: 7`.** Mantine rellena **todos** los colores con ese tono, no solo el
  primario: un botón rojo usa `red[7]`, uno verde `green[7]`.
- **`autoContrast: true`.** Mantine elige texto blanco o tinta según el relleno.
- **Un solo rojo.** El 187 (RGB 176/28/46 del manual de la UNQ) cae justo en `red[7]`,
  el tono de relleno. El rojo de error es el institucional: si convivieran dos rojos
  parecidos, el usuario no sabría cuál es alarma.
- **`gray` se pisa** porque los componentes de Mantine lo leen para bordes y texto
  atenuado; sin pisarlo, el neutro queda frío y desparejo con la marca.
- **`black` es la tinta** (`dark[9]`), así que el texto principal no es negro puro.

### Contrastes

| Uso                                    | Color               | Contraste |
| -------------------------------------- | ------------------- | --------- |
| Texto principal                        | `dark[9]` `#111718` | 18.11:1   |
| Relleno primario (texto blanco encima) | `primary[7]`        | 6.00:1    |
| Relleno de peligro                     | `red[7]`            | 6.88:1    |
| Relleno de éxito                       | `green[7]`          | 6.29:1    |
| Relleno de aviso                       | `yellow[7]`         | 6.87:1    |
| Texto atenuado (`c="dimmed"`)          | `gray[6]`           | 4.85:1    |
| Borde de input                         | `gray[4]`           | 2.00:1    |
| Texto de la barra, sobre niebla        | `dark[9]` / `gray.1`| 15.89:1   |
| Email en la barra, sobre niebla        | `gray[7]` / `gray.1`| 6.21:1    |
| Link Salir, sobre niebla               | `primary[7]`        | 5.27:1    |

Los bordes de input quedan por debajo del 3:1 que pide WCAG 1.4.11 cuando el borde es
la única señal de que hay un campo, igual que el default de Mantine. Si hace falta
subirlos, el escalón que cumple es `gray[5]` (3.10:1), y se cambia en el `theme`.

## Tipografía

**Libre Franklin** para todo el texto: es el revival libre de Franklin Gothic, la
tipografía que el manual de la UNQ define para piezas gráficas.

**JetBrains Mono** para lo técnico (`fontFamilyMonospace`, con `ff="monospace"` o
`Code`): log de imports, hash y sha, valores de configuración. Tiene `0`/`O` y
`1`/`l`/`I` distinguibles, que es justo lo que se lee ahí.

Las dos se cargan con `next/font` en `app/layout.tsx`. La escala de tamaños es la de
Mantine (`size="xs"` … `"xl"`); no hay una propia.

## Superficies

- `AppShell` en admin y workspace, con la barra superior en niebla (`gray.1`) y su borde
  `gray.3`. Las secciones (Workspace, Admin) son `Tabs variant="outline"` en una sola línea,
  apoyadas sobre ese borde: la pestaña activa se abre hacia el contenido blanco. El email
  va en `gray.7`, porque `dimmed` (`gray.6`) sobre niebla da 4.26:1 y no llega a AA.
- La navbar de admin es simple: cuatro `NavLink` con ícono (Datos académicos, Importar
  datos, Usuarios, Configuración), el activo en el `primary` light de Mantine y la versión
  arriba, en un `Code`. Las tablas académicas son una sola sección con `Tabs` (ocho pestañas; cursadas
  e inscripciones a materias van separadas, son la misma tabla con otro preset, e
  inscripciones a carrera tiene su propia tabla): cada
  pestaña conserva su URL (`/admin/estudiantes`, `/admin/planes`…).
- Las pestañas que navegan (header y datos académicos) muestran el cursor de link: lo fija
  `theme.components.Tabs`.
- Los botones y lo que abre algo (las cards de Studio) también muestran la mano: lo fija
  `cursorType: "pointer"` en el `theme`; un botón deshabilitado sigue con `not-allowed`.
- El workspace tiene tres paneles redimensionables (`react-resizable-panels`, porque
  Mantine no los trae). Los separadores son una franja `gray.2`, sin color al pasar el
  mouse: resaltarla pediría CSS propio.
- Fondo blanco, cards y tablas con el estilo por defecto de Mantine. Las tablas no llevan
  borde exterior (como los ejemplos de Mantine) y separan
  filas con borde y resaltado al pasar el mouse, sin rayado: con celdas de dos o tres líneas,
  la franja se lee como bloque y no guía el ojo. Las listas de datos fijan el encabezado
  bajo la barra (`stickyHeader`, offset `HEADER_HEIGHT`), y por eso no van dentro de
  `Table.ScrollContainer`: su overflow ataría el sticky a la caja y no a la página. La
  excepción es una tabla dentro de un modal (el resultado de una métrica en Studio): ahí sí va en
  `Table.ScrollContainer` con `maxHeight`, porque lo que tiene que quedar fijo es la caja.
- **Sin dark mode.** La app fuerza el esquema claro y se ve igual con el sistema en
  claro o en oscuro. El `theme` ya define la rampa `dark`: activarlo es un cambio de
  configuración más su QA de contrastes, no un rediseño.

## Gráficos

Una barra de avance sobre una escala fija de 0 a 100% es un `Progress` de Mantine core, como
en Studio ([laendoor/academika#162](https://github.com/laendoor/academika/issues/162)): su
largo es el dato. Un gráfico de verdad (una evolución en el tiempo) suma `@mantine/charts`
cuando aparezca, con los colores del `theme`. Bajo deuteranopia `yellow` y `red` se acercan: cuando esas dos
categorías conviven en un gráfico necesitan etiqueta directa, nunca solo color.

## Cards de métricas

Una card del Studio abre un modal con el resultado a la izquierda y los controles a la derecha.
Arriba de los controles va `FiltrosResumen`, un blockquote gris con los filtros aplicados en
texto (carreras con su nombre completo, rangos, parámetros). Ese resumen dice de qué son los
números, así que el resultado no repite un título: las migas aparecen recién cuando hay un nivel
al que volver. Mientras algo carga, el lugar del resultado lo ocupa `Loading`, centrado.

Los controles de un chart (eje, rango visible, qué series mostrar) también van en la columna de
la derecha, nunca arriba del chart: cuando un nivel tiene los suyos, reemplazan a los de la
cascada que ahí estarían deshabilitados. El chart queda con todo el ancho, y el lector encuentra
qué puede cambiar siempre en el mismo lugar. Así lo hacen la tab Ritmo del segmento de Avance y
la de la ficha del alumno.

## Logo

El isotipo es un histograma de 5 barras en `red.7` (Pantone 187). Las barras suben en
escalones hacia el centro y la central está cortada a media altura, así que la silueta se
lee como una A.

- `LogoLockup` (`apps/web/src/components/Logo.tsx`) junta las barras con la palabra
  "Académika" en una serif dibujada como contornos, en `dark.5`. Va en `SiteHeaderBar`.
  Tiene `role="img"` y el nombre como `aria-label`, porque reemplaza al texto.
- `Logo` es solo el isotipo, decorativo. Va en `AuthHeader`, arriba del título, así que
  aparece en el login y en el resto de las pantallas de auth. En el login, el título es
  `Wordmark`: la palabra sola, con la tipografía y el color del lockup.
- `apps/web/src/app/icon.svg` es el favicon: las 5 barras con más separación y un corte
  central más ancho que en el isotipo, para que las rendijas se vean a 16 px. Usa el mismo
  color que el resto del logo, el 187, pero escrito como hex (`#B01C2E`) y no por nombre:
  el browser carga el favicon por fuera de la app y no tiene acceso al `theme`. Si cambia
  `red.7`, hay que cambiar el hex a mano. El nombre del archivo lo exige Next: App Router
  toma `src/app/icon.svg` como favicon.
- Los originales para usar fuera de la app (documentos, presentaciones) están en
  `proyecto-finisterre/assets/logo/` (`academika-lockup.svg` y `academika-isotipo.svg`). La
  misma geometría vive ahí, en `Logo.tsx` y, simplificada, en el favicon, así que un cambio
  de diseño o de color se propaga a mano.
- El research de herramientas y de conceptos está en
  `proyecto-finisterre/investigacion/logo-herramientas.md`.

## Reglas

- Ningún color con hex fuera del `theme`: en una pantalla se usa por nombre
  (`c="red"`, `bg="gray.1"`).
- El logo ([#82](https://github.com/laendoor/academika/issues/82)) hereda esta paleta:
  no se agrega un color fuera de acá. El favicon escribe el 187 como hex porque no ve el
  `theme` (ver [Logo](#logo)).
