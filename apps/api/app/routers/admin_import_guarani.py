from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, UploadFile

from app.auth.dependencies import AdminRole, CurrentUser
from app.observability.log_event import LogEventContext, set_log_event_context
from app.schemas.imports import ImportAcceptedResponse, ImportedDataResponse
from app.services.guarani_upload_service import GuaraniUploadService
from app.services.imported_data import ImportedDataService
from app.session import SessionFactoryDep

router = APIRouter()


def _build_service(session_factory: SessionFactoryDep) -> GuaraniUploadService:
    return GuaraniUploadService.dep(session_factory)


UploadServiceDep = Annotated[GuaraniUploadService, Depends(_build_service)]

_MAX_FILE_SIZE = 10 * 1024 * 1024


@router.post("", response_model=ImportAcceptedResponse, dependencies=[AdminRole])
async def accept_upload(
    user: CurrentUser,
    service: UploadServiceDep,
    background_tasks: BackgroundTasks,
    files: Annotated[list[UploadFile], File()],
) -> ImportAcceptedResponse:
    payloads: list[tuple[str, bytes]] = []
    for f in files:
        if f.size and f.size > _MAX_FILE_SIZE:
            # Skip oversized files at read time — _process_one re-checks but
            # this prevents loading 2GB into RAM before the background task.
            continue
        payloads.append((f.filename or "", await f.read()))
    background_tasks.add_task(service.process_upload, user.id, payloads)
    return ImportAcceptedResponse(status="processing", count=len(payloads))


ImportedDataDep = Annotated[ImportedDataService, Depends(ImportedDataService.dep)]


@router.get("/data", response_model=ImportedDataResponse, dependencies=[AdminRole])
async def imported_data(service: ImportedDataDep) -> ImportedDataResponse:
    return ImportedDataResponse(counts=await service.counts())


@router.delete("/data", response_model=ImportedDataResponse, dependencies=[AdminRole])
async def reset_imported_data(
    user: CurrentUser, service: ImportedDataDep, session_factory: SessionFactoryDep
) -> ImportedDataResponse:
    set_log_event_context(LogEventContext(user_id=user.id, log_session_factory=session_factory))
    return ImportedDataResponse(counts=(await service.reset(user.email)).deleted)
