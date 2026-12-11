from collections.abc import AsyncGenerator, Callable

import bcrypt
import db.models  # noqa: F401 — registra todos los modelos en Base.metadata
import pytest
import pytest_asyncio
from db.base import Base, generate_uuid
from db.models.lkp_estado_academico import LkpEstadoAcademico
from db.models.lkp_estado_cursada import LkpEstadoCursada
from db.models.lkp_log_action import LkpLogAction
from db.models.lkp_log_status import LkpLogStatus
from db.models.lkp_nivel_carrera import LkpNivelCarrera
from db.models.lkp_nucleo_carrera import LkpNucleoCarrera
from db.models.lkp_tipo_cursada import LkpTipoCursada
from db.models.lkp_user_role import LkpUserRole
from db.models.user import User
from db.search import F_UNACCENT_SQL
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool
from testcontainers.community.postgres import PostgresContainer

from app.auth.password import hash_password
from app.auth.tokens import create_access_token
from app.main import app
from app.session import get_session, get_session_factory


def _create_search_helpers(engine) -> None:
    """Las columnas search_term se generan con f_unaccent(), que el schema no crea."""
    with Session(engine) as session:
        session.execute(text("CREATE EXTENSION IF NOT EXISTS unaccent"))
        session.execute(text(F_UNACCENT_SQL))
        session.commit()


def _seed_lkp(engine) -> None:
    """Inserta datos estáticos de lookup una vez para toda la sesión de tests."""
    with Session(engine) as session:
        session.add_all(
            [
                LkpEstadoAcademico(key="alumno_regular", label="Alumno Regular"),
                LkpEstadoAcademico(key="no_regular", label="No Regular"),
            ]
        )
        session.add_all(
            [
                LkpEstadoCursada(key="inscripto", code="I", label="Inscripto"),
                LkpEstadoCursada(key="regular", code="R", label="Regular"),
                LkpEstadoCursada(key="promocionado", code="P", label="Promocionado"),
                LkpEstadoCursada(key="aprobado", code="A", label="Aprobado"),
                LkpEstadoCursada(key="desaprobado", code="D", label="Desaprobado"),
                LkpEstadoCursada(key="pendiente_aprobacion", code="PA", label="Pendiente de Aprobación"),
            ]
        )
        session.add_all(
            [
                LkpTipoCursada(key="regular", label="Cursada Regular"),
                LkpTipoCursada(key="libre", label="Libre"),
            ]
        )
        session.add_all(
            [
                LkpUserRole(key="admin", label="Administrador"),
                LkpUserRole(key="director", label="Director de Carrera"),
                LkpUserRole(key="docente", label="Docente"),
            ]
        )
        session.add_all(
            [
                LkpNivelCarrera(key="grado", label="Grado"),
                LkpNivelCarrera(key="pregrado", label="Pregrado"),
            ]
        )
        session.add_all(
            [
                LkpNucleoCarrera(key="introductorio", label="Núcleo Introductorio"),
                LkpNucleoCarrera(key="basico", label="Núcleo Básico"),
                LkpNucleoCarrera(key="avanzado", label="Núcleo Avanzado"),
                LkpNucleoCarrera(key="complementario", label="Núcleo Complementario"),
                LkpNucleoCarrera(key="orientacion", label="Núcleo de Orientación"),
                LkpNucleoCarrera(key="taller", label="Taller"),
            ]
        )
        session.add_all(
            [
                LkpLogAction(key="import_guarani", label="Importación Guaraní"),
                LkpLogAction(key="reset_imported_data", label="Borrado de datos importados"),
            ]
        )
        session.add_all(
            [
                LkpLogStatus(key="ok", label="OK"),
                LkpLogStatus(key="processing", label="Procesando"),
                LkpLogStatus(key="error", label="Error"),
            ]
        )
        session.commit()


# A throwaway DB: skipping durability makes every commit cheaper.
_NO_DURABILITY = "postgres -c fsync=off -c synchronous_commit=off -c full_page_writes=off"


@pytest.fixture(scope="session", autouse=True)
def cheap_bcrypt():
    """bcrypt's default 12 rounds cost ~250ms per hash and verify; 4 keeps the same code path."""
    gensalt = bcrypt.gensalt
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(bcrypt, "gensalt", lambda rounds=4, prefix=b"2b": gensalt(rounds, prefix))
        yield


