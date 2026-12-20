import re
from datetime import date
from pathlib import Path

import pytest
from analytika import find_metric
from analytika.errors import MetricaNotFoundError, MetricaParamError
from db.base import generate_uuid
from db.models.alumno import Alumno
from db.models.alumno_carrera import AlumnoCarrera
from db.models.carrera import Carrera
from db.models.cursada import Cursada
from db.models.inscripcion_carrera import InscripcionCarrera
from db.models.materia import Materia
from db.models.plan_de_estudio import PlanDeEstudio
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.importers.guarani.parsers import parse_courses, parse_study_plan_courses
from app.services.guarani_importer import GuaraniImporterService

DATA = Path(__file__).parents[4] / "datos-prueba"


def _read(name: str) -> str:
    return (DATA / name).read_text(encoding="utf-8")


async def _seed(session: AsyncSession) -> None:
    service = GuaraniImporterService(session)
    await service.importar_carreras([_read("carreras.csv")])
    await service.importar_materias([_read("materias.csv")])

    # materias.csv no cubre todos los códigos que listan los planes: el import de
    # planes los saltearía y el total de avance daría 47 en vez de 52.
    existentes = {row.code for row in parse_courses(_read("materias.csv"))}
    codigos = {
        row.course_code
        for name in ("planes_tpi.csv", "planes_lds.csv")
        for row in parse_study_plan_courses(_read(name))
    }
    for code in sorted(codigos - existentes):
        session.add(Materia(id=generate_uuid(), codigo=code, nombre=code))
    await session.commit()

    await service.importar_planes([_read("planes_tpi.csv"), _read("planes_lds.csv")])
    await service.importar_alumnos([_read("datos_personales.csv")])
    _, skipped = await service.importar_historial_cursadas([_read("alumnos_guarani.csv")])
    assert skipped == 0


async def _run(session: AsyncSession, key: str, **params: str) -> list[dict]:
    metrica = find_metric(key)
    assert metrica is not None
    return await metrica.run(session, params)


async def test_historia(db_session: AsyncSession) -> None:
    await _seed(db_session)

    todas = await _run(db_session, "historia", alu="35120001")
    rows = [row for row in todas if row["estado"] != "por_aprobar"]
    pendientes = [row for row in todas if row["estado"] == "por_aprobar"]
    assert len(rows) == 21
    # The pendientes go last, without nota or periodo, and none was already approved.
    assert todas[-len(pendientes) :] == pendientes
    assert pendientes and all(row["periodo"] is None and row["nota"] is None for row in pendientes)
    aprobadas = {row["cod_mat"] for row in rows if row["estado"] in {"aprobado", "promocionado", "equivalencia"}}
    assert not aprobadas & {row["cod_mat"] for row in pendientes}
    # Electives carry how many of their núcleo are still missing; a met requirement lists none.
    electivas = [row for row in pendientes if "faltan" in row]
    assert all(0 < row["faltan"] <= row["requeridas"] for row in electivas)
    assert {(row["nucleo"], row["faltan"]) for row in electivas} == {("complementario", 2), ("taller", 1)}
    assert all(set(row) == {"carrera", "cod_mat", "materia", "nota", "estado", "fecha", "periodo"} for row in rows)
    assert all(re.fullmatch(r"\d{4}-S[12]", row["periodo"]) for row in rows)
    assert [row["fecha"] for row in rows] == sorted(row["fecha"] for row in rows)
    aplazos = [(row["cod_mat"], row["nota"]) for row in rows if row["estado"] == "desaprobado"]
    assert aplazos == [("1042", "2")]

    dos_carreras = [r for r in await _run(db_session, "historia", alu="37450023") if r["estado"] != "por_aprobar"]
    assert len(dos_carreras) == 46
    assert [row["carrera"] for row in dos_carreras] == sorted(row["carrera"] for row in dos_carreras)

    # No cursadas: the whole plan is still to approve.
    sin_cursadas = await _run(db_session, "historia", alu="45999011")
    assert sin_cursadas and all(row["estado"] == "por_aprobar" for row in sin_cursadas)

    with pytest.raises(MetricaNotFoundError, match="no encontrado"):
        await _run(db_session, "historia", alu="00000000")


