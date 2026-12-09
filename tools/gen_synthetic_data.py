#!/usr/bin/env python3
"""Synthetic Guaraní export for TPI (P) and LI (W), cohorts 2016–2025 (#186).

Representative in shape, not precise: see synthetic-data/README.md for sources and assumptions.
Each run writes a complete uploadable set to synthetic-data/<ts>-s<seed>-x<scale>/, every file
suffixed with _<ts>; the structural CSVs are copied from synthetic-data/estructura/. Without --seed
the run picks one at random and puts it in the directory name: pass it back to get the same CSV
contents. The run ends reporting the ticket's acceptance criteria; only the reference sample (seed 186,
scale 1) is bound to meet them, and CI checks it.

Usage: uv run python tools/gen_synthetic_data.py [--scale 1.0] [--seed N] [--out DIR]
"""

import argparse
import csv
import random
import shutil
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from statistics import median
from types import SimpleNamespace

from faker import Faker

from analytika.metricas.avance_metrica import avance_por_corte
from analytika.notas import APROBADAS, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS
from app.importers.guarani.parsers import parse_courses, parse_prerequisites, parse_study_plan_courses

ROOT = Path(__file__).resolve().parent.parent / "synthetic-data"
ESTRUCTURA = ROOT / "estructura"

# Nuevos inscriptos per cohort, UNQ open data (Estudiantes-Datos-abiertos-a-082025). 2025 is partial (August).
NUEVOS_INSCRIPTOS = {
    "P": {
        2016: 302,
        2017: 284,
        2018: 322,
        2019: 466,
        2020: 447,
        2021: 395,
        2022: 797,
        2023: 2093,
        2024: 1788,
        2025: 418,
    },
    "W": {
        2016: 337,
        2017: 347,
        2018: 321,
        2019: 444,
        2020: 397,
        2021: 308,
        2022: 484,
        2023: 1248,
        2024: 1252,
        2025: 304,
    },
}
SAMPLE = 0.10  # D4: ~10% of each cohort at scale 1.0
LAST_YEAR = 2025  # the export is a snapshot of August 2025: the last finished term is 2025-S1
# Bottleneck materias multiply the failure rate (assumption): weak students fail them most, steady ones still pass.
TRABA = {"1033": 3.0, "1036": 2.6, "1041": 2.3}
DOBLE_CARRERA = 0.20  # share of students enrolled in both careers (assumption, Lean's estimate)
COHORT_JITTER = 0.10  # each cohort's size varies ±10% per seed, so two seeds are two samples


def plan_de(carrera: str, cohorte: int) -> int:
    """D9: TPI 2015 for every cohort; LI 2015 until 2018 and LI 2019 from 2019."""
    if carrera == "W" and cohorte >= 2019:
        return 2019
    return 2015


@dataclass
class Plan:
    carrera: str
    anio: int
    materias: dict[str, SimpleNamespace]  # code → (id, nucleo, creditos)
    requisitos: dict[str, list[str]]  # code → obligatorias
    depth: dict[str, int] = field(init=False)  # longest chain of correlativas below each materia
    height: dict[str, int] = field(init=False)  # and above it: the critical path goes first

    def __post_init__(self) -> None:
        dependientes = defaultdict(list)
        for code, reqs in self.requisitos.items():
            for req in reqs:
                dependientes[req].append(code)
        self.depth = {code: self._longest(code, self.requisitos) for code in self.materias}
        self.height = {code: self._longest(code, dependientes) for code in self.materias}

    def _longest(self, code: str, edges: dict[str, list[str]], seen: frozenset = frozenset()) -> int:
        nexts = [n for n in edges.get(code, []) if n in self.materias and n not in seen]
        return 1 + max((self._longest(n, edges, seen | {code}) for n in nexts), default=-1)

    @property
    def electivas(self) -> dict[str, int]:
        return ELECTIVE_REQUIREMENTS.get((self.carrera, self.anio), {})


