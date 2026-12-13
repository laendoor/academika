from pathlib import Path

import pytest
from db.base import generate_uuid
from db.models.alumno import Alumno
from db.models.carrera import Carrera
from db.models.cursada import Cursada
from db.models.inscripcion_carrera import InscripcionCarrera
from db.models.materia import Materia
from db.models.plan_cuatrimestre import PlanCuatrimestre
from db.models.plan_de_estudio import PlanDeEstudio
from db.models.planes_materias import PlanMateria
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.guarani_importer import GuaraniImporterService
from app.services.planes_de_estudio import PlanDeEstudioService

SAMPLE_DATA = Path(__file__).parents[3] / "sample-data"


def _read(name: str) -> str:
    return (SAMPLE_DATA / name).read_text(encoding="utf-8")


async def _seed(session: AsyncSession) -> None:
    tpi_id = generate_uuid()
    li_id = generate_uuid()
    session.add_all(
        [
            Carrera(id=tpi_id, nombre="TPI", codigo="TPI"),
            Carrera(id=li_id, nombre="LI", codigo="LI"),
        ]
    )
    session.add_all(
        [
            PlanDeEstudio(id=generate_uuid(), carrera_id=tpi_id, nombre="Plan TPI 2015", anio=2015),
            PlanDeEstudio(id=generate_uuid(), carrera_id=tpi_id, nombre="Plan TPI 2018", anio=2018),
            PlanDeEstudio(id=generate_uuid(), carrera_id=tpi_id, nombre="Plan TPI 2020", anio=2020),
            PlanDeEstudio(id=generate_uuid(), carrera_id=tpi_id, nombre="Plan TPI 2021", anio=2021),
            PlanDeEstudio(id=generate_uuid(), carrera_id=li_id, nombre="Plan LI 2018", anio=2018),
            PlanDeEstudio(id=generate_uuid(), carrera_id=li_id, nombre="Plan LI 2020", anio=2020),
            PlanDeEstudio(id=generate_uuid(), carrera_id=li_id, nombre="Plan LI 2021", anio=2021),
        ]
    )
    for codigo in ["80005", "80010", "80015", "80020", "80025", "80030", "80035"]:
        session.add(Materia(id=generate_uuid(), nombre=codigo, codigo=codigo))
    await session.commit()


@pytest.mark.asyncio
async def test_importar_alumnos_desde_csv(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)

    upserted, skipped = await service.importar_alumnos([_read("datos_personales.csv")])

    alumnos = (await db_session.execute(select(Alumno))).scalars().all()
    assert upserted > 0
    assert skipped == 0
    assert len(alumnos) == upserted