async def test_promedios(db_session: AsyncSession) -> None:
    await _seed(db_session)

    [general] = await _run(db_session, "promedios")
    assert general == {"general": 6.97, "general_sin_aplazos": 7.5, "reciente": 6.7, "reciente_sin_aplazos": 7.14}

    [un_alumno] = await _run(db_session, "promedios", ingreso="2018")
    assert un_alumno == {"general": 7.24, "general_sin_aplazos": 7.5, "reciente": 6.86, "reciente_sin_aplazos": 7.67}

    [por_plan] = await _run(db_session, "promedios", plan="2019")
    assert (por_plan["general"], por_plan["general_sin_aplazos"]) == (6.89, 7.28)

    por_carrera = await _run(db_session, "promedios", carrera="P, W,P")
    assert [row["carrera"] for row in por_carrera] == ["P", "W"]
    assert por_carrera[0] == (await _run(db_session, "promedios", carrera="P"))[0]
    assert set(por_carrera[1]) == {"carrera", "general", "general_sin_aplazos", "reciente", "reciente_sin_aplazos"}

    [sin_cohorte] = await _run(db_session, "promedios", estado="no_regular")
    assert sin_cohorte == {"general": None, "general_sin_aplazos": None, "reciente": None, "reciente_sin_aplazos": None}

    with pytest.raises(MetricaParamError, match="ingreso"):
        await _run(db_session, "promedios", ingreso="abc")


def _segment(result: dict, group: str, rng: str) -> dict:
    [g] = [g for g in result["tree"] if g["group"] == group]
    [r] = [r for r in g["ranges"] if r["range"] == rng]
    return r


async def test_avance(db_session: AsyncSession) -> None:
    await _seed(db_session)

    result = await _run(db_session, "avance", carrera="P")
    assert (result["carrera"], result["group_by"]) == ("P", None)
    assert "alumnos" not in result
    [total] = result["tree"]
    assert total["group"] == "total"
    assert result["count"] == total["count"]
    assert sum(r["count"] for r in total["ranges"]) == total["count"]

    # 35120001: TPI 2015 at 20/26 (22 obligatorias + 3 optativas + 1 taller, D11 de #186) = 76.9%.
    hoja = await _run(db_session, "avance", carrera="P", range="70-90", subrange="20-21/26")
    suyas = [f for f in hoja["alumnos"] if f["alu"] == "35120001"]
    # Ungrouped, the leaf splits each alumno by núcleo: the slices add up to the total, Inglés included.
    nucleos = [f for f in suyas if f["corte"].startswith("nucleo: ")]
    assert "nucleo: sin nucleo" in {f["corte"] for f in nucleos}
    assert sum(f["aprobadas"] for f in nucleos) == 20
    filas = [f for f in suyas if f["corte"] == "total"]
    assert filas == [
        {
            "alu": "35120001",
            "nombre": filas[0]["nombre"],
            "carrera": "P",
            "corte": "total",
            "aprobadas": 20,
            "total": 26,
            "porcentaje": 76.9,
        }
    ]
    # One plan, one total: the subranges are counts of materias, and 20-21/26 holds exactly the leaf's alumnos.
    [veinte] = [s for s in _segment(hoja, "total", "70-90")["subranges"] if s["range"] == "20-21/26"]
    assert veinte["count"] == len({f["alu"] for f in hoja["alumnos"]})

    por_area = await _run(
        db_session, "avance", carrera="P", group_by="area", group="optativas", range="0-15", subrange="0-10"
    )
    assert {g["group"] for g in por_area["tree"]} >= {"optativas", "talleres"}
    # The leaf carries the total and every área, the shape the per-alumno chart reads.
    assert all(
        {"total", "area: optativas"} <= {f["corte"] for f in por_area["alumnos"] if f["alu"] == a}
        for a in {f["alu"] for f in por_area["alumnos"]}
    )

    with pytest.raises(MetricaParamError, match="group_by"):
        await _run(db_session, "avance", carrera="P", group_by="plan")
    with pytest.raises(MetricaParamError, match="subrange"):
        await _run(db_session, "avance", carrera="P", range="0-15", subrange="50-60")
    # Grouped, the leaf needs to know whose segment it is: the range alone matches every group.
    with pytest.raises(MetricaParamError, match="group"):
        await _run(db_session, "avance", carrera="P", group_by="nucleo", range="0-15", subrange="0-10")
    with pytest.raises(MetricaNotFoundError):
        await _run(db_session, "avance", carrera="ZZ")


