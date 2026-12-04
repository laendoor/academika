import pytest
from httpx import AsyncClient


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_list_metricas_requiere_auth(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/analytics")).status_code == 401


@pytest.mark.asyncio
async def test_list_metricas_incluye_smoke(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics", headers=_auth(admin_token))
    assert response.status_code == 200
    assert {item["key"] for item in response.json()} >= {"smoke"}


@pytest.mark.asyncio
async def test_list_metricas_serializa_metadata(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics", headers=_auth(admin_token))
    historia = next(item for item in response.json() if item["key"] == "historia")
    assert historia["description"]
    assert historia["params"][0] == {
        "name": "alu",
        "type": "text",
        "required": True,
        "options": [],
        "multiple": False,
        "max_values": None,
        "source": "alumnos",
    }


@pytest.mark.asyncio
async def test_run_smoke_end_to_end(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics/smoke", headers=_auth(admin_token))
    assert response.status_code == 200
    assert response.json() == {"ok": True}


@pytest.mark.asyncio
async def test_run_desconocida_404(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics/no-existe", headers=_auth(admin_token))
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_docente_sin_acceso(client: AsyncClient, docente_token: str) -> None:
    assert (await client.get("/api/v1/analytics", headers=_auth(docente_token))).status_code == 403
    assert (await client.get("/api/v1/analytics/smoke", headers=_auth(docente_token))).status_code == 403


@pytest.mark.asyncio
async def test_metrica_parametro_invalido_422(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics/promedios?ingreso=abc", headers=_auth(admin_token))
    assert response.status_code == 422
    assert "ingreso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_metrica_alumno_inexistente_404(client: AsyncClient, admin_token: str) -> None:
    response = await client.get("/api/v1/analytics/historia?alu=00000000", headers=_auth(admin_token))
    assert response.status_code == 404
    assert "no encontrado" in response.json()["detail"]