def load_planes() -> dict[tuple[str, int], Plan]:
    rows = [r for f in ("planes_tpi.csv", "planes_li.csv") for r in parse_study_plan_courses(_read(f))]
    reqs = [r for f in ("requisitos_tpi.csv", "requisitos_li.csv") for r in parse_prerequisites(_read(f))]
    planes = {}
    for key in {(r.degree_code, r.plan_year) for r in rows}:
        materias = {
            r.course_code: SimpleNamespace(id=r.course_code, nucleo=r.nucleo, creditos=r.creditos or 0)
            for r in rows
            if (r.degree_code, r.plan_year) == key
        }
        requisitos = {r.course_code: r.required_codes for r in reqs if (r.degree_code, r.plan_year) == key}
        planes[key] = Plan(*key, materias, requisitos)
    return planes


def _read(name: str) -> str:
    return (ESTRUCTURA / name).read_text(encoding="utf-8")


# ── Terms ────────────────────────────────────────────────────────────────────
# Term t of a cohort: t=0 is S1 of the ingreso year. An S1 event is dated jul–oct and an S2 event
# feb–may of the next year, so no two terms share the (anio, cuatrimestre) key the importer derives
# from the date, and analytika's periodo_cursada() reads that key back as the event's own term.


def term_year(cohorte: int, t: int) -> tuple[int, int]:
    return cohorte + t // 2, t % 2 + 1


def event_date(cohorte: int, t: int, rng: random.Random) -> date:
    year, s = term_year(cohorte, t)
    if s == 1:
        # The snapshot is from August: the last S1 only has its July exams.
        return date(year, 7 if year == LAST_YEAR else rng.choice((7, 7, 9, 10)), rng.randint(1, 28))
    return date(year + 1, rng.choice((2, 2, 3, 5)), rng.randint(1, 28))


def terms_until_now(cohorte: int) -> int:
    return (LAST_YEAR - cohorte) * 2 + 1


# ── Simulation ───────────────────────────────────────────────────────────────


@dataclass
class Pair:
    legajo: int
    dni: str
    apellido: str
    nombre: str
    email: str
    carrera: str
    cohorte: int
    plan: Plan
    historia: list[dict] = field(default_factory=list)
    inscripciones: list[dict] = field(default_factory=list)


