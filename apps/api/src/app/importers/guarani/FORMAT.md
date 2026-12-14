# Formato de archivos Guaraní

## Archivos de SIU Guaraní soportados

- [TODO _qué opción/modulo/reporte?_] `datos_personales.py`
- [TODO _qué opción/modulo/reporte?_] `alumnos_guarani.csv`
- [TODO _qué opción/modulo/reporte?_] `inscripciones.csv`
- `inscripciones_carrera.csv`: formato propio de Académika, no un export de Guaraní (#225)

## Configuración de parseo

- **Separador:** `;` (punto y coma)
- **Encoding:** UTF-8 (datos de prueba); producción puede requerir latin-1
- **Primera fila:** cabecera, se ignora al parsear

## datos_personales.csv

Datos del alumno. Una fila por alumno.

> **Nota de dominio:**
> Se utiliza el DNI (`doc_id`) clave primaria y fuente de verdad.
> El `legajo` se persiste igualmente como `unq_id`.

| Columna           | Tipo     | Mapea a                             | Notas                                  |
| ----------------- | -------- | ----------------------------------- | -------------------------------------- |
| Legajo            | `string` | `Student.unq_id`                    | ID interno de Guaraní; nullable, único |
| DNI               | `string` | `Student.doc_id`                    | Identidad nacional, source of truth    |
| Apellido          | `string` | `Student.last_name`                 |                                        |
| Nombre            | `string` | `Student.first_name`                |                                        |
| Email             | `string` | `Student.email`                     | Opcional, puede estar vacío            |
| Fecha             | `date`   | `Student.enrolled_at`               | Formato DD/MM/YYYY                     |
| Código de Carrera | `string` | `Student.degree_id` (via code)      | Debe existir en `degree.code`          |
| Plan de Estudios  | `int`    | `Student.plan_id` (via degree+year) | Opcional; puede no existir aún         |

El campo `academic_status` se inicializa con `"alumno_regular"` si el alumno no existe en la base.

### Ejemplo de parseo

**Fila:**

```txt
12001;35120001;García;Martina;martina.garcia1@hotmail.com;02/03/2018;P;2015
```

**Produce:**

```python
Student(
    doc_id="35120001",
    unq_id="12001",
    last_name="García",
    first_name="Martina",
    email="martina.garcia1@hotmail.com",
    degree=<Degree code="P">,
    study_plan=<StudyPlan degree="P", year=2015>,
    academic_status="alumno_regular",
)
```

## alumnos_guarani.csv

Historial de cursadas y exámenes. Una fila por evento.

| Columna          | Tipo     | Mapea a                                    | Notas                                                               |
| ---------------- | -------- | ------------------------------------------ | ------------------------------------------------------------------- |
| Legajo           | `string` | —                                          | Redundante: usamos DNI                                              |
| DNI              | `string` | `CourseEnrollment.student_id` (via doc_id) | Busca por `student.doc_id`                                          |
| Carrera          | `string` | `CourseEnrollment.degree_id` (via code)    | Debe existir en `degree.code`; un alumno puede varias carreras      |
| Regular          | `string` | `CourseEnrollment.is_regular`              | Flag de regularidad en cursada; formato exacto a confirmar          |
| Calidad          | `string` | `CourseEnrollment.enrollment_type`         | `L` → `libre`, vacío/otro → `regular`                               |
| Cod.Materia      | `string` | `CourseEnrollment.course_id` (via code)    | Debe existir en `course.code`                                       |
| Nombre_materia   | `string` | —                                          | Ignorado (nombre canónico viene del Course)                         |
| Fecha            | `date`   | `year`, `term` via `date_to_year_term()`   | Formato DD/MM/YYYY                                                  |
| Result           | `string` | `CourseEnrollment.enrollment_status`       | `P`→`promocionado`, `A`→`aprobado`, `R`→`regular`, otro→`inscripto` |
| Nota             | `string` | `CourseEnrollment.grade`                   | Puede estar vacío, contener letras (A, D, PA, ?) o números (1-10)   |
| Forma Aprobación | `string` | `CourseEnrollment.approval_type`           | Ej: "Examen", "Promoción", "Equivalencia"                           |
| Créditos         | `int`    | `Cursada.creditos`                     | Puede variar por plan; se preserva por cursada                      |
| Acta Promo       | `string` | —                                          | Ignorado (referencia administrativa)                                |
| Acta Ex          | `string` | —                                          | Ignorado (referencia administrativa)                                |
| Plan             | `int`    | `CourseEnrollment.plan_year`               | Año del plan bajo el que se cursó la materia                        |

## Ejemplo de parseo

**Fila:**

```txt
12001;35120001;P;;;80005;Elementos de Programación y Lógica;01/12/2019;P;4;Examen;10;0;1231;2015
```

**Produce:**

```python
CourseEnrollment(
    student=<Student doc_id="35120001">,
    course=<Course code="80005">,
    degree=<Degree code="P">,
    year=2019,
    term="2C",
    enrollment_type="regular",
    enrollment_status="promocionado",
    grade="4",
    is_regular=None, # TODO: A Confirmar
    approval_type="Examen",
    credits=10,
    plan_year=2015,
)
```

## inscripciones.csv

Inscripciones activas al cuatrimestre en curso. Una fila por inscripción.

| Columna           | Tipo     | Mapea a                                    | Notas                         |
| ----------------- | -------- | ------------------------------------------ | ----------------------------- |
| Código de Carrera | `string` | `CourseEnrollment.degree_id` (via code)    | Debe existir `degree.code`    |
| DNI               | `string` | `CourseEnrollment.student_id` (via doc_id) | Busca por `student.doc_id`    |
| Legajo            | `string` | —                                          | Redundante: usamos DNI        |
| Código de materia | `string` | `CourseEnrollment.course_id` (via code)    | Debe existir `course.code`    |
| Comisión          | `string` | `CourseEnrollment.section`                 | Puede no existir. Default `1` |
| Fecha             | `date`   | `year`, `term` via `date_to_year_term()`   | Formato DD/MM/YYYY            |

`enrollment_status` se fija en `inscripto` para todas las filas. `enrollment_type` en `regular`.

### Ejemplo de parseo

**Fila:**

```txt
W;40123456;12007;842;4;03/03/2024
```

**Produce:**

```python
CourseEnrollment(
    student=<Student doc_id="40123456">,
    course=<Course code="842">,
    degree=<Degree code="W">,
    year=2024,
    term="1C",
    section="4",
    enrollment_type="regular",
    enrollment_status="inscripto",
    grade=None,
)
```

## inscripciones_carrera.csv

Inscripciones a carrera: aceptadas, rechazadas y pendientes. Una fila por inscripción. Es un formato propio y no
un export de Guaraní: los exports reales (LI 2013–2017, TPI 2024) fueron la referencia de forma y proporciones.
Las columnas se leen **por nombre**, en cualquier orden; si falta una, el archivo entero falla.

| Columna           | Tipo     | Mapea a                                    | Notas                                           |
| ----------------- | -------- | ------------------------------------------ | ----------------------------------------------- |
| DNI               | `string` | `InscripcionCarrera.dni`                   | Identifica a la persona aunque no sea alumno    |
| Nombre completo   | `string` | —                                          | No se guarda: el nombre sale del alumno, si hay |
| Codigo_carrera    | `string` | `InscripcionCarrera.carrera_id` (via code) | Debe existir `carrera.codigo`                   |
| Plan              | `int`    | `InscripcionCarrera.plan_id` (via año)     | Debe existir el plan de esa carrera             |
| Fecha_Inscripcion | `date`   | `InscripcionCarrera.fecha_inscripcion`     | Formato DD/MM/YYYY                              |
| Fecha_Ingreso     | `date`   | `InscripcionCarrera.fecha_ingreso`         | Vacía si no ingresó; define el cuatrimestre     |
| Estado            | `string` | `InscripcionCarrera.estado`                | `Aceptado`, `Rechazado` o `Pendiente`           |

Reglas:

- Una persona puede tener varias inscripciones rechazadas o pendientes en la misma carrera, pero **una sola
  aceptada**. Una segunda aceptada con otra fecha se descarta y queda en el log (también lo garantiza un índice
  único parcial en la base).
- La aceptada se vincula al alumno con el mismo DNI si existe (por eso se importa después de `datos_personales`).
  Las cohortes sin alumno detrás quedan con `alumno_id` vacío.
  El vínculo es solo por DNI: no exige que el alumno tenga un `alumno_carrera` en esa carrera.
- Reimportar el mismo archivo no duplica: la clave es `(DNI, carrera, Fecha_Inscripcion)`.
- Se descartan, y cuentan como descartadas en el log: estado desconocido, fecha inválida, carrera o plan
  inexistente.

### Ejemplo de parseo

```txt
DNI;Nombre completo;Codigo_carrera;Plan;Fecha_Inscripcion;Fecha_Ingreso;Estado
30111222;Arya Stark;P;2015;20/11/2017;;Rechazado
30111222;Arya Stark;P;2015;04/06/2018;10/08/2018;Aceptado
```

Arya queda con dos inscripciones en TPI; solo la segunda se vincula a su alumno.

## carreras.csv

Catálogo de carreras. Una fila por carrera.

| Columna | Tipo     | Mapea a       | Notas                                |
| ------- | -------- | ------------- | ------------------------------------ |
| Codigo  | `string` | `Degree.code` | Clave natural; ej: `TPI`, `P`, `W`   |
| Nombre  | `string` | `Degree.name` |                                      |
| fecha   | `date`   | —             | Ignorado (fecha de creación Guaraní) |

### Ejemplo de parseo

**Fila:**

```txt
TPI;Tecnicatura Universitaria en Programación Informática;01/01/2000
```

**Produce:**

```python
DegreeRow(code="TPI", name="Tecnicatura Universitaria en Programación Informática")
```

## materias.csv

Catálogo de materias. **Sin cabecera.** Una fila por materia.

> **Nota:** este archivo no tiene fila de cabecera — `parse_csv(has_header=False)`.

| Posición | Tipo     | Mapea a                 | Notas                                  |
| -------- | -------- | ----------------------- | -------------------------------------- |
| 0        | `string` | `CourseRow.degree_code` | Código de carrera; usado para contexto |
| 1        | `int`    | `CourseRow.plan_year`   | Año del plan; usado para contexto      |
| 2        | `string` | `Course.code`           | Clave natural de la materia            |
| 3        | `string` | `Course.name`           |                                        |
| 4        | `string` | `Course.abbreviation`   | Puede estar vacío (`""`)               |

### Ejemplo de parseo

**Fila:**

```txt
TPI;2015;101;Algoritmos;algo
```

**Produce:**

```python
CourseRow(degree_code="TPI", plan_year=2015, code="101", name="Algoritmos", abbreviation="algo")
```

## planes\_\*.csv

Materias de un plan de estudios. Una fila por materia-plan. Archivos separados por carrera (`planes_tpi.csv`, `planes_lds.csv`).

> **Nota:** las exportaciones de Guaraní suelen incluir columnas trailing vacías (ej: `;;;;` al final de cada fila). El parser trabaja por índice y las ignora.

| Columna        | Tipo     | Mapea a                          | Notas                                                              |
| -------------- | -------- | -------------------------------- | ------------------------------------------------------------------ |
| Codigo Carrera | `string` | `PlanDeEstudio` (vía carrera)    | Debe existir en `degree.code`                                      |
| Plan           | `int`    | `PlanDeEstudio.anio`             | Año del plan; ej: 2015, 2018                                       |
| Cuatrimestre   | `int`    | `planes_materias.cuatrimestre`   | Cuatrimestre sugerido en ese plan; vacío, no numérico o ≤ 0 → null (optativas, talleres e Inglés vienen vacíos) |
| Nucleo         | `string` | `planes_materias.nucleo`         | Código del export: `I` introductorio, `B` básico, `A` avanzado, `C` complementario (optativa); también acepta el label ("Básico"). Desconocido → warn + null |
| Area           | `string` | `Materia.area`                   | `Taller` marca la materia como núcleo `taller` en ese plan, con prioridad sobre el código de núcleo |
| Codigo         | `string` | `planes_materias` (vía `Materia`) | Debe existir en `course.code`                                     |
| Creditos       | `int`    | `Materia.creditos`               | Actualiza la materia vinculada; vacío → no toca                    |
| Nombre         | `string` | —                                | Ignorado (nombre canónico en Course)                               |

El upsert crea/actualiza el `PlanDeEstudio` con `name = "Plan {year}"`, vincula las materias en `planes_materias` con el núcleo de la fila (un re-import lo pisa) y actualiza `Materia.area`/`Materia.creditos` con los valores de la fila (solo los no-vacíos).

El núcleo se guarda por plan-materia porque depende del plan: `1305` es `C` en TPI 2015 y `B` en LI. La métrica de avance cuenta las obligatorias y, de cada núcleo electivo (`complementario`, `taller`), como máximo lo que pide el plan; esos requisitos no vienen en el export y viven en `ELECTIVE_REQUIREMENTS` (`packages/analytika/src/analytika/planes.py`) hasta #190, como una sola regla para todos los planes (3 optativas y 1 taller) mientras ningún plan muestre otra. Una base migrada desde antes de #186 tiene el núcleo en null (el parser viejo no mapeaba `I/B/A/C`): hasta re-importar los planes, el avance cuenta todas las materias como obligatorias, como antes.

Al terminar cada plan, el importer reconstruye `planes_cuatrimestres`: cada cuatrimestre toma el ciclo predominante de sus materias (`introductorio`, `basico`, `avanzado`; un empate va al anterior) y se numera dentro del ciclo, y las optativas cierran el plan como un cuatrimestre más. Postgres genera el label (`I1`, `B1`…`Bn`, `A1`…`An`, `C1`): el 4 es `A1` en TPI 2015 (3 materias A y 1 B) y `B3` en LI. La serie esperada (`expected_series` en `analytika/planes.py`, #208) cuenta las materias de cada cuatrimestre y ubica lo que el export deja sin cuatrimestre: el taller en `B2`, Inglés I en `B1`, Inglés II en el 6 y las optativas en `C1`. Con los CSV de estructura, TPI 2015 da `I1:3 B1:4 B2:4 A1:4 A2:4 A3:4 C1:3`. Una base migrada desde antes de #208 tiene el cuatrimestre en null hasta re-importar los planes.

> **Orden de importación:** importar `materias` antes que `planes` — los créditos, el área y el núcleo viven en planes.csv. Si se invierte el orden, las filas de planes se skipean (warn) y hay que re-importar planes (el upsert es idempotente).
>
> Si una materia aparece en varios planes con distinta área o créditos, gana el último CSV procesado — el CSV manda sobre ediciones manuales. El núcleo no se pisa entre planes: cada plan guarda el suyo.

### Ejemplo de parseo

**Fila:**

```txt
TPI;2015;1;Básico;Programación;101;8;Algoritmos
```

**Produce:**

```python
StudyPlanCourseRow(
    degree_code="TPI", plan_year=2015, course_code="101", nucleo="basico", area="Programación", creditos=8
)
```

## requisitos\_\*.csv

Correlatividades de un plan de estudios. Una fila por materia. Archivos separados por carrera (`requisitos_tpi.csv`, `requisitos_lds.csv`).

> **Nota:** `Obligatorias` y `Recomendadas` son listas de códigos separadas por coma. Si la lista tiene más de un elemento, el CSV la entrega entre comillas (`"101, 102"`). Si está vacía, el campo es `""`.
> El parser devuelve una `PrerequisiteRow` por fila CSV; el service expande la lista en filas individuales de `CoursePrerequisite`.

| Columna      | Tipo     | Mapea a                                | Notas                                 |
| ------------ | -------- | -------------------------------------- | ------------------------------------- |
| Carrera      | `string` | `PrerequisiteRow.degree_code`          | Debe existir en `degree.code`         |
| Plan         | `int`    | `PrerequisiteRow.plan_year`            | Año del plan                          |
| Materia      | `string` | `CoursePrerequisite.course_id`         | Materia que tiene correlativas        |
| Obligatorias | `string` | `CoursePrerequisite.is_required=True`  | Lista de códigos; vacío → lista vacía |
| Recomendadas | `string` | `CoursePrerequisite.is_required=False` | Lista de códigos; vacío → lista vacía |

### Ejemplo de parseo

**Fila:**

```txt
TPI;2015;103;"101, 102";101
```

**Produce:**

```python
PrerequisiteRow(
    degree_code="TPI",
    plan_year=2015,
    course_code="103",
    required_codes=["101", "102"],
    recommended_codes=["101"],
)
# El service expande esto en 3 filas CoursePrerequisite:
#   (plan, 103, 101, is_required=True)
#   (plan, 103, 102, is_required=True)
#   (plan, 103, 101, is_required=False)
```

## Decisiones y defaults

### Derivación para cuatrimestre

TODO: Analizar los casos de Integradores y Libres.

`date_to_year_term(d: date) -> tuple[int, str]`:

- Meses 1-6 → `(year, "1C")` (primer cuatrimestre)
- Meses 7-12 → `(year, "2C")` (segundo cuatrimestre)

### Referencias faltantes

| Situación                 | Acción                             |
| ------------------------- | ---------------------------------- |
| `Degree` no encontrado    | `logger.warning` + fila descartada |
| `StudyPlan` no encontrado | `plan_id = None` (campo opcional)  |
| `Student` no encontrado   | `logger.warning` + fila descartada |
| `Course` no encontrado    | `logger.warning` + fila descartada |
