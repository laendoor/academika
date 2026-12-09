from collections import Counter
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError
from analytika.notas import APROBADAS, POR_APROBAR, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS
from analytika.services import AlumnoService, CursadaService, PlanDeEstudioService
from analytika.utils.fechas import periodo_cursada
from analytika.utils.params import param, require_param

_ELECTIVE_NUCLEOS = frozenset(n for req in ELECTIVE_REQUIREMENTS.values() for n in req)


class HistoriaMetrica(MetricaBase):
    """Historia académica de un alumno: una fila por cursada y, al final, una por materia que le falta aprobar."""

    key = "historia"
    name = "Historia académica"
    description = "Las materias cursadas por un alumno, con nota y estado, en cada carrera."
    params = (Param("alu", required=True, source="alumnos"), Param("carrera", source="carreras"))

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        dni = require_param(params, "alu")
        alumno = await AlumnoService(session).find_by_dni(dni)
        if alumno is None:
            raise MetricaNotFoundError(f"alumno no encontrado: {dni}")

        carrera = param(params, "carrera")
        rows = await CursadaService(session).historia(alumno.id, carrera)
        cursadas = [
            {
                "carrera": cursada_carrera.codigo,
                "cod_mat": materia.codigo,
                "materia": materia.nombre,
                "nota": cursada.nota,
                "estado": clasificar_nota(cursada.nota),
                "fecha": cursada.fecha_inscripcion.isoformat() if cursada.fecha_inscripcion else None,
                "periodo": periodo_cursada(cursada.anio, cursada.cuatrimestre),
            }
            for cursada, materia, cursada_carrera in rows
        ]
        # Pending is per carrera: an aprobada in LI does not count for TPI's plan.
        aprobadas = {(c["carrera"], c["cod_mat"]) for c in cursadas if c["estado"] in APROBADAS}
        planes = await AlumnoService(session).planes(alumno.id, carrera)
        materias = await PlanDeEstudioService(session).materias([p.id for p in planes.values()])
        pendientes = []
        for codigo, plan in sorted(planes.items()):
            requisitos = ELECTIVE_REQUIREMENTS.get((codigo, plan.anio), {})
            hechas = Counter(m.nucleo for m in materias[plan.id] if (codigo, m.codigo) in aprobadas)
            for m in materias[plan.id]:
                if (codigo, m.codigo) in aprobadas:
                    continue
                row = {
                    "carrera": codigo,
                    "cod_mat": m.codigo,
                    "materia": m.nombre,
                    "nota": None,
                    "estado": POR_APROBAR,
                    "fecha": None,
                    "periodo": None,
                    "nucleo": m.nucleo,
                }
                # An elective núcleo asks for N of its materias, not all: once met, its others are not pending.
                if m.nucleo in _ELECTIVE_NUCLEOS and m.nucleo not in requisitos:
                    # Plan outside ELECTIVE_REQUIREMENTS: its electives would read as obligatorias; skip until #190.
                    continue
                if m.nucleo in requisitos:
                    faltan = requisitos[m.nucleo] - hechas[m.nucleo]
                    if faltan <= 0:
                        continue
                    row |= {"faltan": faltan, "requeridas": requisitos[m.nucleo]}
                pendientes.append(row)
        return cursadas + pendientes