@pytest.fixture(scope="session")
def postgres_container():
    with PostgresContainer("postgres:16").with_command(_NO_DURABILITY) as container:
        yield container


@pytest.fixture(scope="session")
def db_url(postgres_container):
    """Crea el schema y seedea lookups una vez; devuelve la URL asyncpg."""
    sync_url = postgres_container.get_connection_url()
    engine = create_engine(sync_url)
    _create_search_helpers(engine)
    Base.metadata.create_all(engine)
    _seed_lkp(engine)
    engine.dispose()
    return sync_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://")


@pytest_asyncio.fixture
async def test_engine(db_url) -> AsyncGenerator[AsyncEngine]:
    """Engine NullPool compartido por db_session, client y clean_db dentro de un mismo test."""
    engine = create_async_engine(db_url, poolclass=NullPool)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def session_factory(test_engine) -> async_sessionmaker:
    return async_sessionmaker(test_engine, expire_on_commit=False)


@pytest_asyncio.fixture
async def db_session(session_factory) -> AsyncGenerator[AsyncSession]:
    """Cada test recibe su propia sesión con rollback al finalizar."""
    async with session_factory() as session:
        yield session
        await session.rollback()


@pytest_asyncio.fixture(autouse=True)
async def clean_db(test_engine: AsyncEngine) -> AsyncGenerator[None]:
    """Trunca tablas de negocio después de cada test. Las lkp son session-scoped y no se tocan."""
    yield
    async with AsyncSession(test_engine) as session:
        await session.execute(
            text(
                "TRUNCATE log_events, users, cursadas, planes_materias, alumno_carrera, alumnos,"
                " planes_de_estudio, correlativas, materias, carreras, settings"
                " RESTART IDENTITY CASCADE"
            )
        )
        await session.commit()


@pytest_asyncio.fixture
async def client_factory(session_factory) -> AsyncGenerator[Callable[..., AsyncClient]]:
    """Crea clients HTTP con overrides de sesión; `headers` quedan como default del client."""

    async def override_get_session():
        async with session_factory() as session:
            yield session

    def override_get_session_factory() -> async_sessionmaker:
        return session_factory

    app.dependency_overrides[get_session] = override_get_session
    app.dependency_overrides[get_session_factory] = override_get_session_factory

    clients: list[AsyncClient] = []

    def make(headers: dict[str, str] | None = None) -> AsyncClient:
        client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=headers)
        clients.append(client)
        return client

    yield make

    for client in clients:
        await client.aclose()
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def client(client_factory) -> AsyncGenerator[AsyncClient]:
    """Cliente sin auth — para tests de 401/403."""
    yield client_factory()


@pytest_asyncio.fixture
async def auth_client(client_factory, director_token: str) -> AsyncGenerator[AsyncClient]:
    """Cliente con Authorization de director por default — cubre los endpoints dir+admin."""
    yield client_factory(headers={"Authorization": f"Bearer {director_token}"})


@pytest_asyncio.fixture
async def test_user(db_session: AsyncSession) -> User:
    user = User(
        id=generate_uuid(),
        email="hari@unq.edu.ar",
        hashed_password=hash_password("seldon123"),
        role="director",
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def test_admin(db_session: AsyncSession) -> User:
    user = User(
        id=generate_uuid(),
        email="admin@unq.edu.ar",
        hashed_password=hash_password("admin123"),
        role="admin",
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def test_docente(db_session: AsyncSession) -> User:
    user = User(
        id=generate_uuid(),
        email="docente@unq.edu.ar",
        hashed_password=hash_password("docente123"),
        role="docente",
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def admin_token(test_admin: User) -> str:
    return create_access_token(test_admin.id, test_admin.role, test_admin.email)


@pytest_asyncio.fixture
async def director_token(test_user: User) -> str:
    return create_access_token(test_user.id, test_user.role, test_user.email)


@pytest_asyncio.fixture
async def docente_token(test_docente: User) -> str:
    return create_access_token(test_docente.id, test_docente.role, test_docente.email)
