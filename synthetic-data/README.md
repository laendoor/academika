# synthetic-data — set sintético de TPI y LI

Un export de Guaraní inventado para TPI (`P`) y LI (`W`), cohortes 2016–2025, que se sube por la sección de
importar y le da volumen y una forma plausible a las cards, los charts y el avance. Es **representativo en
forma, no preciso** (D1 de #186): sirve para ver si una visualización se lee con datos realistas, no para sacar
conclusiones ni fijar umbrales. Los datos son ficticios: nombres, DNI y legajos no corresponden a nadie.

## Qué hay

| Ruta                      | Qué es                                                                    |
| ------------------------- | ------------------------------------------------------------------------- |
| `estructura/`             | Carreras, materias, planes y requisitos: lo que no depende de los alumnos |
| `<ts>-s<seed>-x<escala>/` | Cada corrida del generador: los 10 CSV listos para subir. No se versionan |
| `.gitignore`              | Deja afuera las corridas                                                  |

Los sets no se versionan: se generan con `tools/gen_synthetic_data.py` a partir de `estructura/` y una semilla.

Para cargar uno, sobre una base que ya existía: correr antes `make dev-exec-migrate dev-exec-seed`, porque los
núcleos nuevos (`introductorio`, `complementario`, `taller`) y la acción `reset_imported_data` son claves de
catálogo que solo trae el seed de referencia. Después, en la sección de importar, subir los 10 archivos de la
corrida juntos (el upload los ordena). El botón **Borrar datos importados** (solo para admin) vacía antes lo
que haya.

## Regenerar

```bash
uv run python tools/gen_synthetic_data.py              # semilla al azar, escala 1
uv run python tools/gen_synthetic_data.py --seed 186   # la muestra de referencia
```

Cada corrida sale en `synthetic-data/<timestamp>-s<semilla>-x<escala>/` con los archivos sufijados por el
timestamp. Sin `--seed`, el script elige una semilla al azar y la deja en el nombre del directorio: para repetir
una corrida, se la pasa con `--seed`. Misma semilla y escala dan los mismos CSV, byte a byte (un test lo verifica).
Cambiar la semilla da otra muestra de la misma población: otros alumnos y trayectorias, misma forma.

`--scale` multiplica el volumen: 1.0 (default) es ~10% de cada cohorte, `--scale 0.1` da ~130 pares para una carga
rápida y `--scale 10` se acerca a la población real.

La corrida termina reportando los criterios de #186. Son el contrato solo para la **muestra de referencia**
(semilla 186, escala 1), que verifica CI. En cualquier otra corrida un criterio que no se cumple es un aviso (⚠),
no un error: a una muestra chica o con otra semilla le puede faltar una optativa poco cursada o tener 8 pares en un
tramo en vez de 10, y eso no cambia cómo se leen las visualizaciones.

## Fuente

**Dataset de datos abiertos UNQ, Estudiantes** ([transparencia.unq.edu.ar](https://transparencia.unq.edu.ar/?page_id=53),
corte agosto 2025; copia en `proyecto-finisterre/investigacion/datos/Estudiantes-Datos-abiertos-a-082025.csv`). De
ahí salen:

- **Nuevos inscriptos por cohorte** (D4). Cada corrida toma el 10% de cada cohorte 2016–2025, con una variación de
  ±10% por cohorte que sale de la semilla. La muestra de referencia tiene 735 pares en TPI y 551 en LI (1072
  alumnos). La cohorte 2025 es parcial, igual que la fuente, y el pico de 2023 se ve.
- **Inscripciones a carrera** (#225): las aceptadas de cada año siguen los nuevos inscriptos de la fuente, con
  la misma muestra del 10%, desde el primer año de cada carrera (TPI 2007, LI 2013). Antes de 2016 son
  inscripciones sueltas, sin un alumno sintético detrás. La muestra de referencia tiene 1408 aceptadas, 548
  rechazadas y 4 pendientes.
- **Egresados**: la fuente da menos del 3% de los nuevos inscriptos por cohorte; la muestra de referencia queda en
  2,8% (36 pares).

La estructura (planes TPI 2015, LI 2015 y LI 2019 y sus correlativas) sale de los exports de `datos-prueba/`, sin
tocarlo. El catálogo de materias suma las 11 que ese `materias.csv` no traía (80000 80003 80005 1303 1643 1644
1707–1711), con el nombre que da el plan.

## Supuestos

Lo que no sale de la fuente. Cada valor vive como constante en `tools/gen_synthetic_data.py`.

- **Plan por cohorte** (D9): TPI 2015 para todas; LI 2015 hasta 2018 y LI 2019 desde 2019. Nadie cambia de plan.
- **Abandono**: ~35% deja en el primer año y ~17% más tarde, así ~50% de cada cohorte vieja no tiene actividad
  reciente (D5). "Alumnos" en la fuente es NI+RI y reinscribirse no implica rendir, así que ese 50% activo es un
  techo.
- **Ritmo**: cada alumno tiene una probabilidad de cursar en un cuatrimestre dado (Beta(2,5; 1,4)) y una
  "habilidad" de 0,5–0,9 que fija su tasa de aprobación; cursa de 2 a 5 materias. Un 5% de los que siguen
  inscriptos es constante (cursa todos los cuatrimestres, 5 o 6 materias, habilidad 0,9–0,99): son la cola larga
  del avance y los egresados.
- **Orden de las materias**: las obligatorias por posición en el plan, primero el camino crítico de correlativas.
  Ninguna aprobación viola una correlativa obligatoria.
- **Optativas** (D11): TPI y LI piden 3 optativas (núcleo `C`) y 1 de los 2 talleres (`751`, `752`); nadie aprueba
  más de 3 optativas. Se cursan con el 60% de las obligatorias aprobadas, primero la que sigue una línea ya
  empezada y después la menos cursada, como reparten los cupos. Que LI pida 3 optativas, igual que TPI, es
  inferido.
- **Materias traba**: Matemática I (`1033`), Estructuras de Datos (`1036`) y Matemática II (`1041`) multiplican la
  tasa de desaprobación por 3, 2,6 y 2,3. Quedan con más del doble de desaprobación que la mediana.
- **Resultados**: 45% de las aprobaciones son por promoción (nota 7–10) y el resto por examen (4–10); una
  desaprobación lleva nota 1–3 o `D`. Un 6% entra con 1 o 2 equivalencias de materias introductorias.
- **Fechas**: un cuatrimestre S1 rinde en julio–octubre y uno S2 en febrero–mayo del año siguiente, para que
  `periodo_cuatrimestral()` los ubique en su cuatrimestre y el import no pise dos intentos. El export es de agosto
  de 2025: el último S1 solo tiene julio, un 12% de lo cursado ahí queda `PA` y los que siguen inscriptos aparecen
  en `inscripciones` de 2025-S2 (y algunos también en la de 2025-S1).
- **Dos carreras**: un 20% de los alumnos está inscripto en las dos (estimación de la dirección, no de la fuente),
  con el mismo legajo y DNI, el mismo año o el siguiente; cada carrera tiene su propia historia. El alumno ocupa un
  lugar de la cohorte de la otra carrera, así los totales por cohorte siguen siendo los de D4.
- **Ingreso**: un 30% de cada cohorte ingresa en el 2C (agosto) y el resto en el 1C (marzo). Los exports reales
  tienen los dos ingresos pero no dan la proporción, así que el 30% es supuesto. El que ingresa en el 2C no tiene
  historia en el 1C de su cohorte.
- **Ciclo introductorio**: en su primer cuatrimestre, un ingresante solo cursa materias del núcleo introductorio.
  La excepción son los que vienen de otra carrera (el segundo lugar de un alumno en las dos carreras) o de otra
  universidad (los que entran con equivalencias).
- **Inscripciones a carrera** (#225): un 28% de las inscripciones son rechazadas, dentro del 25–30% de los exports
  de Guaraní. Una parte de los rechazados se vuelve a inscribir y entra: tiene uno o dos rechazos uno o dos
  cuatrimestres antes de su aceptada. El resto no entra nunca, y un 15% de ellos lo intenta dos veces. Nadie tiene
  dos aceptadas en la misma carrera. Cada alumno tiene una aceptada con su misma fecha de ingreso, y la inscripción
  cierra 2 a 4 meses antes. Las pendientes son las inscripciones para 2026 abiertas al corte de agosto de 2025.
  Las cohortes anteriores a 2016 usan el plan 2015, porque los planes viejos (TPI 2010, LI 2012) quedan para otro
  ticket.
- **Nombres y emails**: salen de Faker (`es_AR`), seedeado con la misma semilla. El DNI lo arma el script, porque
  crece con la cohorte como los reales y Faker no tiene ese formato.

## Criterios de la muestra de referencia

Los reporta el generador al terminar, y `apps/api/tests/unit/test_synthetic_data.py` los exige sobre la semilla 186
a escala 1:

- alumnos por carrera y cohorte dentro de ±25% del 10% de la fuente;
- cada tramo de 10 puntos de avance con al menos 10 pares, y la mayoría en 0–20%;
- cada caso de D6 al menos 5 veces: recursadas con `D` antes de aprobar, promoción, examen, equivalencias, `PA`,
  inscripciones en dos cuatrimestres, abandono temprano y tardío, egresados, alumnos en las dos carreras y
  materias traba;
- toda materia de los planes usados aparece en alguna historia;
- ninguna aprobación viola correlativas y nadie tiene más de 3 optativas;
- inscripciones a carrera: una sola aceptada por persona y carrera, cada alumno con una aceptada con su misma
  fecha de ingreso, rechazadas entre el 25 y el 30%, al menos 5 rechazados que después entran, y aceptadas por
  año dentro de ±25% del 10% de la fuente también antes de 2016.

Que un egresado de TPI se vea al 100% y que la muestra de referencia suba sin descartes lo verifica
`apps/api/tests/integration/test_synthetic_data_import.py`.
