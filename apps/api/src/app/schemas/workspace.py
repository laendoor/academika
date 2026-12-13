import uuid
from datetime import date
from typing import Literal

from db.models.inscripcion_carrera import ESTADOS_INSCRIPCION
from pydantic import BaseModel, Field


class CursadaRowFilters(BaseModel):
    skip: int = 0
    limit: int = Field(default=20, le=100)
    carrera_id: uuid.UUID | None = None
    alumno: str | None = Field(default=None, min_length=2)
    materia: str | None = Field(default=None, min_length=2)
    anio: int | None = None
    cuatrimestre: str | None = None
    estado_cursada: list[str] | None = None
    tipo_cursada: str | None = None


class InscripcionCarreraFilters(BaseModel):
    skip: int = 0
    limit: int = Field(default=20, le=100)
    carrera_id: uuid.UUID | None = None
    # Period (D5): year and term of ingreso; with no ingreso, the year of the application.
    anio: int | None = None
    cuatrimestre: Literal["1C", "2C"] | None = None
    estado: Literal[ESTADOS_INSCRIPCION] | None = None


class CarreraInfo(BaseModel):
    plan_id: uuid.UUID
    plan_nombre: str
    anio: int
    vigente: bool
    carrera_id: uuid.UUID
    carrera_nombre: str
    estado_academico: str
    fecha_ingreso: date | None


class AlumnoRowResponse(BaseModel):
    id: uuid.UUID
    nombre: str
    apellido: str
    dni: str
    legajo: str | None
    carreras: list[CarreraInfo]


class PlanInfo(BaseModel):
    plan_id: uuid.UUID
    plan_nombre: str
    anio: int
    vigente: bool
    carrera_id: uuid.UUID
    carrera_nombre: str


class MateriaRowResponse(BaseModel):
    id: uuid.UUID
    nombre: str
    codigo: str
    sigla: str | None
    creditos: int | None
    plan_vigente: PlanInfo | None
    planes: list[PlanInfo]


class AlumnoRef(BaseModel):
    id: uuid.UUID
    nombre: str
    apellido: str
    legajo: str | None


class MateriaRef(BaseModel):
    id: uuid.UUID
    codigo: str
    nombre: str


class CarreraRef(BaseModel):
    id: uuid.UUID
    codigo: str
    nombre: str


class CursadaRowResponse(BaseModel):
    id: uuid.UUID
    alumno: AlumnoRef
    materia: MateriaRef
    carrera: CarreraRef
    anio: int
    cuatrimestre: str
    comision: str | None
    tipo_cursada: str
    estado_cursada: str
    nota: str | None


class InscripcionCarreraRowResponse(BaseModel):
    id: uuid.UUID
    dni: str
    alumno: AlumnoRef | None
    carrera: CarreraRef
    plan_anio: int
    fecha_inscripcion: date
    fecha_ingreso: date | None
    estado: str
    periodo: str  # D5: "2018-2C" from the ingreso; with no ingreso, the application year


class EstudianteDetalleResponse(BaseModel):
    id: uuid.UUID
    nombre: str
    apellido: str
    dni: str
    legajo: str | None
    carreras: list[CarreraInfo]
    cursadas: list[CursadaRowResponse]
