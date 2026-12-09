from collections import defaultdict
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MAX_COMPARADOS, MetricaBase, MetricaResult, Param
from analytika.reglas import NOTA_MIN_APROBADO
from analytika.services import AlumnoService, CursadaService
from analytika.utils.fechas import indice_periodo, periodo_cursada
from analytika.utils.numeros import nota_numerica, promedio
from analytika.utils.params import param, param_list


class PromediosMetrica(MetricaBase):
    """Promedios de la cohorte: general, sin aplazos y ventana reciente por alumno."""

    key = "promedios"
    name = "Promedios"
    description = "Promedio general, sin aplazos y reciente de una cohorte de alumnos."
    params = (
        Param("carrera", source="carreras", multiple=True, max_values=MAX_COMPARADOS),
        Param("ingreso", "year"),
        Param("estado", source="estado_academico"),
        Param("plan", "year", source="planes"),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        filtros = (param(params, "ingreso"), param(params, "estado"), param(params, "plan"))
        carreras = param_list(params, "carrera", MAX_COMPARADOS)
        if not carreras:
            return [await self._cohorte(session, None, *filtros)]
        # One row per carrera, so a client can compare them side by side.
        return [{"carrera": carrera, **await self._cohorte(session, carrera, *filtros)} for carrera in carreras]

    async def _cohorte(
        self, session: AsyncSession, carrera: str | None, ingreso: str | None, estado: str | None, plan: str | None
    ) -> dict[str, float | None]:
        pairs = AlumnoService.pares_cohorte_query(carrera, ingreso, estado, plan)
        rows = await CursadaService(session).notas_cohorte(pairs)

        # shortcut: la ventana reciente se computa en Python sobre las cursadas filtradas.
        # Con volumen alto, pasar a window function en SQL.
        by_alumno: dict[Any, list[tuple[str, int | None]]] = defaultdict(list)
        for alumno_id, anio, cuatrimestre, nota in rows:
            by_alumno[alumno_id].append((periodo_cursada(anio, cuatrimestre), nota_numerica(nota)))

        todas = [nota for registros in by_alumno.values() for _, nota in registros if nota is not None]
        recientes: list[int] = []
        for registros in by_alumno.values():
            ancla = max(indice_periodo(clave) for clave, _ in registros)
            recientes += [nota for clave, nota in registros if indice_periodo(clave) >= ancla - 2 and nota is not None]

        return {
            "general": promedio(todas),
            "general_sin_aplazos": promedio([nota for nota in todas if nota >= NOTA_MIN_APROBADO]),
            "reciente": promedio(recientes),
            "reciente_sin_aplazos": promedio([nota for nota in recientes if nota >= NOTA_MIN_APROBADO]),
        }