async def test_avance_usa_plan_vigente(db_session: AsyncSession) -> None:
    await _seed(db_session)

    plan_viejo = (
        (
            await db_session.execute(
                select(PlanDeEstudio)
                .join(Carrera, PlanDeEstudio.carrera_id == Carrera.id)
                .where(Carrera.codigo == "P", PlanDeEstudio.anio == 2007)
            )
        )
        .scalars()
        .one()
    )
    alumno = (await db_session.execute(select(Alumno).where(Alumno.dni == "35120001"))).scalars().one()
    db_session.add(AlumnoCarrera(alumno_id=alumno.id, plan_id=plan_viejo.id, estado_academico="alumno_regular"))
    await db_session.commit()

    hoja = await _run(db_session, "avance", carrera="P", range="70-90", subrange="70-80")
    assert [(f["corte"], f["total"]) for f in hoja["alumnos"] if f["alu"] == "35120001" and f["corte"] == "total"] == [
        ("total", 26)
    ]


async def test_abandono(db_session: AsyncSession) -> None:
    await _seed(db_session)

    # TPI and LI side by side: each carrera computes its own reference and cohortes.
    for carrera in ("P", "W"):
        result = await _run(db_session, "abandono", carrera=carrera)
        assert (result["carrera"], result["n"]) == (carrera, 3)
        assert re.fullmatch(r"\d{4}-S[12]", result["referencia"])
        assert "alumnos" not in result
        for cohorte in result["cohortes"]:
            assert cohorte["abandonos"] + cohorte["riesgo"] <= cohorte["total"]

        # The drill-down lists exactly the alumnos behind each count.
        for estado, campo in (("abandono", "abandonos"), ("riesgo", "riesgo")):
            hoja = await _run(db_session, "abandono", carrera=carrera, estado=estado)
            assert len(hoja["alumnos"]) == sum(c[campo] for c in result["cohortes"])
            assert {a["estado"] for a in hoja["alumnos"]} <= {estado}
            assert all(a["cuatrimestres_cursados"] >= 0 for a in hoja["alumnos"])

    # A larger N moves alumnos from abandono to riesgo, never out of the total.
    n3 = await _run(db_session, "abandono", carrera="P")
    n5 = await _run(db_session, "abandono", carrera="P", n="5")
    assert sum(c["abandonos"] for c in n5["cohortes"]) <= sum(c["abandonos"] for c in n3["cohortes"])
    assert [c["total"] for c in n5["cohortes"]] == [c["total"] for c in n3["cohortes"]]
    # The completed-plan exclusion has no case in datos-prueba: test_abandono.py covers it.


async def test_abandono_n_invalido(db_session: AsyncSession) -> None:
    with pytest.raises(MetricaParamError):
        await _run(db_session, "abandono", carrera="P", n="2")
    with pytest.raises(MetricaParamError):
        await _run(db_session, "abandono", carrera="P", n="6")
    with pytest.raises(MetricaParamError, match="estado"):
        await _run(db_session, "abandono", carrera="P", estado="egresado")
    with pytest.raises(MetricaNotFoundError):
        await _run(db_session, "abandono", carrera="Winterfell")