def simulate(pair: Pair, rng: random.Random, cupos: Counter) -> None:
    """`cupos` counts how often each optativa was taken so far, shared across students: the least
    taken goes first, as limited cupos spread students over the optativas."""
    plan, n_terms = pair.plan, terms_until_now(pair.cohorte)
    # Archetype (assumption, D5): ~1/3 drop out in year one, ~1/6 later; the rest are still enrolled.
    roll = rng.random()
    if roll < 0.35:
        last = rng.choice((0, 1))
    elif roll < 0.52 and n_terms > 6:
        last = rng.randint(2, n_terms - 5)
    else:
        last = n_terms - 1
    skill = rng.uniform(0.5, 0.9)
    engagement = rng.betavariate(2.5, 1.4)  # chance of taking courses in a given term
    steady = last == n_terms - 1 and rng.random() < 0.05  # a few steady students: the long tail of progress
    if steady:
        skill, engagement = rng.uniform(0.9, 0.99), 1.0
    aprobadas: set[str] = set()
    pendientes: set[str] = set()
    electivas_aprobadas: Counter = Counter()
    obligatorias = {c for c, m in plan.materias.items() if m.nucleo not in plan.electivas}

    if rng.random() < 0.06:  # equivalencias at ingreso
        introductorias = sorted(c for c, m in plan.materias.items() if m.nucleo == "introductorio")
        for code in rng.sample(introductorias, k=rng.randint(1, 2)):
            pair.historia.append(_row(pair, code, date(pair.cohorte, 3, rng.randint(2, 28)), "A", "A", "Equivalencia"))
            aprobadas.add(code)

    def disponibles() -> list[str]:
        out = []
        for code, m in plan.materias.items():
            if code in aprobadas or not set(plan.requisitos.get(code, [])) <= aprobadas:
                continue
            requeridas = plan.electivas.get(m.nucleo)
            if requeridas is not None and electivas_aprobadas[m.nucleo] >= requeridas:
                continue
            out.append(code)

        # Obligatorias by plan position, critical path first. Among electives, the continuation of an
        # optativa line first and then the least taken, as limited cupos spread students over them.
        def posicion(code: str) -> float:
            return plan.depth[code] - plan.height[code] / 2 + rng.random()

        def rotacion(code: str) -> tuple:
            continua = any(r in aprobadas for r in plan.requisitos.get(code, []) if r not in obligatorias)
            return (not continua, cupos[(plan.carrera, plan.anio, code)], rng.random())

        # Optativas once most obligatorias are done, so the ones with deep correlativas get a turn too.
        avanzado = len(aprobadas & obligatorias) >= 0.6 * len(obligatorias)
        electivas = sorted((c for c in out if c not in obligatorias), key=rotacion) if avanzado else []
        pos = {c: posicion(c) for c in out if c in obligatorias}
        ordenadas = sorted(pos, key=pos.get)
        return [c for c in ordenadas if pos[c] < 3] + electivas + [c for c in ordenadas if pos[c] >= 3]

    for t in range(last + 1):
        if t > 0 and rng.random() > engagement:
            continue
        cupo = rng.choice((5, 6)) if steady else rng.choice((2, 3, 3, 4, 4, 5))
        electivas_en_curso: Counter = Counter()
        elegidas = []
        for code in disponibles():
            nucleo = plan.materias[code].nucleo
            if nucleo in plan.electivas:
                # Never more electives at once than the plan still asks for: max 3 optativas approved (D11).
                if electivas_aprobadas[nucleo] + electivas_en_curso[nucleo] >= plan.electivas[nucleo]:
                    continue
                electivas_en_curso[nucleo] += 1
                cupos[(plan.carrera, plan.anio, code)] += 1
            elegidas.append(code)
            if len(elegidas) == cupo:
                break
        for code in elegidas:
            fecha = event_date(pair.cohorte, t, rng)
            if t == n_terms - 1 and rng.random() < 0.12:
                pair.historia.append(_row(pair, code, fecha, "PA", "", ""))
                pendientes.add(code)
                continue
            if rng.random() >= min(0.9, (1 - skill) * TRABA.get(code, 1.0)):
                nucleo = plan.materias[code].nucleo
                if rng.random() < 0.45:
                    pair.historia.append(_row(pair, code, fecha, "P", str(rng.randint(7, 10)), "Promoción"))
                else:
                    pair.historia.append(_row(pair, code, fecha, "A", str(rng.randint(4, 10)), "Examen"))
                aprobadas.add(code)
                if nucleo in plan.electivas:
                    electivas_aprobadas[nucleo] += 1
            else:
                nota = "D" if rng.random() < 0.3 else str(rng.randint(1, 3))
                pair.historia.append(_row(pair, code, fecha, "D", nota, "Examen"))
        if _egresado(plan, aprobadas):
            return

    if last == n_terms - 1:  # still enrolled: inscribed to the current term (2025-S2, August)
        cursadas_2025 = {r["Cod.Materia"] for r in pair.historia if r["Fecha"].endswith("/2025")}
        proximas = [c for c in disponibles() if c not in pendientes and c not in cursadas_2025]
        for code in proximas[: rng.choice((0, 1, 2, 3))]:
            pair.inscripciones.append(_inscripcion(pair, code, date(2025, 8, rng.randint(4, 20)), rng))
        # Some also show the S1 inscription to what is still pending approval: two terms in the file.
        cursadas_1c_2025 = {r["Cod.Materia"] for r in pair.historia if date(2025, 1, 1) <= _fecha(r) < date(2025, 7, 1)}
        if pendientes and rng.random() < 0.5:
            for code in sorted(pendientes - cursadas_1c_2025):
                pair.inscripciones.append(_inscripcion(pair, code, date(2025, 3, rng.randint(10, 25)), rng))


def _egresado(plan: Plan, aprobadas: set[str]) -> bool:
    avance = avance_por_corte(list(plan.materias.values()), aprobadas, plan.electivas, None)["total"]
    return avance[0] == avance[1]


