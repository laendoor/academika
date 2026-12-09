from collections import defaultdict
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError, MetricaParamError
from analytika.notas import APROBADAS, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS
from analytika.services import AlumnoService, CarreraService, CursadaService, PlanDeEstudioService
from analytika.utils.numeros import porcentaje
from analytika.utils.params import param, require_param
from analytika.utils.ranges import Count, Matcher, count_tree, parse_segment

_GROUP_BY = ("area", "nucleo")
_ELECTIVE_LABELS = {"complementario": "optativas", "taller": "talleres"}


def avance_por_corte(
    materias: list[Any], aprobadas: set[Any], requisitos: dict[str, int], field: str | None
) -> dict[str, tuple[int, int]]:
    """`(aprobadas, total)` por corte: obligatorias en su corte, cada grupo electivo en el suyo y topeado.

    Un grupo electivo cuenta como lo que pide el plan (3 optativas, 1 taller), no como todas sus materias:
    si no, un egresado que cursó 3 de 28 optativas se vería al 48%.
    """
    buckets: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    if field is None:
        buckets["total"]  # one total row even for a plan with no materias
    electivas: dict[str, int] = defaultdict(int)
    for materia in materias:
        if materia.nucleo in requisitos:
            electivas[materia.nucleo] += materia.id in aprobadas
            continue
        key = "total" if field is None else getattr(materia, field) or f"sin {field}"
        buckets[key][1] += 1
        buckets[key][0] += materia.id in aprobadas
    for grupo, requeridas in requisitos.items():
        # A group the plan has no materias of (núcleos not imported yet) cannot be required.
        if grupo not in electivas:
            continue
        # Under another field (area) a capped group spans several values: label it by what it is, not by núcleo key.
        key = "total" if field is None else grupo if field == "nucleo" else _ELECTIVE_LABELS.get(grupo, grupo)
        buckets[key][0] += min(electivas[grupo], requeridas)
        buckets[key][1] += requeridas
    return {key: tuple(cuenta) for key, cuenta in buckets.items()}


class AvanceMetrica(MetricaBase):
    """Distribución del avance de toda una carrera por rango, con drill-down hasta la lista de alumnos."""

    key = "avance"
    name = "Avance de carrera"
    description = (
        "Cuántos alumnos de una carrera hay en cada rango de avance (materias aprobadas del plan),"
        " en total o por núcleo o área; las optativas y talleres cuentan hasta lo que pide el plan."
    )
    params = (
        Param("carrera", required=True, source="carreras"),
        Param("group_by", "enum", options=_GROUP_BY),
        Param("group"),
        # A percent range ("30-50"), or a count of materias ("1/2") in groups of few materias.
        Param("range"),
        Param("subrange"),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        codigo = require_param(params, "carrera")
        group_by = param(params, "group_by")
        if group_by is not None and group_by not in _GROUP_BY:
            raise MetricaParamError(f"group_by desconocido: {group_by} (usá area o nucleo)")
        _, subrange = parse_segment(params)

        plan_service = PlanDeEstudioService(session)
        carrera = await CarreraService(session).find_by_codigo(codigo)
        if carrera is None:
            raise MetricaNotFoundError(f"carrera no encontrada: {codigo}")
        # Three queries for the whole carrera, whatever its size (D4 of #188): the rest is in memory.
        poblacion = await AlumnoService(session).poblacion(carrera.id)
        materias = await plan_service.materias(list({a.plan_id for a in poblacion}))
        aprobadas: dict[Any, set[Any]] = defaultdict(set)
        for alumno_id, materia_id, nota in await CursadaService(session).notas_de_poblacion(carrera.id):
            if clasificar_nota(nota) in APROBADAS:
                aprobadas[alumno_id].add(materia_id)

        by_group: dict[str, list[Count]] = defaultdict(list)
        cortes_por_alumno = []
        for alumno in poblacion:
            plan_materias = materias[alumno.plan_id]
            plan_ids = {m.id for m in plan_materias}
            requisitos = ELECTIVE_REQUIREMENTS.get((codigo, alumno.plan_anio), {})
            cortes = {
                field: avance_por_corte(plan_materias, aprobadas[alumno.id] & plan_ids, requisitos, field)
                # The leaf splits each alumno's bar by the branch it came from; ungrouped, by núcleo.
                for field in dict.fromkeys([None, group_by, group_by or "nucleo"])
            }
            for group, (hechas, total) in cortes[group_by].items():
                # A group with no materias in this alumno's plan says nothing about them.
                if total:
                    by_group[group].append((hechas, total))
            cortes_por_alumno.append((alumno, cortes))

        result: dict[str, Any] = {
            "carrera": codigo,
            "group_by": group_by,
            "count": len(poblacion),
            "tree": count_tree(by_group),
        }
        if subrange is not None:
            group = "total" if group_by is None else param(params, "group")
            if group is None:
                raise MetricaParamError(f"falta el parámetro 'group' (el valor de {group_by} del segmento)")
            result["alumnos"] = _alumnos(cortes_por_alumno, codigo, group_by, group, subrange)
        return result


def _alumnos(
    cortes_por_alumno: list[Any], carrera: str, group_by: str | None, group: str, subrange: Matcher
) -> list[dict[str, Any]]:
    """The leaf: the alumnos of one segment, one row per corte, the shape the per-alumno chart reads.

    Several rows per alumno: "total", plus one per branch of `group_by` ("nucleo: …" when ungrouped), so a
    consumer that wants one row per alumno filters on `corte == "total"`."""
    elegidos = []
    for alumno, cortes in cortes_por_alumno:
        hechas, total = cortes[group_by].get(group, (0, 0))
        if total and subrange(hechas, total):
            elegidos.append((hechas / total, alumno, cortes))
    elegidos.sort(key=lambda e: (-e[0], e[1].apellido, e[1].nombre))
    return [
        {
            "alu": alumno.dni,
            "nombre": f"{alumno.apellido}, {alumno.nombre}",
            "carrera": carrera,
            "corte": key if field is None else f"{field}: {key}",
            "aprobadas": hechas,
            "total": total,
            "porcentaje": porcentaje(hechas, total),
        }
        for _, alumno, cortes in elegidos
        for field, por_corte in cortes.items()
        for key, (hechas, total) in sorted(por_corte.items())
    ]
