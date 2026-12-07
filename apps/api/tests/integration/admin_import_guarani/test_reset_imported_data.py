import pytest
from db.base import generate_uuid
from db.models.alumno import Alumno
from db.models.carrera import Carrera
from db.models.log_event import LogEvent
from db.models.materia import Materia
from db.models.user import User
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.imported_data import ImportedDataService

URL = "/api/v1/admin/import-guarani/data"


async def _seed(session: AsyncSession) -> None:
    session.add_all(
        [
            Carrera(id=generate_uuid(), codigo="P", nombre="TPI"),
            Materia(id=generate_uuid(), codigo="487", nombre="Introducción a la Programación"),
            Alumno(id=generate_uuid(), dni="35120001", nombre="Arya", apellido="Stark"),
        ]
    )
    await session.commit()


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
@pytest.mark.parametrize("method", ["GET", "DELETE"])
async def test_only_admin(client: AsyncClient, director_token: str, method: str) -> None:
    assert (await client.request(method, URL)).status_code == 401
    assert (await client.request(method, URL, headers=_auth(director_token))).status_code == 403


@pytest.mark.asyncio
async def test_get_counts_imported_rows(client: AsyncClient, admin_token: str, db_session: AsyncSession) -> None:
    await _seed(db_session)
    response = await client.get(URL, headers=_auth(admin_token))
    assert response.status_code == 200
    counts = response.json()["counts"]
    assert (counts["carreras"], counts["materias"], counts["alumnos"], counts["cursadas"]) == (1, 1, 1, 0)


@pytest.mark.asyncio
async def test_delete_empties_imported_tables_keeps_users_and_logs_it(
    client: AsyncClient, admin_token: str, test_admin: User, db_session: AsyncSession
) -> None:
    await _seed(db_session)

    response = await client.delete(URL, headers=_auth(admin_token))

    assert response.status_code == 200
    assert response.json()["counts"]["carreras"] == 1
    after = (await client.get(URL, headers=_auth(admin_token))).json()["counts"]
    assert set(after.values()) == {0}
    assert await db_session.scalar(select(func.count()).select_from(User)) == 1
    [event] = (await db_session.execute(select(LogEvent))).scalars().all()
    assert (event.action, event.status, event.user_id) == ("reset_imported_data", "ok", test_admin.id)
    assert event.details["deleted"]["alumnos"] == 1
    assert event.details["uploader_email"] == test_admin.email


@pytest.mark.asyncio
async def test_reset_deletes_nothing_when_the_log_row_cannot_be_written(db_session: AsyncSession) -> None:
    await _seed(db_session)

    # A user_id with no users row makes the log insert fail, like a missing lkp_log_action key would.
    with pytest.raises(IntegrityError):
        await ImportedDataService(db_session).reset(generate_uuid(), "arya@braavos.test")
    await db_session.rollback()

    assert (await ImportedDataService(db_session).counts())["carreras"] == 1