def _row(pair: Pair, code: str, fecha: date, result: str, nota: str, forma: str) -> dict:
    promo = forma == "Promoción"
    return {
        "Legajo": pair.legajo,
        "DNI": pair.dni,
        "Carrera": pair.carrera,
        "Regular": "",
        "Calidad": "",
        "Cod.Materia": code,
        "Nombre_materia": NOMBRES_MATERIAS[code],
        "Fecha": fecha.strftime("%d/%m/%Y"),
        "Result": result,
        "Nota": nota,
        "Forma Aprobación": forma,
        "Créditos": pair.plan.materias[code].creditos,
        "Acta Promo": pair.legajo % 9000 + 1000 if promo else 0,
        "Acta Ex": pair.legajo % 7000 + 2000 if forma == "Examen" and result != "D" else 0,
        "Plan": pair.plan.anio,
    }


def _inscripcion(pair: Pair, code: str, fecha: date, rng: random.Random) -> dict:
    return {
        "Código de Carrera": pair.carrera,
        "DNI": pair.dni,
        "Legajo": pair.legajo,
        "Código de materia": code,
        "Comisión": rng.randint(1, 4),
        "Fecha": fecha.strftime("%d/%m/%Y"),
    }


NOMBRES_MATERIAS = {r.code: r.name for r in parse_courses(_read("materias.csv"))}


def generate(scale: float, seed: int) -> list[Pair]:
    rng = random.Random(seed)  # noqa: S311 — synthetic data, not crypto
    fake = Faker("es_AR")
    fake.seed_instance(seed)
    planes = load_planes()
    pairs: list[Pair] = []
    legajo = 50000
    for carrera, cohortes in NUEVOS_INSCRIPTOS.items():
        for cohorte, ni in cohortes.items():
            jitter = rng.uniform(1 - COHORT_JITTER, 1 + COHORT_JITTER)
            for _ in range(max(1, round(ni * SAMPLE * scale * jitter))):
                legajo += 1
                pairs.append(_new_pair(rng, fake, legajo, carrera, cohorte, planes))
    _doble_carrera(pairs, rng)
    cupos: Counter = Counter()
    for pair in pairs:
        simulate(pair, random.Random(f"{seed}-{pair.legajo}-{pair.carrera}"), cupos)  # noqa: S311
    return pairs


def _doble_carrera(pairs: list[Pair], rng: random.Random) -> None:
    """D6: a student in both careers takes the identity of one seat in the other career's cohort
    (same or next year), so cohort sizes stay as D4 says instead of growing by DOBLE_CARRERA."""
    # k seats reused out of N leave N - k students, of which k are in both: k = share * (N - k).
    k = round(len(pairs) * DOBLE_CARRERA / (1 + DOBLE_CARRERA))
    libres = defaultdict(list)
    for p in pairs:
        libres[(p.carrera, p.cohorte)].append(p)
    for bucket in libres.values():
        rng.shuffle(bucket)
    usados: set[int] = set()
    for base in rng.sample(pairs, k=len(pairs)):
        if k == 0:
            break
        if base.legajo in usados:
            continue
        otra = "W" if base.carrera == "P" else "P"
        cohorte = min(base.cohorte + rng.choice((0, 0, 1)), LAST_YEAR)
        bucket = libres[(otra, cohorte)]
        while bucket and bucket[-1].legajo in usados:
            bucket.pop()
        if not bucket:
            continue
        seat = bucket.pop()
        usados |= {base.legajo, seat.legajo}
        seat.legajo, seat.dni, seat.apellido, seat.nombre, seat.email = (
            base.legajo, base.dni, base.apellido, base.nombre, base.email
        )
        k -= 1


def _new_pair(rng: random.Random, fake: Faker, legajo: int, carrera: str, cohorte: int, planes: dict) -> Pair:
    # DNI grows with the cohort, like real ones do; Faker's es_AR has no DNI with that shape.
    dni = str(38_000_000 + (cohorte - 2016) * 700_000 + rng.randint(0, 699_999))
    nombre, apellido = fake.first_name(), fake.last_name()
    email = f"{_ascii(nombre)}.{_ascii(apellido)}{legajo % 1000}@{fake.free_email_domain()}"
    plan = planes[(carrera, plan_de(carrera, cohorte))]
    return Pair(legajo, dni, apellido, nombre, email, carrera, cohorte, plan)


# ── Output ───────────────────────────────────────────────────────────────────


