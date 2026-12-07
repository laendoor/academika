from collections import defaultdict
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MAX_COMPARADOS, MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError, MetricaParamError
from analytika.reglas import APROBADAS, ELECTIVE_REQUIREMENTS, clasificar_nota
from analytika.services import AlumnoService, CursadaService, PlanDeEstudioService
from analytika.utils.numeros import porcentaje
from analytika.utils.params import param, param_list

_GROUP_BY = {"area", "nucleo"}
_ELECTIVE_LABELS = {"complementario": "optativas", "taller": "talleres"}


def _group_by(params: dict[str, Any]) -> list[str]:
    value = param(params, "group_by")
    if value is None:
        return []
    fields = [field.strip().lower() for field in value.split(",") if field.strip()]
    unknown = set(fields) - _GROUP_BY
    if unknown:
        raise MetricaParamError(f"group_by desconocido: {', '.join(sorted(unknown))} (usá area o nucleo)")
    return list(dict.fromkeys(fields))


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
        if grupo not in {materia.nucleo for materia in materias}:
            continue
        # Under another field (area) a capped group spans several values: label it by what it is, not by núcleo key.
        key = "total" if field is None else grupo if field == "nucleo" else _ELECTIVE_LABELS.get(grupo, grupo)
        buckets[key][0] += min(electivas[grupo], requeridas)
        buckets[key][1] += requeridas
    return {key: tuple(cuenta) for key, cuenta in buckets.items()}


class AvanceMetrica(MetricaBase):
    """Porcentaje de avance por par (alumno, carrera), con cortes a pedido; hasta cinco alumnos."""

    key = "avance"
    name = "Avance de carrera"
    description = (
        "Cuántas materias del plan aprobó cada alumno, en total y por área o núcleo;"
        " las optativas y talleres cuentan hasta lo que pide el plan."
    )
    params = (
        Param("alu", required=True, source="alumnos", multiple=True, max_values=MAX_COMPARADOS),
        Param("carrera", source="carreras"),
        Param("group_by", "enum", options=tuple(sorted(_GROUP_BY)), multiple=True),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        # Checked on the parsed list: "alu=," is a value, but names no alumno.
        dnis = param_list(params, "alu", MAX_COMPARADOS)
        if not dnis:
            raise MetricaParamError("falta el parámetro 'alu'")
        alumno_service = AlumnoService(session)
        alumnos = []
        for dni in dnis:
            alumno = await alumno_service.find_by_dni(dni)
            if alumno is None:
                raise MetricaNotFoundError(f"alumno no encontrado: {dni}")
            alumnos.append(alumno)
        group_by = _group_by(params)
        carrera = param(params, "carrera")
        # Each row names its alumno, so several can be compared side by side.
        return [
            {"alu": alumno.dni, **fila}
            for alumno in alumnos
            for fila in await self._avance(session, alumno, carrera, group_by)
        ]

    async def _avance(
        self, session: AsyncSession, alumno: Any, carrera: str | None, group_by: list[str]
    ) -> list[dict[str, Any]]:
        alumno_service = AlumnoService(session)
        cursada_service = CursadaService(session)
        plan_service = PlanDeEstudioService(session)

        result: list[dict[str, Any]] = []
        for plan, plan_carrera in await alumno_service.pares(alumno.id, carrera):
            materias = await plan_service.materias(plan.id)
            plan_ids = {materia.id for materia in materias}
            cursadas = await cursada_service.notas_de_carrera(alumno.id, plan.carrera_id)
            aprobadas = {
                materia_id
                for materia_id, nota in cursadas
                if materia_id in plan_ids and clasificar_nota(nota) in APROBADAS
            }

            requisitos = ELECTIVE_REQUIREMENTS.get((plan_carrera.codigo, plan.anio), {})
            for field in [None, *group_by]:
                cortes = avance_por_corte(materias, aprobadas, requisitos, field)
                result += [
                    {
                        "carrera": plan_carrera.codigo,
                        "corte": key if field is None else f"{field}: {key}",
                        "aprobadas": aprobadas_del_corte,
                        "total": total,
                        "porcentaje": porcentaje(aprobadas_del_corte, total),
                    }
                    for key, (aprobadas_del_corte, total) in sorted(cortes.items())
                ]
        return result