async def _inscripciones(session: AsyncSession) -> None:
    """TPI inscripciones over four 1C and one 2C, Arya the only aceptada who is an alumno."""
    carrera = await session.scalar(select(Carrera).where(Carrera.codigo == "P"))
    plan = await session.scalar(select(PlanDeEstudio).where(PlanDeEstudio.carrera_id == carrera.id))
    arya = await session.scalar(select(Alumno).where(Alumno.dni == "35120001"))
    filas = [
        # (dni, inscripción, ingreso, estado, alumno)
        ("35120001", date(2006, 10, 1), date(2007, 3, 1), "aceptado", arya),
        ("90000001", date(2006, 10, 25), None, "rechazado", None),
        ("90000002", date(2007, 5, 2), None, "pendiente", None),
        ("90000003", date(2007, 11, 1), date(2008, 3, 1), "aceptado", None),
        ("90000004", date(2008, 11, 1), date(2009, 3, 1), "aceptado", None),
        ("90000005", date(2008, 12, 1), date(2009, 3, 1), "aceptado", None),
        ("90000006", date(2009, 11, 1), date(2010, 3, 1), "aceptado", None),
        # Still pending after the last ingreso: an open window, not a cuatrimestre of its own.
        ("90000007", date(2010, 9, 1), None, "pendiente", None),
    ]
    for dni, inscripcion, ingreso, estado, alumno in filas:
        session.add(
            InscripcionCarrera(
                dni=dni,
                carrera_id=carrera.id,
                plan_id=plan.id,
                alumno_id=alumno and alumno.id,
                fecha_inscripcion=inscripcion,
                fecha_ingreso=ingreso,
                estado=estado,
            )
        )
    await session.commit()


async def test_inscripciones(db_session: AsyncSession) -> None:
    await _seed(db_session)
    await _inscripciones(db_session)

    result = await _run(db_session, "inscripciones", carrera="P")
    periodos = {p["periodo"]: p for p in result["periodos"]}
    # A rechazado of 25/10/2006 counts for the 1C 2007, next to the aceptada of that ingreso.
    assert periodos["2007-S1"] == {
        "periodo": "2007-S1",
        "demanda": 2,
        "ingresantes": 1,
        "rechazados": 1,
        "pendientes": 0,
    }
    assert periodos["2007-S2"]["pendientes"] == 1
    # Contiguous: the 2C without inscripciones are zeros, and the series ends at the last resolved one.
    assert list(periodos) == [f"{y}-S{s}" for y in range(2007, 2011) for s in (1, 2)][:-1]
    assert periodos["2008-S2"]["demanda"] == 0
    for p in result["periodos"]:
        assert p["ingresantes"] + p["rechazados"] + p["pendientes"] == p["demanda"]

    # Next is a 2C: projected from the 2C series 2007-2009 (demanda 1, 0, 0), never from the 1C.
    proyeccion = result["proyeccion"]
    assert proyeccion["periodo"] == "2010-S2"
    # SES (alpha 0.5) over 1, 0, 0: 1 → 0.5 → 0.25.
    assert proyeccion["demanda"]["valor"] == pytest.approx(0.2, abs=0.05)
    assert proyeccion["demanda"]["rango"] is not None
    assert proyeccion["ingresantes"]["valor"] == 0

    # The drill-down lists the ingresantes that are alumnos, to open their historia.
    hoja = await _run(db_session, "inscripciones", carrera="P", periodo="2007-S1")
    assert [a["alu"] for a in hoja["alumnos"]] == ["35120001"]
    assert (await _run(db_session, "inscripciones", carrera="P", periodo="2009-S1"))["alumnos"] == []