def write(pairs: list[Pair], out: Path, ts: str) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(ESTRUCTURA.glob("*.csv")):
        shutil.copyfile(f, out / f"{f.stem}_{ts}.csv")
    personales = [
        {
            "Legajo": p.legajo,
            "DNI": p.dni,
            "Apellido": p.apellido,
            "Nombre": p.nombre,
            "Email": p.email,
            "Fecha": date(p.cohorte, 3, p.legajo % 20 + 1).strftime("%d/%m/%Y"),
            "Código de Carrera": p.carrera,
            "Plan de Estudios": p.plan.anio,
        }
        for p in pairs
    ]
    _write_csv(out / f"datos_personales_{ts}.csv", personales)
    _write_csv(out / f"alumnos_guarani_{ts}.csv", [r for p in pairs for r in p.historia])
    _write_csv(out / f"inscripciones_{ts}.csv", [r for p in pairs for r in p.inscripciones])


def _ascii(s: str) -> str:
    """Email-safe local part: no accents, spaces or apostrophes (Faker gives "María José", "D'Angelo")."""
    plain = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return "".join(c for c in plain.lower() if c.isalnum())


def _write_csv(path: Path, rows: list[dict]) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]), delimiter=";", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


# ── Acceptance criteria (#186) ───────────────────────────────────────────────