@pytest.mark.asyncio
async def test_importar_historial_cursadas_desde_csv(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_alumnos([_read("datos_personales.csv")])

    upserted, skipped = await service.importar_historial_cursadas([_read("alumnos_guarani.csv")])

    cursadas = (await db_session.execute(select(Cursada))).scalars().all()
    assert upserted > 0
    assert skipped == 0
    assert len(cursadas) == upserted


@pytest.mark.asyncio
async def test_importar_inscripciones_desde_csv(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_alumnos([_read("datos_personales.csv")])

    upserted, skipped = await service.importar_inscripciones([_read("inscripciones.csv")])

    cursadas = (await db_session.execute(select(Cursada))).scalars().all()
    assert upserted > 0
    assert skipped == 0
    assert len(cursadas) == upserted


PLANES_CSV = """Codigo Carrera;Plan;Cuatrimestre;Nucleo;Area;Codigo;Creditos;Nombre
TPI;2015;1;Básico;Programación;80005;8;Elementos de Programación
TPI;2015;1;A;Matemática;80010;6;Algoritmos
"""


@pytest.mark.asyncio
async def test_importar_planes_actualiza_materia(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)

    upserted, skipped = await service.importar_planes([PLANES_CSV])

    assert skipped == 0
    assert upserted == 2
    materia = (await db_session.execute(select(Materia).where(Materia.codigo == "80005"))).scalars().one()
    assert materia.area == "Programación"
    assert materia.creditos == 8
    materia_a = (await db_session.execute(select(Materia).where(Materia.codigo == "80010"))).scalars().one()
    assert materia_a.area == "Matemática"
    assert materia_a.creditos == 6
    nucleos = dict((await db_session.execute(select(PlanMateria.materia_id, PlanMateria.nucleo))).all())
    assert nucleos == {materia.id: "basico", materia_a.id: "avanzado"}


@pytest.mark.asyncio
async def test_importar_planes_guarda_nucleo_por_plan(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_planes([PLANES_CSV])

    reimport = PLANES_CSV.replace("TPI;2015;1;A;", "TPI;2015;1;C;") + "TPI;2019;1;B;Matemática;80010;6;Algoritmos\n"
    await service.importar_planes([reimport])

    rows = await db_session.execute(
        select(PlanDeEstudio.anio, PlanMateria.nucleo)
        .join(PlanMateria, PlanMateria.plan_id == PlanDeEstudio.id)
        .join(Materia, Materia.id == PlanMateria.materia_id)
        .where(Materia.codigo == "80010")
    )
    assert sorted(rows.all()) == [(2015, "complementario"), (2019, "basico")]


CUATRIMESTRES_CSV = """Codigo Carrera;Plan;Cuatrimestre;Nucleo;Area;Codigo;Creditos;Nombre
TPI;2015;1;I;Introducción;80005;8;Elementos de Programación
TPI;2015;2;B;Programación;80010;6;Introducción a la Programación
TPI;2015;3;A;Programación;80015;6;Redes
TPI;2015;3;A;Programación;80020;6;Sistemas Operativos
TPI;2015;3;B;Programación;80025;6;Objetos II
TPI;2015;;C;Programación;80030;6;Optativa
LI;2018;5;B;Programación;80010;6;Introducción a la Programación
LI;2018;;;Programación;80035;6;Sin cuatrimestre
"""


async def _cuatrimestres(session: AsyncSession, carrera: str, anio: int) -> list[tuple[int, str]]:
    rows = await session.execute(
        select(PlanCuatrimestre.numero, PlanCuatrimestre.label)
        .join(PlanDeEstudio, PlanDeEstudio.id == PlanCuatrimestre.plan_id)
        .join(Carrera, Carrera.id == PlanDeEstudio.carrera_id)
        .where(Carrera.codigo == carrera, PlanDeEstudio.anio == anio)
        .order_by(PlanCuatrimestre.numero)
    )
    return list(rows.all())


@pytest.mark.asyncio
async def test_importar_planes_guarda_cuatrimestre_por_plan_y_rotula_cuatrimestres(db_session: AsyncSession) -> None:
    await _seed(db_session)
    await GuaraniImporterService(db_session).importar_planes([CUATRIMESTRES_CSV])

    rows = await db_session.execute(
        select(PlanDeEstudio.anio, PlanMateria.cuatrimestre)
        .join(PlanMateria, PlanMateria.plan_id == PlanDeEstudio.id)
        .join(Materia, Materia.id == PlanMateria.materia_id)
        .where(Materia.codigo == "80010")
    )
    assert sorted(rows.all()) == [(2015, 2), (2018, 5)]
    # The label is generated by Postgres: cuatri 3 mixes two A and one B, so it reads A1.
    assert await _cuatrimestres(db_session, "TPI", 2015) == [(1, "I1"), (2, "B1"), (3, "A1"), (4, "C1")]
    assert await _cuatrimestres(db_session, "LI", 2018) == [(5, "B1")]


@pytest.mark.asyncio
async def test_reimportar_planes_reconstruye_cuatrimestres(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_planes([CUATRIMESTRES_CSV])

    await service.importar_planes([CUATRIMESTRES_CSV.replace("TPI;2015;3;A;", "TPI;2015;;A;")])

    assert await _cuatrimestres(db_session, "TPI", 2015) == [(1, "I1"), (2, "B1"), (3, "B2"), (4, "C1")]


@pytest.mark.asyncio
async def test_borrar_plan_importado_borra_sus_cuatrimestres(db_session: AsyncSession) -> None:
    await _seed(db_session)
    await GuaraniImporterService(db_session).importar_planes([CUATRIMESTRES_CSV])
    plan = (
        await db_session.execute(
            select(PlanDeEstudio).join(Carrera).where(Carrera.codigo == "LI", PlanDeEstudio.anio == 2018)
        )
    ).scalar_one()

    await PlanDeEstudioService(db_session).delete(plan.id)

    assert await _cuatrimestres(db_session, "LI", 2018) == []


HISTORIAL_SIN_CREDITOS = (
    "Legajo;DNI;Carrera;Regular;Calidad;Cod.Materia;Nombre_materia;Fecha;Result;Nota;"
    "Forma Aprobación;Créditos;Acta Promo;Acta Ex;Plan\n"
    "12001;35120001;TPI;;;80005;Elementos de Programación;01/07/2018;P;9;Promoción;;;1001;2015\n"
)


@pytest.mark.asyncio
async def test_historial_preserva_creditos_en_reimport_sin_dato(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_alumnos([_read("datos_personales.csv")])
    await service.importar_historial_cursadas([_read("alumnos_guarani.csv")])

    upserted, skipped = await service.importar_historial_cursadas([HISTORIAL_SIN_CREDITOS])

    assert skipped == 0
    assert upserted == 1
    alumno_id = (await db_session.execute(select(Alumno.id).where(Alumno.dni == "35120001"))).scalar_one()
    materia_id = (await db_session.execute(select(Materia.id).where(Materia.codigo == "80005"))).scalar_one()
    cursada = (
        (
            await db_session.execute(
                select(Cursada).where(Cursada.alumno_id == alumno_id, Cursada.materia_id == materia_id)
            )
        )
        .scalars()
        .one()
    )
    assert cursada.creditos == 10


HISTORIAL_REPETIDO = (
    "Legajo;DNI;Carrera;Regular;Calidad;Cod.Materia;Nombre_materia;Fecha;Result;Nota;"
    "Forma Aprobación;Créditos;Acta Promo;Acta Ex;Plan\n"
    "12001;35120001;TPI;;;80005;Elementos de Programación;01/07/2018;R;4;;6;;;2015\n"
    "12001;35120001;TPI;;;80005;Elementos de Programación;02/07/2018;P;9;Promoción;;;1001;2015\n"
)


@pytest.mark.asyncio
async def test_historial_con_cursada_repetida_en_el_mismo_csv_gana_la_ultima(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    await service.importar_alumnos([_read("datos_personales.csv")])

    _, skipped = await service.importar_historial_cursadas([HISTORIAL_REPETIDO])

    assert skipped == 0
    cursada = (await db_session.execute(select(Cursada).join(Alumno).where(Alumno.dni == "35120001"))).scalars().one()
    assert (cursada.nota, cursada.creditos) == ("9", 6)


INSCRIPCIONES_CARRERA_CSV = """DNI;Nombre completo;Codigo_carrera;Plan;Fecha_Inscripcion;Fecha_Ingreso;Estado
30111222;Arya Stark;TPI;2015;20/11/2017;;Rechazado
30111222;Arya Stark;TPI;2015;04/06/2018;10/08/2018;Aceptado
30111222;Arya Stark;TPI;2015;01/02/2020;15/03/2020;Aceptado
30333444;Sansa Stark;XX;2015;01/02/2016;;Rechazado
30555666;Bran Stark;TPI;2015;01/02/2016;;Desconocido
"""


@pytest.mark.asyncio
async def test_importar_inscripciones_carrera_descarta_y_cuenta(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)

    upserted, skipped = await service.importar_inscripciones_carrera([INSCRIPCIONES_CARRERA_CSV])

    # Second aceptada, unknown carrera and unknown estado are skipped and logged.
    assert (upserted, skipped) == (2, 3)
    assert len(service.skip_sample) == 3
    rows = (
        await db_session.execute(select(InscripcionCarrera).order_by(InscripcionCarrera.fecha_inscripcion))
    ).scalars()
    assert [(r.estado, r.alumno_id) for r in rows] == [("rechazado", None), ("aceptado", None)]


@pytest.mark.asyncio
async def test_reimportar_inscripciones_carrera_corrige_la_aceptada(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    header = "DNI;Nombre completo;Codigo_carrera;Plan;Fecha_Inscripcion;Fecha_Ingreso;Estado\n"
    await service.importar_inscripciones_carrera(
        [header + "30111222;Arya Stark;TPI;2015;04/06/2018;10/08/2018;Aceptado\n"]
    )

    # The corrected file downgrades that one and accepts a later application.
    corrected = (
        header
        + "30111222;Arya Stark;TPI;2015;04/06/2018;;Rechazado\n"
        + "30111222;Arya Stark;TPI;2015;01/02/2019;15/03/2019;Aceptado\n"
    )
    assert await service.importar_inscripciones_carrera([corrected]) == (2, 0)
    rows = (
        await db_session.execute(select(InscripcionCarrera).order_by(InscripcionCarrera.fecha_inscripcion))
    ).scalars()
    assert [r.estado for r in rows] == ["rechazado", "aceptado"]


@pytest.mark.asyncio
async def test_reimportar_inscripciones_carrera_libera_el_lugar_sin_importar_el_orden(db_session: AsyncSession) -> None:
    await _seed(db_session)
    service = GuaraniImporterService(db_session)
    header = "DNI;Nombre completo;Codigo_carrera;Plan;Fecha_Inscripcion;Fecha_Ingreso;Estado\n"
    await service.importar_inscripciones_carrera(
        [header + "30111222;Arya Stark;TPI;2015;04/06/2018;10/08/2018;Aceptado\n"]
    )

    # The new aceptada comes before the row that frees the slot.
    corrected = (
        header
        + "30111222;Arya Stark;TPI;2015;01/02/2019;15/03/2019;Aceptado\n"
        + "30111222;Arya Stark;TPI;2015;04/06/2018;;Rechazado\n"
    )
    assert await service.importar_inscripciones_carrera([corrected]) == (2, 0)