async def test_inscripciones_sin_datos(db_session: AsyncSession) -> None:
    await _seed(db_session)
    vacia = await _run(db_session, "inscripciones", carrera="P")
    assert (vacia["periodos"], vacia["proyeccion"]) == ([], None)
    with pytest.raises(MetricaNotFoundError):
        await _run(db_session, "inscripciones", carrera="Winterfell")


async def test_alumnos_carrera(db_session: AsyncSession) -> None:
    await _seed(db_session)

    for carrera in ("P", "W"):
        result = await _run(db_session, "alumnos_carrera", carrera=carrera)
        abandono = await _run(db_session, "abandono", carrera=carrera)
        assert result["referencia"] == abandono["referencia"]
        periodos = result["periodos"]
        # Each cuatrimestre is the previous one plus who entered, minus who abandoned or completed.
        anterior = 0
        for p in periodos:
            assert p["alumnos"] == anterior + p["entran"] - p["abandonan"] - p["completan"]
            anterior = p["alumnos"]
        # Same alumnos and same N as the Abandono card: the abandonos add up to its count.
        assert sum(p["abandonan"] for p in periodos) == sum(c["abandonos"] for c in abandono["cohortes"])
        assert sum(p["entran"] for p in periodos) >= sum(c["total"] for c in abandono["cohortes"])

    contando = await _run(db_session, "alumnos_carrera", carrera="P", completos="contar")
    assert all(
        p["alumnos"] == sum(q["entran"] - q["abandonan"] for q in contando["periodos"][: i + 1])
        for i, p in enumerate(contando["periodos"])
    )
    with pytest.raises(MetricaParamError):
        await _run(db_session, "alumnos_carrera", carrera="P", n="2")
    with pytest.raises(MetricaParamError, match="completos"):
        await _run(db_session, "alumnos_carrera", carrera="P", completos="egresar")
    with pytest.raises(MetricaNotFoundError):
        await _run(db_session, "alumnos_carrera", carrera="Winterfell")


async def test_ritmo(db_session: AsyncSession) -> None:
    await _seed(db_session)

    serie = await _run(db_session, "ritmo", carrera="P", alu="35120001")
    historia = [r for r in await _run(db_session, "historia", alu="35120001", carrera="P") if r["periodo"]]
    # Contiguous from the first cuatrimestre to the carrera's last imported one, gaps included.
    assert [r["n"] for r in serie] == list(range(1, len(serie) + 1))
    assert serie[0]["periodo"] == min(r["periodo"] for r in historia)
    assert serie[-1]["periodo"] == (await _run(db_session, "abandono", carrera="P"))["referencia"]
    # Every aprobada of the historia is in the series once, and acumuladas adds them up.
    aprobadas = sum(r["estado"] in {"aprobado", "promocionado", "equivalencia"} for r in historia)
    assert sum(r["aprobadas"] for r in serie) == serie[-1]["acumuladas"] == aprobadas
    esperadas = [r["esperadas"] for r in serie]
    assert all(e is not None for e in esperadas) and esperadas == sorted(esperadas)

    todas = await _run(db_session, "ritmo", carrera="P", alu="35120001,37450023")
    assert {r["alu"] for r in todas} == {"35120001", "37450023"}
    with pytest.raises(MetricaNotFoundError, match="no encontrado"):
        await _run(db_session, "ritmo", carrera="P", alu="00000000")
    with pytest.raises(MetricaParamError):
        await _run(db_session, "ritmo", carrera="P")
    with pytest.raises(MetricaNotFoundError, match="carrera no encontrada"):
        await _run(db_session, "ritmo", carrera="Winterfell", alu="35120001")


async def test_ritmo_sin_cursadas_importadas(db_session: AsyncSession) -> None:
    await _seed(db_session)
    # Alumnos and planes imported, cursadas not yet: an empty series, not an error.
    await db_session.execute(delete(Cursada))
    await db_session.commit()
    assert await _run(db_session, "ritmo", carrera="P", alu="35120001") == []