def check(pairs: list[Pair], scale: float) -> list[str]:
    """Failed criteria, one line each; empty means the set meets the ticket."""
    fails: list[str] = []

    por_cohorte = Counter((p.carrera, p.cohorte) for p in pairs)
    for carrera, cohortes in NUEVOS_INSCRIPTOS.items():
        for cohorte, ni in cohortes.items():
            esperado = ni * SAMPLE * scale
            if abs(por_cohorte[(carrera, cohorte)] - esperado) > 0.25 * esperado + 1:
                fails.append(f"cohorte {carrera} {cohorte}: {por_cohorte[(carrera, cohorte)]} vs ~{esperado:.0f}")

    avances = [_avance(p) for p in pairs]
    tramos = Counter(min(int(a // 10), 9) for a in avances)
    if min(tramos[i] for i in range(10)) < 10 * scale:
        fails.append(f"tramos de avance con menos de 10 pares: {dict(sorted(tramos.items()))}")
    if tramos[0] + tramos[1] <= len(pairs) / 2:
        fails.append(f"la mayoría no está en 0–20%: {tramos[0] + tramos[1]} de {len(pairs)}")

    egresados = sum(a == 100 for a in avances)
    if egresados >= 0.03 * len(pairs):
        fails.append(f"egresados {egresados} >= 3% de {len(pairs)}")

    for caso, n in casos(pairs, avances).items():
        if n < 5 * scale:
            fails.append(f"caso D6 '{caso}': {n} < 5")

    for (carrera, anio), plan in {(p.carrera, p.plan.anio): p.plan for p in pairs}.items():
        usadas = {r["Cod.Materia"] for p in pairs if p.plan is plan for r in p.historia}
        if faltan := sorted(set(plan.materias) - usadas):
            fails.append(f"materias de {carrera} {anio} sin historia: {faltan}")

    fails += correlativas_violadas(pairs)
    if any(
        sum(clasificar_nota(r["Nota"]) in APROBADAS for r in p.historia if r["Cod.Materia"] in comp) > 3
        for p in pairs
        for comp in [_complementarias(p.plan)]
    ):
        fails.append("hay alumnos con más de 3 optativas aprobadas")
    return fails


def _complementarias(plan: Plan) -> set[str]:
    return {c for c, m in plan.materias.items() if m.nucleo == "complementario"}


def _aprobadas(pair: Pair) -> set[str]:
    return {r["Cod.Materia"] for r in pair.historia if clasificar_nota(r["Nota"]) in APROBADAS}


def _avance(pair: Pair) -> float:
    aprob, total = avance_por_corte(list(pair.plan.materias.values()), _aprobadas(pair), pair.plan.electivas, None)[
        "total"
    ]
    return 100 * aprob / total


def _fecha(row: dict) -> date:
    return datetime.strptime(row["Fecha"], "%d/%m/%Y").date()


def casos(pairs: list[Pair], avances: list[float]) -> dict[str, int]:
    def recursa(p: Pair) -> bool:
        desaprobadas = {r["Cod.Materia"] for r in p.historia if r["Result"] == "D"}
        return bool(desaprobadas & _aprobadas(p))

    def ultima(p: Pair) -> int:
        return max((_fecha(r).year for r in p.historia), default=p.cohorte)

    fallas, intentos = Counter(), Counter()
    for p in pairs:
        for r in p.historia:
            intentos[r["Cod.Materia"]] += 1
            fallas[r["Cod.Materia"]] += r["Result"] == "D"
    tasa = {c: fallas[c] / intentos[c] for c in intentos if intentos[c] >= 20}
    mediana = median(tasa.values())
    rows = [r for p in pairs for r in p.historia]
    dnis_por_carrera = defaultdict(set)
    for p in pairs:
        dnis_por_carrera[p.dni].add(p.carrera)
    return {
        "varios intentos con D antes de aprobar": sum(recursa(p) for p in pairs),
        "aprobación por promoción": sum(r["Forma Aprobación"] == "Promoción" for r in rows),
        "aprobación por examen": sum(r["Forma Aprobación"] == "Examen" and r["Result"] != "D" for r in rows),
        "equivalencias": sum(r["Forma Aprobación"] == "Equivalencia" for r in rows),
        "PA": sum(r["Result"] == "PA" for r in rows),
        "inscripciones en varios cuatrimestres": sum(
            len({(r["Fecha"][3:]) for r in p.inscripciones}) > 1 for p in pairs
        ),
        "abandono temprano": sum(
            bool(p.historia) and p.cohorte <= 2022 and ultima(p) <= p.cohorte + 1 and a < 100
            for p, a in zip(pairs, avances, strict=True)
        ),
        "abandono tardío": sum(
            p.cohorte <= 2020 and p.cohorte + 2 <= ultima(p) < 2024 and a < 100
            for p, a in zip(pairs, avances, strict=True)
        ),
        "egresados": sum(a == 100 for a in avances),
        "alumnos en las dos carreras": sum(len(c) > 1 for c in dnis_por_carrera.values()),
        # "Clearly higher": every traba materia fails at least twice as often as the median materia.
        "desaprobaciones en materias traba": sum(fallas[c] for c in TRABA)
        if all(tasa.get(c, 0) >= 2 * mediana for c in TRABA)
        else 0,
    }


def correlativas_violadas(pairs: list[Pair]) -> list[str]:
    fails = []
    for p in pairs:
        aprobada_en = {r["Cod.Materia"]: _fecha(r) for r in p.historia if clasificar_nota(r["Nota"]) in APROBADAS}
        for code, fecha in aprobada_en.items():
            for req in p.plan.requisitos.get(code, []):
                if req in p.plan.materias and not (req in aprobada_en and aprobada_en[req] < fecha):
                    fails.append(f"{p.dni} {p.carrera}: aprobó {code} sin {req}")
    return fails[:10]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--scale", type=float, default=1.0, help="1.0 = ~10%% of each cohort (D4)")
    parser.add_argument("--seed", type=int, help="omit it for a random one; the run prints it")
    parser.add_argument("--out", type=Path, default=ROOT, help="parent of the run directory")
    args = parser.parse_args()

    seed = args.seed if args.seed is not None else random.randrange(1_000_000)  # noqa: S311
    ts = datetime.now().strftime("%Y%m%d-%H%M%S")
    pairs = generate(args.scale, seed)
    out = args.out / f"{ts}-s{seed}-x{args.scale:g}"
    write(pairs, out, ts)
    avances = [_avance(p) for p in pairs]
    print(f"{out}: {len(pairs)} pares alumno-carrera, {sum(len(p.historia) for p in pairs)} filas de historia")
    print("tramos de avance:", dict(sorted(Counter(min(int(a // 10), 9) for a in avances).items())))
    print("casos D6:", casos(pairs, avances))
    # The criteria are the contract only for the reference sample (seed 186, scale 1, checked in CI);
    # any other run is one more sample of the same population, so a miss is a notice, not a failure.
    fails = check(pairs, args.scale)
    for fail in fails:
        print("⚠", fail)
    print("criterios OK" if not fails else f"⚠ {len(fails)} criterios no se cumplen en esta muestra")


if __name__ == "__main__":
    main()
